# Kiro runs: credits used and failed top-ups

Moved from REPORT.md §6.1 to keep the report within 3 pages. Unchanged text.

Bao's Kiro account had **100 credits**. Two pilots used 1.89 + 85.11 credits, and the real `kiro-vibe` M run 1 used 1.63. `kiro-spec` M run 1 then hit the credit limit at spec turn 1, after Kiro had written `requirements.md` and `design.md` but before `tasks.md` and before any code. The harness discarded it (`runs/DISCARDED.md`). Its credit use was not recorded, but it is the remaining ~11 credits.

We then tried three ways to add credits. All failed:
1. **A personal Kiro plan on kiro.dev:** the purchase did not go through.
2. **An AWS Organization account** (IAM Identity Center on, Kiro profile created, us-east-1): the 2 users added to the Kiro pool stayed **Pending** for more than 45 minutes. Buying 1 seat (Kiro Pooling Seat Prepaid, US$20/month, paid with AWS Credits) failed with "Purchase failed – Something went wrong. Please refresh the page.", and the seat count stayed 0. Buying 450 extra credits (US$18) failed with "Monthly purchase limit reached".
3. **A personal AWS account** (Identity Center user with MFA, Kiro profile created): adding the user to the pool failed with "No credit pool exists for account …". The Credit Sharing wizard reached the purchase summary (1 seat, US$19.10 with tax), but we did not confirm a direct card charge.

The console errors give no reason, and the Kiro docs do not publish the "monthly purchase limit". Community threads say Kiro blocks most sign-ups from Vietnam. **Neither Kiro nor AWS has confirmed this**, so we report it only as a possible cause.

As a result, 19 of the 20 planned Kiro runs are missing: 4 `kiro-vibe` and 5 `kiro-spec` on M, and all 10 on S. Kiro's spec-vs-vibe gain is unmeasured. The harness (`npm run measure:live:kiro`) and the protocol are ready, so anyone with credits can add the runs, and `npm run measure` will include them.
