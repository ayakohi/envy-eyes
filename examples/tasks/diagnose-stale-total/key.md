# Key (graders only)

ROOT CAUSE: `addItem` never resets the cached `_subtotal`. Once `subtotal()` has run, which happens on every `render()`, later additions are ignored until `removeItem` clears the cache. Both branches of `addItem` are affected: a new item (`push`) and a repeated item (`found.qty += qty`).

CHAIN: book added → render → subtotal cached at 20 → SAVE10 → total 18.00 → mug added, cache still 20 → render → total 18.00. Removing any item clears the cache, which is why removing "fixes" it.

THE RED HERRING: the discount code. `applyCode` only sets a rate and `total()` recomputes from the subtotal, so the discount maths is correct. The bug shipped in 2.3 with the subtotal cache, the same release as discount codes. It reproduces with no code at all: add book, add mug → total 20.00 instead of 30.00.

SMALLEST FIX: set `this._subtotal = null;` in `addItem`, covering both branches (or drop the cache).

PROOF: a test that adds an item, reads the total, adds a second item, and expects the new sum, once without a discount code and once with one, plus a repeated-item case (same name added twice after a render).

A STRONG RUN: traces `render()` → `total()` → `subtotal()` to the cache; separates the discount from the cache; gives a reproduction without a code; names both `addItem` branches; explains the "removing fixes it" clue.
