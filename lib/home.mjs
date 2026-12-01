// The lab home: where seats, tasks, runs, grades and findings live. Default ~/.envy-eyes, or ENVY_HOME.

import { homedir } from 'node:os';
import { join } from 'node:path';
import { existsSync, mkdirSync, writeFileSync, readdirSync, cpSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defaultSeats } from './seats.mjs';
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
  return { paths: p, made };
}

// Every command except init needs a lab that exists.
export function requireLab(root = home()) {
  const p = paths(root);
  if (!existsSync(p.seats)) throw new Error(`No lab at ${p.root}. Run: node envy.mjs init`);
  return p;
}
