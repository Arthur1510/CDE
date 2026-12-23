---
paths:
  - "**/*.{tsx,ts,vue,jsx,js,html,md,mdx}"
---
<!-- Claude Code: save as `.claude/rules/modus-writing.md` or merge sections into CLAUDE.md. -->
# Modus — writing (short rule)

For all user-facing text in Trimble products, with or without Modus components. The full guide (voice table, tone by context, the style guide from abbreviations to semicolons, and microcopy examples) is the [modus-writing skill](../skills/modus-writing/SKILL.md): read it when writing or reviewing more than a few labels.

- **Sentence case everywhere:** headings, page titles, navigation and menu items, buttons, form labels, badges and messages. Capitalize only the first word and proper nouns or acronyms (Modus, Trimble ID, GitHub, AI, JSON). Never title case: **Save changes**, not **Save Changes**.
- **Clear, concise, useful, consistent.** Plain words, no jargon, the same term for the same thing everywhere.
- **Voice:** user first, then Trimble. Empathetic, confident, never boastful or condescending.
- **Tone by context:** informational is direct; success is encouraging; warnings are cautious, not alarming; errors say what happened and how to fix it ("We couldn't save your changes. Check your connection and try again."), never codes alone.
- **Product copy:** active voice, present tense, benefits over features, no marketing language.
- **Button and action labels: two words at most**, a verb plus a noun that names the outcome: **Add task**, **Delete project**, **Export report**. One word is fine for common actions (**Save**, **Cancel**, **Delete**), and a product name counts as one word (**Browse Modus AI**). Never longer: "Save changes to this project" becomes **Save changes**, and the detail goes in the dialog text or helper text. This covers buttons, menu items and links styled as actions. An icon-only button's `aria-label` is not visible, so it names the action and its object (**Edit Harbor offices**).
- Use **and**, not **&**, in sentences; **&** only where space is tight (titles, navigation, tables).
- **Punctuation:** Oxford comma; no spaces around em dashes; en dash for ranges (2020–2023); ellipsis only for ongoing work ("Loading…") or a menu item that opens a dialog.
