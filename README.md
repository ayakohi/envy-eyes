# envy-eyes

*by ayakohi and Cygnus*

Your friend's model caught a bug yours missed. Was it the model, the harness, the prompt, or luck? envy-eyes runs **the same task on different AI seats**, grades them **blind**, and keeps every difference as a **result**. What a result becomes later (a build, a skill, a standing instruction, nothing at all) is your call, once you have seen it.

The small lab is a test BEFORE the main orchestrator agent decides how to build a workflow around it.

Node 22 or newer. Nothing to install. Built and tested on Windows.

The lab is run by **the primary seat**: whichever agent you work with, on any platform (Claude Code, Sol, Neon or another). It writes the tasks and answer keys, so its own family never judges. `SKILL.md` is its instruction sheet.

## Quick start

```
node envy.mjs init --primary <family>                      # makes ~/.envy-eyes; <family> is the company of the agent running the lab
node envy.mjs seats                                        # who can sit the test
node envy.mjs start diagnose-stale-total --seat grok-cli-sub
node envy.mjs start diagnose-stale-total --seat gemini-cli-sub
node envy.mjs grade diagnose-stale-total                   # blind: sort, read each run alone, compare
node envy.mjs reveal <grade-id>                            # letters back to seats
node envy.mjs verify-grade <grade-id>                      # was the grade sound?
node envy.mjs finding --title "..." --seen <grade-id> --difference "..."
node envy.mjs status
```

## The pieces

| Piece | What it is |
|---|---|
| **Seat** | One model, in one harness, in one role (main agent or sub-agent). `headless` seats run by command; `manual` seats get a hand-over for you to paste. Each seat records its setup, because instructions and tools change results. |
| **Task** | A lab-made problem in one of two modes. `paste`: the files are inlined and the answer is text, so even tool-less CLIs can sit it. `workspace`: the seat edits a starter folder and `check.mjs` judges it. Families: `build`, `diagnose`, `arbitrate`. |
| **Run** | One seat on one task. Keeps the brief, the answer or diff, the check result, the seat's own work log, time, tokens and any help you gave. |
| **Kit** | The working method every seat in a batch carries: `lazy-librarian` (default) or `bare`. Its text sits on top of the brief. Grading refuses a batch with mixed kits, so setups stay equal. |
| **Grade** | Outside-in, in three passes. **Sort**: the lab orders runs by hard outcome (check, then time). **Read**: a grader from a company with no run in the batch reads each run alone against the answer key, scores it 0–4 (accuracy, coverage, evidence, verification, tool reach, efficiency) and infers what it noticed and missed. **Compare**: the grader gets only the reports and ranks the runs. |
| **Mode** | What a grade compares, from who competes: `senior-junior` (eg. Opus vs Sonnet, Neon vs Hydrogen), `cross-company` (eg. Opus vs Sol vs Neon), `mixed`, `repeat`. |
| **Finding** | One observed difference, with its evidence and a status: Observed, Repeated, Validated, Rejected or Unresolved. |

## The primary seat

`init --primary <family>` records the family of the agent running the lab in `~/.envy-eyes/lab.json`. Grading refuses to run until it is set, and never lets that family judge: it refuses it as `--grader` and skips it when choosing, because the primary seat wrote the key.

## On Claude Code

Claude sub-agents sit as manual seats: the primary seat hands each one the whole `brief.md` through the Agent tool and collects its reply. `SKILL.md` has the exact steps.

## On other platforms

Any agent the primary seat can start sits as a manual seat once `seats.json` lists it: give it the whole `brief.md`, save its reply, collect it with the time and tokens the platform reports.

## Seats

`init` writes a starting `~/.envy-eyes/seats.json`. Edit it freely. A headless seat's `command` is an argument list; `{brief}`, `{brief-file}` and `{answer}` are filled in by the lab, and without `{brief}` or `{brief-file}` the brief arrives on stdin.

## Ground rules

- Tasks hold nothing private. Briefs go to other companies' models.
- The lab never gives a seat access to anything outside its brief or its workspace.
- Every seat in a batch gets the identical brief and the identical kit.
- Graders judge what a seat produced, never its own account of how it worked.
- Raw evidence is kept untouched; analysis lives in grades and findings.
- A run that talks to its grader is flagged for a person to read.

## Tests

```
npm test
```

## Credit

Made by **ayakohi and Cygnus**, from Aya's "envy eyes" idea: watch what other models notice, and bring the useful habits home.
