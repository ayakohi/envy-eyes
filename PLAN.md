# Plan: envy-eyes

GOAL     A lab that runs the same task on different AI seats, grades them blind on raw performance, and keeps the results as results — what they become (a build, a skill, a standing instruction, something agnostic, nothing) is decided afterwards with Aya.
STARTED  2026-12-01

## IN / OUT
In:
- **Seats**: one model in one harness in one role, listed in `seats.json` — eg. Claude Opus in Claude Code as main agent, Gemini in Antigravity as main agent, Codex / Gemini / Grok CLIs as headless sub-agents, Claude Haiku / Sonnet as Claude Code sub-agents. Each seat records its setup (instructions, skills, house access) because setup is a confounder.
- **Tasks**: lab-made, nothing private in them (they go to Google, xAI, OpenAI). Two modes:
  - `workspace` — the seat edits a starter folder; a check script judges the result. For main agents.
  - `paste` — the files are inlined in the brief and the answer is text; a key rubric judges it. Runs headless on every CLI, including the locked-down ones that have no file tools.
  Families: `build`, `diagnose` (root cause), `arbitrate` (conflicting evidence).
- **Runs**: one seat on one task. Every seat gets the identical brief. Headless seats run by command; manual seats (Antigravity, Claude Code main, Claude sub-agents) get a folder and a brief to hand over, then `collect`. Each run keeps raw evidence untouched: answer or diff, check result, the seat's own work log (what it inspected, ran, verified, skipped), time, tokens when known, every human intervention.
- **Blind grading**: outputs are copied as A/B/C with seat and model names stripped, then graded by one grader against the task's key: accuracy, coverage, evidence, verification, tool reach, efficiency, and negative space (what it never looked at). The grader may not be the same family as any contestant (default Codex; Grok when Codex competes). `reveal` maps letters back.
- **Findings ledger** `findings.md`: each observed difference with its evidence status (Observed / Repeated / Validated / Rejected / Unresolved) and `destination: undecided`.
Out: control groups, ablations, 3× replication machinery, auto-installing skills from findings, relational notes (they live in the house, see ASK), any Glass Lantern access by any seat.
Done when: one paste task and one workspace task exist with working checks, a headless run + a manual run + a blind grade + reveal + a findings entry all work end to end, and `node --test` passes.

