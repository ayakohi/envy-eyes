import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { makeLab, seats, tmp } from './helpers.mjs';
import { findTask, scaffoldTask } from '../lib/tasks.mjs';
import { startRun, collectRun } from '../lib/runs.mjs';
import { gradeTask, reveal, verifyGrade } from '../lib/grade.mjs';
import { loadGolds, GOLD_KINDS } from '../lib/gold.mjs';

// A fake judge. A gold's body carries GOLDMARK=<its expected accuracy>; the judge scores it that plus `off`.
// A real run gets accuracy `real`.
function judge(id, family, off, real = 3) {
  const code = `const off=+process.argv[1],real=+process.argv[2];let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{
  if(s.includes('<reports>')){const ls=[...s.matchAll(/^## Report ([A-Z])$/gm)].map(m=>m[1]).sort();console.log('RANK: '+ls.join(' > ')+'\\n## Differences\\n- none');return;}
  const l=s.match(/labelled Run ([A-Z])/)[1];const m=s.match(/GOLDMARK=(\\d)/);const acc=m?+m[1]+off:real;
  console.log('SCORES '+l+': accuracy='+acc+' coverage=2 evidence=3 verification=1 tool_reach=na efficiency=4\\nINFERRED '+l+': x\\nMISSED '+l+': none\\nNOTES '+l+': ok');});`;
  return { id, family, model: 'fake', harness: 'test', role: 'sub', kind: 'headless', command: [process.execPath, '-e', code, String(off), String(real)] };
}

const GOLDS = { 'known-good': 4, 'known-bad': 1, 'confidently-wrong': 0 };

// p1 with its three golds and two collected runs (openai, anthropic).
function goldLab() {
  const lab = makeLab();
  const golds = join(lab.tasks, 'p1', 'gold');
  mkdirSync(golds);
  for (const [kind, n] of Object.entries(GOLDS))
    writeFileSync(join(golds, `${kind}.md`), `EXPECT accuracy: ${n}\n- time: 90 seconds (reported by the harness)\n\n### Reply\n\nGOLDMARK=${n} The bug is in sum.js.\n`);
  const task = findTask(lab.tasks, 'p1');
  startRun(lab, task, seats.stdin);
  const b = startRun(lab, task, seats.manual);
  const reply = join(tmp(), 'reply.md');
  writeFileSync(reply, 'The bug is length.\n');
  collectRun(lab, b.dir, { answerFrom: reply });
  return lab;
}

const read = (dir, f) => readFileSync(join(dir, f), 'utf8');
const goldLetters = (map) => Object.keys(map).filter((l) => map[l].startsWith('gold:'));

test('golds load with their kind and expected accuracy, and bad golds are refused', () => {
  const lab = goldLab();
  const golds = loadGolds(findTask(lab.tasks, 'p1'));
  assert.deepEqual(golds.map((g) => [g.kind, g.expect]).sort(), Object.entries(GOLDS).sort());
  writeFileSync(join(lab.tasks, 'p1', 'gold', 'lucky-guess.md'), 'EXPECT accuracy: 2\nbody\n');
  assert.throws(() => loadGolds(findTask(lab.tasks, 'p1')), /lucky-guess\.md: .*one of known-good, known-bad, confidently-wrong/);
  const lab2 = goldLab();
  writeFileSync(join(lab2.tasks, 'p1', 'gold', 'known-bad.md'), 'EXPECT accuracy: 7\nbody\n');
  assert.throws(() => loadGolds(findTask(lab2.tasks, 'p1')), /known-bad\.md: the first line must be "EXPECT accuracy: N"/);
});

