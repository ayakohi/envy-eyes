#!/usr/bin/env node
// envy-eyes: run the same task on different AI seats, grade them blind, keep the results as results.
//
//   node envy.mjs init
//   node envy.mjs seats
//   node envy.mjs new-task <name> --family build|diagnose|arbitrate --mode workspace|paste
//   node envy.mjs start <task> --seat <seat-id> [--timeout <seconds>]

import { init, requireLab } from './lib/home.mjs';
import { loadSeats, getSeat } from './lib/seats.mjs';
import { scaffoldTask, findTask } from './lib/tasks.mjs';
import { startRun } from './lib/runs.mjs';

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
  start({ pos, opts }) {
    const p = requireLab();
    const seat = getSeat(loadSeats(p.seats), opts.seat);
    const task = findTask(p.tasks, pos[0]);
    const timeoutSec = opts.timeout ? Number(opts.timeout) : 600;
    if (!Number.isFinite(timeoutSec) || timeoutSec <= 0) throw new Error('--timeout must be a number of seconds');
    if (seat.kind === 'headless') console.log(`Running ${seat.id} on ${task.name} (up to ${timeoutSec}s)...`);
    const { dir, run, handOver } = startRun(p, task, seat, { timeoutSec });
    console.log(`Run folder: ${dir}`);
    if (handOver) console.log(handOver);
    else console.log(`${run.status}${run.error ? `: ${run.error}` : ''} in ${run.seconds}s${run.tokens ? `, ${run.tokens} tokens` : ''}`);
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
