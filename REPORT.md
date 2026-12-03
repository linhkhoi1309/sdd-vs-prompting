Repository: https://github.com/linhkhoi1309/sdd-vs-prompting

# Spec first or just prompt? (F1: Spec Kit, Kiro, OpenSpec)

Luong Linh Khoi (23127396) · Nguyen Hoang Gia Bao (23127157) · CSC13114, 23KTPM1

> DRAFT: sections marked TODO are filled after the runs. Every number here must appear in `results/summary.json`.

## 1. Question

On the same feature, in the same starter app, does writing the spec first (Spec Kit or OpenSpec in Claude Code, Spec mode in Kiro) raise the **share of hidden acceptance tests passing (%)** and cut the **fix rounds (count)**, compared with prompting the same agent directly? What does it cost in **tokens/credits** and **active minutes**? Does the answer change between a small feature (S) and a medium feature with many edge cases (M)?

## 2. Setup

TODO: machine table (from `meta.json` → `machine`), model id, tool versions, starter commit.

**Tests.** Public tests given to every agent: 5 for S, 5 for M (`public-tests/`). Hidden acceptance tests, never shown to an agent: **29 for S, 36 for M** (`grader/`), each traced to a sentence of the brief. A reference solution written by us passes 29/29 and 36/36; the bare starter passes 5/29 and 4/36 (checks that existing endpoints still work), so that is the floor of the scale. `npm run selftest` re-checks both (`grader/README.md`).

**Held fixed inside each family:** model; machine; starter commit; brief text (`briefs/*.md`, byte-identical); public tests; fix-round message and cap (3); no-new-dependencies rule; "nobody answers questions" rule (in the brief, so it applies to every arm); interleaved run order.
**The only change:** the workflow (no spec vs spec-first tool).

## 3. Baseline and change

TODO: table of the 5 arms (see README). Explain why Claude Code and Kiro are not compared head to head.

## 4. Results

TODO: paste the tables from `results/summary.md`: median (min–max), n = 5.

## 5. Recommendation

TODO: when spec-first pays off, which tool for which team, and **when not to use it**.

## 6. Limits

TODO: one model; two features, one stack; 5 runs per cell; our hidden tests encode our reading of the brief; specs accepted without human edits (understates a careful reviewer); Kiro runs manual and on another machine; credits ≠ tokens; `costUsd` is Claude Code's API-equivalent estimate, not what a Pro plan bills; tools change monthly.

## 7. Sources

Read on 2026-12-01 unless noted.

| Fact | Source |
|---|---|
| Spec Kit latest release v1.4.5, published 2026-11-25 | https://github.com/github/spec-kit/releases (tag v1.4.5) |
| `specify-cli` 1.4.5 on PyPI, uploaded 2026-11-25; installed with `uv tool install specify-cli`; needs Python 3.11+ and uv | https://pypi.org/project/specify-cli/ ; https://github.com/github/spec-kit#get-started |
| Spec Kit Claude Code integration key `claude`; skills invoked as `/speckit-<command>`; `specify init --here --force --integration <key>` for an existing project | spec-kit `docs/integrations/claude.md`, `docs/how-to/existing-projects.md` (v1.4.5) |
| Spec Kit SDD steps constitution → specify → plan → tasks → implement → converge; repeat converge until it reports "Converged" | spec-kit README; `docs/reference/agentic-sdd.md` (v1.4.5) |
| OpenSpec latest release v2.2.0, published 2026-11-24; npm package `@fission-ai/openspec` 2.2.0; needs Node.js ≥ 22.20.0 | https://github.com/Fission-AI/OpenSpec/releases ; https://www.npmjs.com/package/@fission-ai/openspec |
| OpenSpec 2.x skills `/openspec-propose`, `/openspec-apply-change`, `/openspec-archive-change`; 1.x used `/opsx:*` | OpenSpec README |
| `openspec init` flags `--tools`, `--scope`, `--no-animation` | `npx @fission-ai/openspec@2.2.0 init --help` |
| Claude Code version used: 2.1.289; flags `-p`, `--output-format`, `--model`, `--resume`, `--permission-mode` | `claude --version`, `claude --help` |
| Node.js 22 "Jod" latest v22.23.5 (2026-11-11) | https://nodejs.org/dist/index.json |
| Kiro IDE latest version 1.6.32, dated 2026-12-02; Kiro CLI 3.8.1, dated 2026-12-01 (read 2026-12-03) | https://kiro.dev/changelog/ |
| Kiro Free plan: $0, 50 credits/month, "includes access to open weight models and Claude Sonnet 4.5, with limits"; Pro $20 / 1,000 credits; first upgrade to Pro adds 500 trial credits usable within 12 months (read 2026-12-03) | https://kiro.dev/pricing/ |
| Kiro models: of the Claude Sonnet models, only Sonnet 4.5 (and the end-of-life Sonnet 4.0) is offered on the Free plan; Sonnet 4.6, 5 and 5.5 need a paid plan; Sonnet models cost 1.3× credits (read 2026-12-03) | https://kiro.dev/docs/models/ |
| Kiro chat: without a workflow the session uses the **Default** agent; the **Spec** workflow "generates requirements, design, and tasks". The docs do not name a "Vibe" mode; the CLI says "`vibe` is an alias of `default`" (read 2026-12-03) | https://kiro.dev/docs/ide/chat/ ; https://kiro.dev/docs/cli/headless/ |
| Kiro specs: "Every spec generates three key files": `requirements.md` (or `bugfix.md`), `design.md`, `tasks.md`. The page does not give the folder; we observe it in the pilot (read 2026-12-03) | https://kiro.dev/docs/specs/ |
| Kiro has an official CLI with a headless mode (`kiro-cli chat --v3 --no-interactive --mode spec ...`); "No mid-session user input is possible"; API-key login for headless use needs Pro or higher. We drive Kiro by hand in the IDE because we use the Free plan (read 2026-12-03) | https://kiro.dev/docs/cli/ ; https://kiro.dev/docs/cli/headless/ |
| Claude Pro: "a five-hour session limit and a weekly limit"; "These limits are shared across Claude and Claude Code" (page dated 2026-10-30, read 2026-12-03) | https://support.claude.com/en/articles/11145838-using-claude-code-with-your-pro-or-max-plan |
