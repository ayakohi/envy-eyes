---
name: envy-eyes
description: A lab that runs the same task on different AI seats (models, harnesses, main agents or sub-agents), grades the results blind, and keeps every difference as a result. Load when Aya says "envy eyes", wants to compare models or platforms, says another model did better or caught something missed, wants to test the same build on Gemini, Codex, Grok or another Claude, compare a flagship with its smaller sibling, or asks what one model notices that another does not.
metadata:
  version: "0.3.0"
---

# envy-eyes

You are the primary seat: the agent running this lab for Aya, on whatever platform you run on (Claude Code, Sol, Neon or another). The small lab is a test BEFORE the main orchestrator agent decides how to build a workflow around it. The tool is `envy.mjs`, in the folder that holds this SKILL.md ("this folder" below); the lab's data lives in `~/.envy-eyes/` (or `ENVY_HOME`). Every command below runs from this folder with `node envy.mjs <command>`. How to start other agents and how to run shell commands on your platform are under "On Claude Code" and "On other platforms" below.

## Words

- **Primary seat**: you, the agent running the lab. You write tasks, keys and golds, so your family never judges. The lab records your family in `~/.envy-eyes/lab.json`.
- **Seat**: one model, in one harness, in one role, listed in `~/.envy-eyes/seats.json`. `headless` seats run by command (Codex, Gemini and Grok CLIs). `manual` seats get a hand-over: an agent you start yourself, or a session Aya opens in another app.
- **Kit**: the working method every seat in a batch carries, from `~/.envy-eyes/kits.json`: `lazy-librarian` (the default) or `bare`. The kit's text sits on top of the brief.
- **Task**: a folder in `~/.envy-eyes/tasks/`. `paste` tasks inline their files and take a text answer. `workspace` tasks give the seat a starter folder and judge it with `check.mjs`.
- **Run**: one seat on one task, kept in `~/.envy-eyes/runs/<task>/<run>/` with what it produced.
- **Grade**: one blind grading of a task's runs, kept in `~/.envy-eyes/grades/<grade>/`.
- **Judge**: a headless seat that grades (also called the grader). A judge never shares a company with a run in the batch and is never your family. A grade has up to two judges, from two families.
- **Pass**: one full read of every run by one judge. `--passes N` gives each judge N passes, N from 1 to 5 (1 when left out). A failed call is sent once more inside the same pass, so a retry never counts as a pass.
- **Gold**: a planted answer you write, with the accuracy the key gives it. Golds are lettered among the runs and read like them; a pass that scores any gold more than 1 point away from its expected accuracy is rejected, so a bad judge is caught.
- **LEVELS**: a list in the key of the levels of the problem, narrowest first, eg. the line, the function, the file, the runtime it runs inside, the question asked.
- **Footprints**: a run's tool calls, read by the lab from the harness's own transcript, never from what the seat says. `footprints.md` in the run folder lists one line per call, oldest first, with the file, pattern or command it touched. Today only a Claude sub-agent's transcript has the shape the lab reads (see "On Claude Code").
- **Map-first**: a task variant, `"variant": "map-first"` in task.json. Its brief asks the seat to write MAP.md before it opens any other file: an exploration map of 3 to 6 areas, each with a territory (file paths), reason, confidence (high, medium or low), evidence and unknown, each area at most 60 words. `map_first` is true when the footprints show MAP.md written before any call that opens a file or searches its contents; loading a skill, reading BRIEF.md, Glob and name-only listings (eg. `ls`, `find` without `-exec`) may come first. The lab keeps the map as first written in `map.md`.
- **Four boxes**: the lab's check of a map against the footprints: areas visited (a call touched a path the area names), areas not visited, emergent candidates (files read that no area names), and unexplored (levels of the key's LEVELS list neither the map nor the calls reached, from the judge's UNEXPLORED lines). In a paste task the files arrive inside the brief, so the visit boxes read "n/a (paste task)".
- **Mode**: what a grade compares, set by who competes: `senior-junior` (one company, several models, eg. Opus and Sonnet), `cross-company`, `mixed` or `repeat`.
- **Finding**: one observed difference, written to `~/.envy-eyes/findings.md`.

## The loop

