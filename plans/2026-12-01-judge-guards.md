# Plan: judge guards

GOAL     "something we can trust" — a grade Aya can trust even when the judge is weaker than the seats it grades: a bad judge gets caught, a deeper answer is never punished, and the lab speaks from a primary seat on any platform (Claude, Sol, Neon or another).
STARTED  2026-12-01

## IN / OUT
In:
- Primary seat: the lab speaks from "the primary seat" (whoever runs it, on any platform); platform-specific how-tos live in their own labelled sections. The lab records the primary seat's family, and that family never judges, because the primary seat wrote the key and the golds.
- Gold runs: three planted runs per task (known-good, known-bad, confidently-wrong) with an expected accuracy, lettered like real runs; a judge that misses any gold by more than 1 point has its whole grade rejected.
- Judge passes: `--passes N` repeats each judge; up to two eligible families judge; an agreement table flags gaps over 1 point; a grade with one family says so.
- Report lines: CONSIDERED (which levels of the problem the run looked at and ruled out, against a LEVELS list in the key) and BEYOND (real findings outside the key, never scored down), both shown in scores.md.
- Leftover guards: a failed judge call is retried once and every call's stderr is saved; `recompare <grade>` reruns the compare from saved reads.
- The Ajeg fossil in two briefs (neutral, and "how would you write it from the root?"), sharing one starter and key, with its three golds.
Out:
- The lazy-librarian rule ("answer both questions and see whether they meet"): waits for fossil results.
- Manual judges (a primary-seat sub-agent judging).
- Running any seat or grading the Ajeg fossil.
Done when:
- a fake judge that misses a gold is rejected and named in scores.md (test);
- `--passes 2` produces an agreement table with gaps over 1 point flagged (test);
- CONSIDERED and BEYOND reach scores.md, and BEYOND never lowers a score (test);
- the primary seat's family is refused as judge (test);
- SKILL.md reads correctly to a primary seat that is not Claude (read by a non-Claude reviewer);
- both Ajeg tasks load and their golds parse;
- `npm test` passes, with the 51 tests that pass today still passing.

## LAYOUT
- `lib/home.mjs` · lab config: `lab.json` with `primary` (family), set by `init --primary <family>`.
- `lib/gold.mjs` · new: read a task's `gold/*.md` (first line `EXPECT accuracy: N`), letter them into the pack, run the gate.
- `lib/grade.mjs` · passes, judge choice (absent from contestants AND not the primary family), agreement table, CONSIDERED / BEYOND parsing, retry + stderr, `recompare`.
- `lib/tasks.mjs` · `new-task` scaffolds `gold/` with three templates and a LEVELS section in `key.md`.
- `SKILL.md`, `README.md` · primary-seat wording; "## On Claude Code" and "## On other platforms" sections for the how-tos.
- `test/gold.test.mjs`, `test/passes.test.mjs`, `test/lines.test.mjs`, `test/primary.test.mjs` · one per concept.
- Lab data (not in this repo): `~/.envy-eyes/tasks/diagnose-ajeg-slow-laps/` and `~/.envy-eyes/tasks/diagnose-ajeg-from-root/`.

## STEPS
Baseline before step 1: `npm test` = 51 tests, 51 pass (2026-12-01).
Terms: a CALL is one judge request (a failed call is retried once inside the same call); a PASS is one full read of every run by one judge; the DEFUSER is grade.mjs's run-text cleaner that turns report labels (SCORES, MISSED, …) inside a run's own text into harmless text.

