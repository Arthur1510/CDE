---
name: "modus-typography"
description: "Modus Web Components typography — modus-wc-typography hierarchy, size, weight, semantic headings, Open Sans, tokens, and alignment with blueprint foundations. Use when setting text styles, heading levels or font sizes with modus-wc-typography."
---
<!-- Claude Code: save as `.claude/skills/modus-typography/SKILL.md` (see https://code.claude.com/docs/en/skills) or merge into CLAUDE.md. -->
# Modus Web Components — typography

Use this alongside [modus-core](../modus-core/SKILL.md) (Open Sans, color tokens), [modus-writing](../modus-writing/SKILL.md) (voice, tone, capitalization, microcopy), [modus-accessibility](../modus-accessibility/SKILL.md) (contrast, semantics, readable text), [modus-core](../modus-core/SKILL.md) (layout and shell), and [modus-layout](../modus-layout/SKILL.md) (card title row structure and **`xs`** controls beside titles). **This file** is the reference for **`modus-wc-typography`** / **`ModusWcTypography`** usage in apps built with Modus Web Components.

## Prefer `modus-wc-typography` for UI text

- Use **`modus-wc-typography`** (or framework **`ModusWcTypography`**) for user-visible headings and body copy so size, weight, and rhythm stay aligned with the design system.
- Set **`hierarchy`** to the correct **semantic element** (`h1`–`h6`, `p`, etc.) for the document outline and assistive tech—not only for visual style.
- Use **`size`** and **`weight`** for visual scale; allowed values and defaults depend on your installed **`@trimble-oss/moduswebcomponents`** version—confirm with **Modus Docs MCP** or package docs before assuming props.
- Put visible text in **`label`** (or the documented content API for your framework); do not fight the component with duplicate unstyled text nodes unless the pattern is documented.

## Hierarchy and scale

- Use **one logical main `h1`** per primary view (page or major route) where it fits the design; avoid multiple competing top-level titles.
- **Do not skip heading levels** (e.g. `h1` then `h4` with no `h2`/`h3`) unless the layout truly has no intermediate sections—skipped levels hurt outline and navigation for screen reader users.
- Establish a **clear downscale**: page title → section → subsection → card or list title → body → helper / caption text.
- Apply **font weights purposefully** (e.g. semibold for titles, regular for body)—avoid bolding entire paragraphs.

## Blueprint-friendly patterns

These match common usage on the **modus-blueprint** Typography foundations UI and cards:

- **Card title (slot or body):** `hierarchy="h4"`, `size="lg"`, `weight="semibold"`, `label="…"`. Pair with **`xs`** buttons/badges/chips in the same title row per [modus-layout](../modus-layout/SKILL.md). **Do not** use **`size="sm"`** or **`size="md"`** for card titles—those steps read too small next to KPI values and chart bodies; **`lg`** matches the **h4 → `--text-lg`** band in [modus-core](../modus-core/SKILL.md).
- **Navbar (`modus-wc-navbar`) slot content** (`start`, `center`, `end`): default **`ModusWcTypography`** to **`size="md"`** for inline titles, breadcrumbs, and labels—navbar chrome is not a card title row; keep **`xs`** for **card** title bars only. On **narrow viewports**, **`slot="center"`** typography clusters should usually **stay hidden with the slot wrapper** per [modus-layout](../modus-layout/SKILL.md) shell navbar guidance—put the primary **page title** in **`main`** as a semantic **`h1`** instead of duplicating it only in **`center`**.
- **Card subtitle / secondary line:** `hierarchy="p"`, `size="sm"`, optional `customClass` for spacing.
- **KPI / metric value (inside `modus-wc-card`):** The **primary number or summary statistic** in a metric tile (homogeneous KPI band, stat card, nested child card under “Key metrics”) — **not** the card **title** — belongs on **`modus-wc-typography`** with **`size="3xl"`** (required default for this pattern). Use **`hierarchy="p"`** so the value stays **data** in the outline (reserve **`h2`–`h4`** for real section or card titles). Set **`weight`** to **`semibold`** or **`bold`** for dense dashboards, or **`light`** when matching analytics-style templates; confirm allowed **`weight`** values with **MCP** for your version. Add **`customClass="tabular-nums"`** (and **`!m-0`** when the value sits in a flex row) so figures align across tiles. Put the **metric label** on **`slot="title"`** or a separate line: **`hierarchy="h4"`** with **`size="lg"`** and **`weight="semibold"`** (same as **Card title** above)—not **`sm`** / **`md`**. **Do not** size KPI values with Tailwind **`text-3xl`** or arbitrary **`font-size`** on raw elements when **`ModusWcTypography`** should own the scale; **`size="3xl"`** on the component is the source of truth (avoid redundant **`!text-3xl`** on **`customClass`** unless overriding a documented conflict). **Do not** use **`size="3xl"`** for ordinary card titles or body paragraphs. KPI band layout: [modus-layout](../modus-layout/SKILL.md) → **Homogeneous card rows**.

```tsx
<ModusWcCard bordered={true} padding="compact">
  <ModusWcTypography
    slot="title"
    hierarchy="h4"
    size="lg"
    weight="semibold"
    label="Active users"
  />
  <ModusWcTypography
    hierarchy="p"
    size="3xl"
    weight="semibold"
    label={value}
    customClass="tabular-nums !m-0"
  />
  <ModusWcTypography
    hierarchy="p"
    size="xs"
    customClass="text-[var(--modus-wc-color-base-content-low-contrast)] !m-0"
    label={deltaLabel}
  />
</ModusWcCard>
```

- **Body copy (paragraphs):** `hierarchy="p"`, default **`size="md"`** for primary narrative and form-adjacent copy. Use **`size="sm"`** only when density or layout calls for it (e.g. helper text, compact list rows, captions)—do not treat **`sm`** as the default for normal paragraphs.
- **Muted / secondary meaning:** `customClass` with **`var(--modus-wc-color-base-content-low-contrast)`** (or utility classes that resolve to Modus tokens), not ad-hoc gray hex.
- **Page / section titles (`h1`–`h6`):** Always set **`hierarchy`** to the correct level and **`weight`** as needed (e.g. **`semibold`**). In many builds the typography component’s **default `size` is `md` for every heading level**, so **visual** scale can look flat next to body copy (`p`, **`md`**). When that happens, set **`size`** to a **stepped Modus scale** (confirm steps with **MCP** for your version)—for example page hero **`h1`** in the **`2xl`–`4xl`** band, primary section **`h2`** in **`xl`–`2xl`**, subsection **`h3`** in **`lg`–`xl`**—while keeping the **semantic** level correct. Do not pick a smaller **`hierarchy`** just to get a smaller font.

## Do / don’t

- **Do** load **Open Sans** (or equivalent) at app level as in [modus-core](../modus-core/SKILL.md).
- **Do** use **Modus CSS variables** for text color so light/dark and theme changes stay correct.
- **Don’t** replace primary UI typography with raw **`<h1>`–`<h6>` / `<p>`** plus ad-hoc **Tailwind `text-*` / arbitrary font-size** when **`modus-wc-typography`** should own the scale — including **KPI numbers in cards** (use **`size="3xl"`** on the typography component, not utility font-size classes).
- **Don’t** use **static hex** for body or heading color in chrome areas—use tokens.
- **Don’t** treat legacy **global heading CSS** (e.g. plain `.css` files from older Modus bundles) as the single source of truth for **web components**—rendered output is defined by the component and theme.

## Specs vs. global CSS

Design typography specs (line height, letter spacing, display sizes) may **differ** from older global stylesheets. For **Modus Web Components** apps, treat **`modus-wc-typography`** plus **theme tokens** and **installed package behavior** as authoritative; resolve discrepancies with **MCP** or component docs, not unscoped overrides unless product requires them.

## Reference for humans

In **modus-blueprint**, the **Typography** foundation documents scales, principles, and examples (tabs such as **specs**, **sizes**, **weights**, **heights**, **principles**) at routes like **`/foundations/typography/specs`**. Use that for narrative guidance; use **MCP** for exact **`modus-wc-typography`** props and events on your version.
