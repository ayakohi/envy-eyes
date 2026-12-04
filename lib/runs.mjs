// Runs: one seat on one task. A run folder keeps raw evidence untouched:
//   run.json   seat, task, timing, tokens, interventions, status
//   brief.md   exactly what the seat received
//   workspace/ starter copy with a git baseline (workspace mode)
//   answer.md, stdout.txt, stderr.txt (headless), diff.patch, check.txt (after collect)
//   transcript.jsonl, footprints.md (after collect --footprints; see lib/footprints.mjs)
//   map.md     the seat's MAP.md as first written, when the transcript holds one (see lib/maps.mjs)

import { mkdirSync, writeFileSync, readFileSync, existsSync, cpSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { saveFootprints } from './footprints.mjs';
import { saveMap } from './maps.mjs';
import { spawnSync } from 'node:child_process';
import { buildBrief } from './brief.mjs';
import { findTask } from './tasks.mjs';
import { withKit } from './kits.mjs';
import { createHash } from 'node:crypto';

const stamp = (d = new Date()) => d.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);

export function git(cwd, ...argv) {
  const r = spawnSync('git', ['-c', 'user.name=envy-eyes', '-c', 'user.email=envy-eyes@localhost', '-c', 'core.autocrlf=false', ...argv],
    { cwd, encoding: 'utf8', windowsHide: true });
  if (r.status !== 0) throw new Error(`git ${argv.join(' ')} failed in ${cwd}: ${r.stderr || r.error}`);
  return r.stdout;
}

export function readRun(dir) {
  return JSON.parse(readFileSync(join(dir, 'run.json'), 'utf8'));
}

export function writeRun(dir, run) {
  writeFileSync(join(dir, 'run.json'), JSON.stringify(run, null, 2) + '\n');
}

export function runDir(runsRoot, ref) {
  const dir = join(runsRoot, ...ref.split('/'));
  if (!existsSync(join(dir, 'run.json'))) throw new Error(`No run "${ref}" in ${runsRoot}`);
  return dir;
}

function newRunFolder(runsRoot, task, seat) {
  const base = `${seat.id}-${stamp()}`;
  let id = base;
  for (let n = 2; existsSync(join(runsRoot, task.name, id)); n++) id = `${base}-${n}`;
  const dir = join(runsRoot, task.name, id);
  mkdirSync(dir, { recursive: true });
  return { id, dir };
}

// Runs a headless seat's command with the brief. Returns what happened; never throws on seat failure.
// Placeholders: {brief} = brief text as one argument, {brief-file} = path to brief.md,
// {answer} = path the seat writes its answer to. Without {brief} or {brief-file}, the brief goes on stdin.
export const ARG_LIMIT = 30000; // Windows caps a whole command line near 32,767 characters.

