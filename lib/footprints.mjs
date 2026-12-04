// Footprints: what a seat did, read from the harness's own transcript, never from asking the model.
// Source: a Claude Code sub-agent transcript (~/.claude/projects/<project>/<session>/subagents/agent-<id>.jsonl),
// schema pinned 2026-12-04: one JSON object per line; tool calls are `content` blocks of type "tool_use"
// (`id`, `name`, `input`) inside lines of type "assistant", each line carrying `timestamp`.
// Every other line type is ignored, including "api-request-blob", which repeats tool calls.
// A run folder gains:
//   transcript.jsonl  the transcript, copied untouched
//   footprints.md     one line per tool call: its name and the file, pattern or command it touched
//                     (no tool outputs, no model text, no file contents)

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const TARGET_CAP = 160; // each footprint's target is cut to this many characters
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The spellings one Windows or POSIX path can take in a transcript: native, forward slashes, and Git Bash (/c/...).
function spellings(p) {
  const fwd = p.split('\\').join('/');
  const out = new Set([p, fwd]);
  const m = fwd.match(/^([A-Za-z]):\/(.*)$/);
  if (m) out.add(`/${m[1].toLowerCase()}/${m[2]}`);
  return [...out].sort((a, b) => b.length - a.length);
}

// Rewrites each root to its label (eg. the run's workspace to "."), so no private path or run id reaches a grader.
export function tidy(text, roots) {
  let out = text;
  for (const [root, label] of roots) if (root) for (const v of spellings(root)) out = out.replace(new RegExp(escape(v), 'gi'), label);
  return out;
}

const oneLine = (s) => {
  const flat = String(s).replace(/\r?\n/g, ' ⏎ ').trim();
  return flat.length > TARGET_CAP ? `${flat.slice(0, TARGET_CAP - 1)}…` : flat;
};
const asPath = (s, roots) => tidy(String(s), roots).split('\\').join('/');

// The one thing a call touched, from known input fields only; prompts, contents and edits are never read.
function describe(input, roots) {
  const i = input && typeof input === 'object' ? input : {};
  const file = i.file_path ?? i.notebook_path;
  if (typeof i.command === 'string') return { target: oneLine(tidy(i.command, roots)), file: null };
  if (typeof i.pattern === 'string')
    return { target: oneLine(`${tidy(i.pattern, roots)}${typeof i.path === 'string' ? ` in ${asPath(i.path, roots)}` : ''}${typeof i.glob === 'string' ? ` (${i.glob})` : ''}`), file: null };
  if (typeof file === 'string') { const f = asPath(file, roots); return { target: oneLine(f), file: f }; }
  if (typeof i.path === 'string') return { target: oneLine(asPath(i.path, roots)), file: null };
  for (const k of ['url', 'query', 'skill']) if (typeof i[k] === 'string') return { target: oneLine(tidy(i[k], roots)), file: null };
  return { target: '', file: null };
}

// Parses a transcript into tool calls in timestamp order (file order on ties).
// Returns { calls: [{ n, name, target, file, time }], malformed, mapText }. A tool_use repeated with the same id counts once.
// mapText: the content of the first Write of MAP.md, in timestamp order (the map as first written, untouched), or null.
// roots: [[path, label], ...] rewritten in every target, eg. [[workspace, '.'], [home, '~']].
export function parseTranscript(text, { roots = [] } = {}) {
  let malformed = 0;
  const seen = new Set();
  const calls = [];
  for (const line of String(text).split(/\r?\n/)) {
    if (!line.trim()) continue;
    let o;
    try { o = JSON.parse(line); } catch { malformed++; continue; }
    if (!o || typeof o !== 'object' || Array.isArray(o)) { malformed++; continue; }
    if (o.type !== 'assistant') continue;
    const time = Date.parse(o.timestamp);
    const content = o.message && o.message.content;
    if (Number.isNaN(time) || !Array.isArray(content)) { malformed++; continue; }
    for (const block of content) {
      if (!block || block.type !== 'tool_use' || typeof block.name !== 'string') continue;
      if (block.id) { if (seen.has(block.id)) continue; seen.add(block.id); }
      const c = { name: block.name, ...describe(block.input, roots), time, order: calls.length };
      if (writesMap(c) && typeof block.input.content === 'string') c.mapText = block.input.content;
      calls.push(c);
    }
  }
  calls.sort((a, b) => a.time - b.time || a.order - b.order);
  const firstMap = calls.find((c) => 'mapText' in c);
  return { calls: calls.map(({ order, mapText, ...c }, k) => ({ n: k + 1, ...c })), malformed, mapText: firstMap ? firstMap.mapText : null };
}

