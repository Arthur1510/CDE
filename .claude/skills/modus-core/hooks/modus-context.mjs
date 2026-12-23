#!/usr/bin/env node
/**
 * Modus context hook for Claude Code and Cursor: when the session is Modus work, tell the agent once
 * to load the modus-core skill (and which skill to load per piece), so it happens even if the agent
 * wouldn't load the skill on its own.
 *
 * Claude Code events: SessionStart, UserPromptSubmit  → hookSpecificOutput.additionalContext
 * Cursor events:      sessionStart, postToolUse       → additional_context
 * (Cursor's beforeSubmitPrompt can't add context, so postToolUse catches a project that becomes
 * Modus during the session, such as a new app right after `npm install`.)
 *
 * Modus work = a package.json in a workspace folder (or one level down) depends on
 * @trimble-oss/moduswebcomponents*, or (Claude Code prompt) the prompt mentions "modus".
 * Prints nothing, and exits 0, in every other case, so it never blocks or slows a session.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// This file ships in <skills>/modus-core/hooks/, so the skill is one folder up (works for any install folder).
const SKILL = join(dirname(fileURLToPath(import.meta.url)), '..', 'SKILL.md')
const STATE_DIR = join(tmpdir(), 'claude-modus-context-hook')

const readStdin = () => {
  try { return JSON.parse(readFileSync(0, 'utf8') || '{}') } catch { return {} }
}

const dependsOnModus = (dir) => {
  const p = join(dir, 'package.json')
  if (!existsSync(p)) return false
  try {
    const pkg = JSON.parse(readFileSync(p, 'utf8'))
    const deps = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies }
    return Object.keys(deps).some((name) => name.startsWith('@trimble-oss/moduswebcomponents'))
  } catch { return false }
}

const isModusProject = (cwd) => {
  if (!cwd || !existsSync(cwd)) return false
  if (dependsOnModus(cwd)) return true
  try {
    return readdirSync(cwd, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name !== 'node_modules' && !e.name.startsWith('.'))
      .some((e) => dependsOnModus(join(cwd, e.name)))
  } catch { return false }
}

const message = (cursor) => [
  'This is Modus Web Components work. Before writing or changing any UI:',
  cursor
    ? '1. Read the `modus-core` skill (' + SKILL + ').'
    : '1. Load the `modus-core` skill (Skill tool). If skills are unavailable, read ' + SKILL + '.',
  '2. Before building each piece, load its skill (required, not optional):',
  '   app shell, navbar, side nav -> modus-wc-side-navigation; any table -> modus-wc-table;',
  '   any form field, select, checkbox or switch -> modus-wc-form-inputs; any dialog -> modus-wc-modal;',
  '   tabs -> modus-wc-tabs; charts -> modus-wc-chart-colors; date or time -> modus-wc-date-time;',
  '   dropdown menu -> modus-wc-dropdown-menu; toast -> modus-wc-toast; tooltip -> modus-wc-tooltip;',
  '   breadcrumbs -> modus-wc-breadcrumbs (routing from onBreadcrumbClick alone reloads the page);',
  '   user-facing text -> modus-writing; page or card layout -> modus-layout; before calling it done -> modus-accessibility',
  '   and modus-production-quality.',
  'Until the skill is loaded: use only @trimble-oss/moduswebcomponents(-react|-angular|-vue), never the',
  'deprecated @trimble-oss/modus-web-components; no shadcn, Radix or MUI; no raw button, input, select or',
  'table where Modus has a component; read input values from e.detail.target.value or .checked;',
  'card-level buttons go in the card\'s slot="actions" (its bottom action row), never loose in the body;',
  'icons use version="2.0" with 2.0 names.',
].join('\n')

try {
  const input = readStdin()
  const event = input.hook_event_name
  // Cursor sends conversation_id + workspace_roots; Claude Code sends session_id + cwd.
  const cursor = Array.isArray(input.workspace_roots) || 'conversation_id' in input
  const roots = cursor ? input.workspace_roots ?? [] : [input.cwd]
  const sessionId = cursor ? input.conversation_id : input.session_id
  const known = cursor
    ? event === 'sessionStart' || event === 'postToolUse'
    : event === 'SessionStart' || event === 'UserPromptSubmit'
  if (!known) process.exit(0)

  const triggered =
    roots.some(isModusProject) ||
    (event === 'UserPromptSubmit' && /\bmodus\b/i.test(input.prompt ?? ''))
  if (!triggered || !existsSync(SKILL)) process.exit(0)

  // Once per session; again after a Claude Code compaction, which drops earlier context.
  const marker = join(STATE_DIR, String(sessionId ?? 'unknown').replace(/[^\w-]/g, '_'))
  const afterCompact = event === 'SessionStart' && input.source === 'compact'
  if (existsSync(marker) && !afterCompact) process.exit(0)

  mkdirSync(STATE_DIR, { recursive: true })
  writeFileSync(marker, new Date().toISOString())

  // Keep this short: Claude Code moves hook context over ~10 KB to a file and shows only a preview.
  // So point at the skill instead of pasting it, and carry the few rules that matter before it loads.
  process.stdout.write(JSON.stringify(
    cursor
      ? { additional_context: message(true) }
      : { hookSpecificOutput: { hookEventName: event, additionalContext: message(false) } },
  ))
} catch {
  // Never fail the session because of this hook.
}
process.exit(0)
