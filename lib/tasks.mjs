// Tasks: lab-made problems every seat gets in identical form. Nothing private goes in a task,
// because briefs are sent to other companies' models.
//
// A task folder holds:
//   task.json  {name, family: build|diagnose|arbitrate, mode: workspace|paste, optional variant: map-first}
//   task.md    what every seat sees
//   key.md     the answer key; graders only, never in a brief
//   workspace mode: starter/ (copied per run), check.mjs (exit 0 = pass, cwd = workspace), optional solution/
//   paste mode:     files/ (inlined into the brief)
//   gold/      optional planted runs with a known accuracy (see lib/gold.mjs)

import { existsSync, readFileSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { GOLD_KINDS, goldTemplate } from './gold.mjs';

export const TASK_FAMILIES = ['build', 'diagnose', 'arbitrate'];
export const MODES = ['workspace', 'paste'];
// A variant changes only the brief (lib/brief.mjs); "map-first" asks for an exploration map, MAP.md, before any file is opened.
export const VARIANTS = ['map-first'];
const NAME = /^[a-z0-9][a-z0-9-]*$/;

const isDir = (p) => existsSync(p) && statSync(p).isDirectory();
const isFile = (p) => existsSync(p) && statSync(p).isFile();

export function loadTask(dir) {
  const errors = [];
  const manifest = join(dir, 'task.json');
  if (!isFile(manifest)) throw new Error(`${dir}: task.json is missing`);
  let t;
  try { t = JSON.parse(readFileSync(manifest, 'utf8')); } catch (e) { throw new Error(`${dir}: task.json is not valid JSON (${e.message})`); }
  if (!t.name || !NAME.test(t.name)) errors.push('name must be lowercase letters, digits and dashes');
  if (!TASK_FAMILIES.includes(t.family)) errors.push(`family must be one of ${TASK_FAMILIES.join(', ')}`);
  if (!MODES.includes(t.mode)) errors.push(`mode must be ${MODES.join(' or ')}`);
  if ('variant' in t && !VARIANTS.includes(t.variant)) errors.push(`variant must be ${VARIANTS.join(' or ')}, or left out for a plain task`);
  if (!isFile(join(dir, 'task.md'))) errors.push('task.md is missing');
  if (!isFile(join(dir, 'key.md'))) errors.push('key.md is missing');
  if (t.mode === 'workspace') {
    if (!isDir(join(dir, 'starter'))) errors.push('workspace mode needs a starter/ folder');
    if (!isFile(join(dir, 'check.mjs'))) errors.push('workspace mode needs check.mjs');
  }
  if (t.mode === 'paste' && !isDir(join(dir, 'files'))) errors.push('paste mode needs a files/ folder');
  if (errors.length) throw new Error(`${dir}:\n  ${errors.join('\n  ')}`);
  return {
    ...t,
    dir,
    taskMd: join(dir, 'task.md'),
    keyMd: join(dir, 'key.md'),
    starter: join(dir, 'starter'),
    check: join(dir, 'check.mjs'),
    solution: isDir(join(dir, 'solution')) ? join(dir, 'solution') : null,
    files: join(dir, 'files'),
  };
}

export function findTask(tasksRoot, name) {
  const dir = join(tasksRoot, name);
  if (!isDir(dir)) throw new Error(`No task "${name}" in ${tasksRoot}`);
  return loadTask(dir);
}

// Writes a task skeleton that loads cleanly, with TODO text for Aya or Cygnus to fill.
export function scaffoldTask(tasksRoot, name, family, mode) {
  if (!NAME.test(name || '')) throw new Error('task name must be lowercase letters, digits and dashes');
  if (!TASK_FAMILIES.includes(family)) throw new Error(`family must be one of ${TASK_FAMILIES.join(', ')}`);
  if (!MODES.includes(mode)) throw new Error(`mode must be ${MODES.join(' or ')}`);
  const dir = join(tasksRoot, name);
  if (existsSync(dir)) throw new Error(`Task "${name}" already exists at ${dir}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'task.json'), JSON.stringify({ name, family, mode }, null, 2) + '\n');
  writeFileSync(join(dir, 'task.md'), `# ${name}\n\nTODO: what the seat must do, and what counts as done. Nothing private.\n`);
  writeFileSync(join(dir, 'key.md'), '# Key (graders only)\n\nTODO: the verified answer, the causal chain, and what a strong run inspects.\n\n' +
    '## LEVELS\n\nTODO: the levels of the problem a run may look at, narrowest first, one per line (eg. the line, the function, the file, the runtime it runs inside, the question asked).\n');
  if (mode === 'workspace') {
    mkdirSync(join(dir, 'starter'), { recursive: true });
    writeFileSync(join(dir, 'starter', 'README.md'), 'TODO: starter files the seat begins from.\n');
    writeFileSync(join(dir, 'check.mjs'), "// Runs with cwd = the run's workspace. Exit 0 = pass.\nconsole.error('TODO: write the check');\nprocess.exit(1);\n");
  } else {
    mkdirSync(join(dir, 'files'), { recursive: true });
    writeFileSync(join(dir, 'files', 'README.md'), 'TODO: files inlined into the brief.\n');
  }
  mkdirSync(join(dir, 'gold'));
  for (const kind of GOLD_KINDS) writeFileSync(join(dir, 'gold', `${kind}.md`), goldTemplate(kind, mode));
  return loadTask(dir);
}
