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

## 2026-12-03 — public tests, hidden acceptance tests, reference solutions (Bao's part)
Tool: Claude Code (Claude Opus 5.5).
Asked for: public tests (about 5 per feature) and hidden acceptance tests (20–30 per feature) written only from `briefs/S.md` and `briefs/M.md`, and a check that the hidden tests are fair.
Kept: `public-tests/S|M` (5 each), `grader/S` (29 tests), `grader/M` (36 tests), each test with the brief sentence it checks in a comment. Also kept a reference solution per feature (`grader/reference/*.diff`) and a new self-test step: the reference must pass every hidden test (29/29, 36/36) and the bare starter must score only the floor (5/29, 4/36).
Changed: `grader/README.md` said the bare starter must fail the hidden tests. Running the bare starter showed it passes 5 S tests and 4 M tests. These are the "existing endpoints still work" checks and the `404 not_found` checks, which the starter's catch-all route already answers. We kept them because the brief requires them, and we documented them as the floor instead of claiming 0.
Rejected: testing behaviour the brief does not state, such as the booking id format, which error wins when two apply, and the error message text. A test like that would measure how the agent guessed, not what the brief specified.
Caveat: the assistant drafted these tests. That cuts against the plan's aim of keeping hidden tests independent of the agents. Two things limit the risk: the tests were never in any agent's work folder, and both members must still read every test against the brief before the first real run.

## 2026-12-03 — Kiro and Claude Pro facts checked against official pages
Tool: Claude Code (Claude Opus 5.5), reading kiro.dev and support.claude.com. Links and the date read are in REPORT.md §7.
Changed: our plan made three assumptions that the docs corrected.
- The plan called the Kiro baseline "Vibe mode". The Kiro docs call it the **Default** agent, a chat with no workflow selected. "vibe" appears only as a CLI alias. The manual-run instructions in `harness/workdir.mjs` now use the docs' wording.
- The plan said to check whether Kiro has a CLI. It does: `kiro-cli` has a headless spec mode. Headless login with an API key needs a paid plan, so on the Free plan we still drive Kiro by hand in the IDE.
- The plan assumed any shared Sonnet model would work. The Free plan offers only Claude Sonnet 4.5 among the Sonnet models, and the Free plan has just 50 credits per month. So if both families must use the same model, it has to be Sonnet 4.5, and 10 M runs may not fit in 50 credits.
Rejected: the folder `.kiro/specs/`, which both the plan and the assistant stated from memory. The specs page lists the three file names but not the folder. It stays unconfirmed until the first Kiro pilot shows it.

## 2026-12-03 — review of the hidden tests (Khoi's part), before the first real run
Tool: Claude Code (Claude Opus 5.5), reading every hidden test against `briefs/S.md` and `briefs/M.md` while reviewing PR #1.
Changed: two M tests checked something the brief does not state, the same kind of guess the PR set out to avoid.
- The booking-shape test required `createdAt` to be exactly `2027-01-10T09:00:00.000Z`. The brief lists `createdAt` but not its format, so a correct ISO time without milliseconds would fail. It now checks that `createdAt` parses to the instant `now()` returned.
- The unknown-booking test used the id `no-such-booking`. An agent that answers `400` to a non-numeric id would lose the point for a case the brief does not cover. It now uses `999`, like the unknown-event tests.
Kept: the test counts (29 and 36) and the floor (5/29, 4/36); the reference solutions still pass every test.

## 2026-12-03 — Claude Code pilots (feature M, one per arm, `claude-sonnet-5-5`)
Tool: Claude Code (Claude Opus 5.5) ran the pilots with `npm run measure:live -- --pilot` and read the transcripts.
Kept: the command names in `harness/arms.mjs`. Spec Kit 1.4.5 and OpenSpec 2.2.0 ran every step as written, and the transcripts confirm the model id was accepted.
Changed: the Spec Kit converge loop. The harness repeated `/speckit-converge` until the reply matched `/converged/i`. The pilot transcript showed that converge never implements anything: it either reports `converged` or reports `tasks_appended`, adds tasks to `tasks.md` and recommends `/speckit-implement`. So the harness ran converge twice in a row, and the task it appended was never done. Also, `/converged/i` would match "not yet converged". The loop now runs converge; on `tasks_appended` it runs `/speckit-implement` and converges again, up to 2 passes; any other outcome stops it.

