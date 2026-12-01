import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { tmp } from './helpers.mjs';
import { EXAMPLES, init } from '../lib/home.mjs';
import { loadTask } from '../lib/tasks.mjs';
import { buildBrief } from '../lib/brief.mjs';

const tasks = readdirSync(EXAMPLES).map((n) => loadTask(join(EXAMPLES, n)));
const runCheck = (task, ws) => spawnSync(process.execPath, [task.check], { cwd: ws, encoding: 'utf8' });

test('there is at least one paste task and one workspace task', () => {
  assert.ok(tasks.some((t) => t.mode === 'paste'));
  assert.ok(tasks.some((t) => t.mode === 'workspace'));
});

for (const task of tasks) {
  test(`${task.name}: brief holds no key text`, () => {
    const brief = buildBrief(task);
    assert.doesNotMatch(brief, /Key \(graders only\)|A STRONG RUN|COMMON MISSES|RED HERRING/);
  });

  if (task.mode === 'workspace') {
    test(`${task.name}: starter fails its check, solution passes`, () => {
      assert.ok(task.solution, 'workspace examples ship a solution/');
      const ws = tmp();
      cpSync(task.starter, ws, { recursive: true });
      const before = runCheck(task, ws);
      assert.equal(before.status, 1, before.stdout + before.stderr);
      cpSync(task.solution, ws, { recursive: true });
      const after = runCheck(task, ws);
      assert.equal(after.status, 0, after.stdout + after.stderr);
      assert.match(after.stdout, /all rules pass/);
    });

    test(`${task.name}: a null export fails the check`, () => {
      const ws = tmp();
      cpSync(task.solution, ws, { recursive: true });
      writeFileSync(join(ws, 'slug.mjs'), 'export const slugify = null;\n');
      writeFileSync(join(ws, 'slug.test.mjs'), "import { test } from 'node:test';\ntest('empty', () => {});\n");
      const r = runCheck(task, ws);
      assert.equal(r.status, 1, r.stdout);
      assert.match(r.stdout, /FAIL slug\.mjs exports a slugify function/);
    });
  }
}

test('init copies every example once and keeps a lab’s own edits', () => {
  const root = tmp();
  const first = init(root);
  for (const t of tasks) assert.ok(first.made.includes(`tasks/${t.name}`));
  assert.ok(!init(root).made.some((m) => m.startsWith('tasks/')));
});