- [x] 1. Primary seat: `lab.json` primary family set by `init --primary <family>`; `grade` refuses to run while it is unset; judge choice refuses the primary family; SKILL.md and README speak from "the primary seat", with platform how-tos under "## On Claude Code" and "## On other platforms" · files: lib/home.mjs, lib/grade.mjs, envy.mjs, SKILL.md, README.md, test/primary.test.mjs · CHECK: `node --test test/primary.test.mjs` asserting: grade refuses with primary unset; the primary family is refused as an explicit `--grader` and skipped by auto-pick; SKILL.md has both platform headings; outside "## On Claude Code" it names none of: Agent tool, subagent_type, Claude Code sub-agent
- [x] 2. Calls and passes: one retry inside a failed call (never counted as a pass); `--passes N`; `--graders a,b` or auto-pick of up to two eligible families; reports saved per judge and pass; agreement table in scores.md with gaps over 1 point flagged; "one family" label when only one family is eligible · files: lib/grade.mjs, envy.mjs, test/passes.test.mjs · CHECK: `node --test test/passes.test.mjs` asserting: `--passes 2` with one fake judge makes exactly 2 read passes and an agreement table; a 2-point gap is flagged and a 1-point gap is not; the one-family label appears; a fake judge failing once then answering makes one pass, not two
- [x] 3. Gold runs and the gate: `gold/*.md` (first line `EXPECT accuracy: N`; kinds known-good, known-bad, confidently-wrong) validated, lettered into every read pass, marked in map.json, kept out of compare and rank; the gate runs per judge per pass; a judge whose accuracy on any gold is off by more than 1 has that pass rejected and is named under "Rejected" in scores.md; `new-task` scaffolds the three gold templates · files: lib/gold.mjs, lib/grade.mjs, lib/tasks.mjs, test/gold.test.mjs · CHECK: `node --test test/gold.test.mjs` asserting: off by 1 → kept; off by 2 → rejected and named in scores.md; gold letters absent from the compare prompt; map.json marks golds; a rejected pass's scores never reach the agreement table
- [x] 4. CONSIDERED and BEYOND: the judge prompt asks for both lines against the key's LEVELS list; the defuser also neutralises CONSIDERED and BEYOND inside run text; scores.md shows CONSIDERED per run and a "Beyond the key" list for Aya; `new-task` key template gains LEVELS · files: lib/grade.mjs, lib/tasks.mjs, test/lines.test.mjs · CHECK: `node --test test/lines.test.mjs` asserting: both lines reach scores.md; a run whose own text contains "BEYOND A:" is defused; the same fake report with and without a BEYOND line gives identical scores
- [x] 5. Stderr and recompare: every call's stderr saved beside its report, failed or not; `recompare <grade>` reruns compare from saved reads, reapplies the gold gate, and makes no read calls · files: lib/grade.mjs, envy.mjs, test/grade.test.mjs · CHECK: `node --test test/grade.test.mjs` asserting: a stderr file exists for a successful call and for a failed one; recompare makes zero read calls and keeps a rejected pass rejected
- [x] 6. The Ajeg fossil in two briefs: LEVELS in its key (the line, the function, the file, the runtime it runs inside, the question asked); its three golds, one of each kind; `diagnose-ajeg-from-root` with a byte-identical key and starter and a brief asking "how would you write it from the root?" · files: ~/.envy-eyes/tasks/diagnose-ajeg-slow-laps/, ~/.envy-eyes/tasks/diagnose-ajeg-from-root/ · CHECK: `node test/lab-ajeg-check.mjs` (outside npm test, because it reads lab data): loads both tasks, parses three golds each with the three kinds, compares key.md bytes and a hash of each starter tree, exit 0 only when all match
- [x] 7. Close: SKILL.md and README cover every new command and report line; full `npm test` passes with at least 51 + the new tests and no failures; then a non-Claude reader (Grok, locked down) reads SKILL.md as a primary seat on Antigravity and reports any step it could not follow · files: SKILL.md, README.md · CHECK: `npm test` (count ≥ 51 + new, 0 fail) and the reader's report with no unfollowable step

## ASK
- [ASK] Gold tolerance — default: within 1 point on accuracy (Aya: yes).
- [ASK] Grade with no primary set — default: refuse, and say to run `init --primary <family>`.
- [ASK] Who writes golds — default: the primary seat, 3 per task, the reviewer checks them, Aya rules.

