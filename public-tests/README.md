# Public tests

About 5 tests per feature, copied into the agent's `tests/` folder at the start of every run, for every arm alike. They drive the fix rounds: after the agent finishes, `npm test` runs, and while it fails (up to 3 rounds) the agent gets exactly:

```
npm test fails with:

<output>

Fix it. Do not edit the tests.
```

Keep them a **small subset** of the brief (the happy path plus one error each), with none copied from `grader/`. The hidden tests measure what the public tests don't show.

Files: `public-tests/S/*.test.ts`, `public-tests/M/*.test.ts`, written like `starter/tests/events.test.ts` (import from `../src/app`).
