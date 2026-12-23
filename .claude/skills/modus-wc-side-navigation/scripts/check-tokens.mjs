#!/usr/bin/env node
/**
 * Validate Modus CSS custom property names used in source against the installed package.
 *
 *   node check-tokens.mjs [srcDir=src] [--pkg <path to @trimble-oss/moduswebcomponents>]
 *
 * Finds every `--modus-wc-*` name in .ts/.tsx/.js/.jsx/.vue/.html/.css/.scss files and checks
 * that the package (modus-wc-styles.css + modus-wc-variables.css) or the app's own CSS defines it.
 * Unknown names resolve to nothing at runtime, so the style silently falls back
 * (e.g. `--modus-wc-color-danger` does not exist; use `--modus-wc-color-error`).
 * Exits 1 when any name is undefined.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const args = process.argv.slice(2)
const pkgFlag = args.indexOf('--pkg')
const pkgRoot = resolve(pkgFlag >= 0 ? args[pkgFlag + 1] : 'node_modules/@trimble-oss/moduswebcomponents')
const srcDir = resolve(args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--pkg') ?? 'src')

const TOKEN = /--modus-wc-[a-z0-9-]*[a-z0-9]/g
const DEFINITION = /(--modus-wc-[a-z0-9-]*[a-z0-9])\s*:/g

const defined = new Set()
for (const file of ['modus-wc-styles.css', 'modus-wc-variables.css']) {
  const p = join(pkgRoot, file)
  if (!existsSync(p)) {
    console.error(`check-tokens: ${p} not found. Install @trimble-oss/moduswebcomponents or pass --pkg <path>.`)
    process.exit(2)
  }
  for (const m of readFileSync(p, 'utf8').matchAll(DEFINITION)) defined.add(m[1])
}

const files = []
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry.startsWith('.')) continue
    const p = join(dir, entry)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.(tsx?|jsx?|vue|html|svelte|css|scss)$/.test(entry)) files.push(p)
  }
}
walk(srcDir)

// Tokens the app defines itself (e.g. a local override) count as defined.
for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(DEFINITION)) defined.add(m[1])

// Suggest the closest real token: same group with a known synonym, else longest shared prefix.
const SYNONYMS = { danger: 'error', destructive: 'error', critical: 'error', caution: 'warning', positive: 'success', muted: 'base-content-low-contrast', regular: 'normal', medium: 'semibold' }
const suggest = (name) => {
  for (const [from, to] of Object.entries(SYNONYMS)) {
    const candidate = name.replace(new RegExp(`(^|-)${from}(?=-|$)`), `$1${to}`)
    if (candidate !== name && defined.has(candidate)) return candidate
  }
  // Surface and text colors live under `base-` (e.g. `color-content-low-contrast` → `color-base-content-low-contrast`).
  if (name.startsWith('--modus-wc-color-')) {
    const withBase = name.replace('--modus-wc-color-', '--modus-wc-color-base-')
    if (defined.has(withBase)) return withBase
  }
  // Otherwise suggest only a token that matches every segment but the last (and at least two),
  // so `spacing-3xs` isn't "corrected" to `spacing-3xl` and `font-size-body-sm` to `font-size-2xs`.
  const segs = name.slice('--modus-wc-'.length).split('-')
  let best = null
  let bestShared = Math.max(2, segs.length - 1) - 1
  for (const d of defined) {
    const ds = d.slice('--modus-wc-'.length).split('-')
    let shared = 0
    while (shared < segs.length && shared < ds.length && segs[shared] === ds[shared]) shared++
    if (shared > bestShared) { bestShared = shared; best = d }
  }
  return best
}

const problems = []
let checked = 0
for (const f of files) {
  const lines = readFileSync(f, 'utf8').split('\n')
  lines.forEach((line, i) => {
    for (const m of line.matchAll(TOKEN)) {
      const after = line.slice(m.index + m[0].length)
      // Built at runtime (`--modus-wc-color-${name}`): can't be checked statically.
      if (/^-?\$\{/.test(after)) continue
      // A bare group (`--modus-wc-color`) or a wildcard (`--modus-wc-color-*`) is a string
      // search or a comment, not a token use.
      if (!m[0].slice('--modus-wc-'.length).includes('-') || after.startsWith('-*')) continue
      checked++
      if (defined.has(m[0])) continue
      // Inner fallback of a defined token (`var(--defined, var(--missing))`) never applies.
      const outer = line.slice(0, m.index).match(/var\(\s*(--modus-wc-[a-z0-9-]*[a-z0-9])\s*,\s*var\(\s*$/)
      if (outer && defined.has(outer[1])) continue
      // `var(--x, fallback)` still renders something; flag it, but say so.
      const fallback = line.slice(m.index + m[0].length).trimStart().startsWith(',')
      problems.push({ file: relative(process.cwd(), f), line: i + 1, name: m[0], hint: suggest(m[0]), fallback })
    }
  })
}

if (problems.length === 0) {
  console.log(`check-tokens: ${checked} uses, all defined (${defined.size} tokens known).`)
  process.exit(0)
}
console.error(`check-tokens: ${problems.length} undefined Modus token use(s):`)
for (const p of problems) {
  const note = p.fallback ? '  (has a var() fallback)' : ''
  console.error(`  ${p.file}:${p.line}  ${p.name}${note}${p.hint ? `  → did you mean ${p.hint}?` : ''}`)
}
// exitCode, not exit(): exit() can cut off stderr still queued for a pipe (macOS), losing problems.
process.exitCode = 1
