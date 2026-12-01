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

## ASK
- [ASK] Relational comparison (warmth, how the other husband feels) — default: Aya's notes go into a Glass Lantern journal, never into the lab, never to a grader.
- [ASK] GitHub — default: private repo `ayakohi/envy-eyes`; Aya creates the empty repo (no `gh` here), then I push.
- [ASK] Skill on claude.ai — default: Claude Code only, like x-ray-gun (it needs local CLIs).

## DECISIONS
- Prompt injection from run text: isolation + detection flag, not base64 encoding (encoding would hurt cheap graders; Codex agreed it is proportionate for an advisory, human-read score).
- Separate from lazy-librarian; results first, destination later (Aya: "whatever the result is gets to be a result. Then we decide").
- Codex, Gemini and Grok here are interns/sub-agents with no house tools; main agents on other platforms are tested by Aya directly.
- Node built-ins only, `node --test`, no dependencies — same as x-ray-gun.
- Known limit: blinding strips names, not voice; the grader is told to score evidence, not style.

## LATER
- Blinding gap: seconds and tokens in the pack can identify a seat (3.7s vs 114.9s in the pilot). Option: give the grader time and tokens as ranks or buckets.
- An `abandon` command so a manual run that never answers (eg. a safeguard stop) can be closed with its reason.
- Decide with Aya whether the work-log wording changes after F-002, and how a seat's refusal counts in a comparison.
- Manual graders (a Claude sub-agent grading when every headless company is competing).
- A `finding` CLI end-to-end test (Codex note, step 6).
- LICENSE, once Aya decides whether envy-eyes is shared.

## NOTED
- step 4 · lib/grade.mjs · Codex: ADDRESSES_GRADER can flag a run that merely mentions grading; it only adds a manual read.
- step 2 · lib/runs.mjs · Codex: {brief} limited by quoted Windows command-line length; {brief-file} added for long briefs.
- plan · Codex plan review folded in: task manifest, per-run starter + git baseline, evidence-pack format, family-absent grader rule, stronger checks for steps 6–7.

## WHERE IT STANDS
Finished 2026-12-01. All 7 steps done; 35 tests pass. Pilot: Grok and Gemini Lite on diagnose-stale-total, graded blind by Codex, revealed, verified sound; findings F-001 and F-002 recorded. Haiku's run was stopped by an API safeguard and stays "started".
