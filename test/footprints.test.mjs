import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { makeLab, seats, tmp } from './helpers.mjs';
import { findTask } from '../lib/tasks.mjs';
import { startRun, collectRun, readRun } from '../lib/runs.mjs';
import { gradeTask } from '../lib/grade.mjs';
import { parseTranscript, mapFirst } from '../lib/footprints.mjs';

// A transcript in the pinned schema: one JSON object per line; tool calls are tool_use blocks
// inside `assistant` lines, each line with a timestamp. Nothing here is real or private.
const at = (s) => `2026-12-04T10:00:${String(s).padStart(2, '0')}.000Z`;
const assistant = (s, blocks) => ({ type: 'assistant', timestamp: at(s), message: { role: 'assistant', content: blocks } });
const use = (id, name, input) => ({ type: 'tool_use', id, name, input });
const result = (s, id, text) => ({ type: 'user', timestamp: at(s), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: text }] } });

function transcript(ws, { mapFirst: first = true } = {}) {
  const read = use('t2', 'Read', { file_path: join(ws, 'src', 'cart.js') });
  const opener = first
    ? assistant(1, [{ type: 'text', text: 'MODEL-TEXT: I will map first.' }, use('t1', 'Write', { file_path: join(ws, 'MAP.md'), content: 'MAP-BODY: 1. the cache' })])
    : assistant(1, [read]);
  const lines = [
    { type: 'user', timestamp: at(0), message: { role: 'user', content: 'Read BRIEF.md and do the task.' } },
    { type: 'attachment', timestamp: at(0) },
    opener,
    result(2, first ? 't1' : 't2', 'RESULT-TEXT: file written'),
    // Written out of order on purpose: the Bash call happened after the Grep.
    assistant(6, [use('t4', 'Bash', { command: 'node --test test/cart.test.mjs' })]),
    assistant(4, [use('t3', 'Grep', { pattern: 'applyDiscount\\(', path: join(ws, 'src') })]),
    { type: 'api-request-blob', sessionId: 's', agentId: 'a', hash: 'h', message: { role: 'assistant', content: [read] } },
    // A blob with a call of its own id: still ignored, because only `assistant` lines count.
    { type: 'api-request-blob', timestamp: at(3), message: { role: 'assistant', content: [use('t9', 'Read', { file_path: join(ws, 'BLOB-ONLY.js') })] } },
    '{"type": "assistant", "timestamp": ',
    result(5, 't3', 'RESULT-TEXT: src/cart.js:12 applyDiscount('),
  ];
  if (first) lines.push(assistant(7, [read]));
  return lines.map((l) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n') + '\n';
}

function collected({ mapFirst: first = true } = {}) {
  const lab = makeLab();
  const { dir } = startRun(lab, findTask(lab.tasks, 'w1'), seats.manual);
  const file = join(tmp(), 'agent-x.jsonl');
  writeFileSync(file, transcript(join(dir, 'workspace'), { mapFirst: first }));
  const run = collectRun(lab, dir, { footprints: file });
  return { lab, dir, run, footprints: readFileSync(join(dir, 'footprints.md'), 'utf8') };
}

test('footprints keep each tool call in timestamp order, with its path, pattern or command', () => {
  const { footprints } = collected();
  const calls = footprints.split('\n').filter((l) => /^\d+\. /.test(l));
  assert.deepEqual(calls, [
    '1. Write ./MAP.md',
    '2. Grep applyDiscount\\( in ./src',
    '3. Bash node --test test/cart.test.mjs',
    '4. Read ./src/cart.js',
  ]);
});

test('footprints leave out tool results, model text and file contents', () => {
  const { footprints } = collected();
  assert.doesNotMatch(footprints, /RESULT-TEXT|MODEL-TEXT|MAP-BODY|BRIEF\.md/);
});

test('the blob duplicate is not counted twice and the malformed line is counted at the top', () => {
  const { footprints, run } = collected();
  assert.equal(footprints.match(/Read \.\/src\/cart\.js/g).length, 1);
  assert.doesNotMatch(footprints, /BLOB-ONLY/, 'api-request-blob lines are ignored, whatever their ids');
  const top = footprints.split('\n').slice(0, 6).join('\n');
  assert.match(top, /^Malformed lines skipped: 1$/m);
  assert.deepEqual(run.footprints, { calls: 4, malformed: 1 });
});

test('the transcript is copied into the run, and no private path or run id reaches the footprints', () => {
  const { dir, footprints } = collected();
  assert.ok(existsSync(join(dir, 'transcript.jsonl')));
  assert.ok(!footprints.includes(homedir()), 'home folder written as ~');
  assert.ok(!footprints.includes(dir.split(/[\\/]/).pop()), 'run id left out');
});

test('map_first is true when the first call writes MAP.md, false when a Read comes first', () => {
  assert.equal(collected().run.map_first, true);
  const late = collected({ mapFirst: false });
  assert.equal(late.run.map_first, false);
  assert.equal(readRun(late.dir).map_first, false);
  assert.match(late.footprints, /^Map first: no/m);
  assert.equal(mapFirst([]), false, 'no calls at all is not map-first');
  assert.equal(mapFirst(parseTranscript('').calls), false);
  assert.equal(mapFirst([{ name: 'Write', file: './MAPxmd' }]), false, 'only a file named MAP.md counts');
  assert.equal(mapFirst([{ name: 'Write', file: './PLAN.md' }]), false);
  assert.equal(mapFirst([{ name: 'Edit', file: './MAP.md' }]), false, 'only a Write counts');
  assert.equal(mapFirst([{ name: 'Write', file: './notes/map.md' }]), true, 'any folder, any case');
  assert.equal(mapFirst([{ name: 'Read', file: './BRIEF.md' }, { name: 'Write', file: './MAP.md' }]), true, 'reading the brief first is receiving the task');
  assert.equal(mapFirst([{ name: 'Read', file: './BRIEF.md' }, { name: 'Read', file: './cart.js' }, { name: 'Write', file: './MAP.md' }]), false);
  assert.equal(mapFirst([{ name: 'Read', file: './BRIEF.md' }]), false, 'a brief read alone is not a map');
  assert.equal(mapFirst([{ name: 'Read', file: 'C:\\w\\BRIEF.md' }, { name: 'Write', file: 'C:\\w\\MAP.md' }]), true, 'Windows separators too');
});

test('map_first allows loading a skill, reading the brief and listing file names before the map, and nothing that opens a file', () => {
  const write = { name: 'Write', file: './MAP.md' };
  const bash = (target) => ({ name: 'Bash', target });
  // The Stage 1 pilot's own order.
  assert.equal(mapFirst([{ name: 'Skill', target: 'lazy-librarian' }, { name: 'Read', file: './BRIEF.md' }, { name: 'Glob', target: '**/* in .' }, write]), true);
  for (const listing of ['ls -la', 'find . -name "*.js" 2>/dev/null', 'cd src && ls', 'Get-ChildItem -Recurse'])
    assert.equal(mapFirst([bash(listing), write]), true, listing);
  assert.equal(mapFirst([{ name: 'Skill', target: 'lazy-librarian' }, { name: 'Read', file: './src/cart.js' }, write]), false, 'a Read of another file');
  assert.equal(mapFirst([{ name: 'Grep', target: 'subtotal in .' }, write]), false, 'a Grep');
  for (const opener of ['cat src/cart.js', 'head -n 20 cart.js', 'ls && cat cart.js', 'find . -exec cat {} ;', 'find . -delete', 'find . -name x -ok rm {} ;', 'ls > names.txt', `ls ${'x'.repeat(200)}…`])
    assert.equal(mapFirst([bash(opener), write]), false, opener);
});

test('a run collected without footprints has no map_first and no footprints.md', () => {
  const lab = makeLab();
  const { dir } = startRun(lab, findTask(lab.tasks, 'w1'), seats.manual);
  const run = collectRun(lab, dir);
  assert.equal(run.map_first, undefined);
  assert.ok(!existsSync(join(dir, 'footprints.md')));
  assert.throws(() => collectRun(lab, dir, { footprints: join(tmp(), 'missing.jsonl') }), /No transcript/);
});

test('collecting again rebuilds footprints from the saved transcript', () => {
  const { lab, dir } = collected();
  writeFileSync(join(dir, 'footprints.md'), 'tampered\n');
  const run = collectRun(lab, dir);
  assert.equal(run.map_first, true);
  assert.match(readFileSync(join(dir, 'footprints.md'), 'utf8'), /^1\. Write \.\/MAP\.md$/m);
});

test('a run that quotes its own absolute paths reaches the grader with them tidied', () => {
  const lab = makeLab();
  const { dir } = startRun(lab, findTask(lab.tasks, 'w1'), seats.manual);
  const ws = join(dir, 'workspace');
  writeFileSync(join(ws, 'DIAGNOSIS.md'), `The bug is in ${join(ws, 'hello.txt')}.\n`);
  collectRun(lab, dir);
  const judge = { id: 'j', family: 'google', model: 'fake', harness: 'test', role: 'sub', kind: 'headless',
    command: [process.execPath, '-e', "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const m=s.match(/labelled Run ([A-Z])/);console.log(m?'SCORES '+m[1]+': accuracy=1':'RANK: A')})"] };
  const { dir: g } = gradeTask(lab, [seats.manual, judge], 'w1', { graders: ['j'] });
  const pack = readFileSync(join(g, 'pack.md'), 'utf8');
  assert.match(pack, /The bug is in \.[\\/]hello\.txt\./);
  assert.ok(!pack.includes(ws) && !pack.includes(homedir()), 'no workspace path or home folder');
});

test('the grader sees the footprints beside the run', () => {
  const { lab } = collected();
  const judge = { id: 'j', family: 'google', model: 'fake', harness: 'test', role: 'sub', kind: 'headless',
    command: [process.execPath, '-e', "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const m=s.match(/labelled Run ([A-Z])/);console.log(m?'SCORES '+m[1]+': accuracy=1':'RANK: A')})"] };
  const { dir } = gradeTask(lab, [seats.manual, judge], 'w1', { graders: ['j'] });
  const pack = readFileSync(join(dir, 'pack.md'), 'utf8');
  assert.match(pack, /### Footprints[\s\S]*^1\. Write \.\/MAP\.md$/m);
});
