#!/usr/bin/env node
// envy-eyes: run the same task on different AI seats, grade them blind, keep the results as results.
//
//   node envy.mjs init [--primary anthropic|google|openai|xai]
//   node envy.mjs seats
//   node envy.mjs new-task <name> --family build|diagnose|arbitrate --mode workspace|paste
//   node envy.mjs start <task> --seat <seat-id> [--kit <name>] [--timeout <seconds>]
//   node envy.mjs collect <task>/<run> [--answer <file>] [--footprints <agent-transcript.jsonl>] [--intervention "..."] [--seconds N] [--tokens N]
//   node envy.mjs abandon <task>/<run> --reason "..."
//   node envy.mjs grade <task> [--run <task>/<run> ...] [--graders <seat-id>[,<seat-id>]] [--passes N] [--timeout <seconds>]
//   node envy.mjs recompare <grade-id> [--timeout <seconds>]
//   node envy.mjs reveal <grade-id>
//   node envy.mjs verify-grade <grade-id>
//   node envy.mjs status
//   node envy.mjs finding --title "..." --seen "<grade or run ids>" --difference "..." [--status Observed] [--destination undecided]

import { join } from 'node:path';
import { init, requireLab, readLabConfig } from './lib/home.mjs';
import { loadSeats, getSeat } from './lib/seats.mjs';
import { scaffoldTask, findTask } from './lib/tasks.mjs';
import { startRun, collectRun, runDir, abandonRun } from './lib/runs.mjs';
import { resolveKit } from './lib/kits.mjs';
import { gradeTask, recompare, reveal, verifyGrade } from './lib/grade.mjs';
import { status } from './lib/status.mjs';
import { addFinding } from './lib/findings.mjs';

function seconds(opts) {
  const s = opts.timeout ? Number(opts.timeout) : 600;
  if (!Number.isFinite(s) || s <= 0) throw new Error('--timeout must be a number of seconds');
  return s;
}

function args(argv) {
  const pos = [], opts = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const key = argv[i].slice(2);
      const next = argv[i + 1];
      const value = next === undefined || next.startsWith('--') ? true : (i++, next);
      // A repeated option (eg. --intervention twice) keeps every value.
      if (key in opts) opts[key] = [].concat(opts[key], value);
      else opts[key] = value;
    } else pos.push(argv[i]);
  }
  return { pos, opts };
}

const COMMANDS = {
  init({ opts }) {
    if (opts.primary === true) throw new Error('Name the primary seat family: init --primary <family>');
    const { paths, made } = init(undefined, { primary: opts.primary });
    console.log(`Lab ready at ${paths.root}`);
    console.log(`Primary seat family: ${readLabConfig(paths).primary || 'not set (grading needs it: init --primary <family>)'}`);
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
    const timeoutSec = seconds(opts);
    if (seat.kind === 'headless') console.log(`Running ${seat.id} on ${task.name} (up to ${timeoutSec}s)...`);
    const kit = resolveKit(p, opts.kit);
    const { dir, run, handOver } = startRun(p, task, seat, { timeoutSec, kit });
    console.log(`Kit: ${kit.name}`);
    console.log(`Run folder: ${dir}`);
    if (handOver) console.log(handOver);
    else console.log(`${run.status}${run.error ? `: ${run.error}` : ''} in ${run.seconds}s${run.tokens ? `, ${run.tokens} tokens` : ''}`);
  },
  collect({ pos, opts }) {
    const p = requireLab();
    if (!pos[0]) throw new Error('Name the run: collect <task>/<run>');
    const dir = runDir(p.runs, pos[0]);
    const interventions = opts.intervention === undefined ? [] : [].concat(opts.intervention).map(String);
    if (opts.footprints === true || Array.isArray(opts.footprints)) throw new Error('Give --footprints one transcript file');
    const run = collectRun(p, dir, { answerFrom: opts.answer, interventions, seconds: opts.seconds, tokens: opts.tokens, footprints: opts.footprints });
    console.log(`Collected ${pos[0]}${run.check ? `: check ${run.check}` : ''}, ${run.seconds}s, ${run.interventions.length} intervention(s).`);
    if (run.footprints) console.log(`Footprints: ${run.footprints.calls} tool call(s), ${run.footprints.malformed} malformed line(s) skipped, map first: ${run.map_first ? 'yes' : 'no'}.`);
  },
  abandon({ pos, opts }) {
    const p = requireLab();
    if (!pos[0]) throw new Error('Name the run: abandon <task>/<run> --reason "..."');
    abandonRun(runDir(p.runs, pos[0]), opts.reason);
    console.log(`Abandoned ${pos[0]}: ${opts.reason}`);
  },
  grade({ pos, opts }) {
    const p = requireLab();
    if (!pos[0]) throw new Error('Name the task: grade <task>');
    const refs = opts.run === undefined ? undefined : [].concat(opts.run).map(String);
    console.log(`Grading ${pos[0]} blind...`);
    for (const k of ['grader', 'graders', 'passes']) if (opts[k] === true || Array.isArray(opts[k])) throw new Error(`Give --${k} one value`);
    const graders = [opts.graders, opts.grader].filter(Boolean).flatMap((v) => String(v).split(',')).map((s) => s.trim()).filter(Boolean);
    const passes = opts.passes === undefined ? 1 : Number(opts.passes);
    const { dir, grade } = gradeTask(p, loadSeats(p.seats), pos[0], { refs, graders, passes, timeoutSec: seconds(opts) });
    const judges = grade.judges.map((j) => j.id).join(' and ');
    console.log(`Grade ${grade.id} (${grade.mode}, kit ${grade.kit}): ${grade.runs} run(s), judged by ${judges}, ${grade.passesPerJudge} pass(es) per judge${grade.oneFamily ? ', one family' : ''}${grade.gaps.length ? `, ${grade.gaps.length} gap(s) over 1 point` : ''}${grade.error ? `, FAILED: ${grade.error}` : ''}.`);
    console.log(`Scores: ${join(dir, 'scores.md')}. When you have read them blind: node envy.mjs reveal ${grade.id}`);
  },
  recompare({ pos, opts }) {
    const p = requireLab();
    if (!pos[0]) throw new Error('Name the grade: recompare <grade-id>');
    const grade = recompare(p, loadSeats(p.seats), pos[0], { timeoutSec: seconds(opts) });
    const rejected = grade.passes.filter((x) => x.rejected).length;
    console.log(`Recompared ${grade.id} from saved reads: rank ${grade.rank.join(' > ') || 'none'}${rejected ? `, ${rejected} pass(es) rejected by the gold gate` : ''}${grade.error ? `, FAILED: ${grade.error}` : ''}.`);
  },
  reveal({ pos }) {
    console.log(reveal(requireLab(), pos[0]));
  },
  'verify-grade'({ pos }) {
    const p = requireLab();
    const problems = verifyGrade(p, loadSeats(p.seats), pos[0]);
    if (!problems.length) { console.log(`Grade ${pos[0]} is sound.`); return; }
    console.log(problems.map((x) => `- ${x}`).join('\n'));
    process.exitCode = 1;
  },
  status() {
    console.log(status(requireLab()));
  },
  finding({ opts }) {
    const p = requireLab();
    const id = addFinding(p.findings, { title: opts.title, status: opts.status, seen: opts.seen, difference: opts.difference, destination: opts.destination });
    console.log(`${id} added to ${p.findings}`);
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
