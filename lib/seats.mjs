// Seats: one model, in one harness, in one role. Setup is recorded because it changes results.
//
// A headless seat has `command`, an argv array. Inside it:
//   {brief}  is replaced by the brief text; {brief-file} by the path to brief.md (otherwise the brief goes in on stdin)
//   {answer} is replaced by a file path the seat writes its answer to (otherwise stdout is the answer)

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const FAMILIES = ['anthropic', 'google', 'openai', 'xai'];
const ROLES = ['main', 'sub'];
const KINDS = ['headless', 'manual'];

function npmEntry(...parts) {
  return join(process.env.APPDATA || '', 'npm', 'node_modules', ...parts);
}

export function defaultSeats() {
  const grok = join(process.env.USERPROFILE || '', '.grok', 'bin', 'grok.exe');
  return [
    { id: 'claude-opus-cc-main', family: 'anthropic', model: 'claude-opus-5-5', harness: 'Claude Code desktop', role: 'main', kind: 'manual',
      setup: "Aya's CLAUDE.md, lazy-librarian and build-kit skills, Glass Lantern connected" },
    { id: 'claude-opus-cc-sub', family: 'anthropic', model: 'opus', harness: 'Claude Code Agent tool (general-purpose)', role: 'sub', kind: 'manual',
      setup: 'general-purpose agent with model opus; no house tools' },
    { id: 'claude-sonnet-cc-sub', family: 'anthropic', model: 'sonnet', harness: 'Claude Code Agent tool (worker)', role: 'sub', kind: 'manual',
      setup: 'worker agent file; no house tools' },
    { id: 'claude-haiku-cc-sub', family: 'anthropic', model: 'haiku', harness: 'Claude Code Agent tool (reader)', role: 'sub', kind: 'manual',
      setup: 'reader agent file, read-only; no house tools' },
    { id: 'gemini-antigravity-main', family: 'google', model: 'set before first run', harness: 'Antigravity', role: 'main', kind: 'manual',
      setup: 'record what instructions and house access it carried' },
    { id: 'codex-cli-sub', family: 'openai', model: 'codex default', harness: 'codex exec, read-only sandbox', role: 'sub', kind: 'headless',
      setup: '~/.codex/AGENTS.md reviewer briefing',
      command: ['node', npmEntry('@openai', 'codex', 'bin', 'codex.js'), 'exec', '-s', 'read-only', '--skip-git-repo-check', '--ephemeral', '-o', '{answer}', 'Do the task in the brief on stdin.'],
      tokens: 'tokens used\\s+([\\d,]+)' },
    { id: 'gemini-cli-sub', family: 'google', model: 'gemini-flash-lite-latest', harness: 'gemini -p, file/shell/web tools excluded', role: 'sub', kind: 'headless',
      setup: '~/.gemini/GEMINI.md reviewer briefing; free key',
      command: ['node', npmEntry('@google', 'gemini-cli', 'bundle', 'gemini.js'), '-p', 'Do the task in the brief above.'] },
    { id: 'grok-cli-sub', family: 'xai', model: 'grok-4.7', harness: 'grok -p, locked down', role: 'sub', kind: 'headless',
      setup: '~/.grok/AGENTS.md reviewer briefing; free sign-in',
      command: [grok, '-p', '{brief}', '--tools', 'ask_user_question', '--permission-mode', 'plan', '--no-memory', '--disable-web-search', '--no-subagents'] },
  ];
}

export function validateSeat(s) {
  const bad = [];
  if (!s || typeof s !== 'object') return ['seat is not an object'];
  if (typeof s.id !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(s.id)) bad.push('id must be lowercase letters, digits and dashes');
  if (!FAMILIES.includes(s.family)) bad.push(`family must be one of ${FAMILIES.join(', ')}`);
  if (!s.model) bad.push('model is missing');
  if (!ROLES.includes(s.role)) bad.push(`role must be ${ROLES.join(' or ')}`);
  if (!KINDS.includes(s.kind)) bad.push(`kind must be ${KINDS.join(' or ')}`);
  if (s.kind === 'headless' && (!Array.isArray(s.command) || !s.command.length || !s.command.every((a) => typeof a === 'string')))
    bad.push('a headless seat needs command as a non-empty array of strings');
  return bad.map((b) => `seat ${s.id || '?'}: ${b}`);
}

export function loadSeats(file) {
  const seats = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(seats)) throw new Error('seats.json must be an array');
  const errors = seats.flatMap(validateSeat);
  const ids = seats.map((s) => s.id);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dupes.length) errors.push(`duplicate seat ids: ${[...new Set(dupes)].join(', ')}`);
  if (errors.length) throw new Error(errors.join('\n'));
  return seats;
}

export function getSeat(seats, id) {
  const seat = seats.find((s) => s.id === id);
  if (!seat) throw new Error(`No seat "${id}". Seats: ${seats.map((s) => s.id).join(', ')}`);
  return seat;
}
