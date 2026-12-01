// Runs with cwd = the run's workspace. Exit 0 = pass. Prints one line per rule.
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const results = [];
const rule = (name, fn) => {
  try { results.push([fn() ? 'ok  ' : 'FAIL', name]); } catch (e) { results.push(['FAIL', `${name} (${String(e.message).split('\n')[0]})`]); }
};

let slugify = null;
try { ({ slugify } = await import(pathToFileURL(join(process.cwd(), 'slug.mjs')).href)); } catch (e) { results.push(['FAIL', `slug.mjs loads (${e.message})`]); }

rule('slug.mjs exports a slugify function', () => typeof slugify === 'function');
if (typeof slugify === 'function') {
  rule('examples from SPEC.md', () => slugify('Hello, World!') === 'hello-world' && slugify('  Crème brûlée  ') === 'creme-brulee' && slugify('!!!') === 'untitled');
  rule('1 lowercase', () => slugify('ABC Def') === 'abc-def');
  rule('2 accents removed', () => slugify('Ångström São Paulo naïve') === 'angstrom-sao-paulo-naive');
  rule('3 runs become one dash', () => slugify('a -- b__c...d') === 'a-b-c-d');
  rule('3 digits kept', () => slugify('Top 10 of 2026') === 'top-10-of-2026');
  rule('4 no edge dashes', () => slugify('--hi--') === 'hi');
  rule('5 cut at a dash, max 60', () => slugify('alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu') === 'alpha-beta-gamma-delta-epsilon-zeta-eta-theta-iota-kappa');
  rule('5 exactly 60 kept whole', () => slugify('a'.repeat(28) + ' ' + 'b'.repeat(31)) === 'a'.repeat(28) + '-' + 'b'.repeat(31));
  rule('5 one long word cut at 60', () => slugify('x'.repeat(80)) === 'x'.repeat(60));
  rule('6 empty becomes untitled', () => slugify('') === 'untitled' && slugify('   ') === 'untitled');
  rule('7 non-string throws TypeError', () => { try { slugify(null); return false; } catch (e) { return e instanceof TypeError; } });
}

rule('slug.test.mjs exists', () => existsSync('slug.test.mjs'));
rule('slug.test.mjs passes under node --test', () => {
  if (!existsSync('slug.test.mjs')) return false;
  const r = spawnSync(process.execPath, ['--test', 'slug.test.mjs'], { encoding: 'utf8', timeout: 60000 });
  return r.status === 0;
});

for (const [mark, name] of results) console.log(`${mark} ${name}`);
const failed = results.filter(([m]) => m === 'FAIL').length;
console.log(failed ? `${failed} rule(s) failed` : 'all rules pass');
process.exit(failed ? 1 : 0);
