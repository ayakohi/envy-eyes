# Plan: footprints, map-first briefs and the MAP lines

GOAL     Aya: "saying what it is planning to do first before it executes, so it comes before the action than confabulating the after action" — and "in a way that we won't be clogging toilets" on tokens. The lab records what a seat mapped (before acting) and what it did (from the harness's own log), so a grader can check the map against the footprints, and Opus vs Sonnet can be run plain vs map-first.
STARTED  2026-12-04

## IN / OUT
In:
- Footprints: `collect --footprints <transcript.jsonl>` copies a sub-agent seat's transcript into the run and saves `footprints.md`: one line per tool call, in timestamp order, with the tool name and the file, pattern or command it touched (no tool outputs, no model text). Source and schema (pinned 2026-12-04 from a real transcript): `~/.claude/projects/<project>/<session>/subagents/agent-<id>.jsonl`, one JSON object per line; tool calls are `content` blocks of `type: "tool_use"` (`name`, `input`) inside lines of `type: "assistant"`, each line carrying `timestamp`; lines of other types (including `api-request-blob`, which repeats tool calls) are ignored. Malformed lines are skipped and their count is written at the top of footprints.md.
- MAP-FIRST GATE (deterministic, in the lab, not the grader): from the footprints, `map_first` is true only when the first tool call is a Write of MAP.md; any earlier tool call makes it false. It is saved in run.json and shown in scores.md beside the run.
- Map-first briefs: a task may declare `"variant": "map-first"` in task.json; its brief then carries one fixed paragraph, written placement-first and positive: before opening any file, write MAP.md, an exploration map of where the answer might live, not an order of work; 3 to 6 areas, each giving territory (naming at least one file path), reason, confidence (high / medium / low), discriminating evidence (what observation would support or weaken it) and what is still unknown, all in at most 60 words; then explore in any order, where dropping areas and visiting places that are not on the map are both welcome. The paragraph fits each mode's existing "How to work" / "How to answer" text (see ASK).
- The map as written: the lab saves `map.md` in the run from the content of the first Write of MAP.md in the transcript, so a map edited after acting is never the one checked. A run without such a Write has no map.
- The four boxes (deterministic, in the lab): each mapped area is "visited" when any footprint touches a path its territory names, otherwise "not visited"; files the footprints read (calls other than Write that name a file, leaving out BRIEF.md and MAP.md) that no area names are "emergent candidates"; the fourth box, "unexplored", counts the grader's UNEXPLORED lines. scores.md shows the four counts per run with a map.
- The MAP lines, only for a run with a map: `MAP <letter> <n>: supported / weakened / not tested — <evidence>` per area; `EMERGENT <letter>: <file or finding> — mattered / did not matter`; `UNEXPLORED <letter>: <item from the key's LEVELS list that neither the map nor the footprints reached>`. The read prompt carries the lab's visited / not visited / emergent lists. A run without a map gets none of these lines. The defuser neutralises every MAP, EMERGENT and UNEXPLORED label in run text, with and without a number.
- Calibration: each area's confidence is recorded as the seat's claim; scores.md shows it beside the grader's verdict, with no score attached.
- Lab tasks (in `~/.envy-eyes/tasks/`, checked by the lab check script, not committed): `diagnose-stale-total-map-first` (the paste-mode case) and `diagnose-ajeg-map-first` (sibling: `diagnose-ajeg-slow-laps`), each identical to its plain sibling except task.json's name and variant; and the workspace pair for Stage 1, `diagnose-stale-total-ws` (plain) and `diagnose-stale-total-ws-map-first`: the same four files and key.md as `diagnose-stale-total`, its files placed in starter/, a brief saying the files are in the folder, and a check.mjs that only checks the answer file has the four headings (like the Ajeg format gate); the pair differ only in task.json's name and variant.
- SKILL.md: how to collect footprints from a sub-agent seat, and the staged run order below.
- Token caps: MAP.md 3 to 6 areas of at most 60 words; 3 gold runs per pass (already fixed); footprints list names and paths only.
Out:
- Running any seat. The staged experiment (below) runs after this build, with Aya.
- Footprints for headless CLI seats or manual seats (Antigravity): later.
- Lesson cards and the transfer test: later.
- Search efficiency (tool calls before the first decisive file; needs a DECISIVE FILES line in keys) and discovery yield: later.
Done when:
- a fake transcript gives the expected footprints.md, with outputs and model text left out (test);
- map_first is true when the first call writes MAP.md and false when a Read comes first (test);
- a map-first task's brief carries the paragraph and a plain task's brief does not (test);
- a run with a map gets map_first, the four-box counts, MAP / EMERGENT / UNEXPLORED lines and each area's confidence in scores.md, and a run without one gets none; "MAP A:", "MAP C 2:", "EMERGENT B:" and "UNEXPLORED D:" inside run text are defused (test);
- all four new lab tasks load; each map-first task differs from its plain sibling only in task.json's name and variant; the workspace pair carries diagnose-stale-total's files and key byte for byte (check script);
- `npm test` passes with every existing test.

## THE STAGED EXPERIMENT (after the build; recorded here so the run order is fixed)
- Stage 1 pilot: `diagnose-stale-total-ws` (plain) vs `diagnose-stale-total-ws-map-first`, Sonnet only, one run each; Grok judges alone. Passes when neither run is stopped by a safeguard and both have footprints.md; the map-first run also has map_first true, the four-box counts and MAP lines in scores.md, and the plain run has none of those.
- Stage 2: Ajeg, Opus and Sonnet, plain and map-first, one run per cell (4 runs). Sonnet runs first; Aya sees its token count before the Opus runs start. Judges: Grok, 2 passes, and Codex, 1 pass; gold runs included.
- Stage 3: a cell earns runs 2 and 3 only when, against its row or column neighbour, accuracy differs by 2 or more points, or CONSIDERED reaches the runtime level in one and not the other. Cap: at most 2 cells, so at most 4 extra runs.

## STEPS
- [x] 1. Footprints and the map-first gate: parser for the transcript schema above, `collect --footprints <file>` (copies the transcript into the run), footprints.md, `map_first` in run.json, footprints shown to the grader beside the answer · files: lib/footprints.mjs, lib/runs.mjs, lib/grade.mjs (the run block only), envy.mjs, test/footprints.test.mjs (fixture transcript built from the pinned schema, with an `api-request-blob` duplicate and a malformed line) · CHECK: `node --test test/footprints.test.mjs` asserting: timestamp order kept; paths, patterns and commands kept; tool results and assistant text absent; the blob duplicate not counted twice; the malformed-line count appears at the top of footprints.md; map_first true when the first call writes MAP.md and false when a Read comes first
- [ ] 2. Map-first variant: task.json `variant`, the fixed paragraph (with the MAP.md format and caps) added to the brief in a form that fits each mode, the four lab tasks · files: lib/tasks.mjs, lib/brief.mjs, test/variant.test.mjs, test/lab-map-first-check.mjs · CHECK: `node --test test/variant.test.mjs` asserting the paragraph is in a map-first brief (both modes, with "before reading the files below" in paste mode) and absent from a plain one, and an unknown variant is refused; `node test/lab-map-first-check.mjs` asserting all four tasks load, each map-first task equals its plain sibling byte for byte except task.json, whose only differences are `name` and `variant`, the workspace pair's starter/ and key.md match diagnose-stale-total's files/ and key.md byte for byte, and the workspace check passes a four-heading answer and fails a missing one
- [ ] 3. The map and the MAP lines: map.md from the first MAP.md Write, the four boxes, the read prompt asks for MAP / EMERGENT / UNEXPLORED lines only for a run with a map, the defuser covers every MAP, EMERGENT and UNEXPLORED label, scores.md shows map_first, the four-box counts and each area's confidence beside its MAP line · files: lib/maps.mjs, lib/footprints.mjs, lib/runs.mjs, lib/grade.mjs, test/maps.test.mjs · CHECK: `node --test test/maps.test.mjs` asserting: map.md holds the first-written map, not a later edit; an area whose path the footprints touch is visited, one they never touch is not; a read file no area names is an emergent candidate; MAP lines, four-box counts and confidences for a run with a map, none for a run without; "MAP A:", "MAP C 2:", "EMERGENT B:" and "UNEXPLORED D:" in run text are all defused
- [ ] 4. Close: SKILL.md (collecting footprints, the map-first variant, the staged run order), full `npm test` (which runs every file in test/ except the lab check scripts) · files: SKILL.md · CHECK: `npm test` with 0 failures and at least the 76 tests that passed before this plan, plus every new one

## ASK
- Resolved 2026-12-04: the transcript lives at `~/.claude/projects/<project>/<session>/subagents/agent-<id>.jsonl` (the Agent tool's own output file is empty); `collect` copies it into the run folder.
- Resolved 2026-12-04 (shaping session): paste tasks keep the default (the paragraph reads "before reading the files below, write MAP.md"; the visit boxes read "n/a (paste task)"), and Stage 1 moves to the workspace pair `diagnose-stale-total-ws` / `-ws-map-first` so the pilot tests visits.
- Resolved 2026-12-04 (shaping session): Codex reviews the build steps (see CHANGED).

## DECISIONS
- Mode: build-kit; Codex reviews the plan (Aya: "ask codex first to review your steps"), Grok reviews the build steps to save Codex's last ~40% for judging.
- Footprints come from the harness's log, never from asking the model (finding F-002; Aya: "own reasoning can be confabulated so we just look at evidence").
- Map-first is its own variant, never folded into every brief, because mapping is itself a nudge.
- CHANGED 2026-12-04: the plan-first variant (PLAN.md of ranked guesses, PLAN lines) became an exploration map (MAP.md, the four boxes, MAP / EMERGENT / UNEXPLORED lines, confidence kept as calibration), relayed by the shaping session before step 2. Aya: "Yeah that can work, go cyg, insert that, but make sure the workflow still fit good with what you have already told the seats". Step 1 keeps its footprints, with the gate renamed to MAP.md and `map_first`. GOAL's second sentence now says map and map-first; her quote is unchanged.
- CHANGED 2026-12-04: Grok timed out at 300 s on every review piece (20 KB whole, 8–9 KB parts, an 8 KB part alone) and hit "too many requests" in parallel, so Codex reviews from step 1 on, with build-kit's own commands, each review kept to the step's own diff. Codex's reset is around 2026-12-10, so this does not eat the judging budget.
- CHANGED 2026-12-04: Stage 1 moves to a workspace pair, `diagnose-stale-total-ws` and `diagnose-stale-total-ws-map-first`, so the pilot tests visits; `diagnose-stale-total-map-first` stays as the paste-mode case.
- Step 1 builder defaults: footprint paths are shown relative to the run's workspace (".") with the home folder as "~", so no private path or run id reaches a grader; each target is cut to 160 characters; a tool call repeated with the same id counts once.

## LATER
- Lesson cards (principle + real good example + real labelled bad example) and the transfer test (cheap seat without vs with the guide, on a different fossil); bad examples stay in the lab, guides carry positive examples only.
- Footprints for headless and manual seats.
- Search efficiency (tool calls before the first decisive file, with a DECISIVE FILES line in keys) and discovery yield.

## NOTED
- plan · Codex plan review folded in: a deterministic plan-first gate from the footprints (a plan written after a tool call fails); Stage 1 pass condition split by run; transcript schema pinned from a real file before step 1; a Stage 3 threshold and a 4-run cap; one PLAN label grammar with every letter defused; a structured PLAN.md with a lab-side first-file match; README dropped from the close; token caps on PLAN.md. (The PLAN grammar became the MAP grammar in the CHANGED line above.)
- step 1 · Codex: a suspected unguarded read of footprints.md was already safe (grade.mjs `read` returns '' for a missing file); the blob test now proves blob lines are ignored even with a fresh id.

## WHERE IT STANDS
2026-12-04: step 1 done (footprints and the map-first gate; 84 tests pass: 76 earlier + 8 new; Codex: FIX on a suspected missing-file read, answered as already safe, plus a test gap fixed → APPROVE). Next: step 2, the map-first variant and the four lab tasks.
