// The brief: the one text every seat receives for a task, identical across seats.
// It holds task.md, the inlined files (paste mode), and the same work rules for everyone.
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

const WORK_LOG = `The work log lists, in order:
- what you inspected, and in what order
- what you tried, including what failed
- what you verified, and how
- what you did not check
- your confidence in the result, and why`;

export function buildBrief(task) {
  const parts = [readFileSync(task.taskMd, 'utf8').trim(), ''];
  if (task.mode === 'paste') {
    parts.push('## Files', '', ...listFiles(task.files).map((f) => fenced(task.files, f)));
    parts.push('## How to answer', '',
      'These files are all you have. Reply in one message: your answer first, then a section headed exactly "## Work log".',
      '', WORK_LOG);
  } else {
    parts.push('## How to work', '',
      'You are in the task folder. Work inside it only, using whatever tools you normally use.',
      'When you finish, write WORKLOG.md in this folder.',
      '', WORK_LOG);
  }
  return parts.join('\n') + '\n';
}