## 2026-12-04 — Kiro pilots (feature M, one per arm, `claude-sonnet-5.5`)
Tool: Claude Code (Claude Opus 5.5) ran the pilots with `npm run measure:live:kiro -- --pilot` (kiro-cli 3.8.1, headless) and read the saved metadata.
Kept: the Kiro harness as written. `kiro-vibe` finished in one step (1.1 min, 1.6 credits). `kiro-spec` ran 6 spec turns of its cap of 10, finished all 32 tasks in `tasks.md`, needed 0 fix rounds and was green on the public tests (35.8 min, 80.8 credits). Both patches score 36/36 on the hidden tests.
Confirmed: Kiro writes its spec to `.kiro/specs/<feature-name>/` (`requirements.md`, `design.md`, `tasks.md`, plus `.config.kiro` and `tasks.meta.json`). This settles the folder the 2026-12-03 entry left open.
Caveat: one spec run costs about 50× the vibe run in credits. At about 81 credits per M spec run, 5 spec runs plus 5 vibe runs need about 410 credits, which fits Kiro Pro's 1,000 + 500 trial credits. Both pilots ran on Khoi's laptop under Khoi's Kiro login, not Bao's. The real runs must name their machine and account in `meta.json` and REPORT.

## 2026-12-04 — runs that died silently: the agent killed the harness
Tool: Claude Code (Claude Opus 5.5) ran the feature M and S runs and read the agents' session logs.
Changed: twice a Spec Kit run (M cc-speckit 4, S cc-speckit 1) stopped with exit code 1 right after a step, with no error and nothing saved. The assistant first blamed low memory, and the commit message of `7c145c1` says so. That was wrong. The session logs show the agent checking its work by hand: it starts the server, sends curl requests, then stops it with `taskkill //F //IM node.exe`. That kills every Node process on the machine, including `run-agent.mjs`. Both lost runs were redone. From S cc-speckit 1 on, the harness runs under a renamed copy of the Node binary (`sdd-node.exe`), so the agent's `taskkill /IM node.exe` cannot reach it. The agent's prompts and tools are unchanged, so the protocol is the same.
Rejected: telling the agent not to kill processes. That would change the prompt for runs still to come but not for the runs already done.

## 2026-12-05 — Kiro credits run out; final report
Tool: Claude Code (Claude Opus 5.5) re-ran `npm run measure`, read the saved runs and Bao's notes on the failed purchases, and drafted the final REPORT.md.
Kept: the real `kiro-vibe` run 1 (36/36, 0 fix rounds, 1.63 credits) in `runs/` and in the summary, with n = 1 shown in the table. The discarded `kiro-spec` run 1 stays out, as the harness rule says.
Kept as indicative only: the Kiro pilot pair (spec about 45× the credits of vibe); it is n = 1 and stays out of the measured-gain table.
Changed: the README still said Kiro ran by hand in the IDE; it now says headless through kiro-cli, as the runs actually did.
Rejected: a claim that Kiro blocks purchases from Vietnam. Only community threads say so; neither Kiro nor AWS confirms it, so the report gives it as a possible cause.

## 2026-12-06 — talk script, demo recording, video and subtitles

Tool: Claude Code (claude-opus-5-5). It wrote the Vietnamese narration from the slide notes, recorded the terminal demo (ffmpeg screen capture of a scripted `npm run measure` / `measure:check`), cut the video to our audio, and made the subtitles.
Changed: the last line of the script said "viết spec trước mua được 0 điểm phần trăm độ đúng", a word-for-word translation of "bought 0 pp of correctness" that reads as "before buying" in Vietnamese. Khoi caught it while reading the script aloud; it now says the spec "không làm tăng độ đúng … nhưng lại tốn gấp 3 đến 12 lần token".
Changed: the first demo take showed red PowerShell errors on screen. The demo script's helper was named `Type`, which PowerShell resolves to its built-in alias for `Get-Content`. Caught by checking frames of the recording; renamed and re-recorded.
Changed: the subtitle splitter cut sentences at every dot, so "Spec Kit 1.4.5" and "patch.diff" were broken across cues. Caught by checking the .srt; sentences now end only at a dot followed by a space.
Rejected: speeding up the narration to fit the 8:00 cap (not needed: 7:42), and subtitles drawn over the slides (they hid table rows and the repo URL); the picture is shrunk to leave a band for them.
