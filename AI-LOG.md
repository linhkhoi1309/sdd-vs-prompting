# AI-LOG.md

Format from the CSC13114 template: one entry per task where an assistant did part of the work.

## 2026-12-01 — study plan from the brief and rubric
Tool: Claude Code (Claude Opus 5.5).
Asked for: a plan for the F1 seminar that scores well on the rubric.
Kept: replay-mode measurement (re-grade saved patches against hidden tests), two features S/M, schedule.
Changed: its first question compared Spec Kit, Kiro and OpenSpec against each other. Kiro changes the agent too, so that baseline would differ in more than one thing (rubric criterion 1). We split the arms into two families (Claude Code, Kiro), each with its own no-spec baseline.
Rejected: dropping Kiro to a single qualitative run. We kept it as a measured family instead.

## 2026-12-01 — repository scaffold and harness
Tool: Claude Code (Claude Opus 5.5).
Asked for: starter app, folder layout, live harness, replay `npm run measure`, self-test, CI.
Kept: starter app (4 tests pass), grading by applying each patch to a clean starter, self-test of the pipeline (`npm run selftest`: 5/5 checks pass on Windows).
Changed: the first version of `harness/lib.mjs` ran every command through the Windows shell. That split arguments with spaces (our folder is "Advanced Web Development") and git failed with `pathspec 'public' did not match`. We caught it with the self-test; now git and node are spawned directly and the .cmd shims get quoted arguments.
Rejected: (fill in after review)

## 2026-12-01 — tool facts checked against official sources
Tool: Claude Code, checked against the GitHub releases, READMEs, docs folders, PyPI and npm (all links in REPORT.md §7).
Asked for: current versions and command names for Spec Kit and OpenSpec.
Changed: our plan said Spec Kit commands are `/speckit.specify` etc. The v1.4.5 docs say that in Claude Code they are **skills** invoked as `/speckit-specify`, there is a new `/speckit-converge` step, and `specify init` now takes `--integration claude` (no longer `--ai`). OpenSpec 2.x renamed its commands to `/openspec-propose` / `/openspec-apply-change` (1.x used `/opsx:*`), and it needs Node ≥ 22.20.0, newer than the 22.17.1 on Khoi's laptop. The OpenSpec installed globally on that laptop was 0.15.0, so the harness pins 2.2.0 through `npx`.
Rejected: relying on the assistant's remembered command names; every one now comes from the docs at a pinned version.

## 2026-12-01 — grading bug caught by CI
Tool: Claude Code (Claude Opus 5.5).
Asked for: push the scaffold and make CI re-run the self-test on Linux, macOS and Windows.
Changed: the grader it wrote ran `git apply` in a folder *inside* our repo. There, git resolves patch paths against the repo root and silently skips every file, so every patch "applied" but changed nothing, and a broken patch scored 4/4. It passed on Khoi's laptop only because the self-test ran before `git init`. CI failed on all 3 OSes (`only the 404 test fails: got [4,4]`). Fix: each grade folder gets its own `git init`, and the self-test now also checks that the patched file really changed.
Rejected: nothing; without CI this would have scored every run 100%.
