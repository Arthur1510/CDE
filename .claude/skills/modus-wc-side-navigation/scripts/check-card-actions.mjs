#!/usr/bin/env node
/**
 * Flag card-level buttons that aren't in a Modus card's `slot="actions"` row.
 *
 *   node check-card-actions.mjs [srcDir=src]
 *
 * In every .tsx/.jsx file it walks the JSX inside each <ModusWcCard> / <modus-wc-card> and
 * reports a <ModusWcButton> / <modus-wc-button> that sits in the card's own body or title
 * instead of `slot="actions"`. These are allowed and not reported:
 *   - anything inside an element with slot="actions";
 *   - one size="xs" button (a "View all" link) inside slot="title";
 *   - buttons that belong to one item: inside an element with a `key` prop (list.map output),
 *     a nested card, a table, a modal, a menu, or a <li>/<tr>;
 *   - buttons in a filter toolbar row (an element that also holds a text input, select, chip,
 *     checkbox, switch, date or autocomplete), such as "Clear filters";
 *   - buttons in a centered empty-state block (an ancestor with `text-center`, up to 3 levels),
 *     such as "No results" + "Clear filters";
 *   - a button marked data-card-inline-action (an intentional exception — add a reason).
 * Buttons rendered by your own child components aren't visible to this check.
 * Exits 1 when anything is reported.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const srcDir = resolve(process.argv[2] ?? 'src')
const CARD = /^(ModusWcCard|modus-wc-card)$/
const BUTTON = /^(ModusWcButton|modus-wc-button)$/
const ITEM_CONTAINERS = /^(ModusWcTable|modus-wc-table|ModusWcModal|modus-wc-modal|ModusWcMenu|modus-wc-menu|ModusWcDropdownMenu|modus-wc-dropdown-menu|ModusWcToolbar|li|tr|td)$/
const FILTER_CONTROLS = /^(ModusWcTextInput|modus-wc-text-input|ModusWcSelect|modus-wc-select|ModusWcChip|modus-wc-chip|ModusWcCheckbox|modus-wc-checkbox|ModusWcSwitch|modus-wc-switch|ModusWcDate|modus-wc-date|ModusWcAutocomplete|modus-wc-autocomplete)$/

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

// A '<' starts a JSX tag only after these tokens; this keeps `useState<Foo>` and `a < b` out.
const JSX_PRECEDERS = /(^|[(,=?:{}[>]|&&|\|\||\breturn|\bdefault)\s*$/

/** Tokenize JSX open/close/self-closing tags with their attribute text. */
function jsxTags(src) {
  const tags = []
  let i = 0
  while (i < src.length) {
    const ch = src[i]
    // Skip comments and string literals outside tags.
    if (ch === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); if (i < 0) break; continue }
    if (ch === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2); if (i < 0) break; i += 2; continue }
    if (ch === '"' || ch === "'" || ch === '`') {
      const q = ch
      for (i++; i < src.length && src[i] !== q; i++) if (src[i] === '\\') i++
      i++
      continue
    }
    if (ch === '<' && /[A-Za-z/>]/.test(src[i + 1] ?? '') && JSX_PRECEDERS.test(src.slice(Math.max(0, i - 12), i))) {
      // Scan to the matching '>' at brace depth 0, skipping quoted attribute values.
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

const attr = (attrs, name) => {
  const m = attrs.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|\\{\\s*['"]([^'"]*)['"]\\s*\\})`))
  return m ? (m[1] ?? m[2] ?? m[3]) : undefined
}
const hasAttr = (attrs, name) => new RegExp(`(^|\\s)${name}(\\s|=|/|$)`).test(attrs)
const lineOf = (src, index) => src.slice(0, index).split('\n').length

const problems = []
let cardsSeen = 0
let buttonsSeen = 0

for (const file of files) {
  const src = readFileSync(file, 'utf8')
  if (!/ModusWcCard|modus-wc-card/.test(src)) continue
  const stack = []
  const candidates = [] // judged after the whole file, so a filter row's later inputs count too
  for (const tag of jsxTags(src)) {
    if (!tag.name) {
      // Fragment open/close: keep the stack balanced.
      if (tag.closing) stack.pop()
      else if (!tag.selfClosing) stack.push({ name: '', attrs: '' })
      continue
    }
    if (tag.closing) {
      // Pop to the matching open tag (tolerates small mismatches).
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].name === tag.name) { stack.length = k; break }
      }
      continue
    }
    if (CARD.test(tag.name)) cardsSeen++
    if (FILTER_CONTROLS.test(tag.name)) {
      // Mark every open element up to the nearest card as holding a filter control.
      for (let k = stack.length - 1; k >= 0 && !CARD.test(stack[k].name); k--) stack[k].hasFilter = true
    }
    if (BUTTON.test(tag.name)) {
      // Find the nearest enclosing card, and what lies between it and the button.
      let cardAt = -1
      for (let k = stack.length - 1; k >= 0; k--) if (CARD.test(stack[k].name)) { cardAt = k; break }
      if (cardAt >= 0) {
        buttonsSeen++
        const between = stack.slice(cardAt + 1)
        const inActions = between.some((e) => attr(e.attrs, 'slot') === 'actions')
        const inTitle = between.some((e) => attr(e.attrs, 'slot') === 'title')
        const inItem = between.some((e) => hasAttr(e.attrs, 'key') || ITEM_CONTAINERS.test(e.name))
        const marked = hasAttr(tag.attrs, 'data-card-inline-action')
        const xs = attr(tag.attrs, 'size') === 'xs'
        // Label = visible text between this opening tag and its closing tag, tags and {…} removed.
        const close = src.indexOf(`</${tag.name}`, tag.end)
        const inner = tag.selfClosing || close < 0 ? '' : src.slice(tag.end + 1, close)
        const label = inner.replace(/<[^>]*>/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40)
          || attr(tag.attrs, 'aria-label') || attr(tag.attrs, 'buttonAriaLabel')
        const where = `${relative(process.cwd(), file)}:${lineOf(src, tag.index)}`
        if (!inActions && !inItem && !marked) candidates.push({ between, inTitle, xs, label, where })
      }
    }
    if (!tag.selfClosing) stack.push({ name: tag.name, attrs: tag.attrs })
  }
  for (const c of candidates) {
    // Part of a filter toolbar row: its parent or grandparent element also holds a filter control.
    if (c.between.slice(-2).some((e) => e.hasFilter)) continue
    // Part of a centered empty-state or message block ("No results" + "Clear filters").
    // (Matches conditional class names too, e.g. className={empty ? 'text-center …' : 'is-hidden'}.)
    if (c.between.slice(-3).some((e) => /\bclass(Name)?\s*=[^>]*\btext-center\b/.test(e.attrs))) continue
    const what = `button${c.label ? ` "${c.label}"` : ''}`
    if (c.inTitle && !c.xs) problems.push(`${c.where}  ${what} in slot="title" — only one size="xs" link belongs there; move it to slot="actions"`)
    else if (!c.inTitle) problems.push(`${c.where}  ${what} in the card body — move it to slot="actions" (the card's bottom action row)`)
  }
}

if (problems.length === 0) {
  console.log(`check-card-actions: ${buttonsSeen} button(s) in ${cardsSeen} card(s), all placed correctly.`)
  process.exit(0)
}
console.error(`check-card-actions: ${problems.length} card-level button(s) outside slot="actions":`)
for (const p of problems) console.error(`  ${p}`)
console.error('If one is intentional (a per-item action the check can\'t see), add data-card-inline-action and a comment saying why.')
// exitCode, not exit(): exit() can cut off stderr still queued for a pipe (macOS), losing problems.
process.exitCode = 1
