#!/usr/bin/env node
// envy-eyes: run the same task on different AI seats, grade them blind, keep the results as results.
//
//   node envy.mjs init
//   node envy.mjs seats
//   node envy.mjs new-task <name> --family build|diagnose|arbitrate --mode workspace|paste

import { init, requireLab } from './lib/home.mjs';
import { loadSeats } from './lib/seats.mjs';
import { scaffoldTask } from './lib/tasks.mjs';

function args(argv) {
  const pos = [], opts = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const key = argv[i].slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) opts[key] = true;
      else { opts[key] = next; i++; }
    } else pos.push(argv[i]);
  }
  return { pos, opts };
}

const COMMANDS = {
  init() {
    const { paths, made } = init();
    console.log(`Lab ready at ${paths.root}`);
    console.log(made.length ? `Created: ${made.join(', ')}` : 'Nothing new; existing files kept.');
  },
  seats() {
    const p = requireLab();
    for (const s of loadSeats(p.seats)) console.log(`${s.id.padEnd(26)} ${s.family.padEnd(10)} ${s.role.padEnd(5)} ${s.kind.padEnd(9)} ${s.model}`);
  },
  'new-task'({ pos, opts }) {
    const p = requireLab();
    const t = scaffoldTask(p.tasks, pos[0], opts.family, opts.mode);
    console.log(`Task "${t.name}" created at ${t.dir}. Fill task.md and key.md before running it.`);
  },
};

const [cmd, ...rest] = process.argv.slice(2);
if (!COMMANDS[cmd]) {
  console.log(`Commands: ${Object.keys(COMMANDS).join(', ')}`);
  process.exit(cmd ? 1 : 0);
}
try {
  await COMMANDS[cmd](args(rest));
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
