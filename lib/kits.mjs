// Kits: the working method every seat in a batch carries, so setups are equal.
// kits.json in the lab root:
//   { "default": "lazy-librarian", "kits": { "bare": null, "lazy-librarian": "<path to a text file>" } }
// A relative path resolves from the lab root. A kit's text goes on top of the brief for every seat.

import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, isAbsolute, resolve } from 'node:path';
import { homedir } from 'node:os';

export function defaultKits() {
  return {
    default: 'lazy-librarian',
    kits: { bare: null, 'lazy-librarian': join(homedir(), '.claude', 'skills', 'lazy-librarian', 'SKILL.md') },
  };
}

export function kitsFile(lab) {
  return join(lab.root, 'kits.json');
}

export function loadKits(lab) {
  const file = kitsFile(lab);
  if (!existsSync(file)) throw new Error(`No kits.json in ${lab.root}. Run: node envy.mjs init`);
  const k = JSON.parse(readFileSync(file, 'utf8'));
  if (!k || typeof k.kits !== 'object' || !k.kits) throw new Error('kits.json needs a "kits" object');
  if (!(k.default in k.kits)) throw new Error(`kits.json default "${k.default}" is not one of its kits`);
  return k;
}

// The kit's name and text (null for a kit with no file, eg. bare). Unknown names and missing files are refused.
export function resolveKit(lab, name) {
  const k = loadKits(lab);
  const kit = name === undefined || name === true ? k.default : String(name);
  if (!(kit in k.kits)) throw new Error(`No kit "${kit}". Kits: ${Object.keys(k.kits).join(', ')}`);
  const path = k.kits[kit];
  if (path === null) return { name: kit, text: null };
  if (typeof path !== 'string') throw new Error(`kit "${kit}" must map to a file path or null`);
  const file = isAbsolute(path) ? path : resolve(lab.root, path);
  if (!existsSync(file) || !statSync(file).isFile()) throw new Error(`kit "${kit}" file not found: ${file}`);
  // Front matter is loader metadata, not method.
  const text = readFileSync(file, 'utf8').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim();
  return { name: kit, text };
}

export function withKit(kit, brief) {
  if (!kit.text) return brief;
  return `## Working method\n\nWork by this method throughout the task.\n\n${kit.text}\n\n---\n\n${brief}`;
}
