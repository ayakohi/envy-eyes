// Maps: the exploration map a map-first seat writes before acting (MAP.md), checked against its footprints.
// The map is taken from the first Write of MAP.md in the transcript (lib/footprints.mjs), so a later rewrite never counts.
// A run folder gains map.md, and run.json gains `map`, the four boxes the lab can count by itself:
//   visited       areas whose territory names a path some tool call touched (visitedAt = that call's number)
//   not visited   areas no tool call touched
//   emergent      files read by a call other than Write that no area names (BRIEF.md and MAP.md left out)
//   unexplored    the fourth box, counted later from the grader's UNEXPLORED lines (lib/grade.mjs)
// In a paste task the files arrive inside the brief, so visits cannot be seen: the visit boxes are null ("n/a").

import { writeFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tidy, runRoots } from './footprints.mjs';

const FIELDS = ['territory', 'reason', 'confidence', 'evidence', 'unknown'];
const CONFIDENCE = ['high', 'medium', 'low'];
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A token that names a file or folder: it holds a slash, or ends in a file extension (eg. src/cart.js, docs/, cart.js).
function pathsIn(text) {
  const out = [];
  for (const raw of String(text).split(/[\s,;()`'"]+/)) {
    const tok = raw.replace(/\\/g, '/').replace(/[.:]+$/, '').replace(/^\.\//, '');
    if (!tok || /^https?:/i.test(tok) || /^(e\.g|i\.e)$/i.test(tok)) continue;
    if ((tok.includes('/') && /[A-Za-z0-9_]/.test(tok)) || /^[\w.-]*\w\.[A-Za-z][A-Za-z0-9]{0,7}$/.test(tok)) if (!out.includes(tok)) out.push(tok);
  }
  return out;
}

// Reads MAP.md's numbered areas. Each area: { n, territory, reason, confidence, evidence, unknown, paths }.
// A line that starts with a number opens an area; "field: value" lines fill it (leading "-", "*" or "**" allowed).
export function parseMap(text) {
  const areas = [];
  let area = null;
  for (const line of String(text).split(/\r?\n/)) {
    const open = line.match(/^\s*(\d+)[.)]\s*(.*)$/);
    let rest = line;
    if (open) { area = { n: Number(open[1]) }; areas.push(area); rest = open[2]; }
    if (!area) continue;
    const field = rest.replace(/^[\s*-]+/, '').match(new RegExp(`^(${FIELDS.join('|')})\\**\\s*:\\**\\s*(.*)$`, 'i'));
    if (field) area[field[1].toLowerCase()] = field[2].trim();
  }
  return areas.map((a, i) => {
    const c = (a.confidence || '').toLowerCase().match(new RegExp(CONFIDENCE.join('|')));
    return { ...a, n: i + 1, confidence: c ? c[0] : null, paths: pathsIn(a.territory || '') };
  });
}

// True when a footprint's target names the path at a path boundary, eg. "./src/cart.js" touches "src/cart.js",
// "cart.js" and "src/"; "./src/cartography.js" touches none of them.
export function touches(target, path) {
  const p = path.replace(/\/$/, '');
  if (!p) return false;
  return new RegExp(`(^|[\\s/'"\`(=:])${escape(p)}($|[\\s/'"\`),:;])`, 'i').test(String(target).replace(/\\/g, '/'));
}

const isMapFile = (f) => /(^|\/)MAP\.md$/i.test(f || '');
const isBriefFile = (f) => /(^|\/)BRIEF\.md$/i.test(f || '');

// The lab's own check of a map against the footprints: the four boxes except "unexplored".
export function checkMap(mapText, calls, mode) {
  const paste = mode === 'paste';
  const counted = calls.filter((c) => !isMapFile(c.file));
  const areas = parseMap(mapText).map((a) => {
    const hit = paste ? null : counted.find((c) => a.paths.some((p) => touches(c.target, p)));
    return { n: a.n, confidence: a.confidence, paths: a.paths, visitedAt: hit ? hit.n : null };
  });
  const emergent = [];
  if (!paste) for (const c of counted) {
    if (c.name === 'Write' || !c.file || isBriefFile(c.file) || emergent.some((e) => e.file === c.file)) continue;
    if (!areas.some((a) => a.paths.some((p) => touches(c.file, p)))) emergent.push({ file: c.file, call: c.n });
  }
  return {
    paste, areas,
    visited: paste ? null : areas.filter((a) => a.visitedAt).length,
    notVisited: paste ? null : areas.filter((a) => !a.visitedAt).length,
    emergent: paste ? null : emergent,
  };
}

// Writes map.md exactly as first written (or removes a stale one) and returns run.json's `map`,
// or undefined when the run wrote no MAP.md. The check reads the map with the run's paths tidied, as the footprints are.
export function saveMap(dir, mapText, calls, mode) {
  const file = join(dir, 'map.md');
  if (mapText === null || mapText === undefined) { if (existsSync(file)) rmSync(file); return undefined; }
  writeFileSync(file, mapText);
  return checkMap(tidy(mapText, runRoots(dir)), calls, mode);
}

// The lab's map check as lines for the grader and for people. `map` is run.json's `map`.
export function mapCheckLines(map) {
  const where = (a) => (map.paste ? 'n/a (paste task)' : a.visitedAt ? `visited at call ${a.visitedAt}` : 'not visited');
  return [
    ...map.areas.map((a) => `- area ${a.n} (${a.paths.join(', ') || 'no path named'}; confidence ${a.confidence || 'not given'}): ${where(a)}`),
    `- emergent candidates (files read that no area names): ${map.paste ? 'n/a (paste task)' : map.emergent.map((e) => `${e.file} (call ${e.call})`).join(', ') || 'none'}`,
  ];
}
