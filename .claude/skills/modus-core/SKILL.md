---
name: "modus-core"
description: "Core contract for building UI with Trimble Modus Web Components (@trimble-oss/moduswebcomponents and its React, Angular and Vue wrappers). Use before writing or changing any Modus UI, scaffolding a Modus app, or reviewing Modus code. Covers packages, bootstrap and theme, events, component defaults, valid icons and color tokens, page layout, and the checks to run before calling the work done."
---
<!-- Claude Code: save as `.claude/skills/modus-core/SKILL.md` (see https://code.claude.com/docs/en/skills) or merge into CLAUDE.md. -->
# Modus Web Components — core contract

Contract for **Modus-branded** UI, verified against **`@trimble-oss/moduswebcomponents` 1.25.0**. Load the matching component skill before building each piece (table at the bottom). The check scripts live in the `modus-wc-side-navigation` skill's `scripts/`.

## 1. Source of truth: the installed types

Props, events, `detail` shapes and union values come from the **installed** package, not memory:

```bash
T=node_modules/@trimble-oss/moduswebcomponents/types/components.d.ts
awk '/interface ModusWcChip \{/{c++} c==2&&/"[a-zA-Z]+"\??:/{print} c==2&&/^    }/{exit}' "$T"   # props + events
grep -o 'h("slot", { name: [^}]*' node_modules/@trimble-oss/moduswebcomponents/components/modus-wc-tabs.js  # slots
```

Modus Docs MCP (`get_modus_component_data`, pass `version`) is for narrative docs and examples.

## 2. Packages

- **Only** `@trimble-oss/moduswebcomponents` (no hyphen) and `@trimble-oss/moduswebcomponents-{react,angular,vue}`, on the same semver, `--save-exact` (`npm view @trimble-oss/moduswebcomponents-react dist-tags` → the `-react19` / `-ng19` / `-vue` build). Never `@trimble-oss/modus-web-components` (Modus 1.0).
- No parallel component libraries (shadcn, Radix, MUI, Chakra, sonner).

## 3. Bootstrap

1. First global stylesheet, in this order: `@import '@trimble-oss/moduswebcomponents/modus-wc-styles.css';`, then `.../modus-icons-regular.css` (Modus Icons 2.0; add `.../modus-icons-fill.css` only if you use `variant="solid"`), then `.../modus-icons.css` (the 1.0 font, still needed for the shell's nav icons and for 1.0-only names), then `@import 'tailwindcss';`.
2. **Theme before first paint** (inline `<script>` in `index.html`; Next.js → `instrumentation-client.ts`): on `<html>` set `data-theme` (`modus-modern-light|dark`), `data-mode` (`light|dark|system`), class `light|dark`, and `localStorage['modus-theme-config'] = {"theme":"modus-modern","mode":"<resolved>"}` (`mode` is required).
3. Wrap the app in the theme provider (`ModusWcThemeProvider`); the theme switcher alone doesn't update `<html>`.
4. `setAssetPath(origin + BASE_URL)` (React re-exports it).
5. **React:** no `StrictMode` around Modus. **Angular:** `await defineCustomElements(window)` in `APP_INITIALIZER`; bind booleans as `[prop]="false"`.
6. `<head>`: `lang`, `charset`, `viewport`, `title`, `description`, favicon, theme script. Every route sets its tab title, `"<Page> | <App>"` (a detail page uses the record name), from a `usePageTitle` effect or the route config.

## 4. Events

| Control | Event | Read |
|---|---|---|
| Button | `buttonClick` (React `onButtonClick`, never `onClick`) | — |
| Text / select / textarea / number / date | `inputChange` | `e.detail?.target?.value` |
| Checkbox / switch / radio | `inputChange` | `e.detail?.target?.checked` |
| Tabs | `tabChange` | `e.detail.newTab` |
| Pagination | `pageChange` | `e.detail.newPage` (1-based) |
| Table row | `rowClick` | `e.detail.row` |

`detail` is a native `InputEvent`: never `String(e.detail)` or `e.detail.newValue`. Put readers in one helper (`readInputString`, `readInputChecked`).

- **Select:** the `options: ISelectOption[]` prop, never slotted `<option>`.
- **Modal:** no `visible`/`onClose`; `showModal()` / `.close()` on the element; slots `header`, `content`, `footer`. Open it from the action's handler (not an effect on the edited record, which reopens it on save) and close it in the save handler. Name it with `aria-labelledby` on the header heading (`modus-wc-modal` skill).
- **Table:** `columns` + `data`; `cellRenderer(value, row) => string | HTMLElement` (`document.createElement('modus-wc-badge')` is typed; set props directly). Build `columns` with `useMemo` and wrap its handlers in `useCallback`, or the table resets sort and paging on every render. Rows aren't keyboard-reachable, so add an actions column with a named `modus-wc-button` ("Open <name>") that does what `rowClick` does.

## 5. Components and conventions

- **No raw controls:** never hand-write `<button>`, `<input>`, `<select>`, `<textarea>` or `<table>` where Modus has one. A clickable card holds a `modus-wc-button` or link; never wrap a card in a `<button>`.
- **Buttons:** `size="sm"`. Quiet = `color="tertiary"` + `outlined`/`borderless` (**`secondary` is a brand color**, not "the other button"). One `filled` `primary` per section, with a leading icon one size smaller. Pairs: quiet left, primary right. Icon-only: `shape="square"` + `aria-label`.
- **Destructive actions** need a confirmation (a `modus-wc-modal` naming what will be lost).
- **Sizes:** button and icon accept `xs`; **badge and chip only `sm|md|lg`**.
- **Badges:** always set `color`, by meaning: `default` for neutral states and counts (to do, planning, low); `primary` for the one active state (in progress); `success` for done; `warning` for at risk, on hold, in review or medium; `danger` for overdue, blocked or high (for badges it's `danger`; the CSS token is `error`). Never `secondary` or `tertiary` on a badge: they're brand accents, so every status renders the same gold. Chips are filters only; a count or status read-out is a badge or text, not a chip.
- **Forms:** keep `bordered` (only inline table-cell editing drops it). **Tables:** `zebra`, `hover`, no `nth-child` striping.
- **Typography:** `modus-wc-typography` for visible text. One `h1` per view (`size="2xl"`+). Levels follow the outline: page `h1` → card `h2` → items in a card or board column `h3`, never skipping a level; set visual scale with `size`. KPI numbers: `size="3xl"` + `customClass="tabular-nums"`, numbers only (a text status is a badge or `lg` text). **Sentence case everywhere:** headings, page titles, navigation and menu items, buttons, labels and badges. Capitalize only the first word and proper nouns (Modus, Trimble ID); never title case. **Button and action labels: two words at most**, a verb plus a noun ("Add task", "Delete project"; one word for common actions such as "Save"); detail goes in helper or dialog text, never in a longer label.
- **Colors:** Modus tokens only; page canvas `base-page`. Real names: `--modus-wc-color-base-page|100|200|300|inverted`, `base-content`, `base-content-low-contrast`, `base-content-high-contrast`, and `primary`, `secondary`, `accent`, `neutral`, `info`, `success`, `warning`, `error`, each with `-content` and `-pale`. There is **no `danger` token**; errors and overdue use `error`. (`check-tokens.mjs`)

### Cards

Parent `bordered padding="compact"`; a card inside a bordered card is `bordered={false}`. Layout classes go on a wrapper div (`customClass` lands on the inner `<article>`). One module, one card.

- **Title row** (`slot="title"`): icon + text. The only trailing items allowed are a badge or one `xs` link button ("View all", with `shrink-0`).
- **Filters:** search, selects and chips go in a toolbar row at the top of the **body**, and "Clear filters" stays in that row (and in the "No results" empty state).
- **Every other card-level button goes in `slot="actions"`**, the card's bottom action row. Buttons that belong to one item (table cell, list row, child card) stay with the item. (`check-card-actions.mjs`)

```tsx
<ModusWcCard bordered padding="compact">
  <div slot="title" className="flex w-full min-w-0 items-center gap-2">
    <ModusWcIcon name="clipboard-check" version="2.0" decorative />
    <ModusWcTypography hierarchy="h2" size="lg" weight="semibold" label="To do" />
  </div>
  {/* body: filter toolbar row first, then content */}
  <div slot="actions" className="modus-wc-justify-end flex w-full flex-wrap gap-2">
    <ModusWcButton size="sm" color="tertiary" variant="borderless" onButtonClick={addTask}>
      <ModusWcIcon name="plus" version="2.0" size="xs" decorative />
      Add task
    </ModusWcButton>
  </div>
</ModusWcCard>
```

## 6. Icons

**Use Modus Icons 2.0.** `modus-wc-icon` defaults to the 1.0 set, so set `version="2.0"` on every icon and use 2.0 names (kebab case): `<ModusWcIcon name="trash" version="2.0" decorative />`. In a table `cellRenderer`, set `el.version = '2.0'` on the created element. Wrong names render blank; `check-icons.mjs` checks every icon against the installed package's own icon data.
2.0 names: `plus`, `trash`, `pencil-simple`, `magnifying-glass`, `gear`, `users-three`, `user`, `folder`, `folder-open`, `clipboard-check`, `calendar-dots`, `clock`, `chart-bar`, `check-circle`, `warning-circle`, `dots-three-vertical`, `house`, `bell`, `question`, `export`, `download-simple`, `flag`, `kanban`, `squares-four`, `list-bullets`, `funnel`, `x`, `caret-down`, `arrow-left`.
1.0 names such as `add`, `delete` or `settings` still render (the component maps them to `plus`, `trash`, `gear`), but write the 2.0 name. A few 1.0 names have no 2.0 icon (`dashboard`, `folder_project`) and fall back to the 1.0 font.
**Exception:** the side-nav shell template's nav items stay 1.0 (`icon: 'dashboard'`); keep `modus-icons.css` loaded for them.

## 7. React children inside Modus hosts

Modus renders in light DOM and **moves your children into its own markup**, so React must never add, remove or rewrite a node sitting directly inside a Modus host (`check-react-hosts.mjs`):
- **A lone changing text child** (`<ModusWcButton>{isEdit ? 'Save' : 'Create'}</ModusWcButton>`, `<ModusWcBadge>{status.label}</ModusWcBadge>`): React's `textContent` update deletes the inner `<button>` or styled span, leaving bare, unfocusable text. Wrap it, `<span>{label}</span>`, or put an icon next to it.
- **A conditional element straight inside a host** (`<ModusWcCard>{empty && <p>No tasks</p>}</ModusWcCard>`): `removeChild` fails (blank page) or it renders outside the card. Keep a stable wrapper, `<div>{empty && <p>…</p>}</div>`, or toggle a class. Never mount/unmount a `slot="…"` root.

To hide slotted content, use a scoped class with unlayered `display:none !important` (Modus may wrap slotted nodes, so `hidden` may not survive).

## 8. Shell and page layout

- New apps get `modus-wc-navbar` + `modus-wc-side-navigation`: **copy the side-nav skill's `templates/`**, don't rebuild the shell. Its navbar shows a button only when you pass its handler, so pass only features the app has.
- Page content: one capped column in `<main>`, `mx-auto w-full min-w-0 max-w-7xl px-4 sm:px-6`. Hero: `grid-cols-[minmax(0,1fr)_max-content]`, title left, actions right.
- Stack parent cards with `gap-3`; grids only for peer groups (KPIs, galleries): `grid-cols-1 md:grid-cols-2 lg:grid-cols-N`, each card in a `min-w-0 h-full` wrapper. Child cards `gap-2`; a title row before a table, chart or alert gets `mb-4`.
- `modus-wc-tabs` sit on the page column, not in a card; tab bodies go in the `tab-0`, `tab-1`… slots.
- No inline `style` unless the value is computed at runtime. Exactly one `<main>`.

## 9. Done means

- `tsc` and the build pass; the console is clean.
- `check-icons.mjs`, `check-tokens.mjs`, `check-card-actions.mjs` and `check-react-hosts.mjs` pass (`node <side-nav skill>/scripts/<check>.mjs src`). (Claude Code: the bundled Stop hook also reruns them.)
- `verify-shell.js` passes in the browser at ≥1280, 1024–1279 and <1024 (drawer open and closed), with a dialog open, and with a filter showing no results. It also checks that Modus buttons and badges rendered, nothing sits outside a card body, and headings and button names are sound.
- Keyboard pass on changed flows (including modal focus return); light and dark both checked.

## Skills to load

| Building | Skill |
|---|---|
| Any user-facing text (labels, headings, messages, errors) | `modus-writing` |
| Page, card, dashboard or toolbar layout | `modus-layout` |
| Accessibility pass or review | `modus-accessibility` |
| Text styles and heading levels | `modus-typography` |
| Final quality gate before merge | `modus-production-quality` |
| App shell, navbar, side nav | `modus-wc-side-navigation` (templates + scripts) |
| Tables | `modus-wc-table` |
| Forms / inputs | `modus-wc-form-inputs` |
| Date / time | `modus-wc-date-time` |
| Dialogs | `modus-wc-modal` |
| Tabs | `modus-wc-tabs` |
| Breadcrumbs | `modus-wc-breadcrumbs` |
| Charts | `modus-wc-chart-colors` |
| Toasts, tooltips, dropdowns, pagination, stepper | the matching `modus-wc-*` skill |
| Next.js | `modus-wc-nextjs` |
| Slot / `removeChild` errors | `modus-wc-react-slotted-hosts` |

Angular and Vue: follow §3.5 and bind events as `(inputChange)` / `@input-change`; the `modus-angular` and `modus-vue` rules load on those files. Next.js: the `modus-wc-nextjs` skill and its `REFERENCE.md`.
