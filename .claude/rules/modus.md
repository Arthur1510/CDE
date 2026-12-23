<!-- Claude Code: save as `.claude/rules/modus.md` or merge sections into CLAUDE.md. -->
# Modus (Trimble design system)

Applies when the project depends on `@trimble-oss/moduswebcomponents` (or its `-react`, `-angular` or `-vue` wrapper), or the user asks for Modus UI. Otherwise ignore this file.

1. **Read the `modus-core` skill before writing or changing any UI** ([.claude/skills/modus-core/SKILL.md](../skills/modus-core/SKILL.md)). It holds the setup, component defaults, valid icons and tokens, and the "done" checks. Then load the matching component skill (for example `modus-wc-table`, `modus-wc-modal`, `modus-wc-side-navigation`) before building that piece.
2. **If the skill isn't installed**, read it from https://modus.trimble.com/raw/modus-claude/skills/modus-core/SKILL.md (fallback: https://raw.githubusercontent.com/trimble-oss/modus-blueprint/main/public/modus-ai-setup/claude/skills/modus-core/SKILL.md), and fetch each skill it names from the same folder. Then tell the user to run the one-step setup at https://modus.trimble.com/modus-ai. Don't install, move or delete files yourself.
3. **If no skill can be loaded, follow at least these:**
   - Only `@trimble-oss/moduswebcomponents` and its framework wrapper, at the same exact version. Never `@trimble-oss/modus-web-components` (Modus 1.0), and never shadcn, Radix, MUI or Chakra.
   - Global CSS in this order: `modus-wc-styles.css`, `modus-icons-regular.css`, `modus-icons.css` (all from `@trimble-oss/moduswebcomponents`), then Tailwind. Icons use Modus Icons 2.0: `version="2.0"` and 2.0 names (`trash`, `magnifying-glass`).
   - Modus components instead of raw `button`, `input`, `select`, `table` or dialogs. Read values from `e.detail.target.value` or `.checked`; buttons use `onButtonClick`.
   - Card-level buttons go in the card's `slot="actions"`; filters go in the card body.
   - Sentence case everywhere; button labels are two words at most.
