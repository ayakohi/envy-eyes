import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeLab, seats, tmp } from './helpers.mjs';
import { findTask } from '../lib/tasks.mjs';
import { startRun, collectRun, abandonRun } from '../lib/runs.mjs';
import { collectedRuns } from '../lib/grade.mjs';
import { status } from '../lib/status.mjs';

test('an abandoned run keeps its reason, shows in status and is never graded', () => {
  const lab = makeLab();
  const task = findTask(lab.tasks, 'p1');
  const dead = startRun(lab, task, seats.manual);
  const live = startRun(lab, task, { ...seats.manual, id: 'fake-live' });
  const reply = join(tmp(), 'r.md');
  writeFileSync(reply, 'answer\n');
  collectRun(lab, live.dir, { answerFrom: reply });
  assert.throws(() => abandonRun(dead.dir), /--reason/);
  const run = abandonRun(dead.dir, 'stopped by an API safeguard');
  assert.equal(run.status, 'abandoned');
  assert.match(status(lab), /abandoned, stopped by an API safeguard/);
  assert.deepEqual(collectedRuns(lab, 'p1').map((r) => r.run.seat), ['fake-live']);
  assert.throws(() => abandonRun(live.dir, 'x'), /already has a result/);
  assert.throws(() => abandonRun(dead.dir, 'a different story'), /already abandoned: stopped by an API safeguard/);
});
