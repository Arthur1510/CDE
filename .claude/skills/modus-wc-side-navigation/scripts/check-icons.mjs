#!/usr/bin/env node
/**
 * Validate Modus icon usage against the icon data shipped in @trimble-oss/moduswebcomponents.
 * Modus Icons 2.0 is the default.
 *
 *   node check-icons.mjs [srcDir=src] [--package <path to @trimble-oss/moduswebcomponents>]
 *
 * For every <ModusWcIcon> / <modus-wc-icon> with a static name it reports:
 *   - error: no version="2.0" (the component defaults to the 1.0 set);
 *   - error: a name that exists in neither set (with 2.0 suggestions);
 *   - warning: a name with no 2.0 icon, which falls back to the 1.0 font (keep modus-icons.css loaded);
 *   - note: a 1.0 name the component maps to a 2.0 icon (prefer the 2.0 name shown).
 * An explicit version="1.0" is checked against the 1.0 set only. Dynamic name={…} values are skipped,
 * so the side-nav shell template (1.0 icons from `icon: '…'` nav items) passes; those `icon` props only
 * need to exist in either set.
 * Exits 1 on errors; warnings and notes don't fail.
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const args = process.argv.slice(2)
const pkgFlag = args.indexOf('--package')
const pkgRoot = resolve(pkgFlag >= 0 ? args[pkgFlag + 1] : 'node_modules/@trimble-oss/moduswebcomponents')
const srcDir = resolve(args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--package') ?? 'src')
const dataFile = join(pkgRoot, 'collection', 'components', 'modus-wc-icon', 'icon-data.js')
if (!existsSync(dataFile)) {
  console.error(`check-icons: ${dataFile} not found. Install @trimble-oss/moduswebcomponents (1.22+) or pass --package <path>.`)
  process.exit(1)
}
const data = await import(pathToFileURL(dataFile).href)
const V1 = data.MODUS_ICON_V1_NAME_SET
const V2 = data.MODUS_ICON_V2_NAME_SET
const V1_ONLY = data.MODUS_ICON_V1_ONLY_NAMES
const ALIAS = data.MODUS_ICON_V1_TO_V2

/** Same resolution as the component (resolve-icon.js): returns { v2, v1 } slugs/names or undefined. */
const resolveName = (name) => {
  const snake = name.replace(/-/g, '_')
  const kebab = name.replace(/_/g, '-')
  const v1 = V1.has(snake) ? snake : undefined
  const alias = ALIAS[name] ?? ALIAS[snake]
  const v2 = alias ?? (V1_ONLY.has(snake) ? undefined : V2.has(kebab) ? kebab : undefined)
  return { v1, v2, alias }
}

const suggest = (name) => {
  const parts = name.split(/[-_]/).map((p) => p.replace(/s$/, ''))
  return [...V2].filter((n) => parts.some((p) => p.length > 2 && n.includes(p))).slice(0, 6)
}

const files = []
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry.startsWith('.')) continue
    const p = join(dir, entry)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.(tsx?|jsx?|vue|html|svelte)$/.test(entry)) files.push(p)
  }
}
walk(srcDir)

const tagRe = /<(ModusWcIcon|modus-wc-icon)\b([^>]*?)\/?>/gs
const nameRe = /\bname=["']([a-z0-9_-]+)["']/
const versionRe = /\bversion=(?:["']([0-9.]+)["']|\{\s*["']([0-9.]+)["']\s*\})/
const propRe = /\bicon\s*[:=]\s*["']([a-z0-9_-]+)["']/g

const errors = []
const warnings = []
const notes = []
let checked = 0
for (const file of files) {
  const text = readFileSync(file, 'utf8')
  const where = (index) => `${relative(process.cwd(), file)}:${text.slice(0, index).split('\n').length}`
  const judge = (name, at, version) => {
    checked++
    const r = resolveName(name)
    if (version === '1.0') {
      if (!r.v1) errors.push(`${where(at)}  "${name}" is not a 1.0 icon`)
      return
    }
    if (version === 'any') {
      // icon: '…' props (side-nav items): the shell template renders them as 1.0, so either set is fine.
      if (!r.v1 && !r.v2) errors.push(`${where(at)}  "${name}" is not a Modus icon`)
      return
    }
    if (!r.v1 && !r.v2) {
      const hint = suggest(name)
      errors.push(`${where(at)}  "${name}" is not a Modus icon${hint.length ? `  → 2.0 names: ${hint.join(', ')}` : ''}`)
    } else if (!r.v2) {
      warnings.push(`${where(at)}  "${name}" has no 2.0 icon, so it renders from the 1.0 font (keep modus-icons.css loaded, or pick a 2.0 icon)`)
    } else if (r.alias && r.alias !== name) {
      notes.push(`${where(at)}  "${name}" is a 1.0 name; it renders the 2.0 icon "${r.alias}" (prefer name="${r.alias}")`)
    }
  }
  for (const m of text.matchAll(tagRe)) {
    const attrs = m[2]
    const vm = attrs.match(versionRe)
    const version = vm ? vm[1] ?? vm[2] : undefined
    const dynamicVersion = !vm && /\bversion=\{/.test(attrs) // version={x}: trust it, can't read it statically
    const name = attrs.match(nameRe)?.[1]
    if (!version && !dynamicVersion && name) {
      const r = name ? resolveName(name) : undefined
      const to = r?.v2 ? ` (2.0 icon: "${r.v2}")` : ''
      errors.push(`${where(m.index)}  <${m[1]}${name ? ` name="${name}"` : ''}> has no version="2.0", so it renders the 1.0 set${to}`)
    }
    if (name) judge(name, m.index, version ?? '2.0')
  }
  for (const m of text.matchAll(propRe)) judge(m[1], m.index, 'any')
}

for (const n of notes) console.log(`note  ${n}`)
for (const w of warnings) console.warn(`warn  ${w}`)
if (errors.length === 0) {
  console.log(`check-icons: ${checked} icon names OK across ${files.length} files (Modus Icons 2.0${warnings.length ? `; ${warnings.length} fall back to 1.0` : ''}).`)
} else {
  for (const e of errors) console.error(e)
  console.error(`check-icons: ${errors.length} problem(s) in ${checked} icon names.`)
  // exitCode, not exit(): exit() can cut off stderr still queued for a pipe (macOS), losing problems.
  process.exitCode = 1
}
