// The findings ledger: each observed difference between seats, kept as a result with its evidence.
// What a finding becomes (a build, a skill, a standing instruction, nothing) is decided later, by a person.

import { readFileSync, appendFileSync, existsSync } from 'node:fs';

export const STATUSES = ['Observed', 'Repeated', 'Validated', 'Rejected', 'Unresolved'];

export function countFindings(file) {
  return existsSync(file) ? (readFileSync(file, 'utf8').match(/^## F-\d+/gm) || []).length : 0;
}

export function addFinding(file, { title, status = 'Observed', seen, difference, destination = 'undecided', date = new Date() }) {
  const missing = [['title', title], ['seen', seen], ['difference', difference]].filter(([, v]) => !v || v === true).map(([k]) => `--${k}`);
  if (missing.length) throw new Error(`A finding needs ${missing.join(', ')}`);
  if (!STATUSES.includes(status)) throw new Error(`status must be one of ${STATUSES.join(', ')}`);
  // Next id after the highest one present, so a deleted entry's id is never reused.
  const ids = existsSync(file) ? [...readFileSync(file, 'utf8').matchAll(/^## F-(\d+)/gm)].map((m) => Number(m[1])) : [];
  const id = `F-${String(Math.max(0, ...ids) + 1).padStart(3, '0')}`;
  const day = date.toISOString().slice(0, 10);
  const oneLine = (s) => String(s).replace(/\s*\n\s*/g, ' ').trim();
  appendFileSync(file, `\n## ${id} · ${oneLine(title)}\n- status: ${status}\n- seen in: ${oneLine(seen)}\n- difference: ${oneLine(difference)}\n- destination: ${oneLine(destination)}\n- recorded: ${day}\n`);
  return id;
}
