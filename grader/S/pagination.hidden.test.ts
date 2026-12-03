// Hidden acceptance tests for feature S (briefs/S.md). Never shown to the agent.
// Every test names the sentence of the brief it checks. Black box: only createApp() over HTTP.
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

const fixedNow = () => new Date('2027-01-10T09:00:00.000Z');
type App = ReturnType<typeof createApp>;
type Ev = { id: string; title: string; startsAt: string };

function newApp() {
  return createApp({ now: fixedNow });
}

async function create(app: App, title: string, startsAt: string) {
  const res = await request(app).post('/events').send({ title, startsAt, capacity: 10 });
  expect(res.status).toBe(201);
  return res.body.data as Ev;
}

/** n events, one per day from 2027-05-01, titled E1..En. */
async function seedDays(app: App, n: number) {
  for (let i = 1; i <= n; i++) {
    await create(app, `E${i}`, new Date(Date.UTC(2027, 4, i, 12)).toISOString());
  }
}

const titles = (res: request.Response) => (res.body.data as Ev[]).map((e) => e.title);

async function expect400(app: App, query: string) {
  const res = await request(app).get(`/events${query}`);
  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('validation_error');
  expect(res.body.data).toBeUndefined();
}

describe('S: response shape and defaults', () => {
  // "Response: { data, page: { limit, offset, total } }"
  it('an empty store returns data [] and the default page', async () => {
    const res = await request(newApp()).get('/events');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [], page: { limit: 10, offset: 0, total: 0 } });
  });

  // "limit ... Default 10"
  it('returns at most 10 events by default, total counts all of them', async () => {
    const app = newApp();
    await seedDays(app, 12);
    const res = await request(app).get('/events');
    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7', 'E8', 'E9', 'E10']);
    expect(res.body.page).toEqual({ limit: 10, offset: 0, total: 12 });
  });

  // "page.limit / page.offset" echo the values used
  it('page echoes the limit and offset that were requested', async () => {
    const app = newApp();
    await seedDays(app, 6);
    const res = await request(app).get('/events?limit=3&offset=2');
    expect(res.body.page).toEqual({ limit: 3, offset: 2, total: 6 });
    expect(titles(res)).toEqual(['E3', 'E4', 'E5']);
  });

  // events keep their full shape
  it('each item is a full event object', async () => {
    const app = newApp();
    const created = await create(app, 'Shape check', '2027-05-01T12:00:00Z');
    const res = await request(app).get('/events');
    expect(res.body.data[0]).toEqual(created);
  });
});

describe('S: limit and offset', () => {
  // "limit integer 1–50"
  it('accepts limit=1', async () => {
    const app = newApp();
    await seedDays(app, 3);
    const res = await request(app).get('/events?limit=1');
    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(['E1']);
  });

  it('accepts limit=50', async () => {
    const app = newApp();
    await seedDays(app, 12);
    const res = await request(app).get('/events?limit=50');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(12);
    expect(res.body.page.limit).toBe(50);
  });

  it('rejects limit=0', async () => expect400(newApp(), '?limit=0'));
  it('rejects limit=51', async () => expect400(newApp(), '?limit=51'));
  it('rejects a non-numeric limit', async () => expect400(newApp(), '?limit=ten'));
  it('rejects a fractional limit', async () => expect400(newApp(), '?limit=2.5'));
  it('rejects a limit with trailing characters', async () => expect400(newApp(), '?limit=5abc'));

  // "offset integer ≥ 0"
  it('rejects a negative offset', async () => expect400(newApp(), '?offset=-1'));
  it('rejects a non-numeric offset', async () => expect400(newApp(), '?offset=abc'));

  // "An offset past the end returns data: [] with the correct total."
  it('an offset past the end returns no data and the right total', async () => {
    const app = newApp();
    await seedDays(app, 4);
    const res = await request(app).get('/events?offset=10');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.page).toEqual({ limit: 10, offset: 10, total: 4 });
  });

  it('pages through every event without gaps or repeats', async () => {
    const app = newApp();
    await seedDays(app, 7);
    const seen: string[] = [];
    for (const offset of [0, 3, 6]) {
      const res = await request(app).get(`/events?limit=3&offset=${offset}`);
      seen.push(...titles(res));
    }
    expect(seen).toEqual(['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7']);
  });
});

