Repository: https://github.com/linhkhoi1309/sdd-vs-prompting

# Spec first or just prompt? (F1: Spec Kit, Kiro, OpenSpec)

Luong Linh Khoi (23127396) · Nguyen Hoang Gia Bao (23127157) · CSC13114, 23KTPM1

**Bottom line.** On both features, writing the spec first raised neither the hidden-test score (100% median in every arm) nor cut fix rounds (0 everywhere). It cost 2.3–2.4× the minutes and 3.4–3.5× the tokens with OpenSpec, and 4.9–5.7× the minutes and 10.6–11.9× the tokens with Spec Kit. Kiro has only 1 real run, because our credits ran out (§6); one pair of Kiro pilots points the same way, more strongly (Spec mode ≈ 45× the credits for the same 36/36). Every measured number is in `results/summary.json` and `npm run measure` reproduces it; pilot numbers point to `pilots/.../meta.json`.

## 1. Question

On the same feature, in the same starter app, does writing the spec first (Spec Kit or OpenSpec in Claude Code, Spec mode in Kiro) raise the **share of hidden acceptance tests passing (%)** and cut the **fix rounds (count)**, compared with prompting the same agent directly? What does it cost in **tokens/credits** and **active minutes**? Does the answer change between a small feature (S) and a medium feature with many edge cases (M)?

## 2. Setup, baseline and change

| Family | Baseline (no spec) | Change (spec first) | Ran on |
|---|---|---|---|
| Claude Code 2.1.289, `claude-sonnet-5-5` | `cc-prompt`: brief + "Implement this feature in this repository now." | `cc-speckit` (Spec Kit 1.4.5), `cc-openspec` (OpenSpec 2.2.0) | Khoi: Windows 11, i5-12450HX, 16 GiB, Node 22.23.5; Claude Pro, one account; 30 runs |
| kiro-cli 3.8.2 headless, `claude-sonnet-5.5` | `kiro-vibe`: Default agent, same message | `kiro-spec`: Spec mode, same message | Bao: Windows 11, Ryzen 5 6600H, 15 GiB, Node 22.17.1; 100 credits; 1 of 20 runs + 2 pilots |

Claude Code and Kiro differ in harness, machine and pricing unit, so they are **never compared head to head**; only each family's gain over its own baseline is set side by side.

**Starter and tests.** Express 5 + TypeScript + Vitest event API, commit `b6be7d7`. Every run starts from a fresh copy **outside** the repository, so no agent can read `grader/`. Public tests given to the agent: 5 per feature. Hidden acceptance tests, never shown: **29 for S, 36 for M**, each traced to a sentence of the brief and committed before the first real run (`d7c24e2`, `fb0f841`). A reference solution passes 29/29 and 36/36; the bare starter passes 5/29 and 4/36 (the floor). `npm run selftest` re-checks both.

**Protocol.** The brief is pasted unchanged; spec arms accept every generated spec without edits. Spec Kit: constitution → specify → plan → tasks → implement → converge (implement again if converge appends tasks, at most 2 passes). OpenSpec: propose → apply. Then up to 3 fix rounds with the same message carrying the `npm test` output. Runs interleaved (prompt-1, speckit-1, openspec-1, prompt-2, …).

**Held fixed inside each family:** model, agent version, machine, account, starter commit, brief text (byte-identical), public tests, fix-round message and cap, no-new-dependencies rule, "nobody answers questions" rule, interleaved order. **The only change:** the workflow.

## 3. Results

Median (min–max), n = 5 per cell. Every Claude Code run was green on public tests with **0 fix rounds**. Tokens include cache reads.

| Feature | Arm | Hidden tests | Active minutes | Tokens | Spec lines | Code lines |
|---|---|---|---|---|---|---|
| S (29 tests) | cc-prompt | 100% (100–100) | 0.81 (0.68–0.84) | 180k (154k–187k) | 0 | 63 (51–67) |
| | cc-speckit | 100% (100–100) | 4.63 (4.49–5.06) | 2.14M (1.83M–2.30M) | 642 (569–674) | 74 (58–77) |
| | cc-openspec | 100% (100–100) | 1.96 (1.78–2.42) | 609k (484k–676k) | 139 (123–156) | 73 (54–89) |
| M (36 tests) | cc-prompt | 100% (97.22–100) | 0.98 (0.81–1.17) | 196k (155k–304k) | 0 | 120 (105–161) |
| | cc-speckit | 100% (100–100) | 4.81 (3.91–4.94) | 2.07M (1.73M–2.25M) | 589 (540–626) | 158 (148–165) |
| | cc-openspec | 100% (100–100) | 2.24 (2.08–2.57) | 683k (586k–839k) | 155 (152–171) | 152 (141–155) |
| | kiro-vibe (n = 1) | 100% | 1.77 | 1.63 credits | 0 | 156 |

**Gain over the same agent's baseline (medians).** Hidden tests: **0 pp** and fix rounds: **0** in every row. Spec Kit: **11.91× tokens, 5.72× minutes (S); 10.58×, 4.91× (M)**. OpenSpec: **3.38×, 2.42× (S); 3.48×, 2.29× (M)**. Kiro spec vs vibe: not measured (no spec run).

**Reading.** In 30 Claude Code runs the hidden-test score hit the ceiling in every arm. The only miss was one baseline run (M `cc-prompt` run 1, 35/36: it accepted an email with no dot after the @). Spec-first bought no measurable correctness and the cost ratios hold even for the cheapest spec run against the most expensive baseline run (Spec Kit ≥ 5.7× tokens, OpenSpec ≥ 1.9×). The spec arms also leave 139–642 lines of spec documents in the repository.

