| 6. AI-LOG.md |  | 9 | AI-LOG.md: 2026-12-01 (grader scored every patch 100%, caught by CI; wrong Spec Kit/OpenSpec command names), 2026-12-04 (taskkill blamed on low memory, wrong), 2026-12-06 (mistranslated script line, demo alias bug) |

Submitted by:
- 23127157 — Nguyen Hoang Gia Bao
- 23127396 — Luong Linh Khoi

Total we claim: 82 / 100

| Criterion | Max | We claim | Evidence |
|---|---|---|---|
| 1. The question and the baseline | 15 | 13 | REPORT.md §1 (one question, metrics with units), §2 (held fixed), §3 (two families; inside each only the workflow changes; families never compared head to head) |
| 2. The measurement re-runs | 30 | 27 | README.md "Re-run": `npm ci && npm run measure`, free and deterministic; `npm run measure:check` matches `results/summary.json` byte for byte; CI green on Linux, macOS, Windows (https://github.com/linhkhoi1309/sdd-vs-prompting/actions/runs/47629089411); `results/raw/` has all 31 runs; 5 runs per Claude Code cell. The Kiro cell has n = 1 (below 5), labelled as such |
| 3. Findings and recommendation | 20 | 15 | REPORT.md §4 (results, gain table), §5 (recommendation, when not to use it), §6 (limits). No quality signal (baseline at 100%) and no Kiro spec-vs-vibe result |
| 4. The talk | 15 | 9 | TALK.md, https://youtu.be/doRnQDLmUGw (7:42): question 0:08, measure running 1:54, headline 3:20, recommendation 6:10. Only one member narrates, so "every member presents" is not met |
| 5. Sources and facts | 10 | 9 | REPORT.md §7: every version, command, limit and price from official docs/releases with the date read |
| 6. AI-LOG.md | 10 | 9 | AI-LOG.md: 2026-12-01 (grader scored every patch 100%, caught by CI; wrong Spec Kit/OpenSpec command names), 2026-12-04 (taskkill blamed on low memory, wrong), 2026-12-06 (mistranslated script line, demo alias bug) |

## What we did not manage

- **Kiro family: 1 of 20 runs (one `kiro-vibe` run on M, none on S).** Bao's Kiro account had 100 credits. Two pilots (1.9 + 85.1 credits), one real `kiro-vibe` run (1.6 credits) and the start of `kiro-spec` run 1 used them all; that run hit the limit at spec turn 1 and was discarded (`runs/DISCARDED.md`). We tried to buy more credits three ways (a personal Kiro plan, a seat and extra credits through an AWS Organization account, and a seat through a personal AWS account) and every purchase failed with a generic console error or "Monthly purchase limit reached". So there is no Kiro spec-vs-vibe result, only one pair of pilots (REPORT.md §4, §6.1).
- **No quality signal.** The Claude Code baseline already scores 100% on both S and M, so the S-vs-M part of the question has a flat answer and the hidden tests could not show whether spec-first improves correctness. Only the cost difference is measured.

## What we would do differently

- Secure the Kiro credits (and test that a purchase actually goes through from our country) **before** spending any on pilots. The `kiro-spec` pilot alone used 85 of our 100 credits.
- Pilot on the cheap arm first, and estimate the full budget from it before running the expensive arm.
- Make the features genuinely harder (more interacting rules, a vaguer brief), or run S and M on a weaker model, so the baseline does not sit at 100% and a quality gain could show up.