describe('S: ordering', () => {
  // "Results stay sorted by startsAt"
  it('sorts by startsAt whatever the creation order', async () => {
    const app = newApp();
    await create(app, 'Third', '2027-05-03T12:00:00Z');
    await create(app, 'First', '2027-05-01T12:00:00Z');
    await create(app, 'Second', '2027-05-02T12:00:00Z');
    const res = await request(app).get('/events');
    expect(titles(res)).toEqual(['First', 'Second', 'Third']);
  });

  // "then by id (numerically)"
  it('breaks startsAt ties by numeric id (2 before 10)', async () => {
    const app = newApp();
    for (let i = 1; i <= 11; i++) await create(app, `T${i}`, '2027-05-01T12:00:00Z');
    const res = await request(app).get('/events?limit=50');
    expect((res.body.data as Ev[]).map((e) => e.id)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11']);
  });
});

describe('S: filters', () => {
  // "q: title contains this text, ignoring case"
  it('q matches anywhere in the title, ignoring case', async () => {
    const app = newApp();
    await create(app, 'TypeScript Night', '2027-05-01T12:00:00Z');
    await create(app, 'Rust night', '2027-05-02T12:00:00Z');
    await create(app, 'Morning yoga', '2027-05-03T12:00:00Z');
    const res = await request(app).get('/events?q=NIGHT');
    expect(titles(res)).toEqual(['TypeScript Night', 'Rust night']);
    expect(res.body.page.total).toBe(2);
  });

  it('q with no match returns no data and total 0', async () => {
    const app = newApp();
    await seedDays(app, 3);
    const res = await request(app).get('/events?q=zzz');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [], page: { limit: 10, offset: 0, total: 0 } });
  });

  // "empty q" is invalid
  it('rejects an empty q', async () => expect400(newApp(), '?q='));

  // "from: startsAt at or after this time"
  it('from is inclusive', async () => {
    const app = newApp();
    await seedDays(app, 5);
    const res = await request(app).get('/events?from=2027-05-03T12:00:00Z');
    expect(titles(res)).toEqual(['E3', 'E4', 'E5']);
  });

  // "to: startsAt strictly before this time"
  it('to is exclusive', async () => {
    const app = newApp();
    await seedDays(app, 5);
    const res = await request(app).get('/events?to=2027-05-03T12:00:00Z');
    expect(titles(res)).toEqual(['E1', 'E2']);
  });

  // ISO 8601 date-time with an offset is the same instant
  it('from accepts a date-time with a time-zone offset', async () => {
    const app = newApp();
    await seedDays(app, 5);
    const res = await request(app).get(`/events?from=${encodeURIComponent('2027-05-04T14:00:00+02:00')}`);
    expect(titles(res)).toEqual(['E4', 'E5']);
  });

  // from == to is not "from later than to": valid, and the window is empty
  it('from equal to to is valid and matches nothing', async () => {
    const app = newApp();
    await seedDays(app, 3);
    const res = await request(app).get('/events?from=2027-05-02T12:00:00Z&to=2027-05-02T12:00:00Z');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.page.total).toBe(0);
  });

  it('rejects from later than to', async () => expect400(newApp(), '?from=2027-05-05T00:00:00Z&to=2027-05-01T00:00:00Z'));
  it('rejects an unparseable to', async () => expect400(newApp(), '?to=next-week'));

  // "Filters combine with AND" and "total ... before limit/offset"
  it('combines every filter with AND and counts total before paging', async () => {
    const app = newApp();
    await create(app, 'Vue meetup 1', '2027-05-01T12:00:00Z');
    await create(app, 'Vue meetup 2', '2027-05-02T12:00:00Z');
    await create(app, 'React meetup', '2027-05-03T12:00:00Z');
    await create(app, 'Vue meetup 3', '2027-05-04T12:00:00Z');
    await create(app, 'Vue meetup 4', '2027-05-05T12:00:00Z');
    await create(app, 'Vue meetup 5', '2027-05-09T12:00:00Z');
    const res = await request(app).get('/events?q=vue&from=2027-05-02T00:00:00Z&to=2027-05-08T00:00:00Z&limit=2&offset=1');
    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(['Vue meetup 3', 'Vue meetup 4']);
    expect(res.body.page).toEqual({ limit: 2, offset: 1, total: 3 });
  });
});

describe('S: existing endpoints still work', () => {
  // "Keep every existing endpoint working as documented in README.md"
  it('GET /events/:id still returns the event', async () => {
    const app = newApp();
    const created = await create(app, 'Kept', '2027-05-01T12:00:00Z');
    const res = await request(app).get(`/events/${created.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(created);
  });

  it('POST /events still validates its input', async () => {
    const res = await request(newApp()).post('/events').send({ title: 'x', startsAt: 'soon', capacity: 1 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validation_error');
  });
});