**Kiro (indicative only, not in the summary).** Pilots on M, on Bao's machine and account: `kiro-vibe` 2.37 min, 1.89 credits, 36/36; `kiro-spec` 43.4 min, **85.1 credits**, 5 spec turns, 0 fix rounds, 36/36 (`pilots/M/kiro-*/1/meta.json`). On n = 1, Spec mode cost about **45× the credits and 18× the minutes** for the same score: the same direction as Claude Code, more strongly. It is not a measurement and is not compared with Claude Code.

## 4. Recommendation

- **Clear, bounded features with a capable model: prompt directly.** On S and M the brief already said everything a spec would; the spec workflow only added cost. That is our measured case **against** spec-first.
- **If a team wants a written trail anyway, OpenSpec is the cheaper option**: about 3.4× the tokens and 2.3× the time for a 140–155-line proposal a person can read. Spec Kit writes about 4× more (constitution, research, data model, contracts) at about 11× the tokens: for teams that must review or audit designs, not teams shipping small features.
- **When spec-first may still pay off** lies outside what we measured: vague or wrong briefs where a human corrects the spec before code exists, features spanning many sessions, weaker models. We accepted every spec unedited, so we measured the workflow, not a careful reviewer.
- **On Kiro credits, budget Spec mode at about 50× a vibe run.** One M spec pilot used 85 of our 100 credits (n = 1).

## 5. Limits

- **Ceiling effect.** Both features were easy for Sonnet 5.5, so a correctness gain smaller than one test, or one that appears only on harder work, cannot show. "No gain" means "no gain on features of this size", not "never".
- One model, two features, one stack, 5 runs per cell. Minutes include API latency at run time, so read them as approximate. Credits (Kiro) are not tokens (Claude Code).
- The hidden tests encode our reading of the brief. They were drafted with an AI assistant (Claude) and reviewed by both of us; the agents under test are also Claude, so they may share a reading. Within a family this affects baseline and spec arms alike.
- The two families ran on different machines and accounts: one more reason they are never compared.

## 6. What we did not finish: the Kiro runs

Bao's account had **100 credits**: two pilots used 1.89 + 85.11, the real `kiro-vibe` M run 1.63, and `kiro-spec` M run 1 hit the limit at spec turn 1 and was discarded (`runs/DISCARDED.md`). Three attempts to buy more credits failed: a personal Kiro plan; an AWS Organization pool ("Purchase failed", "Monthly purchase limit reached"); a personal AWS account ("No credit pool exists"). Community threads suggest purchases from Vietnam are blocked; **neither Kiro nor AWS confirms it**, so it is only a possible cause. 19 of 20 planned Kiro runs are missing and Kiro's spec-vs-vibe gain is unmeasured. The harness (`npm run measure:live:kiro`) is ready for anyone with credits. Full account: [docs/kiro-credits.md](docs/kiro-credits.md).

## 7. Sources

Read on 2026-12-01 unless noted.

| Fact | Source |
|---|---|
| Spec Kit v1.4.5 (2026-11-25); `uv tool install specify-cli`, Python 3.11+ | https://github.com/github/spec-kit/releases ; https://pypi.org/project/specify-cli/ |
| Spec Kit in Claude Code: skills `/speckit-<command>`; `specify init --here --force --integration claude`; steps constitution → specify → plan → tasks → implement → converge | spec-kit `docs/integrations/claude.md`, `docs/how-to/existing-projects.md`, `docs/reference/agentic-sdd.md` (v1.4.5) |
| OpenSpec v2.2.0 (2026-11-24), npm `@fission-ai/openspec`, Node ≥ 22.20.0; skills `/openspec-propose`, `/openspec-apply-change` (1.x used `/opsx:*`) | https://github.com/Fission-AI/OpenSpec/releases ; https://www.npmjs.com/package/@fission-ai/openspec ; README |
| Claude Code 2.1.289; flags `-p`, `--output-format`, `--model`, `--resume`, `--permission-mode` | `claude --version`, `claude --help` |
| Node.js 22 latest v22.23.5 (2026-11-11) | https://nodejs.org/dist/index.json |
| Kiro IDE 1.6.32 (2026-12-02), Kiro CLI 3.8.1 (2026-12-01) (read 2026-12-03) | https://kiro.dev/changelog/ |
| Kiro Free: 50 credits/month, Sonnet 4.5 only; Pro $20 / 1,000 credits, +500 trial credits; Sonnet 4.6/5/5.5 need a paid plan, Sonnet at 1.3× credits (read 2026-12-03) | https://kiro.dev/pricing/ ; https://kiro.dev/docs/models/ |
| Kiro: Default agent vs Spec workflow ("generates requirements, design, and tasks"); CLI "`vibe` is an alias of `default`"; headless `kiro-cli chat --no-interactive`, Pro needed for API-key login (read 2026-12-03) | https://kiro.dev/docs/ide/chat/ ; https://kiro.dev/docs/cli/headless/ |
| Kiro spec files `requirements.md`, `design.md`, `tasks.md`; folder `.kiro/specs/<feature>/` observed in our pilots (read 2026-12-03) | https://kiro.dev/docs/specs/ |
| Claude Pro: five-hour session limit and weekly limit, shared across Claude and Claude Code (read 2026-12-03) | https://support.claude.com/en/articles/11145838-using-claude-code-with-your-pro-or-max-plan |
| Kiro purchase errors, AWS Kiro console, us-east-1, 2026-12-04/05 | our own attempts (§6, docs/kiro-credits.md) |
