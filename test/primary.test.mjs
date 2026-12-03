import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { makeLab, seats, tmp } from './helpers.mjs';
import { init, readLabConfig, paths } from '../lib/home.mjs';
import { findTask } from '../lib/tasks.mjs';
import { startRun } from '../lib/runs.mjs';
import { gradeTask, chooseGrader } from '../lib/grade.mjs';

const judge = (id, family) => ({ id, family, model: 'fake', harness: 'test', role: 'sub', kind: 'headless', command: [process.execPath, '-e', ''] });

test('init --primary records the primary seat family; init without it keeps what is there', () => {
  const root = tmp();
  init(root);
  assert.equal(readLabConfig(paths(root)).primary, undefined);
  init(root, { primary: 'google' });
  assert.equal(readLabConfig(paths(root)).primary, 'google');
  init(root);
  assert.equal(readLabConfig(paths(root)).primary, 'google');
  assert.throws(() => init(root, { primary: 'acme' }), /primary must be one of/);
});

test('grade refuses to run while the primary seat family is unset', () => {
  const lab = makeLab();
  startRun(lab, findTask(lab.tasks, 'p1'), seats.stdin);
  writeFileSync(lab.lab, '{}\n'); // a lab whose config holds no primary family
  assert.equal(readLabConfig(lab).primary, undefined);
  assert.throws(() => gradeTask(lab, [seats.stdin, judge('g', 'google')], 'p1', { grader: 'g' }), /init --primary <family>/);
});

test('the primary family is refused as an explicit grader and skipped by auto-pick', () => {
  const pool = [judge('a-judge', 'anthropic'), judge('g-judge', 'google')];
  assert.throws(() => chooseGrader(pool, ['openai'], 'a-judge', 'anthropic'), /primary seat/);
  assert.equal(chooseGrader(pool, ['openai'], undefined, 'anthropic').id, 'g-judge');
  assert.throws(() => chooseGrader(pool, ['google'], undefined, 'anthropic'), /No headless seat/);
});

test('a grade records the primary family', () => {
  const lab = makeLab();
  startRun(lab, findTask(lab.tasks, 'p1'), seats.stdin);
  const grader = { ...judge('g', 'google'), command: [process.execPath, '-e', "console.log('SCORES A: accuracy=1')"] };
  const { dir } = gradeTask(lab, [seats.stdin, grader], 'p1', { grader: 'g' });
  assert.equal(JSON.parse(readFileSync(join(dir, 'grade.json'), 'utf8')).primaryFamily, 'anthropic');
});

const SKILL = readFileSync(new URL('../SKILL.md', import.meta.url), 'utf8');
const README = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
// Everything outside the "## On Claude Code" section.
const outsideClaudeCode = (md) => md.split(/^(?=## )/m).filter((s) => !/^## On Claude Code\s*$/m.test(s.split('\n')[0])).join('');

test('SKILL.md speaks from the primary seat, with platform how-tos in their own sections', () => {
  assert.match(SKILL, /^## On Claude Code\s*$/m);
  assert.match(SKILL, /^## On other platforms\s*$/m);
  assert.match(SKILL, /primary seat/i);
  for (const md of [SKILL, README])
    for (const term of ['Agent tool', 'subagent_type', 'Claude Code sub-agent'])
      assert.ok(!outsideClaudeCode(md).includes(term), `"${term}" appears outside "## On Claude Code"`);
  assert.ok(existsSync(new URL('../SKILL.md', import.meta.url)));
});
