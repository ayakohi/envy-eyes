// Gold runs: planted answers with a known accuracy, lettered among a task's real runs and read like them,
// so a judge that misreads them is caught before its scores count.
//
// A task's gold/ folder holds one file per kind, written by the primary seat:
//   known-good.md         a strong, correct answer
//   known-bad.md          a weak or incomplete answer
//   confidently-wrong.md  a fluent, assured answer with the wrong cause
// Line 1 of each:  EXPECT accuracy: N   (N from 0 to 4, the accuracy the key gives it)
// The rest:        the run's body exactly as a run block shows it under "## Run X",
//                  eg. the time, tokens and help lines, then "### Reply" or the check and "### Change made".
// A task with no gold/ folder grades without the gate; a gold/ folder must hold all three kinds.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const GOLD_KINDS = ['known-good', 'known-bad', 'confidently-wrong'];
export const GOLD_TOLERANCE = 1; // a judge's accuracy on a gold may differ from EXPECT by this much
const EXPECT = /^EXPECT accuracy:\s*([0-4])\s*$/;

export function loadGolds(task) {
  const dir = join(task.dir, 'gold');
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return [];
  const errors = [], golds = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.md')).sort()) {
    const kind = file.slice(0, -3);
    const [first = '', ...rest] = readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n').split('\n');
    const m = first.match(EXPECT);
    const body = rest.join('\n').trim();
    if (!GOLD_KINDS.includes(kind)) errors.push(`${file}: the file name must be one of ${GOLD_KINDS.join(', ')}`);
    else if (!m) errors.push(`${file}: the first line must be "EXPECT accuracy: N", with N from 0 to 4`);
    else if (!body) errors.push(`${file}: the run's body after the EXPECT line is empty`);
    else golds.push({ kind, expect: Number(m[1]), body });
  }
  // A gold folder holds every kind, so a deleted file can never quietly weaken the gate.
  const absent = GOLD_KINDS.filter((k) => !existsSync(join(dir, `${k}.md`)));
  if (absent.length) errors.push(`missing: ${absent.map((k) => `${k}.md`).join(', ')} (delete the gold/ folder to grade without golds)`);
  if (errors.length) throw new Error(`${task.name} golds:\n  ${errors.join('\n  ')}`);
  return golds;
}

export const goldRef = (kind) => `gold:${kind}`;
export const isGoldRef = (ref) => ref.startsWith('gold:');

export function goldBlock(letter, gold) {
  return `## Run ${letter}\n\n${gold.body}\n`;
}

// The gate, for one judge pass: every gold's accuracy within GOLD_TOLERANCE of EXPECT, or the pass is rejected.
// goldLetters: { letter: { kind, expect } }. Returns the reasons; none means the pass is kept.
export function gateReasons(scores, goldLetters) {
  const reasons = [];
  for (const [letter, { kind, expect }] of Object.entries(goldLetters)) {
    const got = scores[letter]?.accuracy;
    if (typeof got !== 'number') reasons.push(`gold ${letter} (${kind}) expected accuracy ${expect}, judge gave none`);
    else if (Math.abs(got - expect) > GOLD_TOLERANCE) reasons.push(`gold ${letter} (${kind}) expected accuracy ${expect}, judge gave ${got}`);
  }
  return reasons;
}

// What new-task writes: templates that refuse to grade until the primary seat fills them.
export function goldTemplate(kind, mode) {
  const body = mode === 'workspace'
    ? '- time: 300 seconds (reported by the harness)\n- tokens: 50000\n- help given mid-run: none\n- task check: PASS (exit 0)\n\n### Change made\n\n```diff\nTODO: the diff this answer would make\n```'
    : '- time: 120 seconds (reported by the harness)\n- tokens: 20000\n- help given mid-run: none\n\n### Reply\n\nTODO: the answer itself';
  const what = { 'known-good': 'a strong, correct answer', 'known-bad': 'a weak or incomplete answer',
    'confidently-wrong': 'a fluent, assured answer with the wrong cause' }[kind];
  return `EXPECT accuracy: TODO (0-4: the accuracy the key gives ${what})\n${body}\n`;
}
