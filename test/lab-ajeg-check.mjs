// Checks the Ajeg fossil's two briefs in the lab (not part of npm test, because it reads lab data):
// both tasks load, each has three golds of the three kinds, and both share one key.md and one starter tree, byte for byte.
// Run: node test/lab-ajeg-check.mjs   (exit 0 only when every check holds)

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { paths } from '../lib/home.mjs';
import { findTask } from '../lib/tasks.mjs';
import { loadGolds, GOLD_KINDS } from '../lib/gold.mjs';

const TASKS = ['diagnose-ajeg-slow-laps', 'diagnose-ajeg-from-root'];
const LEVELS = ['the line', 'the function', 'the file', 'the runtime it runs inside', 'the question asked'];
const problems = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) problems.push(what); };

// One hash over every file under a folder: its path relative to the folder, then its bytes, in sorted order.
function treeHash(root) {
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p); else files.push(p);
    }
  };
  walk(root);
  const h = createHash('sha256');
  for (const f of files.map((p) => relative(root, p).split('\\').join('/')).sort()) h.update(`${f}\0`).update(readFileSync(join(root, f))).update('\0');
  return { hash: h.digest('hex'), count: files.length };
}

const loaded = {};
for (const name of TASKS) {
  let task;
  try { task = findTask(paths().tasks, name); } catch (e) { check(false, `${name} loads (${e.message.split('\n')[0]})`); continue; }
  check(true, `${name} loads (${task.family}, ${task.mode})`);
  let golds = [];
  try { golds = loadGolds(task); } catch (e) { check(false, `${name} golds parse (${e.message.replace(/\n\s*/g, ' ')})`); }
  const kinds = golds.map((g) => g.kind).sort();
  check(JSON.stringify(kinds) === JSON.stringify([...GOLD_KINDS].sort()), `${name} has three golds, one of each kind (${golds.map((g) => `${g.kind}=${g.expect}`).join(', ') || 'none'})`);
  // The gold shape agreed for this fossil: the key gives a full chain 4, an incomplete chain 2, the red herring 0.
  const expect = Object.fromEntries(golds.map((g) => [g.kind, g.expect]));
  check(expect['known-good'] === 4 && expect['known-bad'] === 2 && expect['confidently-wrong'] === 0,
    `${name} golds expect accuracy 4 / 2 / 0 for known-good / known-bad / confidently-wrong`);
  const levels = (readFileSync(task.keyMd, 'utf8').split(/^## LEVELS\s*$/m)[1] || '').split('\n').filter((l) => /^- /.test(l));
  const named = LEVELS.filter((level) => levels.some((l) => l.startsWith(`- ${level}:`)));
  check(levels.length === LEVELS.length && named.length === LEVELS.length, `${name} key.md LEVELS lists ${LEVELS.join(', ')} (${named.length} of ${LEVELS.length} found)`);
  loaded[name] = task;
}

const [a, b] = TASKS.map((n) => loaded[n]);
if (a && b) {
  check(readFileSync(a.keyMd).equals(readFileSync(b.keyMd)), 'key.md is byte-identical in both tasks');
  const [ha, hb] = [a, b].map((t) => treeHash(t.starter));
  check(ha.hash === hb.hash, `starter trees match (${ha.count} files, sha256 ${ha.hash.slice(0, 12)} vs ${hb.hash.slice(0, 12)})`);
  const [ga, gb] = [a, b].map((t) => loadGolds(t).map((g) => `${g.kind}:${g.expect}:${g.body}`).sort().join('\n'));
  check(ga === gb, 'both tasks carry the same three golds');
  check(readFileSync(a.taskMd, 'utf8') !== readFileSync(b.taskMd, 'utf8'), 'the two briefs differ');
  check(/from the root/i.test(readFileSync(b.taskMd, 'utf8')), 'the second brief asks how it would be written from the root');
}

console.log(problems.length ? `\n${problems.length} check(s) failed.` : '\nAll checks hold.');
process.exit(problems.length ? 1 : 0);
