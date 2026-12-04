# Plan: footprints, plan-first briefs and the PLAN line

GOAL     Aya: "saying what it is planning to do first before it executes, so it comes before the action than confabulating the after action" — and "in a way that we won't be clogging toilets" on tokens. The lab records what a seat planned (before acting) and what it did (from the harness's own log), so a grader can check plan against footprints, and Opus vs Sonnet can be run plain vs plan-first.
STARTED  2026-12-04

## IN / OUT
In:
- Footprints: `collect --footprints <transcript.jsonl>` copies a sub-agent seat's transcript into the run and saves `footprints.md`: one line per tool call, in timestamp order, with the tool name and the file, pattern or command it touched (no tool outputs, no model text). Source and schema (pinned 2026-12-04 from a real transcript): `~/.claude/projects/<project>/<session>/subagents/agent-<id>.jsonl`, one JSON object per line; tool calls are `content` blocks of `type: "tool_use"` (`name`, `input`) inside lines of `type: "assistant"`, each line carrying `timestamp`; lines of other types (including `api-request-blob`, which repeats tool calls) are ignored. Malformed lines are skipped and their count is written at the top of footprints.md.
- PLAN-FIRST GATE (deterministic, in the lab, not the grader): from the footprints, `plan_first` is true only when the first tool call is a Write of PLAN.md; any earlier Read, Grep, Glob or Bash makes it false. It is saved in run.json and shown in scores.md beside the run.
- Plan-first briefs: a task may declare `"variant": "plan-first"` in task.json; its brief then carries one fixed paragraph asking for PLAN.md (up to 5 ranked guesses for the cause, the first file to open for each, what would rule each out) before any file is opened.
- The PLAN line: PLAN.md has a fixed format (a numbered list, at most 5 guesses, each at most 40 words, each with a `first file:` line). The lab matches each guess's first file against the footprints (opened or not, and at which call). The grader then writes `PLAN <letter> <n>: confirmed / ruled out / not reached — <evidence>` per guess, using those matches. Runs without PLAN.md get no PLAN line. The defuser neutralises any `PLAN <letter>` or `PLAN <letter> <n>` label inside run text.
- Two lab tasks: `diagnose-stale-total-plan-first` and `diagnose-ajeg-plan-first`, each identical to its plain sibling except task.json's variant.
- SKILL.md: how to collect footprints from a sub-agent seat, and the staged run order below.
- Token caps: PLAN.md at most 5 guesses of 40 words; 3 gold runs per pass (already fixed); footprints list names and paths only.
Out:
- Running any seat. The staged experiment (below) runs after this build, with Aya.
- Footprints for headless CLI seats or manual seats (Antigravity): later.
- Lesson cards and the transfer test: later.
Done when:
- a fake transcript gives the expected footprints.md, with outputs and model text left out (test);
- a plan-first task's brief carries the paragraph and a plain task's brief does not (test);
- a run with PLAN.md gets PLAN lines in scores.md and a run without it gets none, and "PLAN A:" inside run text is defused (test);
- both new lab tasks load and differ from their siblings only in task.json's variant (check script);
- `npm test` passes with every existing test.

## THE STAGED EXPERIMENT (after the build; recorded here so the run order is fixed)
- Stage 1 pilot: `diagnose-stale-total` plain vs plan-first, Sonnet only, one run each; Grok judges alone. Passes when neither run is stopped by a safeguard and both have footprints.md; the plan-first run also has plan_first true and PLAN lines in scores.md, and the plain run has none.
- Stage 2: Ajeg, Opus and Sonnet, plain and plan-first, one run per cell (4 runs). Sonnet runs first; Aya sees its token count before the Opus runs start. Judges: Grok, 2 passes, and Codex, 1 pass; gold runs included.
- Stage 3: a cell earns runs 2 and 3 only when, against its row or column neighbour, accuracy differs by 2 or more points, or CONSIDERED reaches the runtime level in one and not the other. Cap: at most 2 cells, so at most 4 extra runs.

## STEPS
- [ ] 1. Footprints and the plan-first gate: parser for the transcript schema above, `collect --footprints <file>` (copies the transcript into the run), footprints.md, `plan_first` in run.json, footprints shown to the grader beside the answer · files: lib/footprints.mjs, lib/runs.mjs, envy.mjs, test/footprints.test.mjs (fixture transcript built from the pinned schema, with an `api-request-blob` duplicate and a malformed line) · CHECK: `node --test test/footprints.test.mjs` asserting: timestamp order kept; paths, patterns and commands kept; tool results and assistant text absent; the blob duplicate not counted twice; the malformed-line count appears at the top of footprints.md; plan_first true when the first call writes PLAN.md and false when a Read comes first
- [ ] 2. Plan-first variant: task.json `variant`, the fixed paragraph (with the PLAN.md format and caps) added to the brief, the two lab tasks · files: lib/tasks.mjs, lib/brief.mjs, test/variant.test.mjs, test/lab-plan-first-check.mjs · CHECK: `node --test test/variant.test.mjs` asserting the paragraph is in a plan-first brief and absent from a plain one; `node test/lab-plan-first-check.mjs` asserting each new task equals its sibling byte for byte except task.json, whose only difference is `variant`
- [ ] 3. The PLAN line: the lab's first-file matches, the read prompt asks for PLAN lines only when PLAN.md exists, the defuser covers every `PLAN <letter>` and `PLAN <letter> <n>` label, scores.md shows PLAN lines and plan_first per run · files: lib/grade.mjs, lib/footprints.mjs, test/lines.test.mjs · CHECK: `node --test test/lines.test.mjs` asserting: PLAN lines for a run with PLAN.md, none for a run without; "PLAN A:", "PLAN C 2:" and "PLAN E 5:" in run text are all defused; a planned first file found in the footprints is reported as opened with its call number
- [ ] 4. Close: SKILL.md (collecting footprints, the staged run order), full `npm test` (which runs every file in test/ except the lab check scripts) · files: SKILL.md · CHECK: `npm test` with 0 failures and at least the 76 tests that pass today

## ASK
- Resolved 2026-12-04: the transcript lives at `~/.claude/projects/<project>/<session>/subagents/agent-<id>.jsonl` (the Agent tool's own output file is empty); `collect` copies it into the run folder.

## DECISIONS
- Mode: build-kit; Codex reviews the plan (Aya: "ask codex first to review your steps"), Grok reviews the build steps to save Codex's last ~40% for judging.
- Footprints come from the harness's log, never from asking the model (finding F-002; Aya: "own reasoning can be confabulated so we just look at evidence").
- Plan-first is its own variant, never folded into every brief, because planning is itself a nudge.

## LATER
- Lesson cards (principle + real good example + real labelled bad example) and the transfer test (cheap seat without vs with the guide, on a different fossil); bad examples stay in the lab, guides carry positive examples only.
- Footprints for headless and manual seats.

## NOTED
- plan · Codex plan review folded in: a deterministic plan-first gate from the footprints (a plan written after a tool call fails); Stage 1 pass condition split by run; transcript schema pinned from a real file before step 1; a Stage 3 threshold and a 4-run cap; one PLAN label grammar with every letter defused; a structured PLAN.md with a lab-side first-file match; README dropped from the close; token caps on PLAN.md.

## WHERE IT STANDS
Planned 2026-12-04. Next: Codex plan review, then step 1.