1. Run `node envy.mjs init --primary <family>` once, with your own company's family: `anthropic` (Claude), `google` (Gemini), `openai` (GPT, Codex) or `xai` (Grok). Running it again with the same family is safe; a different family changes who may judge, so set it once per lab, to the family of the seat that writes the keys. Grading refuses to run until the primary family is set. Run `node envy.mjs status` to see where the lab stands.
2. Aya names what to compare: the seats, and the task or the question a task should test. When she has not named them, ask her before writing anything. Pick an existing task from `status`, or write a new one with `node envy.mjs new-task <name> --family build|diagnose|arbitrate --mode workspace|paste`, then fill `task.md` and `key.md`, with the key's `## LEVELS` list. Keep tasks free of anything private: briefs go to Google, OpenAI and xAI. Give flagships a task hard enough to separate them: a vague spec, a stale document, a trap only a test catches.
   - Write the three golds in the task's `gold/` folder: `known-good.md` (a strong, correct answer), `known-bad.md` (a weak or incomplete one) and `confidently-wrong.md` (a fluent, assured answer with the wrong cause). Line 1 of each is `EXPECT accuracy: N`, the accuracy from 0 to 4 that the key gives that answer. The rest is the answer shaped exactly like a real run's block: the time, tokens and help lines, then `### Reply`, or the task check and `### Change made` with its diff. The templates `new-task` writes already hold that shape, with TODO where the answer goes. Grading refuses a template left unfilled or a missing kind. To grade a task with no gold check, delete its `gold/` folder; the scores then say no judge was checked.
   - A map-first task is a copy of a plain task with `"variant": "map-first"` added to task.json and the name changed; everything else stays byte for byte. The lab holds three pairs: `diagnose-stale-total` / `-map-first` (paste), `diagnose-stale-total-ws` / `-ws-map-first` (workspace) and `diagnose-ajeg-slow-laps` / `diagnose-ajeg-map-first` (workspace). Run `node test/lab-map-first-check.mjs` after changing any of them.
3. Start a run per seat, every seat on the same kit: `node envy.mjs start <task> --seat <seat-id> [--kit bare]`.
   - Headless seats run and collect themselves. Gemini and Grok are free; Codex spends Aya's $8 plan, so run it only when she asks.
   - Seats you start yourself as agents on your platform: follow your platform's section below, then run `node envy.mjs collect <task>/<run> --seconds <seconds> [--tokens <total>] [--answer <file>]` with the numbers your platform reports for that agent, leaving `--tokens` out when it reports none. `--answer` is for a paste task whose reply you saved somewhere other than the run's `answer.md`; a workspace run needs none. When your platform keeps the agent's transcript, add `--footprints <transcript file>` (Claude Code: see its section below); collect copies it in as `transcript.jsonl` and writes `footprints.md`, `map_first` and, for a run that wrote MAP.md, `map.md` and the four boxes.
   - Aya's seats (another app or session): give her the printed hand-over word for word, then collect when she says it finished, adding each help she gave with `--intervention "..."` and the app's own time and tokens with `--seconds` and `--tokens`.
   - A run that will never answer: `node envy.mjs abandon <task>/<run> --reason "..."`.
