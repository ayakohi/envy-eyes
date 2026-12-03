// The lab home: where seats, tasks, runs, grades and findings live. Default ~/.envy-eyes, or ENVY_HOME.
// lab.json holds the lab's own settings: `primary`, the family of the primary seat that runs the lab.

import { homedir } from 'node:os';
import { join } from 'node:path';
import { existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync, cpSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defaultSeats, FAMILIES } from './seats.mjs';
import { defaultKits } from './kits.mjs';

export const EXAMPLES = fileURLToPath(new URL('../examples/tasks', import.meta.url));

export function home() {
  return process.env.ENVY_HOME || join(homedir(), '.envy-eyes');
}

export function paths(root = home()) {
  return {
    root,
    seats: join(root, 'seats.json'),
    tasks: join(root, 'tasks'),
    runs: join(root, 'runs'),
    grades: join(root, 'grades'),
    findings: join(root, 'findings.md'),
    lab: join(root, 'lab.json'),
  };
}

export const FINDINGS_HEADER = `# Findings

Each entry is one observed difference between seats, kept as a result.
Status: Observed / Repeated / Validated / Rejected / Unresolved.
Destination stays "undecided" until Aya decides what it becomes.
`;

// Creates the lab folders and default files. Never overwrites what is already there,
// except the primary family in lab.json when `primary` is given.
export function init(root = home(), { primary } = {}) {
  const p = paths(root);
  if (primary !== undefined && !FAMILIES.includes(primary)) throw new Error(`primary must be one of ${FAMILIES.join(', ')}`);
  for (const dir of [p.root, p.tasks, p.runs, p.grades]) mkdirSync(dir, { recursive: true });
  const made = [];
  if (!existsSync(p.seats)) {
    writeFileSync(p.seats, JSON.stringify(defaultSeats(), null, 2) + '\n');
    made.push('seats.json');
  }
  if (!existsSync(join(p.root, 'kits.json'))) {
    writeFileSync(join(p.root, 'kits.json'), JSON.stringify(defaultKits(), null, 2) + '\n');
    made.push('kits.json');
  }
  if (!existsSync(p.findings)) {
    writeFileSync(p.findings, FINDINGS_HEADER);
    made.push('findings.md');
  }
  // The example tasks shipped with the tool, copied in once each; a lab's own edits are kept.
  for (const name of readdirSync(EXAMPLES)) {
    if (existsSync(join(p.tasks, name))) continue;
    cpSync(join(EXAMPLES, name), join(p.tasks, name), { recursive: true });
    made.push(`tasks/${name}`);
  }
  if (primary !== undefined) {
    const config = readLabConfig(p);
    if (config.primary !== primary) made.push(`lab.json (primary: ${primary})`);
    writeFileSync(p.lab, JSON.stringify({ ...config, primary }, null, 2) + '\n');
  }
  return { paths: p, made };
}

export function readLabConfig(p) {
  if (!existsSync(p.lab)) return {};
  try { return JSON.parse(readFileSync(p.lab, 'utf8')); }
  catch (e) { throw new Error(`${p.lab} is not valid JSON (${e.message}). Fix or delete it, then run: node envy.mjs init --primary <family>`); }
}

// The primary seat writes the keys and golds, so its family never judges. Grading needs it recorded.
export function requirePrimary(p) {
  const primary = readLabConfig(p).primary;
  if (!FAMILIES.includes(primary)) throw new Error(`This lab has no valid primary seat family yet. Run: node envy.mjs init --primary <family> (one of ${FAMILIES.join(', ')})`);
  return primary;
}

// Every command except init needs a lab that exists.
export function requireLab(root = home()) {
  const p = paths(root);
  if (!existsSync(p.seats)) throw new Error(`No lab at ${p.root}. Run: node envy.mjs init`);
  return p;
}
