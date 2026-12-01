# Feature S: pagination and filtering for the event list

`GET /events` currently returns every event. Add pagination and filtering.

## Behaviour

Query parameters, all optional:

| Parameter | Meaning | Default | Valid values |
|---|---|---|---|
| `limit` | Maximum number of events in the response | 10 | integer 1–50 |
| `offset` | Number of matching events to skip | 0 | integer ≥ 0 |
| `q` | Keep events whose title contains this text, ignoring case | (none) | any non-empty string |
| `from` | Keep events with `startsAt` at or after this time | (none) | ISO 8601 date-time |
| `to` | Keep events with `startsAt` strictly before this time | (none) | ISO 8601 date-time |

- Filters combine with AND. Results stay sorted by `startsAt`, then by `id` (numerically).
- Response: `{ "data": [ ...events ], "page": { "limit": <number>, "offset": <number>, "total": <number> } }`, where `total` is the number of events matching the filters before `limit`/`offset` are applied.
- An `offset` past the end returns `data: []` with the correct `total`.
- Any invalid parameter (wrong type, out of range, unparseable date, empty `q`, `from` later than `to`) returns `400` with error code `validation_error` and no data.

## Constraints

- Keep the existing stack (Express 5, TypeScript, Vitest). Do not add npm dependencies.
- Keep every existing endpoint working as documented in `README.md`, apart from the change described here.
- All time-based logic must use the injected `now()` from `createApp({ now })`.
- Keep the response shapes `{ data: ... }` and `{ error: { code, message } }`.
- Do not edit or delete the existing files in `tests/`. You may add tests.
- There is nobody to answer questions during this task. Where this brief is silent, choose a reasonable behaviour and continue.
