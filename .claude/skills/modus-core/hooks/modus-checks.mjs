#!/usr/bin/env node
/**
 * Modus checks hook for Claude Code and Cursor: run the Modus check scripts so no model can skip them.
 *
 * - Session start (Claude Code SessionStart, Cursor sessionStart): in a Modus project, record the
 *   problems that already exist (the baseline).
 * - End of turn (Claude Code Stop, Cursor stop): run the checks again. If there are problems that
 *   weren't in the baseline, hand the agent the list to fix, once: Claude Code gets
 *   {"decision":"block"}, Cursor gets {"followup_message"}, which it sends as the next message.
 *   Pre-existing problems never block, and with no baseline (a session that started before this
 *   hook) it does nothing. A check whose output is incomplete (fewer problem lines than its summary
 *   count, a timeout or a crash) is retried once, then left out, so a cut-off list can't make
 *   old problems look new.
 *
 * Checks (from the modus-wc-side-navigation skill): icons, tokens, card actions, React host children.
 * Modus project = a package.json in the working folder or one level down that depends on
 * @trimble-oss/moduswebcomponents*, with a src/ folder. Never fails the session: any error exits 0.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// This file ships in <skills>/modus-core/hooks/; the check scripts are in the sibling side-nav skill.
const SCRIPTS = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'modus-wc-side-navigation', 'scripts')
const CHECKS = ['check-icons.mjs', 'check-tokens.mjs', 'check-card-actions.mjs', 'check-react-hosts.mjs']
const STATE_DIR = join(tmpdir(), 'claude-modus-checks-hook')

const readStdin = () => {
  try { return JSON.parse(readFileSync(0, 'utf8') || '{}') } catch { return {} }
}

const dependsOnModus = (dir) => {
  try {
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
    const deps = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies }
    return Object.keys(deps).some((n) => n.startsWith('@trimble-oss/moduswebcomponents'))
  } catch { return false }
}

const appDirs = (cwd) => {
  if (!cwd || !existsSync(cwd)) return []
  const dirs = [cwd]
  try {
    for (const e of readdirSync(cwd, { withFileTypes: true })) {
      if (e.isDirectory() && e.name !== 'node_modules' && !e.name.startsWith('.')) dirs.push(join(cwd, e.name))
    }
  } catch {}
  return dirs.filter((d) => dependsOnModus(d) && existsSync(join(d, 'src')))
}

/**
 * One check's problems, or null when its output can't be trusted (cut off, timed out, crashed).
 * Each check prints a summary "check-x: N ..." when it finds problems; fewer parsed lines than N
 * means output was lost, and a partial list would turn old problems into "new" ones later.
 */
