import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeLab, seats, tmp } from './helpers.mjs';
import { findTask } from '../lib/tasks.mjs';
import { startRun, collectRun, splitWorklog } from '../lib/runs.mjs';

test('workspace collect: diff holds the change, check fails then passes', () => {
  const lab = makeLab();
  const { dir } = startRun(lab, findTask(lab.tasks, 'w1'), seats.manual);
  const ws = join(dir, 'workspace');

  writeFileSync(join(ws, 'notes.txt'), 'thinking\n');
  let run = collectRun(lab, dir);
  assert.equal(run.check, 'fail');
  assert.match(readFileSync(join(dir, 'check.txt'), 'utf8'), /^FAIL \(exit 1\)[\s\S]*does not say hi/);
  assert.match(readFileSync(join(dir, 'diff.patch'), 'utf8'), /notes\.txt/);

  writeFileSync(join(ws, 'hello.txt'), 'hi\n');
  writeFileSync(join(ws, 'WORKLOG.md'), '## Work log\n- read hello.txt\n');
  run = collectRun(lab, dir, { interventions: ['told it the file name'] });
  assert.equal(run.check, 'pass');
  const diff = readFileSync(join(dir, 'diff.patch'), 'utf8');
  assert.match(diff, /\+hi/);
  assert.doesNotMatch(diff, /WORKLOG/);
  assert.match(readFileSync(join(dir, 'worklog.md'), 'utf8'), /read hello\.txt/);
  assert.equal(run.status, 'collected');
  assert.deepEqual(run.interventions, ['told it the file name']);
  run = collectRun(lab, dir, { interventions: ['told it the file name', 'told it the file name'] });
  assert.equal(run.interventions.length, 1);
});

test('paste collect: answer from a file, work log split out, harness numbers kept', () => {
  const lab = makeLab();
  const { dir } = startRun(lab, findTask(lab.tasks, 'p1'), seats.manual);
  assert.throws(() => collectRun(lab, dir), /answer\.md is empty/);
  const reply = join(tmp(), 'reply.md');
  writeFileSync(reply, 'The bug is length.\n\n## Work log\n- read sum.js\n- confidence: high\n');
  const run = collectRun(lab, dir, { answerFrom: reply, seconds: 42, tokens: 900 });
  assert.equal(run.seconds, 42);
  assert.equal(run.tokens, 900);
  assert.equal(run.clock, 'reported by the harness');
  assert.match(readFileSync(join(dir, 'answer.md'), 'utf8'), /The bug is length/);
  assert.match(readFileSync(join(dir, 'worklog.md'), 'utf8'), /^## Work log[\s\S]*confidence: high/);
});

test('headless runs are collected as soon as they answer', () => {
  const lab = makeLab();
  const { dir, run } = startRun(lab, findTask(lab.tasks, 'p1'), seats.stdin);
  assert.equal(run.status, 'collected');
  assert.equal(readFileSync(join(dir, 'worklog.md'), 'utf8'), '(no work log given)\n');
});

test('splitWorklog finds the heading in any case and level, or nothing', () => {
  assert.match(splitWorklog('x\n### WORK LOG\n- a'), /- a/);
  assert.equal(splitWorklog('no log here'), null);
  const cut = splitWorklog('## Work log\n- a\n### detail\n- b\n## Final answer\nX');
  assert.match(cut, /- b/);
  assert.doesNotMatch(cut, /Final answer/);
});
