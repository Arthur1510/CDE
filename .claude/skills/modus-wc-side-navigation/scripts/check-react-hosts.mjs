#!/usr/bin/env node
/**
 * Flag two React patterns that break Modus components (light DOM, Stencil slot emulation).
 *
 *   node check-react-hosts.mjs [srcDir=src]
 *
 * 1. A Modus host whose ONLY child is a changing expression:
 *      <ModusWcButton>{isEdit ? 'Save' : 'Create'}</ModusWcButton>
 *    React updates a lone text child with `textContent`, which deletes the markup Modus rendered
 *    inside the host (the inner <button>, the badge span). The control turns into bare, unstyled,
 *    unfocusable text. Fix: wrap it, <ModusWcButton><span>{label}</span></ModusWcButton>, or put an
 *    icon next to it.
 * 2. An element mounted conditionally straight inside a Modus host:
 *      <ModusWcCard>… {rows.length === 0 && <p>No tasks</p>} …</ModusWcCard>
 *    Modus moves its children into its own markup, so React's later removeChild/insertBefore fails
 *    (NotFoundError, blank page) or the element renders outside the card body. Fix: keep a stable
 *    wrapper, <div>{rows.length === 0 && <p>No tasks</p>}</div>, or toggle a class instead.
 *
 * Inside your own elements (a <div slot="…">, a <span>) both patterns are fine; only direct
 * children of a Modus host are checked. Mark an intentional case with data-react-host-ok on the host.
 * Exits 1 when anything is reported.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const srcDir = resolve(process.argv[2] ?? 'src')
const HOST = /^(ModusWc[A-Z]\w*|modus-wc-[a-z-]+)$/

const files = []
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry.startsWith('.')) continue
    const p = join(dir, entry)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.(tsx|jsx)$/.test(entry)) files.push(p)
  }
}
walk(srcDir)

// Same JSX tag scanner as check-card-actions.mjs.
const JSX_PRECEDERS = /(^|[(,=?:{}[>]|&&|\|\||\breturn|\bdefault)\s*$/
function jsxTags(src) {
  const tags = []
  let i = 0
  while (i < src.length) {
    const ch = src[i]
    if (ch === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); if (i < 0) break; continue }
    if (ch === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2); if (i < 0) break; i += 2; continue }
    if (ch === '"' || ch === "'" || ch === '`') {
      const q = ch
      for (i++; i < src.length && src[i] !== q; i++) if (src[i] === '\\') i++
      i++
      continue
    }
    if (ch === '<' && /[A-Za-z/>]/.test(src[i + 1] ?? '') && JSX_PRECEDERS.test(src.slice(Math.max(0, i - 12), i))) {
      let j = i + 1
      let depth = 0
      while (j < src.length) {
        const c = src[j]
        if (depth > 0 && c === '/' && src[j + 1] === '/') { j = src.indexOf('\n', j); if (j < 0) j = src.length; continue }
        if (depth > 0 && c === '/' && src[j + 1] === '*') { j = src.indexOf('*/', j + 2); j = j < 0 ? src.length : j + 2; continue }
        if (c === '{') depth++
        else if (c === '}') depth--
        else if ((c === '"' || c === "'" || c === '`') && depth >= 0) {
          const q = c
          for (j++; j < src.length && src[j] !== q; j++) if (src[j] === '\\') j++
        } else if (c === '>' && depth === 0) break
        j++
      }
      const raw = src.slice(i + 1, j)
      const closing = raw.startsWith('/')
      const selfClosing = raw.endsWith('/')
      const name = (raw.replace(/^\//, '').match(/^[A-Za-z][\w.-]*/) ?? [''])[0]
      tags.push({ name, attrs: raw, closing, selfClosing, index: i, end: j })
      i = j + 1
      continue
    }
    i++
  }
  return tags
}

const lineOf = (src, index) => src.slice(0, index).split('\n').length

/** Index just past the `}` matching the `{` at `start`, skipping strings, comments and template literals. */
function matchBrace(src, start) {
  let depth = 0
  for (let i = start; i < src.length; i++) {
    const c = src[i]
    if (c === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); if (i < 0) return src.length; continue }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2); if (i < 0) return src.length; i++; continue }
    if (c === '"' || c === "'" || c === '`') {
      for (i++; i < src.length && src[i] !== c; i++) if (src[i] === '\\') i++
      continue
    }
    if (c === '{') depth++
    else if (c === '}') { depth--; if (depth === 0) return i + 1 }
  }
  return src.length
}

