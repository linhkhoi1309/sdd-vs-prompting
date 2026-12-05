# Spec first or just prompt? A re-runnable measurement

CSC13114 seminar, topic **F1: Spec-driven development (Spec Kit, Kiro, OpenSpec)**.
Team: Luong Linh Khoi (23127396), Nguyen Hoang Gia Bao (23127157).

**Question.** On the same feature, in the same starter app, does writing the spec first (Spec Kit or OpenSpec in Claude Code, Spec mode in Kiro) raise the share of hidden acceptance tests passing (%) and cut the fix rounds, compared with prompting the same agent directly? What does it cost in tokens/credits and minutes? The study is in [REPORT.md](REPORT.md).

**Status (2026-12-05, final).** Claude Code: 30 of 30 runs (S and M). Kiro: 1 of 20 runs (one `kiro-vibe` run on M); the Kiro runs stopped when the team's Kiro credits ran out and no more could be bought (REPORT.md §6.1).

## Re-run the measurement (no API key, no cost)

Requirements: Node.js **≥ 22.20** (we used the version in `.nvmrc`), git.

```bash
git clone https://github.com/linhkhoi1309/sdd-vs-prompting.git
cd sdd-vs-prompting
npm ci
npm run selftest       # checks the grading pipeline and the hidden test suites (about 35 s)
npm run measure        # re-grades every saved run and prints the tables
```

`npm run measure` takes each saved agent run in `runs/`, applies its `patch.diff` to a clean copy of `starter/`, runs the **hidden** acceptance tests in `grader/` on it, and combines that with the run's recorded fix rounds, minutes and tokens. It prints the median and spread (min–max, IQR) for each feature × arm, and writes:

- `results/raw/<feature>__<arm>__<run>.json`: one file per run, including every hidden test's pass/fail;
- `results/summary.json` and `results/summary.md`: the numbers used in REPORT.md and the slides.

`npm run measure:check` re-grades everything and fails if the result differs from the committed `results/summary.json` by even one byte. CI runs it on Linux, macOS and Windows ([.github/workflows/reproduce.yml](.github/workflows/reproduce.yml)).

Grading is deterministic: the hidden tests use a fixed injected clock, no network and no randomness. Your numbers should therefore be identical to ours, not just within the spread.

## Arms

| Family | Arm | Workflow | How it is run |
|---|---|---|---|
| Claude Code | `cc-prompt` | brief pasted as one prompt (**baseline**) | headless, `harness/run-agent.mjs` |
| Claude Code | `cc-speckit` | Spec Kit: constitution → specify → plan → tasks → implement → converge | headless |
| Claude Code | `cc-openspec` | OpenSpec: propose → apply | headless |
| Kiro | `kiro-vibe` | Default agent (CLI alias `vibe`), brief as one prompt (**baseline**) | headless, `harness/run-kiro.mjs` |
| Kiro | `kiro-spec` | Spec session: requirements → design → tasks | headless, `harness/run-kiro.mjs` |

Within a family only the workflow changes: same model, same machine, same brief, same public tests, same fix-round rule. Gains are computed only within a family. The two families are never compared head to head. The full list of what was held fixed is in REPORT.md.

## Re-running the agents yourself (optional, costs usage)

Agent output is not deterministic, so a live re-run gives a new sample, not the same numbers. Expect it to land within the spread we report.

Extra requirements:
- [Claude Code](https://docs.claude.com/en/docs/claude-code), logged in.
- For `cc-speckit`: [uv](https://docs.astral.sh/uv/), then `uv tool install specify-cli==1.4.5`.
- For `cc-openspec`: nothing; the harness runs `npx @fission-ai/openspec@2.2.0`.

```bash
npm run measure:live -- --feature M --arm cc-speckit --run 6 --model <the model id in REPORT.md>
```

The harness copies `starter/` plus the public tests to a folder **outside** this repository, so the agent cannot read `grader/`, and installs the tool's scaffold there. It commits that state as a baseline, then runs the arm's steps in one Claude Code session (`claude -p --output-format json --resume ...`). After that it runs up to 3 fix rounds driven by `npm test`, with the same message every time. It then saves `patch.diff`, the full JSON transcript of every step, and `meta.json` to `runs/<feature>/<arm>/<run>/`. The agent runs with permission checks bypassed **inside that throwaway folder only**.

A run cut short by a usage limit is discarded and logged in `runs/DISCARDED.md`, never kept.

On Windows, agents sometimes stop their test server with `taskkill /F /IM node.exe`, which kills every Node process, the harness included. So the live scripts re-run themselves under a renamed copy of Node (`.tmp/sdd-node.exe`) that this command cannot match. If your terminal returns early, the run carries on and still saves.

### Kiro runs

Headless, with a logged-in `kiro-cli` (uses that account's credits):

```bash
npm run measure:live:kiro -- --feature M --arm kiro-spec --run 2 --model claude-sonnet-5.5
```

By hand in the Kiro IDE (fallback):

```bash
npm run workdir -- --feature M --arm kiro-spec --run 1      # prints the folder, the text to paste and the steps
npm run save-manual -- --feature M --arm kiro-spec --run 1 --workdir <folder> --minutes 21.5 --credits 3.1 --rounds 1 --model <model> --kiro-version <version>
```

## Layout

```
briefs/          S.md (small feature), M.md (medium feature): the only description any agent gets
starter/         the app every run starts from (Express 5 + TypeScript + Vitest)
public-tests/    tests given to the agent; they drive the fix rounds
grader/          hidden acceptance tests + expected counts (never shown to the agent)
harness/         run-agent.mjs (live), workdir.mjs + save-manual.mjs (Kiro), measure.mjs (replay), grade.mjs, stats.mjs
runs/            one folder per run: patch.diff, transcript/, meta.json, public-tests.log
pilots/          pilot runs, kept for honesty, excluded from the numbers
results/         raw/ + summary.json + summary.md
```