// Upper bound on the quoted Windows command line: every quote and backslash may gain an escape,
// and every argument gains its surrounding quotes and a space.
export function commandLineBound(argv) {
  return argv.reduce((n, a) => n + a.length + (a.match(/["\\]/g) || []).length + 3, 0);
}

export function callSeat(seat, brief, cwd, answerFile, timeoutSec, briefFile = '') {
  const usesBriefArg = seat.command.includes('{brief}') || seat.command.includes('{brief-file}');
  const argv = seat.command.map((a) => (a === '{brief}' ? brief : a === '{brief-file}' ? briefFile : a === '{answer}' ? answerFile : a));
  const lineLength = commandLineBound(argv);
  if (lineLength > ARG_LIMIT)
    return { stdout: '', stderr: '', answer: '', tokens: null, seconds: 0,
      error: `command line would be up to ${lineLength} characters once quoted, too long for Windows; give this seat the brief on stdin or with {brief-file}` };
  const t0 = Date.now();
  const r = spawnSync(argv[0], argv.slice(1), {
    cwd, input: usesBriefArg ? '' : brief, encoding: 'utf8', timeout: timeoutSec * 1000,
    maxBuffer: 32 * 1024 * 1024, windowsHide: true,
  });
  const seconds = Math.round((Date.now() - t0) / 100) / 10;
  const stdout = r.stdout || '', stderr = r.stderr || '';
  let answer = stdout;
  if (seat.command.includes('{answer}')) answer = existsSync(answerFile) ? readFileSync(answerFile, 'utf8') : '';
  let tokens = null;
  if (seat.tokens) {
    const m = (stdout + '\n' + stderr).match(new RegExp(seat.tokens));
    if (m) tokens = Number(m[1].replace(/,/g, ''));
  }
  const error = r.error ? (r.error.code === 'ETIMEDOUT' ? `timed out after ${timeoutSec}s` : r.error.message)
    : r.status !== 0 ? `exited with code ${r.status}` : !answer.trim() ? 'empty answer' : null;
  return { stdout, stderr, answer, tokens, seconds, error };
}

export function handOver(task, seat, dir, kit) {
  const ref = `${task.name}/${dir.split(/[\\/]/).pop()}`;
  const lines = kit && kit.text
    ? [`Kit: ${kit.name}. Its method is already at the top of the brief; keep the seat's own setup to that kit.`]
    : [`Kit: ${kit ? kit.name : 'bare'}. Start the seat with no custom rules or skills loaded.`];
  lines.push(...(task.mode === 'workspace'
    ? [`Open this folder in ${seat.harness} as a fresh session:`, `  ${join(dir, 'workspace')}`,
       'Send it exactly: "Read BRIEF.md and do the task."']
    : [`Start a fresh session in ${seat.harness} and send it the whole of:`, `  ${join(dir, 'brief.md')}`,
       `Save its full reply, untouched, to:`, `  ${join(dir, 'answer.md')}`]));
  lines.push('Note any help you give it mid-run with --intervention "..." when you collect.',
    `When it finishes: node envy.mjs collect ${ref}`);
  return lines.join('\n');
}

// kit: a resolved kit from lib/kits.mjs ({name, text}); omitted means bare.
export function startRun(lab, task, seat, { timeoutSec = 600, kit = { name: 'bare', text: null } } = {}) {
  if (seat.kind === 'headless' && task.mode === 'workspace')
    throw new Error(`Seat ${seat.id} is headless with no file tools; it takes paste tasks only.`);
  const brief = withKit(kit, buildBrief(task));
  const { id, dir } = newRunFolder(lab.runs, task, seat);
  writeFileSync(join(dir, 'brief.md'), brief);
  const run = {
    task: task.name, family: task.family, mode: task.mode, run: id,
    seat: seat.id, seatFamily: seat.family, model: seat.model, harness: seat.harness, setup: seat.setup || '', kit: kit.name,
    kitHash: kit.text ? createHash('sha256').update(kit.text).digest('hex').slice(0, 12) : null,
    started: new Date().toISOString(), ended: null, seconds: null, tokens: null, interventions: [], status: 'started', error: null,
  };
  if (task.mode === 'workspace') {
    const ws = join(dir, 'workspace');
    cpSync(task.starter, ws, { recursive: true });
    writeFileSync(join(ws, 'BRIEF.md'), brief);
    git(ws, 'init', '-q');
    git(ws, 'add', '-A');
    git(ws, 'commit', '-q', '-m', 'baseline');
    run.baseline = git(ws, 'rev-parse', 'HEAD').trim();
  }
  writeRun(dir, run);
  if (seat.kind === 'manual') return { dir, run, handOver: handOver(task, seat, dir, kit) };

  const cwd = join(dir, 'empty');
  mkdirSync(cwd);
  const r = callSeat(seat, brief, cwd, join(dir, 'answer.md'), timeoutSec, join(dir, 'brief.md'));
  writeFileSync(join(dir, 'stdout.txt'), r.stdout);
  writeFileSync(join(dir, 'stderr.txt'), r.stderr);
  writeFileSync(join(dir, 'answer.md'), r.answer);
  Object.assign(run, { ended: new Date().toISOString(), seconds: r.seconds, tokens: r.tokens, status: r.error ? 'failed' : 'answered', error: r.error });
  writeRun(dir, run);
  if (r.error) return { dir, run };
  return { dir, run: collectRun(lab, dir) };
}

function runCheck(task, ws) {
  const r = spawnSync(process.execPath, [task.check], { cwd: ws, encoding: 'utf8', timeout: 120000, windowsHide: true });
  const passed = r.status === 0 && !r.error;
  const why = r.error ? (r.error.code === 'ETIMEDOUT' ? 'timed out after 120s' : r.error.message) : `exit ${r.status}`;
  writeFileSync(join(ws, '..', 'check.txt'), `${passed ? 'PASS' : 'FAIL'} (${why})\n\n${r.stdout || ''}${r.stderr || ''}`);
  return passed ? 'pass' : 'fail';
}

// Gathers a finished run's evidence. Safe to run again: evidence files are rebuilt, interventions only added.
//   answerFrom    copy this file into answer.md first (paste mode, manual seats)
//   interventions help a person gave the seat mid-run, in words
//   seconds, tokens  as reported by the harness, when the run's own clock is not the seat's
//   footprints    the seat's harness transcript (a sub-agent's agent-<id>.jsonl), copied in as transcript.jsonl;
//                 a run that already holds one has its footprints rebuilt on every collect
export function collectRun(lab, dir, { answerFrom, interventions = [], seconds, tokens, footprints } = {}) {
  for (const [name, v] of [['seconds', seconds], ['tokens', tokens]])
    if (v !== undefined && !(typeof v !== 'boolean' && Number.isFinite(Number(v)) && Number(v) >= 0))
      throw new Error(`--${name} must be a number`);
  if (footprints !== undefined && (typeof footprints !== 'string' || !existsSync(footprints) || !statSync(footprints).isFile()))
    throw new Error(`No transcript file at ${footprints}. Give --footprints the seat's agent-<id>.jsonl.`);
  const run = readRun(dir);
  const task = findTask(lab.tasks, run.task);
  if (answerFrom) {
    if (!existsSync(answerFrom)) throw new Error(`No answer file at ${answerFrom}`);
    cpSync(answerFrom, join(dir, 'answer.md'));
  }
  if (task.mode === 'paste') {
    const answerFile = join(dir, 'answer.md');
    const answer = existsSync(answerFile) ? readFileSync(answerFile, 'utf8') : '';
    if (!answer.trim()) throw new Error(`answer.md is empty in ${dir}. Save the seat's full reply there, or pass --answer <file>.`);
  } else {
    const ws = join(dir, 'workspace');
    git(ws, 'add', '-A');
    writeFileSync(join(dir, 'diff.patch'), git(ws, 'diff', '--cached', run.baseline));
    run.check = runCheck(task, ws);
  }
  const transcript = join(dir, 'transcript.jsonl');
  if (footprints && resolve(footprints) !== resolve(transcript)) cpSync(footprints, transcript);
  const found = saveFootprints(dir);
  if (found) {
    Object.assign(run, found.fields);
    run.map = saveMap(dir, found.mapText, found.calls, task.mode);
  }
  if (!run.ended) {
    run.ended = new Date().toISOString();
    run.seconds = Math.round((Date.parse(run.ended) - Date.parse(run.started)) / 1000);
    run.clock = 'wall time from start to collect, including hand-over';
  }
  if (seconds !== undefined) { run.seconds = Number(seconds); run.clock = 'reported by the harness'; }
  if (tokens !== undefined) run.tokens = Number(tokens);
  for (const i of interventions) if (i && !run.interventions.includes(i)) run.interventions.push(i);
  run.status = 'collected';
  writeRun(dir, run);
  return run;
}

// Closes a run that will never answer (eg. a safeguard stop or a crashed session), keeping why.
// Grading only takes collected runs, so an abandoned run is skipped from then on.
export function abandonRun(dir, reason) {
  if (!reason || reason === true) throw new Error('Say why with --reason "..."');
  const run = readRun(dir);
  if (run.status === 'collected') throw new Error('This run is collected; it already has a result.');
  if (run.status === 'abandoned') throw new Error(`This run was already abandoned: ${run.error}`);
  Object.assign(run, { status: 'abandoned', error: String(reason), ended: run.ended || new Date().toISOString() });
  writeRun(dir, run);
  return run;
}
