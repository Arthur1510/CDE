---
name: "modus-wc-breadcrumbs"
description: "Wire modus-wc-breadcrumbs — IBreadcrumb[] (label, optional url), breadcrumbClick event with the IBreadcrumb in detail, size variants, integration with React Router / Next.js routing — without rolling a custom <nav> + <ol> tree of links."
---
<!-- Claude Code: save as `.claude/skills/modus-wc-breadcrumbs/SKILL.md` (see https://code.claude.com/docs/en/skills) or merge into CLAUDE.md. -->
# Modus Web Components — breadcrumbs (`modus-wc-breadcrumbs`)

Use this skill when adding **path navigation** above a page title — "Projects → Acme → Phase 1 → Tasks". Prefer **`modus-wc-breadcrumbs`** / **`ModusWcBreadcrumbs`** over a hand-rolled `<nav><ol><li><a>…</a></li></ol></nav>` or shadcn breadcrumbs. Prereqs: [modus-core](../modus-core/SKILL.md). Confirm the API with **`get_modus_component_data`** for **`modus-wc-breadcrumbs`** at your installed **`version`** (see [**modus-wc-mcp**](../modus-wc-mcp/SKILL.md)).

## API contract (Modus 2.x, confirm with MCP)

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `items` | `IBreadcrumb[]` | `[]` | Array of crumbs from root to current page. |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg'` | `'md'` | `sm` is the right default for page headers; reserve `md` for prominent surfaces. |
| `customClass` | `string` | `''` | |

```ts
interface IBreadcrumb {
  label: string;        // Visible text — keep short (one or two words per crumb)
  url?: string;         // Optional href; emitted in breadcrumbClick
}
```

**Event:** `breadcrumbClick` with `detail: IBreadcrumb` — the **whole crumb object** (not just the URL).

**Routing trap (verified in 1.22.2):** a crumb with a `url` renders as a real `<a href>`. Modus cancels the click only for unsafe URLs, then emits `breadcrumbClick`. So calling your router from `onBreadcrumbClick` navigates **and then the browser follows the link — a full page reload**. The event carries no modifier keys, and it also fires on Cmd/Ctrl-click. **In an SPA, don't route from `onBreadcrumbClick`.** Cancel plain left clicks in the capture phase on a wrapper and route there, as below. Cmd/Ctrl/middle-click still open a new tab.

## Pattern (React Router)

```tsx
import { useNavigate } from "react-router-dom";

/** Breadcrumbs that route in-app instead of reloading the page. */
function PageBreadcrumbs({ items }: { items: IBreadcrumb[] }) {
  const navigate = useNavigate();
  return (
    <div
      className="contents"
      onClickCapture={(e) => {
        const link = (e.target as Element).closest("a[href]");
        if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault(); // stop the full page load
        navigate(link.getAttribute("href")!);
      }}
    >
      <ModusWcBreadcrumbs aria-label="Page path" size="sm" items={items} />
    </div>
  );
}

<PageBreadcrumbs
  items={[
    { label: "Projects", url: "/projects" },
    { label: "Acme",     url: "/projects/acme" },
    { label: "Tasks" },                         // last crumb = current page, no url
  ]}
/>;
```

The **last crumb** represents the current page and has **no `url`**, so it renders as plain text.

Keep `url` on the other crumbs: it gives real links (new tab, copy link, announced as "link"). Without a `url`, Modus renders the crumb as a `<button>`; only then is `onBreadcrumbClick` the right place to act.

**Check it:** click a crumb with devtools open. A full reload clears the console and re-requests the document; in-app routing does neither.

## With Next.js App Router

Same wrapper, with `useRouter` from `next/navigation` and `router.push(link.getAttribute("href")!)` in place of `navigate(...)`, in a `"use client"` file.

Render this from a client boundary per [modus-wc-nextjs REFERENCE.md](../modus-wc-nextjs/REFERENCE.md).

## Building items from the route

For dynamic routes, derive `items` from your route state rather than hard-coding it:

```tsx
const items: IBreadcrumb[] = useMemo(() => {
  const segments = location.pathname.split("/").filter(Boolean);
  const acc: IBreadcrumb[] = [];
  let path = "";
  segments.forEach((seg, i) => {
    path += `/${seg}`;
    const isLast = i === segments.length - 1;
    acc.push({
      label: titleForSegment(seg, location, params),  // your label resolver
      url: isLast ? undefined : path,
    });
  });
  return acc;
}, [location, params]);
```

`titleForSegment` should return human-readable text — segments like `acme-corp` or `f7a3` should map to "Acme Corp" / the resource name from data, not the slug.

## Density and placement

- Default **`size="sm"`** in page headers and toolbar rows.
- Place the breadcrumbs **above the page title** (or in the navbar `start` slot for very dense apps), with **one or two words per crumb**. Long crumb labels wrap awkwardly and visually compete with the page title.
- For deep paths (5+ levels), consider truncating the middle (`Projects → … → Phase 1 → Tasks`) by replacing intermediate items with a single "…" crumb that opens a `modus-wc-dropdown-menu`. Modus does not auto-collapse; you implement the truncation in app code.

## Mobile / narrow viewports

The component does not auto-hide intermediate crumbs on narrow widths. Two options:

1. **Truncate** in app code: keep only the **last two** crumbs below `md` (`items.slice(-2)`).
2. **Hide entirely**: drop the breadcrumbs below `md` and rely on the page title + back button for context.

Pick one per surface; do not let breadcrumbs wrap onto two lines as a layout default.

## Accessibility

- Set **`aria-label="Page path"`** (or your localized equivalent) — screen readers announce the breadcrumbs as a navigation landmark.
- The component uses a `<nav>` with an ordered list internally — keep that. Do not wrap the host in another `<nav>` (duplicate landmark).
- The current page (last crumb) should be plain text, not a link — leave its `url` undefined. Modus respects that distinction; do not add `aria-current="page"` to a custom child element because the component owns the markup.

## Anti-patterns

- **Hand-rolled breadcrumbs** with `<a>` + arrow `<span>` separators — no theme awareness, no consistent spacing.
- **`url`** on every crumb including the last — the user clicks the page they're on and reloads it for no reason.
- **Routing from `onBreadcrumbClick` on crumbs with a `url`** — the router runs, then the anchor reloads the page. Use the capture wrapper above. (`e.preventDefault()` in `onBreadcrumbClick` doesn't help: it's a custom event, not the click.)
- **Rendering the page title as the last crumb only** — keep the page title as a separate `modus-wc-typography` heading; breadcrumbs are path, not title.
- **Long crumb labels** ("Projects in your organization") — keep two or three words; full names belong in the page title.
- **Wrapping breadcrumbs onto two lines** as the default — truncate or hide on narrow viewports.

## Related

- [modus-core](../modus-core/SKILL.md) — brevity, navbar slot integration.
- [modus-typography](../modus-typography/SKILL.md) — pairing breadcrumbs with the page title.
- [**modus-wc-dropdown-menu**](../modus-wc-dropdown-menu/SKILL.md) — overflow / collapsed-middle pattern for deep paths.
