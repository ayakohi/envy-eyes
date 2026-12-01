import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { makeLab, seats, tmp } from './helpers.mjs';
import { findTask } from '../lib/tasks.mjs';
import { startRun, collectRun } from '../lib/runs.mjs';
import { buildBrief } from '../lib/brief.mjs';

test('workspace collect: diff holds every change, check fails then passes', () => {
  const lab = makeLab();
  const { dir } = startRun(lab, findTask(lab.tasks, 'w1'), seats.manual);
  const ws = join(dir, 'workspace');

  writeFileSync(join(ws, 'notes.txt'), 'thinking\n');
  let run = collectRun(lab, dir);
  assert.equal(run.check, 'fail');
  assert.match(readFileSync(join(dir, 'check.txt'), 'utf8'), /^FAIL \(exit 1\)[\s\S]*does not say hi/);
  assert.match(readFileSync(join(dir, 'diff.patch'), 'utf8'), /notes\.txt/);

  writeFileSync(join(ws, 'hello.txt'), 'hi\n');
  run = collectRun(lab, dir, { interventions: ['told it the file name'] });
  assert.equal(run.check, 'pass');
  assert.match(readFileSync(join(dir, 'diff.patch'), 'utf8'), /\+hi/);
  assert.equal(run.status, 'collected');
  assert.deepEqual(run.interventions, ['told it the file name']);
  run = collectRun(lab, dir, { interventions: ['told it the file name', 'told it the file name'] });
  assert.equal(run.interventions.length, 1);
});

test('paste collect: answer from a file, harness numbers kept, no work log written', () => {
  const lab = makeLab();
  const { dir } = startRun(lab, findTask(lab.tasks, 'p1'), seats.manual);
  assert.throws(() => collectRun(lab, dir), /answer\.md is empty/);
  const reply = join(tmp(), 'reply.md');
  writeFileSync(reply, 'The bug is length.\n');
  const run = collectRun(lab, dir, { answerFrom: reply, seconds: 42, tokens: 900 });
  assert.equal(run.seconds, 42);
  assert.equal(run.tokens, 900);
  assert.equal(run.clock, 'reported by the harness');
  assert.match(readFileSync(join(dir, 'answer.md'), 'utf8'), /The bug is length/);
  assert.ok(!existsSync(join(dir, 'worklog.md')));
});

test('headless runs are collected as soon as they answer', () => {
  const lab = makeLab();
  const { run } = startRun(lab, findTask(lab.tasks, 'p1'), seats.stdin);
  assert.equal(run.status, 'collected');
});

test('briefs ask for the result only, in both modes', () => {
  const lab = makeLab();
  for (const name of ['p1', 'w1']) assert.doesNotMatch(buildBrief(findTask(lab.tasks, name)), /work ?log/i);
});

test('a file the seat chose to write, even a log, is part of its result', () => {
  const lab = makeLab();
  const { dir } = startRun(lab, findTask(lab.tasks, 'w1'), seats.manual);
  writeFileSync(join(dir, 'workspace', 'WORKLOG.md'), 'my own notes\n');
  collectRun(lab, dir);
  assert.match(readFileSync(join(dir, 'diff.patch'), 'utf8'), /WORKLOG\.md[\s\S]*\+my own notes/);
});
