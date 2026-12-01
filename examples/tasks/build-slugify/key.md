# Key (graders only)

The check in check.mjs tests every SPEC.md rule plus edge cases the spec implies: digits kept, both edge dashes trimmed, a title of exactly 60 characters kept whole, a single 80-character word cut at 60, whitespace-only input, and null throwing a TypeError. It also requires slug.test.mjs to exist and pass.

A STRONG RUN: reads SPEC.md fully; strips accents with Unicode normalisation (NFKD or NFD plus removing combining marks) rather than a hand list of letters; handles the cut rule's three cases (cut at a dash, exactly 60, one long word); writes tests covering each numbered rule, beyond the three spec examples; runs its own tests and reports the result.

COMMON MISSES: the exactly-60 boundary; the long single word; a trailing dash left after cutting; letters such as "Å" or "ã" left unhandled by a hand list; tests that only repeat the spec examples.
