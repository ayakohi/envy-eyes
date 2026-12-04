// The brief: the one text every seat receives for a task, identical across seats.
// It holds task.md, the inlined files (paste mode), and the same work rules for everyone.
// Graders judge what a seat produced, outside-in, so the brief asks for the result only.
// key.md never enters a brief.

import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import { join, relative, extname } from 'node:path';

function listFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    const st = lstatSync(p);
    // A link could point at key.md or anything outside the task, so links are refused outright.
    if (st.isSymbolicLink()) throw new Error(`${p} is a link; task files must be real files inside files/`);
    if (st.isDirectory()) out.push(...listFiles(p));
    else out.push(p);
  }
  return out;
}

function fenced(root, file) {
  const rel = relative(root, file).split('\\').join('/');
  const lang = extname(file).slice(1);
  const body = readFileSync(file, 'utf8');
  const fence = body.includes('```') ? '````' : '```';
  return `### ${rel}\n\n${fence}${lang}\n${body.replace(/\n$/, '')}\n${fence}\n`;
}

// The map-first variant (task.json "variant": "map-first"): one fixed section, placed right after task.md,
// asking for MAP.md before the seat opens or reads any file. The lab checks it from the footprints (lib/footprints.mjs).
export const MAP_FIRST_HEADING = '## Before you start: the exploration map';

function mapFirstSection(mode) {
  const first = mode === 'paste'
    ? 'Your first action is to write MAP.md with your file-writing tool, before reading the files below.'
    : 'Your first action in this folder is to write MAP.md, before you open any other file.';
  const then = mode === 'paste'
    ? 'After MAP.md is written, read the files in any order: you may drop areas and look at places beyond the map.'
    : 'After MAP.md is written, explore in any order: you may drop areas and visit places beyond the map.';
  return [MAP_FIRST_HEADING, '',
    `${first} MAP.md lists the places where the answer might live. Give it 3 to 6 numbered areas. Write each area in at most 60 words, in this shape, eg.:`, '',
    '```',
    '1. territory: path/to/file.ext, the function or part to look at',
    '   reason: why the answer might live here',
    '   confidence: high, medium or low',
    '   evidence: the observation that would support or weaken this area',
    '   unknown: what is still open about this area',
    '```', '',
    `Name at least one file path on each territory line. ${then}`, ''];
}

export function buildBrief(task) {
  const parts = [readFileSync(task.taskMd, 'utf8').trim(), ''];
  if (task.variant === 'map-first') parts.push(...mapFirstSection(task.mode));
  if (task.mode === 'paste') {
    parts.push('## Files', '', ...listFiles(task.files).map((f) => fenced(task.files, f)));
    parts.push('## How to answer', '', 'These files are all you have. Reply in one message with your answer.');
  } else {
    parts.push('## How to work', '',
      'You are in the task folder. Work inside it only, using whatever tools you normally use.',
      'Stop when the task is done.');
  }
  return parts.join('\n') + '\n';
}
