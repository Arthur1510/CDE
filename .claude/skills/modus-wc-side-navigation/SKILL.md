---
name: "modus-wc-side-navigation"
description: "Use when scaffolding or changing a Modus app shell — modus-wc-navbar + modus-wc-side-navigation with push (desktop) / overlay (mobile) rail, hamburger wiring, targetContent margins, and main-column scroll. Ships a copy-ready React AppShell + CSS and browser verification scripts."
---
<!-- Claude Code: save as `.claude/skills/modus-wc-side-navigation/SKILL.md` (see https://code.claude.com/docs/en/skills) or merge into CLAUDE.md. -->
# Modus app shell — navbar + side navigation

**Don't rebuild the shell from prose. Copy the templates, adapt `navItems`, run the verify script.** Verified with `@trimble-oss/moduswebcomponents-react` **1.22.2-react19**, React 19, react-router 7, Tailwind v4.

## Quick start (React)

1. Copy `templates/AppShell.tsx`, `shellLayout.ts`, `useMinWidth.ts` into the app (e.g. `src/components/shell/`).
2. Append `templates/shell.css` to the global stylesheet **after** the Modus and Tailwind imports.
3. Use it as the layout route:
   ```tsx
   <Route element={<AppShell appName="My app" navItems={[
     { path: '/', label: 'Overview', icon: 'dashboard' },
     { path: '/projects', label: 'Projects', icon: 'folder_project' },
   ]} />}>
     <Route index element={<Overview />} /> …
   </Route>
   ```
   Navbar buttons (search, notifications, help, apps, user menu) appear **only when you pass their handler** (`onSearch`, `onHelp`, …; the user menu needs `userCard` + `onSignOut` + `onMyTrimble`). Pass only what the app really does. With none, the navbar shows the menu button, logo and theme switch.
   The shell's nav icons use the **1.0** icon set (`icon: 'dashboard'`), so keep `modus-icons.css` loaded. Icons in your pages use **2.0** (see `modus-core` §6).
4. Validate icons, color tokens, card buttons and React children: `node <skill>/scripts/check-icons.mjs src`, `check-tokens.mjs src`, `check-card-actions.mjs src` and `check-react-hosts.mjs src`. Each exits 1 with a fix: unknown icon names or icons without `version="2.0"`, unknown tokens (for example `--modus-wc-color-danger` → `--modus-wc-color-error`), card-level buttons outside `slot="actions"`, or a Modus host with a lone changing text child or a conditional child (both wipe or misplace the component).
5. In the browser, run `scripts/verify-shell.js` (paste into DevTools, or `javascript_tool`) at **≥1280**, **1024–1279**, and **<1024** widths, plus once with the drawer open on mobile, once with a dialog open, and once with a filter showing no results. Every check must print `PASS`. Besides the shell, it checks that every Modus button and badge rendered, no content sits outside a card body, 2.0 icons have their masks and 1.0 icons use the icon font, and the view has one `h1`, no skipped headings and named buttons.

**Angular / Vue:** port the same state machine — one `sideNavExpanded` boolean, the same breakpoints, the same CSS file, and the [WHY] behaviors below. The CSS is framework-agnostic.

## Behavior contract

| Viewport | `mode` | Rail default | `main` margin-left | Rail wrapper width |
|---|---|---|---|---|
| ≥ 1280 | `push` | expanded | 256px | 256px |
| 1024–1279 | `push` | collapsed | 4rem | 4rem |
| < 1024 | `overlay` | closed | **0 always** | 0 closed (`inert`), 256px open |

- Hamburger toggles the rail at every width. Overlay closes on route change and moves focus to `main`.
- `main` scrolls; `window` never does.
- Change breakpoints only in `shellLayout.ts` **and** the two `@media` lines in `shell.css`, together.

## Why each piece exists

Tags match comments in the templates. Read these when changing or debugging the shell, not before copying.

- **WHY-1** — `useState` initializer reads `matchMedia` so the first frame on XL is already expanded (no 4rem→256px flash). SPA only: under SSR use `useSyncExternalStore` with `getServerSnapshot` (see `modus-wc-nextjs`).
- **WHY-2** — Re-default `expanded` only when `isXl` changes; a manual collapse on XL persists.
- **WHY-3** — Client routing never triggers `collapseOnClickOutside`, so the overlay drawer would stay open over the new page.
- **WHY-4** — The rail wrapper is `position: fixed` below the navbar; its `top` comes from a `ResizeObserver` on the navbar host, exposed as `--app-navbar-height`.
- **WHY-5** — Modus sets `main` margin via `setTargetContentMargin` from Stencil watchers, which can run before `#main-content` exists or after React paints. Write the margin synchronously in `useLayoutEffect`, then again after two animation frames.
- **WHY-6** — The collapsed overlay wrapper is `inert`, not `aria-hidden`: Chrome blocks `aria-hidden` on an ancestor of the focused element (often the rail icon). Move focus to `main` first.
- **WHY-7** — When `mainMenuOpen` is true, the navbar shows its own `.main-menu` flyout: full height, 256px wide, and painted above `main` even when `slot="main-menu"` is empty, so it eats clicks. On push, force it `false` and toggle the rail from `onMainMenuOpenChange`. On overlay, mirror it. Re-sync imperatively, because the navbar's click-outside handler changes its internal flag without emitting.
- **WHY-8** — Modus wraps slotted `center` content in its own `div[slot=center]`, and the React `hidden` attribute did not survive (1.22.2). Hide with a scoped class and unlayered `display:none !important`. Never conditionally mount the slot root (`removeChild` errors).
- **WHY-9** — `key={mode}` remounts the side nav on push↔overlay; otherwise internal widths and margins from the old mode linger.
- **WHY-10** — `modus-wc-menu-item` must be inside `modus-wc-menu`, whose `<ul>` resets list styling; bare items can show bullet markers.
- **WHY-11** — With `overflow: hidden` on `html`/`body`, `main` only scrolls if every flex ancestor has `min-height: 0`. The theme-provider custom element defaults to inline, so it needs `display:flex; flex:1`.
- **WHY-12** — The fixed wrapper doesn't take flex space. If it stays 256px while the rail is collapsed, a transparent column covers `main`. Its width must track state. Its `z-index` (130) sits above the navbar host (120) so the rail wins any overlap.
- **WHY-13** — The CSS reserve means push+collapsed never paints `main` under the rail, even when WHY-5 hasn't run yet.
- **WHY-14** — In overlay, Modus may still write `main` margins as `expanded` toggles. `!important` zero keeps `main` from shifting sideways when the drawer opens or closes.

## Known gaps (1.22.2)

- No backdrop on the mobile drawer (Modus overlay draws none). Add one only if product asks, and keep it in the same `inert`/focus contract.
- `modus-wc-avatar` at `xs`/`sm` shows one initial.
- The React wrapper imports every component (~750 KB gzip). Code-split routes if bundle size matters.

## Don't

- Custom hamburger in `slot="start"` with `visibility.mainMenu: false`.
- `targetContent=""` (Modus calls `querySelector("")` and throws).
- Decorative `background-image` on the rail.
- Horizontal padding on `modus-wc-menu-item` hosts.
- A second scroll container above `main`, or `StrictMode` around the shell.
