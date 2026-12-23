# Modus hooks for Claude Code and Cursor

Two optional hooks, one script each, that work in both [Claude Code](https://code.claude.com/docs/en/hooks) and [Cursor](https://cursor.com/docs/agent/hooks). GitHub Copilot has no equivalent and ignores this folder.

- **`modus-context.mjs`**: in a Modus project (or, in Claude Code, when a prompt mentions Modus), tells the agent once per session to load the `modus-core` skill, which skill to load for each piece, and the key guardrails.
  - Claude Code: SessionStart and UserPromptSubmit.
  - Cursor: sessionStart, plus postToolUse to catch a project that becomes Modus during the session, such as a new app right after `npm install`.
- **`modus-checks.mjs`**: records the problems the Modus check scripts already find when a session starts. When the agent ends a turn, it reruns the checks and, if there are new problems, hands the agent the list once: Claude Code blocks the stop, and Cursor sends the list as the next message. Pre-existing problems never block.
  - Claude Code: SessionStart and Stop.
  - Cursor: sessionStart and stop.

Both need Node 18+ and find their files relative to their own folder, so keep `modus-core` and `modus-wc-side-navigation` installed side by side in the same skills folder.

## Install for Claude Code

Merge `settings.example.json` into `~/.claude/settings.json` (all projects) and keep any hooks already there. For a single project, merge it into `<repo>/.claude/settings.json` instead and change `$HOME/.claude` to `$CLAUDE_PROJECT_DIR/.claude` in each command.

## Install for Cursor

Merge `cursor-hooks.example.json` into `~/.cursor/hooks.json` (all projects; commands run from `~/.cursor/`, so the paths assume the skills are in `~/.cursor/skills/`). Keep any hooks already there. For a single project, merge it into `<repo>/.cursor/hooks.json` and prefix each path with `.cursor/` (project hooks run from the repository root). Teams can also distribute these hooks from the Cursor dashboard.