const runCheck = (app, script) => {
  let out = ''
  try {
    execFileSync(process.execPath, [join(SCRIPTS, script), 'src'], { cwd: app, stdio: ['ignore', 'pipe', 'pipe'], timeout: 20000 })
    return [] // exit 0: nothing to report
  } catch (e) {
    if (e.signal || e.code) return null // killed by the timeout, or failed to start
    out = `${e.stdout ?? ''}${e.stderr ?? ''}`
  }
  // A check that can't find its package data (not installed yet) reports no code problems.
  if (/not found\. Install @trimble-oss\//.test(out)) return []
  const problems = []
  for (const line of out.split('\n')) {
    const m = line.match(/^\s*(\S+?\.(?:tsx?|jsx?|css|html)):(\d+)\s+(.+)$/)
    if (m) problems.push({ key: `${script}|${m[1]}|${m[3].trim()}`, text: `${m[1]}:${m[2]}  ${m[3].trim()}`, script })
  }
  const expected = Number(out.match(/^check-[\w-]+: (\d+) /m)?.[1])
  return expected && problems.length >= expected ? problems : null
}

/** Problems per check as "check|path|message" keys (line numbers dropped, so edits elsewhere don't shift them); unreliable checks are listed in `skipped`. */
const runChecks = (app) => {
  const problems = []
  const skipped = []
  for (const script of CHECKS) {
    if (!existsSync(join(SCRIPTS, script))) continue
    const found = runCheck(app, script) ?? runCheck(app, script) // one retry
    if (found) problems.push(...found)
    else skipped.push(script)
  }
  return { problems, skipped }
}

try {
  const input = readStdin()
  // Cursor sends conversation_id + workspace_roots and camelCase events; Claude Code sends session_id + cwd.
  const cursor = Array.isArray(input.workspace_roots) || 'conversation_id' in input
  const event = ({ SessionStart: 'start', sessionStart: 'start', Stop: 'stop', stop: 'stop' })[input.hook_event_name]
  if (!event) process.exit(0)
  const roots = cursor ? input.workspace_roots ?? [] : [input.cwd]
  const apps = [...new Set(roots.flatMap(appDirs))]

  const id = String((cursor ? input.conversation_id : input.session_id) ?? 'unknown').replace(/[^\w-]/g, '_')
  const baselineFile = join(STATE_DIR, `${id}.json`)

  const scriptsPresent = CHECKS.some((c) => existsSync(join(SCRIPTS, c)))
  // A check that couldn't be read is stored as a "<check>|skipped" key: its problems are then never called new.
  const snapshot = () => Object.fromEntries(apps.map((a) => {
    const { problems, skipped } = runChecks(a)
    return [a, [...problems.map((p) => p.key), ...skipped.map((s) => `${s}|skipped`)]]
  }))
  const save = (scripts, appsMap) => {
    mkdirSync(STATE_DIR, { recursive: true })
    writeFileSync(baselineFile, JSON.stringify({ scripts, apps: appsMap }))
  }

  if (event === 'start') {
    // Keep the first baseline; a compaction restart must not absorb this session's own problems.
    // Always write one, even with no Modus app yet: an app created later in the session (an empty
    // folder at start) then has no baseline entry, so all of its problems count as new.
    // Without the check scripts (setup not run yet), save an empty, script-less baseline instead:
    // the first Stop after setup records the real one rather than treating old problems as new.
    if (existsSync(baselineFile)) process.exit(0)
    save(scriptsPresent, scriptsPresent ? snapshot() : {})
    process.exit(0)
  }

  // Stop. Block at most once in a row: if Claude is already continuing because of this hook, let it stop.
  // No baseline file means the session started before this hook was installed: do nothing.
  // Cursor: loop_count > 0 means this hook already sent a follow-up; skip aborted or failed turns.
  const continuing = cursor ? (input.loop_count ?? 0) > 0 || (input.status && input.status !== 'completed') : input.stop_hook_active
  if (!apps.length || continuing || !existsSync(baselineFile) || !scriptsPresent) process.exit(0)
  const raw = JSON.parse(readFileSync(baselineFile, 'utf8'))
  // Older baseline files were a bare { app: keys } map, always taken with the scripts present.
  const recorded = raw && typeof raw === 'object' && 'apps' in raw ? raw : { scripts: true, apps: raw }
  if (!recorded.scripts) {
    // The scripts were installed during this session (one-step setup): record what exists now, don't block.
    save(true, snapshot())
    process.exit(0)
  }
  const baseline = recorded.apps
  const fresh = []
  for (const app of apps) {
    const known = new Map()
    for (const k of baseline[app] ?? []) known.set(k, (known.get(k) ?? 0) + 1)
    const { problems } = runChecks(app) // checks skipped now report nothing
    for (const p of problems) {
      if (known.has(`${p.script}|skipped`)) continue // no reliable baseline for this check
      const n = known.get(p.key) ?? 0
      if (n > 0) known.set(p.key, n - 1)
      else fresh.push({ app, ...p })
    }
  }
  if (!fresh.length) process.exit(0)

  const lines = fresh.slice(0, 25).map((p) => `- [${p.script.replace(/\.mjs$/, '')}] ${p.text}`)
  if (fresh.length > 25) lines.push(`- …and ${fresh.length - 25} more`)
  const text = [
    `Modus checks found ${fresh.length} new problem(s) in this session's code. Fix them before finishing:`,
    ...lines,
    `Recheck with: node ${SCRIPTS}/<check>.mjs src (from the app folder). If one is intentional, mark it as the check's message says.`,
  ].join('\n')
  process.stdout.write(JSON.stringify(cursor ? { followup_message: text } : { decision: 'block', reason: text }))
} catch {
  // Never fail the session because of this hook.
}
process.exit(0)
