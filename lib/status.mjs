// One screen of where the lab stands: tasks, runs, grades and the findings count.

import { readdirSync, existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { loadTask } from './tasks.mjs';
import { readRun } from './runs.mjs';
import { countFindings } from './findings.mjs';

const dirs = (p) => (existsSync(p) ? readdirSync(p).filter((n) => statSync(join(p, n)).isDirectory()).sort() : []);

export function status(lab) {
  const out = [`Lab: ${lab.root}`, '', 'TASKS'];
  for (const name of dirs(lab.tasks)) {
    let line;
    try { const t = loadTask(join(lab.tasks, name)); line = `  ${name}  (${t.family}, ${t.mode})`; }
    catch { line = `  ${name}  (does not load: run any command on it to see why)`; }
    out.push(line);
    for (const id of dirs(join(lab.runs, name))) {
      const file = join(lab.runs, name, id, 'run.json');
      if (!existsSync(file)) continue;
      const r = readRun(join(lab.runs, name, id));
      const bits = [r.status, r.check && `check ${r.check}`, r.seconds != null && `${r.seconds}s`, r.tokens != null && `${r.tokens} tokens`,
        r.interventions.length && `${r.interventions.length} help`, r.error].filter(Boolean);
      out.push(`    ${name}/${id}  ${bits.join(', ')}`);
    }
  }
  out.push('', 'GRADES');
  const grades = dirs(lab.grades).filter((g) => existsSync(join(lab.grades, g, 'grade.json')));
  if (!grades.length) out.push('  none yet');
  for (const g of grades) {
    const grade = JSON.parse(readFileSync(join(lab.grades, g, 'grade.json'), 'utf8'));
    const revealed = existsSync(join(lab.grades, g, 'reveal.md')) ? 'revealed' : 'blind';
    out.push(`  ${g}  ${grade.runs} runs, graded by ${grade.grader}, ${revealed}${grade.error ? `, FAILED: ${grade.error}` : ''}`);
  }
  out.push('', `FINDINGS: ${countFindings(lab.findings)} in ${lab.findings}`);
  return out.join('\n');
}
