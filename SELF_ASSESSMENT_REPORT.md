# Self-assessment — Seminar (F1)

Submitted by:
- 23127157 — Nguyen Hoang Gia Bao
- 23127396 — Luong Linh Khoi

Total we claim: TODO / 100

| Criterion | Max | We claim | Evidence |
|---|---|---|---|
| 1. The question and the baseline | 15 | TODO | REPORT.md §1 (question), §2 (held fixed), §3 (arms) |
| 2. The measurement re-runs | 30 | TODO | README.md "Re-run"; `npm run measure`; results/raw/ (n per cell); CI run link |
| 3. Findings and recommendation | 20 | TODO | REPORT.md §4–§6 |
| 4. The talk | 15 | TODO | TALK.md, timestamps: question mm:ss, measure running mm:ss, headline mm:ss, recommendation mm:ss |
| 5. Sources and facts | 10 | TODO | REPORT.md §7 (dated, official sources) |
| 6. AI-LOG.md | 10 | TODO | AI-LOG.md entries on YYYY-MM-DD (things the assistant got wrong) |

## What we did not manage

- **Kiro family: 1 of 20 runs (one `kiro-vibe` run on M, none on S).** Bao's Kiro account had 100 credits. Two pilots (1.9 + 85.1 credits), one real `kiro-vibe` run (1.6 credits) and the start of `kiro-spec` run 1 used them all; that run hit the limit at spec turn 1 and was discarded (`runs/DISCARDED.md`). We tried to buy more credits three ways (a personal Kiro plan, a seat and extra credits through an AWS Organization account, and a seat through a personal AWS account) and every purchase failed with a generic console error or "Monthly purchase limit reached". So there is no Kiro spec-vs-vibe result, only one pair of pilots (REPORT.md §4, §6.1).
- **No quality signal.** The Claude Code baseline already scores 100% on both S and M, so the S-vs-M part of the question has a flat answer and the hidden tests could not show whether spec-first improves correctness. Only the cost difference is measured.

## What we would do differently

- Secure the Kiro credits (and test that a purchase actually goes through from our country) **before** spending any on pilots. The `kiro-spec` pilot alone used 85 of our 100 credits.
- Pilot on the cheap arm first, and estimate the full budget from it before running the expensive arm.
- Make the features genuinely harder (more interacting rules, a vaguer brief), or run S and M on a weaker model, so the baseline does not sit at 100% and a quality gain could show up.
