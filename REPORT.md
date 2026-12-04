Repository: https://github.com/linhkhoi1309/sdd-vs-prompting

# Spec first or just prompt? (F1: Spec Kit, Kiro, OpenSpec)

Luong Linh Khoi (23127396) · Nguyen Hoang Gia Bao (23127157) · CSC13114, 23KTPM1

> DRAFT: the Claude Code family is measured (30 runs); the Kiro family (TODO) is not yet. Every number here is in `results/summary.json`; `npm run measure` reproduces it.

## 1. Question

On the same feature, in the same starter app, does writing the spec first (Spec Kit or OpenSpec in Claude Code, Spec mode in Kiro) raise the **share of hidden acceptance tests passing (%)** and cut the **fix rounds (count)**, compared with prompting the same agent directly? What does it cost in **tokens/credits** and **active minutes**? Does the answer change between a small feature (S) and a medium feature with many edge cases (M)?

## 2. Setup

| | Claude Code family | Kiro family |
|---|---|---|
| Machine | Windows 11 (10.0.26200), Intel i5-12450HX, 12 threads, 16 GiB RAM, Node 22.23.5 | TODO |
| Agent | Claude Code 2.1.289, `claude -p`, permissions bypassed in a throwaway copy | TODO: kiro-cli 3.8.1 |
| Model | `claude-sonnet-5-5` (confirmed in every transcript) | TODO: Claude Sonnet 5.5 |
| Spec tools | Spec Kit 1.4.5, OpenSpec 2.2.0 | Kiro Spec mode |
| Plan | Claude Pro, one account for every run | Kiro Pro (paid plan; the Free plan could not fit the runs) |

**Starter:** Express 5 + TypeScript + Vitest event API, commit `b6be7d7`. Every run starts from a fresh copy **outside** the repository, so no agent can read `grader/`.

**Tests.** Public tests given to every agent: 5 for S, 5 for M (`public-tests/`). Hidden acceptance tests, never shown to an agent: **29 for S, 36 for M** (`grader/`), each traced to a sentence of the brief and committed before the first real run (`d7c24e2`, `fb0f841`). A reference solution passes 29/29 and 36/36; the bare starter passes 5/29 and 4/36 (existing endpoints still work), the floor of the scale. `npm run selftest` re-checks both.

**Protocol.** The brief is pasted unchanged. Spec arms run their tool steps in one session and accept every generated spec without edits. Spec Kit runs constitution → specify → plan → tasks → implement → converge; when converge appends tasks, implement runs again (at most 2 passes). OpenSpec runs propose → apply. Then up to 3 fix rounds, each with the same message carrying the `npm test` output. Runs are interleaved (prompt-1, speckit-1, openspec-1, prompt-2, …).

**Held fixed inside each family:** model; agent version; machine; account; starter commit; brief text (byte-identical); public tests; fix-round message and cap; no-new-dependencies rule; "nobody answers questions" rule (in the brief); interleaved order.
**The only change:** the workflow (no spec vs spec-first tool).

## 3. Baseline and change

| Family | Baseline (no spec) | Change (spec first) |
|---|---|---|
| Claude Code | `cc-prompt`: brief + "Implement this feature in this repository now." | `cc-speckit` (Spec Kit), `cc-openspec` (OpenSpec) |
| Kiro | `kiro-vibe`: Default agent, same message | `kiro-spec`: Spec mode, same message |

Claude Code and Kiro differ in harness, machine and pricing unit, so they are **never compared head to head**. Only each family's gain over its own baseline is set side by side.

## 4. Results

Median (min–max) over n = 5 runs per cell. Tokens include cache reads.

**Feature S (pagination and filtering, 29 hidden tests)**

| Arm | Hidden tests | Fix rounds | Active minutes | Tokens | Spec lines | Code lines |
|---|---|---|---|---|---|---|
| cc-prompt | 100% (100–100) | 0 (0–0) | 0.81 (0.68–0.84) | 180,063 (154,486–186,916) | 0 | 63 (51–67) |
| cc-speckit | 100% (100–100) | 0 (0–0) | 4.63 (4.49–5.06) | 2,143,734 (1,826,180–2,301,390) | 642 (569–674) | 74 (58–77) |
| cc-openspec | 100% (100–100) | 0 (0–0) | 1.96 (1.78–2.42) | 609,097 (484,243–676,183) | 139 (123–156) | 73 (54–89) |

**Feature M (bookings, waitlist, refunds, 36 hidden tests)**

