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

export function buildBrief(task) {
  const parts = [readFileSync(task.taskMd, 'utf8').trim(), ''];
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
