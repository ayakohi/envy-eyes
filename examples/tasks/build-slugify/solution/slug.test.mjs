import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slugify } from './slug.mjs';

test('examples from the spec', () => {
  assert.equal(slugify('Hello, World!'), 'hello-world');
  assert.equal(slugify('  Crème brûlée  '), 'creme-brulee');
  assert.equal(slugify('!!!'), 'untitled');
});

test('length limit cuts at a dash, never inside a word', () => {
  assert.equal(slugify('alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu'),
    'alpha-beta-gamma-delta-epsilon-zeta-eta-theta-iota-kappa');
  assert.equal(slugify('x'.repeat(80)), 'x'.repeat(60));
});

test('non-strings throw', () => {
  assert.throws(() => slugify(5), TypeError);
});
