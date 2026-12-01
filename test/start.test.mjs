import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, writeFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { makeLab, seats } from './helpers.mjs';
import { findTask } from '../lib/tasks.mjs';
import { startRun, readRun, git, commandLineBound, ARG_LIMIT } from '../lib/runs.mjs';

test('paste brief inlines files and never holds the key', () => {
  const lab = makeLab();
  const { dir } = startRun(lab, findTask(lab.tasks, 'p1'), seats.manual);
  const brief = readFileSync(join(dir, 'brief.md'), 'utf8');
  assert.match(brief, /### sum\.js/);
  assert.match(brief, /## How to answer/);
  assert.doesNotMatch(brief, /SECRET-KEY/);
});

test('headless seat on stdin: answer, timing and tokens are saved', () => {
  const lab = makeLab();
  const { dir, run } = startRun(lab, findTask(lab.tasks, 'p1'), seats.stdin);
  assert.equal(run.status, 'collected', run.error);
  const answer = readFileSync(join(dir, 'answer.md'), 'utf8');
  assert.match(answer, /ANSWER from stdin, \d{2,} chars, has key: false/);
  assert.equal(run.tokens, 1234);
  assert.equal(typeof run.seconds, 'number');
  assert.deepEqual(readRun(dir).status, 'collected');
});

test('headless seat with {brief} and {answer} placeholders', () => {
  const lab = makeLab();
  const { dir, run } = startRun(lab, findTask(lab.tasks, 'p1'), seats.argFile);
  assert.equal(run.status, 'collected', run.error);
  assert.match(readFileSync(join(dir, 'answer.md'), 'utf8'), /ANSWER via file; brief starts: # p1/);
});

test('a failing seat is recorded as failed, not thrown', () => {
  const lab = makeLab();
  const { run } = startRun(lab, findTask(lab.tasks, 'p1'), seats.broken);
  assert.equal(run.status, 'failed');
  assert.match(run.error, /code 3/);
});

test('workspace run copies the starter with a git baseline and a hand-over', () => {
  const lab = makeLab();
  const { dir, run, handOver } = startRun(lab, findTask(lab.tasks, 'w1'), seats.manual);
  const ws = join(dir, 'workspace');
  assert.equal(readFileSync(join(ws, 'hello.txt'), 'utf8'), 'bye\n');
  assert.ok(existsSync(join(ws, 'BRIEF.md')));
  assert.equal(git(ws, 'rev-parse', 'HEAD').trim(), run.baseline);
  assert.equal(git(ws, 'status', '--porcelain'), '');
  assert.match(handOver, /Test Harness/);
  assert.match(handOver, /collect w1\//);
});

test('headless seats refuse workspace tasks', () => {
  const lab = makeLab();
  assert.throws(() => startRun(lab, findTask(lab.tasks, 'w1'), seats.stdin), /paste tasks only/);
});

test('two runs of one seat in the same second get different folders', () => {
  const lab = makeLab();
  const t = findTask(lab.tasks, 'p1');
  const a = startRun(lab, t, seats.manual), b = startRun(lab, t, seats.manual);
  assert.notEqual(a.dir, b.dir);
});

test('a link inside files/ is refused, so the key cannot leak through it', (t) => {
  const lab = makeLab();
  const task = findTask(lab.tasks, 'p1');
  try { symlinkSync(task.keyMd, join(task.files, 'sneaky.md')); } catch { t.skip('cannot make links here'); return; }
  assert.throws(() => startRun(lab, task, seats.manual), /is a link/);
});

test('a brief too long for one argument fails with a clear reason; {brief-file} carries it', () => {
  const lab = makeLab();
  const task = findTask(lab.tasks, 'p1');
  writeFileSync(join(task.files, 'big.txt'), 'x'.repeat(40000));
  const { run } = startRun(lab, task, seats.argFile);
  assert.equal(run.status, 'failed');
  assert.match(run.error, /too long for Windows/);
  const viaFile = { ...seats.argFile, id: 'fake-file', command: [process.execPath, '-e',
    "const fs=require('fs');fs.writeFileSync(process.argv[2],'read '+fs.readFileSync(process.argv[1],'utf8').length)", '{brief-file}', '{answer}'] };
  const ok = startRun(lab, task, viaFile);
  assert.equal(ok.run.status, 'collected', ok.run.error);
  assert.match(readFileSync(join(ok.dir, 'answer.md'), 'utf8'), /read 4\d{4}/);
});

test('quotes count toward the command-line bound', () => {
  const quoted = '"'.repeat(16000);
  assert.ok(quoted.length < ARG_LIMIT);
  assert.ok(commandLineBound(['x', quoted]) > ARG_LIMIT);
});