/** The expression with every (...), [...], {...} group and JSX tag emptied, so only its top level is left. */
function shallow(body) {
  let out = ''
  let depth = 0
  for (let i = 0; i < body.length; i++) {
    const c = body[i]
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1
      for (; j < body.length && body[j] !== c; j++) if (body[j] === '\\') j++
      if (depth === 0) out += c + c
      i = j
      continue
    }
    if ('([{'.includes(c) || (c === '<' && /[A-Za-z]/.test(body[i + 1] ?? ''))) { if (depth === 0) out += c; depth++; continue }
    if (')]}'.includes(c) || (c === '>' && depth > 0 && body[i - 1] !== '=')) { depth = Math.max(0, depth - 1); if (depth === 0) out += c; continue }
    if (depth === 0) out += c
  }
  return out
}

const problems = []
let hostsSeen = 0

for (const file of files) {
  const src = readFileSync(file, 'utf8')
  if (!/ModusWc|modus-wc-/.test(src)) continue
  const tags = jsxTags(src)
  const tagAt = new Map(tags.map((t) => [t.index, t]))
  const where = (index) => `${relative(process.cwd(), file)}:${lineOf(src, index)}`

  // Pair each open host tag with its closing tag.
  const stack = []
  for (const tag of tags) {
    if (!tag.name) continue
    if (tag.closing) {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].name === tag.name) {
          const open = stack[k]
          stack.length = k
          if (HOST.test(open.name)) inspect(open, tag)
          break
        }
      }
      continue
    }
    if (!tag.selfClosing) stack.push(tag)
  }

  function inspect(open, close) {
    hostsSeen++
    if (/(^|\s)data-react-host-ok(\s|=|\/|$)/.test(open.attrs)) return
    // Walk the host's direct children: element children, top-level {…} groups, and literal text.
    let i = open.end + 1
    let depth = 0
    let elements = 0
    let text = ''
    const groups = []
    while (i < close.index) {
      const t = tagAt.get(i)
      if (t) {
        if (depth === 0 && !t.closing) elements++
        if (!t.selfClosing) depth += t.closing ? -1 : 1
        i = t.end + 1
        continue
      }
      if (src[i] === '{' && depth === 0) {
        const end = matchBrace(src, i)
        groups.push({ start: i, body: src.slice(i + 1, end - 1).trim() })
        i = end
        continue
      }
      if (depth === 0) text += src[i]
      i++
    }
    const exprs = groups.filter((g) => g.body && !/^\/\*[\s\S]*\*\/$/.test(g.body))
    const host = open.name

    // 1. Only child is one changing expression with no JSX in it.
    const literal = (b) => /^(['"`])[^'"`$]*\1$/.test(b)
    if (elements === 0 && !text.trim() && exprs.length === 1 && !/</.test(exprs[0].body) && !literal(exprs[0].body)) {
      problems.push(`${where(exprs[0].start)}  <${host}>{${exprs[0].body.slice(0, 50)}}</${host}> — a lone changing text child; React's textContent update wipes the component. Wrap it in <span> or add an icon next to it.`)
    }
    // 2. Conditional element straight inside the host.
    for (const g of exprs) {
      // Judge only the top level of the expression: `cond && <X/>` or `a ? <X/> : null`,
      // not a list like `items.map((i) => i.ok && <X/>)`, whose callback holds the condition.
      const top = shallow(g.body)
      if (/</.test(g.body) && (/&&|\|\|/.test(top) || /\?[\s\S]*:/.test(top))) {
        problems.push(`${where(g.start)}  {${g.body.replace(/\s+/g, ' ').slice(0, 50)}…} mounted conditionally inside <${host}> — Modus moves its children, so React's removeChild fails or it renders outside the component. Keep an element mounted: wrap it (<div>{…}</div>) or toggle a class; for a slot root (<div slot="…">), keep the slot element and make its content conditional.`)
      }
    }
  }
}

if (problems.length === 0) {
  console.log(`check-react-hosts: ${hostsSeen} Modus host(s) checked, no unsafe children.`)
  process.exit(0)
}
console.error(`check-react-hosts: ${problems.length} unsafe child pattern(s) in Modus hosts:`)
for (const p of problems) console.error(`  ${p}`)
console.error('If one is intentional, add data-react-host-ok to the host and a comment saying why.')
// exitCode, not exit(): exit() can cut off stderr still queued for a pipe (macOS), losing problems.
process.exitCode = 1