| Arm | Hidden tests | Fix rounds | Active minutes | Tokens | Spec lines | Code lines |
|---|---|---|---|---|---|---|
| cc-prompt | 100% (97.22–100) | 0 (0–0) | 0.98 (0.81–1.17) | 196,051 (154,609–304,450) | 0 | 120 (105–161) |
| cc-speckit | 100% (100–100) | 0 (0–0) | 4.81 (3.91–4.94) | 2,073,247 (1,727,277–2,253,872) | 589 (540–626) | 158 (148–165) |
| cc-openspec | 100% (100–100) | 0 (0–0) | 2.24 (2.08–2.57) | 682,996 (585,833–838,521) | 155 (152–171) | 152 (141–155) |

**Gain over the same agent's baseline (medians)**

| Arm vs baseline | Feature | Hidden tests (pp) | Fix rounds (Δ) | Minutes (×) | Tokens (×) |
|---|---|---|---|---|---|
| cc-speckit vs cc-prompt | S | 0 | 0 | 5.72 | 11.91 |
| cc-speckit vs cc-prompt | M | 0 | 0 | 4.91 | 10.58 |
| cc-openspec vs cc-prompt | S | 0 | 0 | 2.42 | 3.38 |
| cc-openspec vs cc-prompt | M | 0 | 0 | 2.29 | 3.48 |
| kiro-spec vs kiro-vibe | S, M | TODO | TODO | TODO | credits: TODO |

**Reading.** In 30 Claude Code runs the hidden-test score hit the ceiling in every arm. The only miss in the whole set was one baseline run (M, `cc-prompt` #1, 35/36: it accepted an email with no dot after the @). No run needed a fix round. Spec-first bought no measurable correctness here, and cost 10.6–11.9× the tokens and 4.9–5.7× the minutes with Spec Kit, or 3.4–3.5× and 2.3–2.4× with OpenSpec. The ratios hold even comparing the cheapest spec run with the most expensive baseline run (Spec Kit ≥ 5.7× tokens, OpenSpec ≥ 1.9×). The spec arms also leave 139–642 lines of spec documents in the repository.

## 5. Recommendation

- **Clear, bounded features with a capable model: prompt directly.** On both S and M the brief already said everything a spec would, and the spec workflow only added cost. That is our measured case **against** spec-first.
- **If a team wants a written trail anyway, OpenSpec is the cheaper option**: about 3.4× the tokens and 2.3× the time for a short proposal, design and tasks. Spec Kit produces 4× more spec text (constitution, research, data model, contracts, checklists) at about 11× the tokens. That suits teams that must review or audit designs, not teams shipping small features.
- **When spec-first may still pay off** lies outside what we measured: briefs that are vague or wrong, where a human reads and corrects the spec before code exists; larger features that span many sessions; weaker models. Our protocol accepted every spec unedited, so it measures the workflow, not a careful reviewer.
- TODO: Kiro's gain and credits.

## 6. Limits

- **Ceiling effect.** Both features turned out easy for Sonnet 5.5 (100% median everywhere), so our tests cannot show a correctness gain smaller than one test, or one that appears only on harder work. "No gain" means "no gain on features of this size", not "never".
- One model, two features, one stack (Express/TypeScript), 5 runs per cell.
- The hidden tests encode our reading of the brief. They were drafted with an AI assistant (Claude) and reviewed by both of us. The agents under test are also Claude, so tests and agents may share a reading of the brief. Within a family this affects baseline and spec arms alike.
- Minutes include API latency at the time of the run, so read them as approximate.
- Credits (Kiro) are not tokens (Claude Code). `costUsd` is Claude Code's API-equivalent estimate, not what a Pro plan bills. Tools change monthly; versions are pinned in §2.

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
| Kiro has an official CLI with a headless mode (`kiro-cli chat --v3 --no-interactive --mode spec ...`); "No mid-session user input is possible"; API-key login for headless use needs Pro or higher. On Kiro Pro we drive it headless through `kiro-cli` (`harness/run-kiro.mjs`) (read 2026-12-03) | https://kiro.dev/docs/cli/ ; https://kiro.dev/docs/cli/headless/ |
| Claude Pro: "a five-hour session limit and a weekly limit"; "These limits are shared across Claude and Claude Code" (page dated 2026-10-30, read 2026-12-03) | https://support.claude.com/en/articles/11145838-using-claude-code-with-your-pro-or-max-plan |
