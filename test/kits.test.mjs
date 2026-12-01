import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { makeLab, seats, tmp } from './helpers.mjs';
import { findTask } from '../lib/tasks.mjs';
import { startRun, collectRun } from '../lib/runs.mjs';
import { resolveKit } from '../lib/kits.mjs';
import { gradeTask } from '../lib/grade.mjs';

function withKits(lab) {
  writeFileSync(join(lab.root, 'method.md'), '---\nname: m\n---\nTRACE-CALLERS-FIRST\n');
  writeFileSync(join(lab.root, 'kits.json'), JSON.stringify({ default: 'method', kits: { bare: null, method: 'method.md', gone: 'nope.md' } }));
  return lab;
}

test('init writes kits.json with lazy-librarian as the default', () => {
  const lab = makeLab();
  const k = JSON.parse(readFileSync(join(lab.root, 'kits.json'), 'utf8'));
  assert.equal(k.default, 'lazy-librarian');
  assert.equal(k.kits.bare, null);
});

test('a kit resolves from the lab root, whatever the working folder', (t) => {
  const lab = withKits(makeLab());
  const here = process.cwd();
  process.chdir(tmp());
  t.after(() => process.chdir(here));
  const kit = resolveKit(lab);
  assert.equal(kit.name, 'method');
  assert.equal(kit.text, 'TRACE-CALLERS-FIRST');
  assert.deepEqual(resolveKit(lab, 'bare'), { name: 'bare', text: null });
  assert.throws(() => resolveKit(lab, 'gone'), /file not found/);
  assert.throws(() => resolveKit(lab, 'vibes'), /No kit "vibes"/);
});

test('the kit sits atop the brief, the key stays out, run.json records it', () => {
  const lab = withKits(makeLab());
  const { dir, run, handOver } = startRun(lab, findTask(lab.tasks, 'w1'), seats.manual, { kit: resolveKit(lab) });
  const brief = readFileSync(join(dir, 'brief.md'), 'utf8');
  assert.match(brief, /^## Working method[\s\S]*TRACE-CALLERS-FIRST[\s\S]*# w1/);
  assert.doesNotMatch(brief, /name: m|SECRET-KEY/);
  assert.equal(readFileSync(join(dir, 'workspace', 'BRIEF.md'), 'utf8'), brief);
  assert.equal(run.kit, 'method');
  assert.match(handOver, /Kit: method/);
});

test('bare runs get the plain brief', () => {
  const lab = withKits(makeLab());
  const { dir, run } = startRun(lab, findTask(lab.tasks, 'p1'), seats.manual, { kit: resolveKit(lab, 'bare') });
  assert.match(readFileSync(join(dir, 'brief.md'), 'utf8'), /^# p1/);
  assert.equal(run.kit, 'bare');
});

test('a batch with mixed kits is refused before any grading call', () => {
  const lab = withKits(makeLab());
  const task = findTask(lab.tasks, 'p1');
  const a = startRun(lab, task, seats.stdin, { kit: resolveKit(lab) });
  const b = startRun(lab, task, seats.argFile, { kit: resolveKit(lab, 'bare') });
  assert.equal(a.run.status, 'collected');
  assert.equal(b.run.status, 'collected');
  const grader = { ...seats.broken, id: 'g', family: 'google' };
  assert.throws(() => gradeTask(lab, [seats.stdin, seats.argFile, grader], 'p1', { grader: 'g' }), /different kits \((method@\w+, bare|bare, method@\w+)\)/);
  assert.deepEqual(readdirSync(lab.grades), [], 'no grade folder made');
});

test('the same kit name with edited text counts as a different kit', () => {
  const lab = withKits(makeLab());
  const task = findTask(lab.tasks, 'p1');
  startRun(lab, task, seats.stdin, { kit: resolveKit(lab) });
  writeFileSync(join(lab.root, 'method.md'), 'EDITED-METHOD\n');
  startRun(lab, task, seats.argFile, { kit: resolveKit(lab) });
  const grader = { ...seats.broken, id: 'g', family: 'google' };
  assert.throws(() => gradeTask(lab, [seats.stdin, seats.argFile, grader], 'p1', { grader: 'g' }), /different kits \(method@\w+, method@\w+\)/);
});
