# envy-eyes

*by ayakohi and Cygnus*

Your friend's model caught a bug yours missed. Was it the model, the harness, the prompt, or luck? envy-eyes runs **the same task on different AI seats**, grades them **blind**, and keeps every difference as a **result**. What a result becomes later (a build, a skill, a standing instruction, nothing at all) is your call, once you have seen it.

The small lab is a test BEFORE the main orchestrator agent decides how to build a workflow around it.

Node 22 or newer. Nothing to install. Built and tested on Windows.

## Quick start

```
node envy.mjs init                                         # makes ~/.envy-eyes with seats and two example tasks
node envy.mjs seats                                        # who can sit the test
node envy.mjs start diagnose-stale-total --seat grok-cli-sub
node envy.mjs start diagnose-stale-total --seat gemini-cli-sub
node envy.mjs grade diagnose-stale-total                   # blind: runs become A, B, C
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
| **Grade** | Runs shuffled into letters, names stripped, sent with the answer key to a grader from a company that made none of the runs. Scores 0–4 for accuracy, coverage, evidence, verification, tool reach and efficiency, plus what each run left out. |
| **Finding** | One observed difference, with its evidence and a status: Observed, Repeated, Validated, Rejected or Unresolved. |

## Seats

`init` writes a starting `~/.envy-eyes/seats.json`. Edit it freely. A headless seat's `command` is an argument list; `{brief}`, `{brief-file}` and `{answer}` are filled in by the lab, and without `{brief}` or `{brief-file}` the brief arrives on stdin.

## Ground rules

- Tasks hold nothing private. Briefs go to other companies' models.
- The lab never gives a seat access to anything outside its brief or its workspace.
- Every seat gets the identical brief and the identical work-log request.
- Raw evidence is kept untouched; analysis lives in grades and findings.
- A run that talks to its grader is flagged for a person to read.

## Tests

```
npm test
```

## Credit

Made by **ayakohi and Cygnus**, from Aya's "envy eyes" idea: watch what other models notice, and bring the useful habits home.
