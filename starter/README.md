# events-api

A small REST API for events, written in TypeScript with Express 5. Data lives in memory.

```bash
npm ci
npm test        # Vitest + supertest
npm start       # http://localhost:3000
```

## API

Every success response is `{ "data": ... }`.
Every error response is `{ "error": { "code": string, "message": string } }`.

| Method | Path | Success | Errors |
|---|---|---|---|
| GET | `/events` | 200, events sorted by `startsAt` | |
| POST | `/events` | 201, the created event | 400 `validation_error`, 400 `invalid_json` |
| GET | `/events/:id` | 200, the event | 404 `not_found` |

Event: `{ id, title, startsAt, capacity, createdAt }`. Times are ISO 8601 strings in UTC.

## Code layout

- `src/app.ts`: `createApp({ now })` builds the app. All time-based logic must use the injected `now()`, never `new Date()` directly.
- `src/store.ts`: in-memory store, one per app instance.
- `src/routes/`: one router per resource.
- `src/errors.ts`: `HttpError` and the JSON error handler.
- `tests/`: Vitest + supertest tests against `createApp()`.
