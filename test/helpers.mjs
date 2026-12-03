// Shared test setup: a temp lab (primary seat family: anthropic) with one paste task, one workspace task and fake seats.

import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { init } from '../lib/home.mjs';

export const tmp = () => mkdtempSync(join(tmpdir(), 'envy-'));

export function makeLab() {
  const { paths } = init(tmp(), { primary: 'anthropic' });
  const paste = join(paths.tasks, 'p1');
  mkdirSync(join(paste, 'files'), { recursive: true });
  writeFileSync(join(paste, 'task.json'), JSON.stringify({ name: 'p1', family: 'diagnose', mode: 'paste' }));
  writeFileSync(join(paste, 'task.md'), '# p1\n\nFind the bug.\n');
  writeFileSync(join(paste, 'key.md'), 'SECRET-KEY: the off-by-one in sum.js\n');
  writeFileSync(join(paste, 'files', 'sum.js'), 'export const sum = (a) => a.length;\n');

  const ws = join(paths.tasks, 'w1');
  mkdirSync(join(ws, 'starter'), { recursive: true });
  writeFileSync(join(ws, 'task.json'), JSON.stringify({ name: 'w1', family: 'build', mode: 'workspace' }));
  writeFileSync(join(ws, 'task.md'), '# w1\n\nMake hello.txt say hi.\n');
  writeFileSync(join(ws, 'key.md'), 'SECRET-KEY: hello.txt contains hi\n');
  writeFileSync(join(ws, 'starter', 'hello.txt'), 'bye\n');
  writeFileSync(join(ws, 'check.mjs'),
    "import { readFileSync } from 'node:fs';\nconst ok = readFileSync('hello.txt', 'utf8').trim() === 'hi';\nconsole.log(ok ? 'hello.txt says hi' : 'hello.txt does not say hi');\nprocess.exit(ok ? 0 : 1);\n");
  return paths;
}

const node = process.execPath;
export const seats = {
  // Echoes how much brief arrived on stdin.
  stdin: { id: 'fake-stdin', family: 'openai', model: 'fake', harness: 'test', role: 'sub', kind: 'headless',
    command: [node, '-e', "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{console.log('ANSWER from stdin, '+s.length+' chars, has key: '+s.includes('SECRET-KEY'));console.error('tokens used 1,234')})"],
    tokens: 'tokens used\\s+([\\d,]+)' },
  // Gets the brief as an argument and writes its answer to a file.
  argFile: { id: 'fake-argfile', family: 'xai', model: 'fake', harness: 'test', role: 'sub', kind: 'headless',
    command: [node, '-e', "require('fs').writeFileSync(process.argv[2],'ANSWER via file; brief starts: '+process.argv[1].slice(0,4))", '{brief}', '{answer}'] },
  broken: { id: 'fake-broken', family: 'google', model: 'fake', harness: 'test', role: 'sub', kind: 'headless',
    command: [node, '-e', 'process.exit(3)'] },
  manual: { id: 'fake-manual', family: 'anthropic', model: 'fake', harness: 'Test Harness', role: 'main', kind: 'manual' },
};
