// Checks the map-first lab tasks (not part of npm test, because it reads lab data in ~/.envy-eyes/tasks):
// each map-first task equals its plain sibling byte for byte, except task.json, which differs only in name and variant;
// the workspace pair carries diagnose-stale-total's files and key byte for byte; its check gates the answer's format only.
// Run: node test/lab-map-first-check.mjs   (exit 0 only when every check holds)

import { readFileSync, writeFileSync, cpSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { paths } from '../lib/home.mjs';
import { findTask } from '../lib/tasks.mjs';
import { buildBrief, MAP_FIRST_HEADING } from '../lib/brief.mjs';
import { treeHash, tmp } from './helpers.mjs';

const PAIRS = [
  ['diagnose-stale-total', 'diagnose-stale-total-map-first'],
  ['diagnose-ajeg-slow-laps', 'diagnose-ajeg-map-first'],
  ['diagnose-stale-total-ws', 'diagnose-stale-total-ws-map-first'],
];
const problems = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) problems.push(what); };
const load = (name) => { try { return findTask(paths().tasks, name); } catch (e) { check(false, `${name} loads (${e.message.split('\n')[0]})`); return null; } };
const manifest = (t) => JSON.parse(readFileSync(join(t.dir, 'task.json'), 'utf8'));

for (const [plainName, mapName] of PAIRS) {
  const [plain, map] = [load(plainName), load(mapName)];
  if (!plain || !map) continue;
  check(true, `${plainName} and ${mapName} load (${map.mode})`);
  const [hp, hm] = [plain.dir, map.dir].map((d) => treeHash(d, ['task.json']));
  check(hp.hash === hm.hash, `${mapName} equals ${plainName} byte for byte outside task.json (${hp.count} files)`);
  const [mp, mm] = [manifest(plain), manifest(map)];
  const keys = [...new Set([...Object.keys(mp), ...Object.keys(mm)])].filter((k) => JSON.stringify(mp[k]) !== JSON.stringify(mm[k])).sort();
  check(JSON.stringify(keys) === '["name","variant"]' && mm.name === mapName && mm.variant === 'map-first' && !('variant' in mp),
    `task.json differs only in name and variant (differs in: ${keys.join(', ') || 'nothing'})`);
  check(!buildBrief(plain).includes(MAP_FIRST_HEADING) && buildBrief(map).includes(MAP_FIRST_HEADING), `only ${mapName}'s brief carries the map section`);
}

// The workspace pair: diagnose-stale-total's files and key, moved into a folder the seat explores.
const [paste, ws] = [load('diagnose-stale-total'), load('diagnose-stale-total-ws')];
if (paste && ws) {
  check(ws.mode === 'workspace' && ws.family === paste.family, `diagnose-stale-total-ws is a ${paste.family} workspace task`);
  const [hf, hs] = [treeHash(paste.files), treeHash(ws.starter)];
  check(hf.hash === hs.hash, `its starter/ equals diagnose-stale-total's files/ byte for byte (${hs.count} files)`);
  check(readFileSync(paste.keyMd).equals(readFileSync(ws.keyMd)), 'its key.md equals diagnose-stale-total\'s byte for byte');
  check(/the folder you are in holds/i.test(readFileSync(ws.taskMd, 'utf8')) && /DIAGNOSIS\.md/.test(readFileSync(ws.taskMd, 'utf8')),
    'its brief says the files are in the folder and names DIAGNOSIS.md');
  const runCheck = (answer) => {
    const dir = tmp();
    cpSync(ws.starter, dir, { recursive: true });
    if (answer !== null) writeFileSync(join(dir, 'DIAGNOSIS.md'), answer);
    return spawnSync(process.execPath, [ws.check], { cwd: dir, encoding: 'utf8', windowsHide: true }).status;
  };
  check(runCheck('## Root cause\nx\n## Chain\nx\n## Fix\nx\n## Proof\nx\n') === 0, 'its check passes an answer with the four headings');
  check(runCheck('## Root cause\nx\n## Fix\nx\n') !== 0, 'its check fails an answer missing headings');
  check(runCheck(null) !== 0, 'its check fails when DIAGNOSIS.md is missing');
}

console.log(problems.length ? `\n${problems.length} check(s) failed.` : '\nAll checks hold.');
process.exit(problems.length ? 1 : 0);
