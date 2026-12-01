import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { init } from '../lib/home.mjs';
import { loadSeats, validateSeat, getSeat } from '../lib/seats.mjs';
import { loadTask, scaffoldTask } from '../lib/tasks.mjs';

const tmp = () => mkdtempSync(join(tmpdir(), 'envy-'));

test('init writes default seats that validate, and keeps existing files', () => {
  const root = tmp();
  const first = init(root);
  assert.deepEqual(first.made.filter((m) => !m.startsWith('tasks/')).sort(), ['findings.md', 'kits.json', 'seats.json']);
  const seats = loadSeats(first.paths.seats);
  assert.ok(seats.length >= 5);
  assert.ok(seats.some((s) => s.kind === 'headless'));
  writeFileSync(first.paths.seats, JSON.stringify([seats[0]]));
  assert.deepEqual(init(root).made, []);
  assert.equal(loadSeats(first.paths.seats).length, 1);
});

test('bad seats are rejected with a reason', () => {
  assert.match(validateSeat({ id: 'x', family: 'meta', model: 'm', role: 'main', kind: 'manual' })[0], /family/);
  assert.match(validateSeat({ id: 'x', family: 'xai', model: 'm', role: 'sub', kind: 'headless' })[0], /command/);
  const f = join(tmp(), 'seats.json');
  const ok = { id: 'a', family: 'xai', model: 'm', role: 'sub', kind: 'manual' };
  writeFileSync(f, JSON.stringify([ok, ok]));
  assert.throws(() => loadSeats(f), /duplicate/);
  assert.throws(() => getSeat([ok], 'b'), /No seat "b"/);
});

test('scaffolded tasks load in both modes', () => {
  const root = tmp();
  const w = scaffoldTask(root, 'fix-it', 'diagnose', 'workspace');
  assert.equal(w.mode, 'workspace');
  const p = scaffoldTask(root, 'read-it', 'arbitrate', 'paste');
  assert.equal(p.mode, 'paste');
  assert.throws(() => scaffoldTask(root, 'fix-it', 'build', 'paste'), /already exists/);
  assert.throws(() => scaffoldTask(root, 'Bad Name', 'build', 'paste'), /task name/);
});

test('bad task manifests are rejected with every reason', () => {
  const dir = tmp();
  assert.throws(() => loadTask(dir), /task.json is missing/);
  writeFileSync(join(dir, 'task.json'), '{nope');
  assert.throws(() => loadTask(dir), /not valid JSON/);
  writeFileSync(join(dir, 'task.json'), JSON.stringify({ name: 'x', family: 'vibes', mode: 'workspace' }));
  const err = (() => { try { loadTask(dir); } catch (e) { return e.message; } })();
  for (const reason of ['family must', 'task.md is missing', 'key.md is missing', 'starter/', 'check.mjs']) assert.match(err, new RegExp(reason));
  mkdirSync(join(dir, 'p'));
  writeFileSync(join(dir, 'p', 'task.json'), JSON.stringify({ name: 'p', family: 'build', mode: 'paste' }));
  writeFileSync(join(dir, 'p', 'task.md'), 'x');
  writeFileSync(join(dir, 'p', 'key.md'), 'x');
  assert.throws(() => loadTask(join(dir, 'p')), /files\/ folder/);
});
