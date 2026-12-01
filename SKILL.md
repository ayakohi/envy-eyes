---
name: envy-eyes
description: A lab that runs the same task on different AI seats (models, harnesses, main agents or sub-agents), grades the results blind, and keeps every difference as a result. Load when Aya says "envy eyes", wants to compare models or platforms, says another model did better or caught something missed, wants to test the same build on Gemini, Codex, Grok or another Claude, compare a flagship with its smaller sibling, or asks what one model notices that another does not.
metadata:
  version: "0.2.0"
---

# envy-eyes

The small lab is a test BEFORE the main orchestrator agent decides how to build a workflow around it. You run comparisons in this lab from Claude Code. The tool is `envy.mjs` in this folder; the lab's data lives in `~/.envy-eyes/` (or `ENVY_HOME`). Every command below runs from this folder with `node envy.mjs <command>`.

## Words

- **Seat**: one model, in one harness, in one role, listed in `~/.envy-eyes/seats.json`. `headless` seats run by command (Codex, Gemini and Grok CLIs). `manual` seats get a hand-over (Claude Code main, Claude sub-agents, Gemini in Antigravity).
- **Kit**: the working method every seat in a batch carries, from `~/.envy-eyes/kits.json`: `lazy-librarian` (the default) or `bare`. The kit's text sits on top of the brief.
- **Task**: a folder in `~/.envy-eyes/tasks/`. `paste` tasks inline their files and take a text answer. `workspace` tasks give the seat a starter folder and judge it with `check.mjs`.
- **Run**: one seat on one task, kept in `~/.envy-eyes/runs/<task>/<run>/` with what it produced.
- **Grade**: one blind grading of a task's runs, kept in `~/.envy-eyes/grades/<grade>/`.
- **Mode**: what a grade compares, set by who competes: `senior-junior` (one company, several models, eg. Opus and Sonnet), `cross-company`, `mixed` or `repeat`.
- **Finding**: one observed difference, written to `~/.envy-eyes/findings.md`.

## The loop

1. Run `node envy.mjs init` once; it is safe to run again. Run `node envy.mjs status` to see where the lab stands.
2. Pick or write a task. Write new ones with `node envy.mjs new-task <name> --family build|diagnose|arbitrate --mode workspace|paste`, then fill `task.md` and `key.md`. Keep tasks free of anything private: briefs go to Google, OpenAI and xAI. Give flagships a task hard enough to separate them: a vague spec, a stale document, a trap only a test catches.
3. Start a run per seat, every seat on the same kit: `node envy.mjs start <task> --seat <seat-id> [--kit bare]`.
   - Headless seats run and collect themselves. Gemini and Grok are free; Codex spends Aya's $8 plan, so run it only when she asks.
   - Claude sub-agent seats: hand the whole `brief.md` to the Agent tool as its entire prompt, with `subagent_type` `reader` for Haiku, `worker` for Sonnet, or `general-purpose` with `model: "opus"` for Opus. Save its reply untouched to a file, then run `node envy.mjs collect <task>/<run> --answer <file> --tokens <total_tokens> --seconds <duration in seconds>`, taking both numbers from the Agent result's usage line.
   - Aya's seats (Antigravity, another Claude Code session): give her the printed hand-over word for word, then collect when she says it finished, adding each help she gave with `--intervention "..."` and the app's own time and tokens with `--seconds` and `--tokens`.
   - A run that will never answer: `node envy.mjs abandon <task>/<run> --reason "..."`.
4. Grade once every seat has run: `node envy.mjs grade <task> [--grader grok-cli-sub]`. The lab sorts runs by hard outcome, the grader reads each run alone, then compares the reports and ranks them. The grader always comes from a company with no run in the batch; for Opus, Sol and Neon together, that is Grok. Show Aya `scores.md` while it is still blind.
5. Reveal: `node envy.mjs reveal <grade-id>`, then `node envy.mjs verify-grade <grade-id>`. Read any run the verify step flags by hand.
6. Record each difference worth keeping: `node envy.mjs finding --title "..." --seen "<grade-id>" --difference "..."`. Write what each run did, with letters and evidence. Leave `--destination` as undecided; Aya decides what a finding becomes.

## Reporting to Aya

Tell her, in plain words: the mode and kit, which seats ran, the rank, what each found and missed, the scores, the time and tokens, and every difference recorded. Say "Observed" for anything seen once. Name the confounders, eg. "free Gemini here is the Lite tier".

## Limits

- Grading is outside-in: it judges what a seat produced, never what a seat says about its own process.
- Blinding strips names, not voice. A seat that writes in a persona is recognisable; say so when it matters.
- Headless seats have no file tools, so they take paste tasks only.
- Grok takes its prompt as one argument, capped near 30,000 characters, so it reads one run per call. A single run too long for that fails its read with a clear reason; grade it with another seat.
- One grade is one grader's view. Give a finding "Repeated" only after a second task or a second grader shows it again.