4. Grade once every seat has run: `node envy.mjs grade <task> [--graders <seat-id>[,<seat-id>]] [--passes N]`, with N from 1 to 5 (default 1). The lab sorts runs by hard outcome; each judge reads every run and gold alone, once per pass; the gold gate rejects any pass that misreads a gold; then the lead judge compares the reports of the lead pass (the first kept pass that read every run) and ranks the runs. Judges come from companies with no run in the batch and never from your own family. The lab picks up to two, one per eligible family, when you name none, and refuses any you name that breaks either rule. Name them when one eligible seat costs money: Codex spends Aya's plan. With only one eligible family, use `--passes 2`; the grade then says it was judged by one family. When grade says no headless seat can judge, every company with a headless seat is either in the batch or your own: add a headless seat from a company outside both to `seats.json` (its `command` is the argument list that runs it, as in the CLI seats already there), or grade a smaller batch with `--run`. Show Aya `scores.md` while it is still blind. It holds, in order: the judges and passes, the gold check, the rejected passes, the agreement table (each run's lowest–highest score across the kept passes, ⚠ on a gap over 1 point), CONSIDERED per run, the Maps section (one line per run collected with footprints: map first yes or no; then, only for a run with a map, the four-box counts and per area the run's confidence beside the lab's visit and the judge's MAP verdict, never scored; a run without a map reads "no map"), the "Beyond the key" list, every report, and the comparison. Judges see each run's footprints, map and map check, and write MAP, EMERGENT and UNEXPLORED lines only for a run with a map.
   - To rerun only the comparison from the saved reads, eg. after a fix to the compare prompt: `node envy.mjs recompare <grade-id>`. It reapplies the gold gate, makes no read calls, and keeps the earlier `compare.md` as `compare-before-<time>.md`.
   - When a judge call fails, read its stderr, saved beside its report as `reads/<judge>/pass-<n>/<letter>.stderr.txt` (or `compare.stderr.txt`).
5. Reveal: `node envy.mjs reveal <grade-id>`, then `node envy.mjs verify-grade <grade-id>`. Read any run the verify step flags by hand.
6. Record each difference worth keeping: `node envy.mjs finding --title "..." --seen "<grade-id>" --difference "..."`. Write what each run did, with letters and evidence. Leave `--destination` as undecided; Aya decides what a finding becomes.

## On Claude Code

- Run every command with the Bash tool from this folder.
- Claude sub-agent seats: hand the whole `brief.md` to the Agent tool as its entire prompt, with `subagent_type` `reader` for Haiku, `worker` for Sonnet, or `general-purpose` with `model: "opus"` for Opus. For a workspace task, put one line above the brief: `Your task folder is <the run's workspace path>. Work only inside it.` Save its reply untouched to a file, then collect it with `--tokens <total_tokens> --seconds <duration in seconds>`, taking both numbers from the Agent result's usage line.
- Footprints: the sub-agent's transcript is `~/.claude/projects/<project>/<session>/subagents/agent-<id>.jsonl`, where `<id>` is the agent id the Agent result names. Find it with the Glob tool, pattern `~/.claude/projects/*/*/subagents/agent-<id>.jsonl`, and add `--footprints <that file>` to the collect. Leave the Agent tool's own output file aside; it holds no tool calls.

## On other platforms

- Run every command in your platform's terminal or shell tool, from this folder.
- An agent you start yourself counts as a seat only when `seats.json` lists it. Add its entry first, as one more object in the file's list, in this shape: `{ "id": "gemini-agy-sub", "family": "google", "model": "<the model it runs>", "harness": "Antigravity agent", "role": "sub", "kind": "manual", "setup": "<the instructions and tools it carries>" }`. Fill `model` and `setup` with what you know of the agent you start, and ask Aya for anything you cannot tell. The id is lowercase letters, digits and dashes; family is one of `anthropic`, `google`, `openai`, `xai`; role is `main` or `sub`. Run `node envy.mjs seats` to confirm the lab reads it.
- `start` writes the run's brief and prints a hand-over; follow it as written, in Aya's place, using whatever your platform offers to start a fresh agent with no other instructions.
  - Paste task: the hand-over names the run's `brief.md` and an `answer.md`. Give the agent the whole `brief.md` as its entire prompt, and save its reply untouched to that `answer.md`.
  - Workspace task: the hand-over names a `workspace` folder and one line to send. Start the agent in that folder and send it exactly that line; it works on the files there, and its reply needs no saving.
- Then collect the run with the time and tokens your platform reports. When your platform reports none, leave `--tokens` out and pass the seconds you measured from sending the agent its prompt (the whole brief, or the one line) until it finished.
- When your platform cannot start an agent, the seat is Aya's instead: give her the hand-over `start` prints, as in step 3.

## The map-first experiment

Run it with Aya, in this order, one stage at a time. The plan behind it is `plans/2026-12-04-plan-first.md` in this folder.

1. Stage 1, pilot: `diagnose-stale-total-ws` and `diagnose-stale-total-ws-map-first`, a Sonnet sub-agent, one run each, collected with `--footprints`; Grok judges alone. It passes when neither run is stopped by a safeguard and both have `footprints.md`; in scores.md the map-first run shows map first: yes, the four-box counts and MAP lines, and the plain run's line reads "map first: no · no map", with no counts and no MAP lines.
2. Stage 2: the Ajeg pair (`diagnose-ajeg-slow-laps`, `diagnose-ajeg-map-first`), Opus and Sonnet sub-agents, one run per cell, 4 runs. Run Sonnet first and show Aya its token count before starting the Opus runs. Judges: Grok with `--passes 2`, and Codex with 1 pass; golds included.
3. Stage 3: a cell earns runs 2 and 3 only when, against its row or column neighbour, accuracy differs by 2 or more points, or CONSIDERED reaches the runtime level in one and not the other. At most 2 cells, so at most 4 extra runs.

## Reporting to Aya

Tell her, in plain words: the mode and kit, which seats ran, who judged and how many passes, the rank, what each found and missed, the scores, the time and tokens, and every difference recorded. Then tell her what the guards saw: any pass the gold gate rejected and why, every agreement gap marked ⚠, the levels each run CONSIDERED, and every finding on the "Beyond the key" list, which she reads herself because it never changes a score. For map-first runs, give map first yes or no, the four-box counts, and each area's confidence beside its verdict. Say so when the grade was judged by one family, or when the task had no golds. Say "Observed" for anything seen once. Name the confounders, eg. "free Gemini here is the Lite tier".

## Limits

- Grading is outside-in: it judges what a seat produced, never what a seat says about its own process.
- Blinding strips names, not voice. A seat that writes in a persona is recognisable; say so when it matters.
- Headless seats have no file tools, so they take paste tasks only.
- Grok takes its prompt as one argument, capped near 30,000 characters, so it reads one run per call. A single run too long for that fails its read with a clear reason; grade it with another seat.
- A grade from one family is that family's view, however many passes it ran. Give a finding "Repeated" only after a second task or a second judge family shows it again.
- Golds catch a judge that misreads a known answer; they cannot prove the judge reads every real run as well. Refresh a task's golds when its judge model changes.
- Footprints come only from a transcript in the shape the lab reads, which today means a Claude sub-agent's; headless seats and seats in other apps have none, so their runs show no map check.
- The four boxes come from the tool calls alone: a file opened through a shell command counts as visited only when the command names its path, and a paste task's visits read n/a.
- The read prompt tells judges never to lower a score for a BEYOND finding; the lab keeps those findings out of the scores, but whether a judge obeys shows only in its reports.
