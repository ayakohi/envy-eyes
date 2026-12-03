import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeLab, seats, tmp } from './helpers.mjs';
import { findTask } from '../lib/tasks.mjs';
import { startRun, collectRun } from '../lib/runs.mjs';
import { gradeTask, chooseJudges, DIMENSIONS } from '../lib/grade.mjs';

// A fake judge that counts its calls in a file. Reads up to call LATE score accuracy=1 coverage=2,
// later reads score accuracy=3 coverage=3: a 2-point gap and a 1-point gap between passes.
// With mode "flaky", its first call fails.
function countingJudge(id, family, { late = 2, mode = '' } = {}) {
  const counter = join(tmp(), 'calls.txt');
  const code = `const fs=require('fs');const f=process.argv[1];const n=(fs.existsSync(f)?+fs.readFileSync(f,'utf8'):0)+1;fs.writeFileSync(f,String(n));
let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{
  if(process.argv[2]==='flaky'&&n===1)process.exit(1);
  if(process.argv[2]==='first-read-dies'&&n<=2)process.exit(1);
  if(s.includes('<reports>')){const ls=[...s.matchAll(/^## Report ([A-Z])$/gm)].map(m=>m[1]).sort();console.log('RANK: '+ls.join(' > ')+'\\n## Differences\\n- none');return;}
  const l=s.match(/labelled Run ([A-Z])/)[1];const late=n>${late};
  console.log('SCORES '+l+': accuracy='+(late?3:1)+' coverage='+(late?3:2)+' evidence=3 verification=1 tool_reach=na efficiency=4\\nINFERRED '+l+': x\\nMISSED '+l+': none\\nNOTES '+l+': ok');});`;
  return { id, family, model: 'fake', harness: 'test', role: 'sub', kind: 'headless', command: [process.execPath, '-e', code, counter, mode], counter };
}

// Two collected runs of p1: one openai (fake-stdin), one anthropic (fake-manual).
function twoRuns() {
  const lab = makeLab();
  const task = findTask(lab.tasks, 'p1');
  startRun(lab, task, seats.stdin);
  const b = startRun(lab, task, seats.manual);
  const reply = join(tmp(), 'reply.md');
  writeFileSync(reply, 'The bug is length.\n');
  collectRun(lab, b.dir, { answerFrom: reply });
  return lab;
}

const agreementRow = (scores, letter) => {
  const m = scores.match(new RegExp(`^\\| ${letter} \\| (.+) \\|$`, 'm'));
  assert.ok(m, `agreement row for ${letter}`);
  return Object.fromEntries(m[1].split(' | ').map((cell, i) => [DIMENSIONS[i], cell]));
};

