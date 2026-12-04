import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeLab, seats } from './helpers.mjs';
import { findTask } from '../lib/tasks.mjs';
import { buildBrief, MAP_FIRST_HEADING } from '../lib/brief.mjs';
import { startRun } from '../lib/runs.mjs';

// Turns the helper lab's tasks map-first by adding the variant to task.json.
function mapFirst(lab, name) {
  const file = join(lab.tasks, name, 'task.json');
  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), variant: 'map-first' }));
  return findTask(lab.tasks, name);
}

test('a plain brief carries no map paragraph', () => {
  const lab = makeLab();
  for (const name of ['p1', 'w1']) {
    const brief = buildBrief(findTask(lab.tasks, name));
    assert.doesNotMatch(brief, /MAP\.md/);
    assert.ok(!brief.includes(MAP_FIRST_HEADING));
  }
});

test('a map-first workspace brief asks for MAP.md before any file is opened, with the fixed shape and caps', () => {
  const brief = buildBrief(mapFirst(makeLab(), 'w1'));
  const at = brief.indexOf(MAP_FIRST_HEADING);
  assert.ok(at > brief.indexOf('Make hello.txt say hi.') && at < brief.indexOf('## How to work'), 'between the task and How to work');
  const map = brief.slice(at, brief.indexOf('## How to work'));
  assert.match(map, /before you open any other file/);
  assert.match(map, /3 to 6 numbered areas/);
  assert.match(map, /at most 60 words/);
  for (const field of ['territory:', 'reason:', 'confidence:', 'evidence:', 'unknown:']) assert.ok(map.includes(field), field);
  assert.match(map, /high, medium or low/);
  assert.match(map, /lists the places where the answer might live/);
  assert.match(map, /explore in any order: you may drop areas and visit places beyond the map/);
});

test('a map-first paste brief asks for MAP.md before reading the files below', () => {
  const brief = buildBrief(mapFirst(makeLab(), 'p1'));
  const at = brief.indexOf(MAP_FIRST_HEADING);
  assert.ok(at > -1 && at < brief.indexOf('## Files'), 'the map comes before the files');
  assert.match(brief.slice(at, brief.indexOf('## Files')), /before reading the files below/);
  assert.match(brief, /## How to answer\n\nThese files are all you have\./, 'the paste answer rule is unchanged');
});

test('the map-first brief reaches the run folder and BRIEF.md', () => {
  const lab = makeLab();
  mapFirst(lab, 'w1');
  const { dir } = startRun(lab, findTask(lab.tasks, 'w1'), seats.manual);
  for (const f of [join(dir, 'brief.md'), join(dir, 'workspace', 'BRIEF.md')]) assert.ok(readFileSync(f, 'utf8').includes(MAP_FIRST_HEADING), f);
});

test('an unknown variant is refused when the task loads', () => {
  const lab = makeLab();
  const file = join(lab.tasks, 'p1', 'task.json');
  writeFileSync(file, JSON.stringify({ name: 'p1', family: 'diagnose', mode: 'paste', variant: 'plan-first' }));
  assert.throws(() => findTask(lab.tasks, 'p1'), /variant must be map-first/);
});