const writesMap = (c) => Boolean(c && c.name === 'Write' && /(^|[\\/])MAP\.md$/i.test(c.file || ''));

// Calls that open no file's contents: loading a skill (the lab's kit), reading BRIEF.md (receiving the task, as every
// workspace hand-over says to), Glob, and a shell command whose every part lists names only (ls, find without -exec, ...).
// A cut-off command (ending in …) or one that writes or substitutes output counts as opening.
const readsBrief = (c) => c.name === 'Read' && /(^|[\\/])BRIEF\.md$/i.test(c.file || '');
const LISTS_NAMES = /^(ls|dir|tree|find|pwd|cd|Get-ChildItem|gci|Get-Location)(\s|$)/i;
function listsNamesOnly(c) {
  if (!['Bash', 'PowerShell'].includes(c.name) || !c.target || c.target.endsWith('…')) return false;
  const cmd = c.target.replace(/\s2>\s*(\/dev\/null|\$null)/g, '');
  if (/\s-(exec|execdir|ok|okdir|delete|fprint0?|fprintf|fls)\b|>|`|\$\(/.test(cmd)) return false;
  return cmd.split(/\s*(?:\|\||&&|\||;|⏎)\s*/).filter(Boolean).every((part) => LISTS_NAMES.test(part));
}
const opensNothing = (c) => c.name === 'Skill' || c.name === 'Glob' || readsBrief(c) || listsNamesOnly(c);
const firstAction = (calls) => calls.find((c) => !opensNothing(c));

// The map-first gate: true only when MAP.md is written before any call that opens a file or searches its contents.
export function mapFirst(calls) {
  return writesMap(firstAction(calls));
}

export function renderFootprints({ calls, malformed }) {
  const first = firstAction(calls);
  const gate = mapFirst(calls) ? 'yes (MAP.md was written before any file was opened)'
    : first ? `no (the first call that opens a file is ${first.name}${first.target ? ` ${first.target}` : ''})` : 'no (MAP.md was never written)';
  return ['# Footprints', '',
    "Tool calls read from the harness's own transcript (transcript.jsonl), in timestamp order. Tool outputs and model text are left out.",
    `Malformed lines skipped: ${malformed}`,
    `Map first: ${gate}`, '',
    ...(calls.length ? calls.map((c) => `${c.n}. ${c.name}${c.target ? ` ${c.target}` : ''}`) : ['(no tool calls)']), ''].join('\n');
}

// The paths a run folder's text is tidied against before a grader sees it: its workspace, the folder itself, the home folder.
export const runRoots = (dir) => [[join(dir, 'workspace'), '.'], [dir, '(run folder)'], [homedir(), '~']];

// Builds footprints.md from a run folder's transcript.jsonl, or returns null without a transcript.
// Returns { fields, calls, mapText }: fields are what run.json keeps; calls and mapText feed the map check (lib/maps.mjs).
export function saveFootprints(dir) {
  const file = join(dir, 'transcript.jsonl');
  if (!existsSync(file)) return null;
  const parsed = parseTranscript(readFileSync(file, 'utf8'), { roots: runRoots(dir) });
  writeFileSync(join(dir, 'footprints.md'), renderFootprints(parsed));
  return { fields: { map_first: mapFirst(parsed.calls), footprints: { calls: parsed.calls.length, malformed: parsed.malformed } },
    calls: parsed.calls, mapText: parsed.mapText };
}