test('--passes 2 with one judge makes exactly two read passes and an agreement table', () => {
  const lab = twoRuns();
  const judge = countingJudge('j-google', 'google');
  const { dir, grade } = gradeTask(lab, [seats.stdin, seats.manual, judge], 'p1', { graders: ['j-google'], passes: 2 });
  assert.equal(grade.passes.length, 2);
  for (const n of [1, 2]) assert.deepEqual(readdirSync(join(dir, 'reads', 'j-google', `pass-${n}`)).filter((f) => f.endsWith('.md')).sort(), ['A.md', 'B.md']);
  const sent = readFileSync(join(dir, 'grader-brief.md'), 'utf8');
  assert.equal((sent.match(/^===== read [A-Z] =====$/gm) || []).length, 4);
  assert.equal(readFileSync(judge.counter, 'utf8'), '5', 'four reads and one compare');
  assert.match(readFileSync(join(dir, 'scores.md'), 'utf8'), /^## Agreement$/m);
});

test('a gap over 1 point is flagged; a 1-point gap is not', () => {
  const lab = twoRuns();
  const { dir, grade } = gradeTask(lab, [seats.stdin, seats.manual, countingJudge('j-google', 'google')], 'p1', { graders: ['j-google'], passes: 2 });
  const scores = readFileSync(join(dir, 'scores.md'), 'utf8');
  for (const letter of ['A', 'B']) {
    const row = agreementRow(scores, letter);
    assert.equal(row.accuracy, '1–3 ⚠');
    assert.equal(row.coverage, '2–3');
    assert.equal(row.evidence, '3');
  }
  assert.deepEqual(grade.gaps.map((g) => `${g.letter}.${g.dimension}`).sort(), ['A.accuracy', 'B.accuracy']);
});

test('one judging family is labelled; two families are not', () => {
  const lab = twoRuns();
  const one = gradeTask(lab, [seats.stdin, seats.manual, countingJudge('j-google', 'google')], 'p1', { graders: ['j-google'], passes: 2 });
  assert.match(readFileSync(join(one.dir, 'scores.md'), 'utf8'), /one family/i);
  assert.equal(one.grade.oneFamily, true);
  const pool = [seats.stdin, seats.manual, countingJudge('j-google', 'google'), countingJudge('j-xai', 'xai')];
  const two = gradeTask(lab, pool, 'p1', {});
  assert.deepEqual(two.grade.judges.map((j) => j.id), ['j-google', 'j-xai']);
  assert.equal(two.grade.passes.length, 2);
  assert.doesNotMatch(readFileSync(join(two.dir, 'scores.md'), 'utf8'), /one family/i);
  assert.match(readFileSync(join(two.dir, 'scores.md'), 'utf8'), /^## Agreement$/m);
});

test('auto-pick takes up to two eligible families, one seat each', () => {
  const j = (id, family) => ({ id, family, model: 'm', harness: 'h', role: 'sub', kind: 'headless', command: ['x'] });
  const pool = [j('o1', 'openai'), j('g1', 'google'), j('g2', 'google'), j('x1', 'xai'), j('a1', 'anthropic')];
  assert.deepEqual(chooseJudges(pool, ['openai'], [], 'anthropic').map((s) => s.id), ['g1', 'x1']);
  assert.deepEqual(chooseJudges(pool, ['openai', 'xai'], [], 'anthropic').map((s) => s.id), ['g1']);
  assert.throws(() => chooseJudges(pool, ['openai'], ['a1'], 'anthropic'), /primary seat/);
  assert.throws(() => gradeTask(twoRuns(), pool, 'p1', { passes: 0 }), /--passes must be a whole number from 1 to 5/);
});

test('a judge that fails once, then answers, makes one pass, not two', () => {
  const lab = twoRuns();
  const judge = countingJudge('j-flaky', 'google', { late: 99, mode: 'flaky' });
  const { dir, grade } = gradeTask(lab, [seats.stdin, seats.manual, judge], 'p1', { graders: ['j-flaky'] });
  assert.equal(grade.passes.length, 1);
  assert.equal(grade.error, null);
  assert.equal(Object.keys(grade.passes[0].retried).length, 1, 'one call was retried');
  assert.deepEqual(readdirSync(join(dir, 'reads', 'j-flaky', 'pass-1')).filter((f) => f.endsWith('.md')).sort(), ['A.md', 'B.md']);
  assert.deepEqual(Object.keys(grade.scores).sort(), ['A', 'B']);
});

test('the lead pass is the first that read every run, not one with a failed read', () => {
  const lab = twoRuns();
  const judge = countingJudge('j-google', 'google', { late: 99, mode: 'first-read-dies' });
  const { grade } = gradeTask(lab, [seats.stdin, seats.manual, judge], 'p1', { graders: ['j-google'], passes: 2 });
  assert.equal(Object.keys(grade.passes[0].errors).length, 1, 'pass 1 lost one read, even after its retry');
  assert.deepEqual(grade.lead, { judge: 'j-google', pass: 2 });
  assert.deepEqual(Object.keys(grade.scores).sort(), ['A', 'B']);
  assert.equal(grade.passesPerJudge, 2);
});

test('at most two judges may be named', () => {
  const j = (id, family) => ({ id, family, model: 'm', harness: 'h', role: 'sub', kind: 'headless', command: ['x'] });
  const pool = [j('g1', 'google'), j('x1', 'xai'), j('o1', 'openai')];
  assert.throws(() => chooseJudges(pool, ['anthropic'], ['g1', 'x1', 'o1'], 'anthropic'), /at most two judges/);
});
