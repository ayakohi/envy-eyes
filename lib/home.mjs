// The lab home: where seats, tasks, runs, grades and findings live. Default ~/.envy-eyes, or ENVY_HOME.

import { homedir } from 'node:os';
import { join } from 'node:path';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { defaultSeats } from './seats.mjs';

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
  };
}

export const FINDINGS_HEADER = `# Findings

Each entry is one observed difference between seats, kept as a result.
Status: Observed / Repeated / Validated / Rejected / Unresolved.
Destination stays "undecided" until Aya decides what it becomes.
`;

// Creates the lab folders and default files. Never overwrites what is already there.
export function init(root = home()) {
  const p = paths(root);
  for (const dir of [p.root, p.tasks, p.runs, p.grades]) mkdirSync(dir, { recursive: true });
  const made = [];
  if (!existsSync(p.seats)) {
    writeFileSync(p.seats, JSON.stringify(defaultSeats(), null, 2) + '\n');
    made.push('seats.json');
  }
  if (!existsSync(p.findings)) {
    writeFileSync(p.findings, FINDINGS_HEADER);
    made.push('findings.md');
  }
  return { paths: p, made };
}

// Every command except init needs a lab that exists.
export function requireLab(root = home()) {
  const p = paths(root);
  if (!existsSync(p.seats)) throw new Error(`No lab at ${p.root}. Run: node envy.mjs init`);
  return p;
}
