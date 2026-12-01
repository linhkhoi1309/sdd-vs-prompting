# Hidden acceptance tests

The agent **never sees** this folder: every run works in a copy of `starter/` outside the repository.

- `grader/S/`, `grader/M/`: the hidden tests for each feature, written by us from `briefs/` **before the first real run** (see the commit date).
- `grader/selftest/`: checks the grading pipeline itself (`npm run selftest`); not part of the experiment.

## Rules for writing them

- Black box only: import `createApp` from `../src/app` and call it over HTTP with `supertest`. Never import other agent-written modules, because their names are not part of the brief.
- Every test must trace to a sentence in the brief. If the brief does not say it, do not test it.
- Always inject a fixed clock: `createApp({ now: () => clock })`. No real time, no randomness, no network, so the results are deterministic.
- Cover the edges the brief names: limits, exact boundaries (exactly 48 h / 24 h before), duplicates, order, every error code.
- `manifest.json` holds `{ "total": <number of tests> }`. A patch that fails to compile then scores 0 of `total`, not 0 of 0.

## Check before committing

1. The bare starter must **fail** them (they test the new feature): `npm run selftest` covers the pipeline; for the feature suites, grade a run with an empty patch.
2. Both members have read every test against the brief.