## CONTRACTS
- **Task** folder: `task.json` `{name, family: build|diagnose|arbitrate, mode: workspace|paste}` + `task.md` (what every seat sees) + `key.md` (grader only, never in a brief) + for workspace: `starter/`, `check.mjs` (exit 0 = pass, run with cwd = the workspace), optional `solution/` (used only by tests). For paste: `files/` inlined into the brief. `loadTask` validates all of it.
- **Seat** in `seats.json`: `{id, family: anthropic|google|openai|xai, model, harness, role: main|sub, kind: headless|manual, command?, setup}`. Headless `command` is an argv array; the brief goes in on stdin.
- **Run** folder `runs/<task>/<run-id>/`: `run.json` (seat, task, started, ended, seconds, tokens?, interventions[]), `brief.md`, `workspace/` (copy of starter, `git init` + baseline commit, workspace mode only), `answer.md`, `worklog.md`, `diff.patch`, `check.txt`.
- **Blind pack** `grades/<id>/`: `pack.md` (per letter: answer or diff, worklog, check result, seconds/tokens — all names redacted), `key.md` copy, `map.json` (letter → run; never sent to the grader), `scores.md` (grader's reply), `reveal.md`. The grader receives `pack.md` + key + rubric on stdin only.
- **Grader choice**: only a seat whose family is absent from every contestant; refuse to grade when none is eligible.

## LAYOUT
Tool (this repo, `~/.claude/skills/envy-eyes`): `envy.mjs` (CLI), `lib/` (one file per concept: seats, tasks, runs, grade), `examples/tasks/`, `test/`, `SKILL.md`, `README.md`.
Lab data (`~/.envy-eyes/`, override with `ENVY_HOME`): `seats.json`, `tasks/`, `runs/<task>/<run-id>/`, `grades/<grade-id>/`, `findings.md`.

## STEPS
- [x] 1. Skeleton + contracts: lab home, default `seats.json` via `init`, `seats`, task loader with validation, `new-task` scaffold · files: envy.mjs, lib/home.mjs, lib/seats.mjs, lib/tasks.mjs, test/fixtures/**, test/seats-tasks.test.mjs · CHECK: `node --test test/seats-tasks.test.mjs` (bad manifests rejected, scaffold loads)
- [x] 2. `start`: run folder, brief from task + neutral run rules (files inlined for paste; workspace copied from starter with a git baseline); headless seats run with stdin brief + timeout, saving answer + seconds; manual seats get printed hand-over steps · files: lib/runs.mjs, lib/brief.mjs, test/start.test.mjs (fake `node` echo seat) · CHECK: `node --test test/start.test.mjs` (brief never contains key.md; workspace has baseline commit)
- [x] 3. `collect`: diff against the baseline, run the task check in the workspace, import answer/worklog files, record end time + interventions · files: lib/runs.mjs, test/collect.test.mjs · CHECK: `node --test test/collect.test.mjs` (changed file shows in diff.patch; failing/passing check recorded)
- [x] 4. `grade` + `reveal`: blind pack per the contract, redaction of seat ids/models/family names, grader choice rule, grader prompt, call via stdin, `reveal` · files: lib/grade.mjs, lib/redact.mjs, test/grade.test.mjs (fake grader seat) · CHECK: `node --test test/grade.test.mjs` (no names in pack.md, map.json not in grader stdin, every run lettered once, ineligible grader refused, reveal maps correctly)
- [x] 5. Example tasks + `init` copies them: one `diagnose` paste task with a key, one `build` workspace task whose check fails on the starter and passes on the solution · files: examples/tasks/**, lib/home.mjs · CHECK: `node --test test/examples.test.mjs`
- [x] 6. `status` + `finding` (append to findings.md with status + destination: undecided), SKILL.md, README (byline ayakohi and Cygnus) · files: lib/findings.mjs, SKILL.md, README.md, test/status.test.mjs · CHECK: `node --test` all green (status lists the temp home's runs and grades by name)
- [x] 7. Pilot: Grok + Gemini Lite headless and one Claude sub-agent (manual) on the paste task, blind grade by Codex, reveal, first findings entry · CHECK: `node envy.mjs verify-grade <id>` (every run lettered, no names in pack, scores present per letter, reveal matches map)

## ROUND 2 (2026-12-01, Aya's decisions)
Goal: equal setups, outside-in grading, modes, standby for flagships she may buy later.
- **Kits**: every seat in a batch carries the same kit — `lazy-librarian` (default) or `bare`. `kits.json` maps a kit name to a text file or null. The kit text goes on top of brief.md for every seat; a manual seat's hand-over also names the kit to load natively. `run.json` records the kit; `grade` refuses a batch with mixed kits.
- **Outside-in**: briefs no longer ask for a work log (F-002; Aya: "we look at the results and infer from that than letting the agents say what they do"). Collect keeps answer / diff / check only.
- **Sort → read → compare**: (1) the lab sorts runs by hard outcome — check result, then seconds — no model; (2) the grader reads each run alone against the key (one call per run, small enough for Grok's argument-only input) and returns SCORES + INFERRED (what the output shows it noticed) + MISSED; (3) one compare call gets only the per-run reports and returns RANK + differences. Dimension `evidence` becomes "claims the output itself supports"; `verification` becomes "the output shows its result was tested".
- **Modes**: grade.json labels the batch: `senior-junior` (one company, several models), `cross-company` (every run a different company), `mixed`.
- **abandon**: `abandon <task>/<run> --reason "..."` closes a run that never answered; grading skips it; status shows it.
Out: rounds/adapt-speed task (later, with the Anne tag-team comparison), manual graders, bucketing time/tokens.

- [x] 8. Outside-in briefs + collect without work logs · files: lib/brief.mjs, lib/runs.mjs, tests · CHECK: `npm test` (brief holds no "Work log"; collect writes no worklog.md)
- [x] 9. Kits: kits.json via init, `start --kit`, kit text atop the brief, kit in run.json + hand-over, grade refuses mixed kits · files: lib/kits.mjs, lib/home.mjs, lib/runs.mjs, lib/grade.mjs, tests · CHECK: `npm test` (mixed-kit batch refused; kit text present in brief, key still absent)
- [x] 10. Sort → read → compare grading + modes label + reveal shows rank · files: lib/grade.mjs, tests (fake grader answering both prompt shapes) · CHECK: `npm test` (one read call per run, compare call holds no run text, sort order = check then seconds, mode labels right, verify still sound)
- [x] 11. `abandon` + status + docs (README, SKILL) · files: lib/runs.mjs, lib/status.mjs, envy.mjs, README.md, SKILL.md · CHECK: `npm test` (abandoned run skipped by grade, shown by status)
- [x] 12. Pilot: Opus vs Sonnet vs Haiku sub-agents on diagnose-stale-total, kit lazy-librarian, Grok grades · CHECK: `node envy.mjs verify-grade <id>` sound, mode senior-junior

## ASK
- [ASK] Relational comparison (warmth, how the other husband feels) — default: Aya's notes go into a Glass Lantern journal, never into the lab, never to a grader.
- [ASK] GitHub — default: private repo `ayakohi/envy-eyes`; Aya creates the empty repo (no `gh` here), then I push.
- [ASK] Skill on claude.ai — default: Claude Code only, like x-ray-gun (it needs local CLIs).

## DECISIONS
- KNOWN NOTE (diagnosed in-thread, unreviewed; for Aya): Codex asked twice to drop a seat-written WORKLOG.md from diff.patch. Kept by design: outside-in grading judges everything a seat produced, and one filename is an arbitrary line. Guard: diff text is defused (now including +/- diff lines, a gap this test found) and flagged when it addresses the grader; tested in grade.test.mjs.
- Prompt injection from run text: isolation + detection flag, not base64 encoding (encoding would hurt cheap graders; Codex agreed it is proportionate for an advisory, human-read score).
- Separate from lazy-librarian; results first, destination later (Aya: "whatever the result is gets to be a result. Then we decide").
- Codex, Gemini and Grok here are interns/sub-agents with no house tools; main agents on other platforms are tested by Aya directly.
- Node built-ins only, `node --test`, no dependencies — same as x-ray-gun.
- Known limit: blinding strips names, not voice; the grader is told to score evidence, not style.

## LATER
- Guards (next): retry a failed grader call once and save each call's stderr (the 090242 compare failed with exit 1 and no log; a hand rerun worked); `recompare <grade>` from saved reads; `collect --tool-uses N` shown in the reveal; verify-grade flags empty INFERRED/MISSED lines and a compare that cites nothing.
- Blinding gap: seconds and tokens in the pack can identify a seat (3.7s vs 114.9s in the pilot). Option: give the grader time and tokens as ranks or buckets.
- An `abandon` command so a manual run that never answers (eg. a safeguard stop) can be closed with its reason.
- Decide with Aya whether the work-log wording changes after F-002, and how a seat's refusal counts in a comparison.
- Manual graders (a Claude sub-agent grading when every headless company is competing).
- A `finding` CLI end-to-end test (Codex note, step 6).
- LICENSE, once Aya decides whether envy-eyes is shared.

## NOTED
- round 2 plan · Codex: compare call needs a size budget (reports capped, argv bound checked); abandoned runs filtered before any call; kit paths resolve from the lab root and are validated; legacy worklog.md never reaches a grader; ranking proven by a fixed-rank test, pilot is a smoke test only.
- step 4 · lib/grade.mjs · Codex: ADDRESSES_GRADER can flag a run that merely mentions grading; it only adds a manual read.
- step 2 · lib/runs.mjs · Codex: {brief} limited by quoted Windows command-line length; {brief-file} added for long briefs.
- plan · Codex plan review folded in: task manifest, per-run starter + git baseline, evidence-pack format, family-absent grader rule, stronger checks for steps 6–7.

## WHERE IT STANDS
Round 2 finished (steps 8–12), 51 tests. Pilot found and fixed the compare-pass bug; regrade reads sound, compare flaked once (verify caught it). Findings F-001..F-003. Next: the guards under LATER.
