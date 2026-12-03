# Hidden acceptance tests

The agent **never sees** this folder: every run works in a copy of `starter/` outside the repository.

- `grader/S/`, `grader/M/`: the hidden tests for each feature, written by us from `briefs/` **before the first real run** (see the commit date).
- `grader/selftest/`: checks the grading pipeline itself (`npm run selftest`); not part of the experiment.
- `grader/reference/S.diff`, `M.diff`: a reference solution for each brief, written by us. It is never given to an agent; it only proves that every hidden test can be passed by an implementation that follows the brief.

## The suites

| Feature | File | Hidden tests | Reference solution | Bare starter (floor) |
|---|---|---|---|---|
| S | `S/pagination.hidden.test.ts` | 29 | 29/29 | 5/29 |
| M | `M/bookings.hidden.test.ts` | 36 | 36/36 | 4/36 |

The floor is not zero on purpose: those tests check that the existing endpoints still work as the brief requires ("Keep every existing endpoint working"), and that unknown ids give `404 not_found`, which the starter's catch-all route already does. A run that breaks the existing app loses them. `npm run selftest` checks both columns on every machine and in CI.

What the suites cover, each test traced to a sentence of the brief (the sentence is quoted in a comment above the test):

- **S**: response shape and defaults; limit bounds 1 and 50, 0, 51, non-numeric, fractional, trailing characters; negative and non-numeric offset; offset past the end; paging without gaps; sort by `startsAt` then numeric id (2 before 10); `q` case-insensitive and empty `q`; `from` inclusive, `to` exclusive, time-zone offsets, `from` = `to`, `from` > `to`, unparseable dates; all filters with AND and `total` before paging; existing endpoints unchanged.
- **M**: booking shape, capacity then waitlist 1, 2; per-event capacity; empty/missing name, two bad emails; 404; duplicates ignoring case, for confirmed and waitlisted, rebooking after cancel and on another event; `event_started` exactly at `startsAt`; list order, empty list, cancelled not listed, 404; `seatsLeft`/`waitlistLength` on `GET /events/:id` and `GET /events`; cancel shape; refunds at exactly 48 h, just under 48 h, exactly 24 h, just under 24 h; waitlisted refund 0; promotion and moving up; cancelling a waitlisted booking; a seat freed with no waitlist; new booking after a promotion; 404, `already_cancelled`, `event_started` on cancel.

Deliberately **not** tested, because the brief is silent: booking id format, which error wins when two apply (for example a duplicate on a started event), whether `POST /events` returns the new fields, and the error `message` text.

## Rules for writing them

- Black box only: import `createApp` from `../src/app` and call it over HTTP with `supertest`. Never import other agent-written modules, because their names are not part of the brief.
- Every test must trace to a sentence in the brief. If the brief does not say it, do not test it.
- Always inject a fixed clock: `createApp({ now: () => clock })`. No real time, no randomness, no network, so the results are deterministic.
- Cover the edges the brief names: limits, exact boundaries (exactly 48 h / 24 h before), duplicates, order, every error code.
- `manifest.json` holds `{ "total": <number of tests> }`. A patch that fails to compile then scores 0 of `total`, not 0 of 0.

## Check before committing

1. The bare starter must **fail** them (they test the new feature): `npm run selftest` covers the pipeline; for the feature suites, grade a run with an empty patch.
2. Both members have read every test against the brief.