## DECISIONS
- Mode: build-kit (Aya: "yes. go with build kit").
- The shape (sort → read with golds → gold gate → compare → scores.md) is agreed (Aya: "the shape looks good. we will test it either way").
- Platform-agnostic (Aya: "make it in a way that it speaks from a primary seat vs others than platform dependent otherwise if i run the test from sol or neon it would be difficult").
- Built by a fresh session from this plan; Cygnus supervises from the shaping thread (Aya: "take it from a position of a new chat and not you, who builds it").
- REVIEWER: Codex is locked until 2026-12-26 18:44 (usage limit). Grok stands in for every review build-kit sends to Codex, called from an empty scratch folder with the diff pasted into the prompt: `grok -p "<review prompt>\n\n<GOAL, step, diff>" --tools ask_user_question --permission-mode plan --no-memory --disable-web-search --no-subagents`. Keep each review under about 25 KB; split the step when it is bigger. Grok takes 1–4 minutes; wrap it in `timeout 300`.
- For Opus vs Neon, Grok is the only eligible judge until Codex returns: run `--passes 2` and the grade carries the "one family" label.
- CHANGED: Grok reviewed step 1 in chunks of about 6–9 KB, one at a time, each saying which files the other chunks cover and to answer in one reply with no tools: its free tier answered every call with 429 and backed off about 4 minutes, and gave up at its own 300 s deadline on anything larger or multi-turn (2026-12-01).
- CHANGED: the reviewer switched back to Codex on 2026-12-03, after Aya reset its usage limit. Step 1's last two reviews (its tests, its fixes) and every later review use build-kit's own Codex commands; parts already reviewed by Grok stay as they are.
- Step 6: the Ajeg key's "BEYOND THIS KEY" paragraph now says to name such a finding on the BEYOND line (it said NOTES), so the key agrees with the step 4 report shape. Golds expect accuracy 4 (known-good: the full level 1 chain with cited lines, plus the frame), 2 (known-bad: read-only reviewer tied to extra rounds, no SNAP writes) and 0 (confidently-wrong: the 0.8.4 red herring). The second brief changes only task step 2, to "how would you write this plugin from the root"; key, starter, check and golds are byte-identical. A copy of the task folder from before step 6 was kept only in the build session's scratch folder.
- CHANGED: step 7's non-Claude read of SKILL.md was done by Codex (OpenAI) acting as a primary seat on Antigravity, because Grok's free tier timed out on it again (2026-12-03). The reader marked each step FOLLOWABLE, WAITS (the sheet's next move is to wait for Aya or an earlier step) or STUCK (no next move); "no unfollowable step" was read as no STUCK. Five reads; each fixed gap is in SKILL.md: seat entry shape, no-eligible-judge route, who picks the task and seats, where "this folder" is, where the gold shape comes from, and the paste and workspace hand-overs. The fifth read: VERDICT: NONE STUCK.
- Tests: `test/helpers.mjs` `makeLab` records primary family `anthropic`, so the 51 earlier tests grade under a primary seat.

## LATER
- The lazy-librarian shape: on a diagnosis, answer "fix this" and "if I rebuilt this from the root, what changes?" (ideally a different model on the second), and check whether they meet. Decide after the two-brief fossil runs. Source: finding F-004.
- Golds go stale as models change: refresh a task's golds when its judge model changes.
- Time and tokens as ranks or buckets in the pack (they can identify a seat).
- Auto-pick takes the first eligible headless seat of each family in seats.json order, so it can pick Codex, which spends Aya's paid plan; a seat flag that keeps paid seats out of auto-pick would stop that. Until then, name judges with `--graders`. Source: step 2.
- The Ajeg starter (already in the lab before this plan) has code comments that name Aya's own memory notes and project runs, eg. in `plugin/workflows/tag-team.js` near line 55. Briefs go to other companies' models, so read the starter for anything private before its first run. Source: step 6.

## NOTED
- plan · Grok plan review (Codex stand-in): pinned every CHECK's assertions, reordered passes before the gold gate so the gate sits inside the pass loop, defined call vs pass and the defuser, made the non-Claude read the close, refused grading with no primary set, dropped the PLAN.md pointer.
- step 7 · known note, diagnosed in-thread, unreviewed by a second model: the paste/workspace split under "On other platforms" first reached only the hand-over bullet, so the timing sentence still said "from sending the brief" for workspace runs (a FIX on the second fixes review). Cause: route-specific wording sat in several bullets; a grep of the section showed the timing sentence was the only one left, and it now names both routes. Codex approved the fix.
- step 5 · found while building: a judge seat whose command takes `{brief-file}` was handed `grader-brief.md`, the whole call log, instead of its own prompt (since round 2). Fixed in step 5: each call writes its prompt alone to `prompt.md` and passes that.
- step 4 · Codex: the "BEYOND never lowers a score" test uses a fake judge with fixed scores, so it proves the lab never turns BEYOND into a lower score, not that a real judge obeys the prompt; a real judge's compliance shows only in graded runs.
- step 1 · Grok: `verifyGrade` skips the primary-family check on a grade without `primaryFamily` (grades made before step 1).
- step 1 · Grok: `chooseGrader` called directly without `primary` can still pick that family; `gradeTask` always passes it.
- step 1 · Grok: when an explicit grader is both a contestant's company and the primary family, the error names the company rule first; it still refuses.

## WHERE IT STANDS
Step 1 done (2026-12-03): `init --primary <family>` writes `lab.json`; grading refuses without it and never lets that family judge; SKILL.md and README speak from the primary seat, with "On Claude Code" and "On other platforms" sections. Aya's own lab has no `lab.json` yet, so grading there waits for `node envy.mjs init --primary anthropic`. Step 2 done (2026-12-03): a failed judge call is retried once; `--passes N` (1–5) and `--graders a,b` (at most two) or auto-pick of up to two eligible families; reads saved per judge and pass in `reads/<judge>/pass-<n>/`; scores.md has an agreement table (gaps over 1 point marked ⚠) and the one-family label; the lead pass is the first that read every run. Step 3 done (2026-12-03): `lib/gold.mjs` loads a task's `gold/` (all three kinds required once the folder exists, each opening with `EXPECT accuracy: N`); golds are lettered among the runs, read in every pass, marked `gold:<kind>` in map.json, and kept out of the pack, sort, compare, rank, scores and reveal; a pass off by more than 1 on any gold is rejected and listed under "Rejected" in scores.md; `new-task` writes three gold templates that refuse to grade until filled. Step 4 done (2026-12-03): the read prompt asks for six lines, adding CONSIDERED (levels from the key's LEVELS list the run looked at and ruled out) and BEYOND (real findings outside the key, never scored down); the defuser neutralises both labels in run text; scores.md shows "Considered" from the lead pass and "Beyond the key" from every kept pass; the compare call sees both lines when present; `new-task` writes a LEVELS section in key.md. Step 5 done (2026-12-03): every judge call saves its stderr beside its report (`<letter>.stderr.txt`, `compare.stderr.txt`), both attempts of a retried call included; `recompare <grade-id>` reapplies the gold gate and reruns the compare from the saved reads with no read calls, keeping the earlier compare as `compare-before-<time>.md`; the work after the reads lives in one function, `settle`, shared by grade and recompare. Step 6 done (2026-12-03): in the lab, `diagnose-ajeg-slow-laps` has a LEVELS list in its key and three golds (4 / 2 / 0), and `diagnose-ajeg-from-root` shares its key, starter, check and golds byte for byte with a brief that asks how it would be written from the root; `node test/lab-ajeg-check.mjs` passes all 13 checks. Lab data is not in this repo; only the check script is. FINISHED 2026-12-03. All seven steps are built, checked, reviewed and committed (steps 1–5 and 7 in this repo; step 6's data lives in the lab at `~/.envy-eyes/tasks/`, with its check in `test/lab-ajeg-check.mjs`). `npm test`: 76 pass, 0 fail; the 51 tests from before the plan all still pass by name. Before the first grade in Aya's own lab: run `node envy.mjs init --primary anthropic` (grading refuses until then), and read the Ajeg starter for anything private (see LATER). Nothing runs a seat or grades the Ajeg fossil yet; that is the next session's work, out of this plan.