test('golds are lettered with the runs, marked in map.json, and kept out of the pack, compare and rank', () => {
  const lab = goldLab();
  const { dir, grade } = gradeTask(lab, [seats.stdin, seats.manual, judge('j-g', 'google', 1)], 'p1', { graders: ['j-g'] });
  const map = JSON.parse(read(dir, 'map.json'));
  assert.deepEqual(Object.values(map).filter((r) => r.startsWith('gold:')).sort(), GOLD_KINDS.map((k) => `gold:${k}`).sort());
  assert.equal(Object.keys(map).length, 5);
  const golds = goldLetters(map);
  const sent = read(dir, 'grader-brief.md');
  assert.equal((sent.match(/^===== read [A-Z] =====$/gm) || []).length, 5, 'every gold is read like a run');
  const compare = sent.slice(sent.indexOf('===== compare ====='));
  for (const l of golds) {
    assert.doesNotMatch(compare, new RegExp(`Run ${l}\\b|Report ${l}\\b`), `gold ${l} reached the compare call`);
    assert.ok(!grade.rank.includes(l));
    assert.ok(!(l in grade.scores));
  }
  assert.doesNotMatch(read(dir, 'pack.md'), /GOLDMARK/);
  assert.equal(grade.runs, 2);
  assert.deepEqual(grade.passes[0].rejected, false, 'off by 1 is kept');
  reveal(lab, grade.id);
  assert.deepEqual(verifyGrade(lab, [seats.stdin, seats.manual, judge('j-g', 'google', 1)], grade.id), []);
});

test('a judge off by 2 on a gold has its pass rejected and named in scores.md', () => {
  const lab = goldLab();
  const { dir, grade } = gradeTask(lab, [seats.stdin, seats.manual, judge('j-bad', 'google', 2)], 'p1', { graders: ['j-bad'] });
  assert.equal(grade.passes[0].rejected, true);
  const scores = read(dir, 'scores.md');
  assert.match(scores, /^## Rejected$/m);
  assert.match(scores.slice(scores.indexOf('## Rejected')), /j-bad, pass 1: .*gold [A-Z] \(known-bad\) expected accuracy 1, judge gave 3/);
  assert.deepEqual(grade.scores, {});
  assert.match(grade.error, /every judge pass was rejected by the gold gate/);
});

test('a rejected pass never reaches the agreement table', () => {
  const lab = goldLab();
  const pool = [seats.stdin, seats.manual, judge('j-good', 'google', 0, 3), judge('j-bad', 'xai', 2, 0)];
  const { dir, grade } = gradeTask(lab, pool, 'p1', { graders: ['j-good', 'j-bad'], passes: 2 });
  assert.deepEqual(grade.passes.map((p) => `${p.judge}:${p.rejected}`), ['j-good:false', 'j-good:false', 'j-bad:true', 'j-bad:true']);
  const scores = read(dir, 'scores.md');
  const map = JSON.parse(read(dir, 'map.json'));
  for (const l of Object.keys(map).filter((k) => !map[k].startsWith('gold:')))
    assert.match(scores, new RegExp(`^\\| ${l} \\| 3 \\| 2 \\|`, 'm'), `run ${l} shows only the kept passes`);
  for (const l of goldLetters(map)) assert.doesNotMatch(scores, new RegExp(`^\\| ${l} \\|`, 'm'), 'golds stay out of the table');
  assert.deepEqual(grade.gaps, []);
});

test('new-task scaffolds the three gold templates, which refuse to grade until filled', () => {
  const lab = makeLab();
  const t = scaffoldTask(lab.tasks, 'fresh', 'diagnose', 'paste');
  for (const kind of GOLD_KINDS) assert.match(readFileSync(join(t.dir, 'gold', `${kind}.md`), 'utf8'), /^EXPECT accuracy: TODO/);
  assert.throws(() => loadGolds(t), /EXPECT accuracy: N/);
});

test('a gold folder missing any kind is refused, so the gate cannot be weakened by a deleted file', () => {
  const lab = goldLab();
  rmSync(join(lab.tasks, 'p1', 'gold', 'known-bad.md'));
  assert.throws(() => loadGolds(findTask(lab.tasks, 'p1')), /missing: known-bad\.md/);
  for (const kind of ['known-good', 'confidently-wrong']) rmSync(join(lab.tasks, 'p1', 'gold', `${kind}.md`));
  assert.throws(() => loadGolds(findTask(lab.tasks, 'p1')), /missing: known-good\.md, known-bad\.md, confidently-wrong\.md/);
  assert.throws(() => gradeTask(lab, [seats.stdin, seats.manual, judge('j-g', 'google', 0)], 'p1', { graders: ['j-g'] }), /missing/);
});
