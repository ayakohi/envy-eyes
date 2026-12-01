import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeLab, seats } from './helpers.mjs';
import { findTask } from '../lib/tasks.mjs';
import { startRun } from '../lib/runs.mjs';
import { status } from '../lib/status.mjs';
import { addFinding, countFindings } from '../lib/findings.mjs';

test('status names the lab’s tasks, runs and findings', () => {
  const lab = makeLab();
  const { dir } = startRun(lab, findTask(lab.tasks, 'p1'), seats.stdin);
  const runId = dir.split(/[\\/]/).pop();
  const text = status(lab);
  assert.match(text, /p1 {2}\(diagnose, paste\)/);
  assert.match(text, /w1 {2}\(build, workspace\)/);
  assert.match(text, new RegExp(`p1/${runId} {2}collected, [\\d.]+s, 1234 tokens`));
  assert.match(text, /GRADES\n {2}none yet/);
  assert.match(text, /FINDINGS: 0/);
});

test('findings are numbered, validated and appended', () => {
  const lab = makeLab();
  const id = addFinding(lab.findings, { title: 'Traced callers first', seen: 'p1-20261201', difference: 'B read checkout.js\nbefore cart.js' });
  assert.equal(id, 'F-001');
  assert.equal(addFinding(lab.findings, { title: 'x', status: 'Repeated', seen: 's', difference: 'd' }), 'F-002');
  assert.equal(countFindings(lab.findings), 2);
  const text = readFileSync(lab.findings, 'utf8');
  assert.match(text, /## F-001 · Traced callers first\n- status: Observed\n- seen in: p1-20261201\n- difference: B read checkout\.js before cart\.js\n- destination: undecided/);
  assert.throws(() => addFinding(lab.findings, { title: 'x', status: 'Proven', seen: 's', difference: 'd' }), /status must be/);
  assert.throws(() => addFinding(lab.findings, { title: 'x' }), /--seen, --difference/);
});
