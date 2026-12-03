// Public tests for feature S (briefs/S.md). Given to the agent; they drive the fix rounds.
// A small subset of the brief on purpose: the hidden acceptance tests in grader/S cover the rest.
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

const fixedNow = () => new Date('2027-01-10T09:00:00.000Z');

async function seed(app: ReturnType<typeof createApp>, titles: string[]) {
  for (let i = 0; i < titles.length; i++) {
    const day = String(i + 1).padStart(2, '0');
    await request(app).post('/events').send({ title: titles[i], startsAt: `2027-04-${day}T10:00:00Z`, capacity: 10 });
  }
}

describe('GET /events pagination and filtering (public)', () => {
  it('returns data and page with the default limit and offset', async () => {
    const app = createApp({ now: fixedNow });
    await seed(app, ['A', 'B', 'C']);
    const res = await request(app).get('/events');
    expect(res.status).toBe(200);
    expect(res.body.data.map((e: { title: string }) => e.title)).toEqual(['A', 'B', 'C']);
    expect(res.body.page).toEqual({ limit: 10, offset: 0, total: 3 });
  });

  it('applies limit and offset', async () => {
    const app = createApp({ now: fixedNow });
    await seed(app, ['A', 'B', 'C', 'D', 'E']);
    const res = await request(app).get('/events?limit=2&offset=1');
    expect(res.status).toBe(200);
    expect(res.body.data.map((e: { title: string }) => e.title)).toEqual(['B', 'C']);
    expect(res.body.page).toEqual({ limit: 2, offset: 1, total: 5 });
  });

  it('filters by title text', async () => {
    const app = createApp({ now: fixedNow });
    await seed(app, ['Node meetup', 'Design night', 'Another node talk']);
    const res = await request(app).get('/events?q=node');
    expect(res.status).toBe(200);
    expect(res.body.data.map((e: { title: string }) => e.title)).toEqual(['Node meetup', 'Another node talk']);
    expect(res.body.page.total).toBe(2);
  });

  it('rejects a limit above 50', async () => {
    const app = createApp({ now: fixedNow });
    const res = await request(app).get('/events?limit=100');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validation_error');
  });

  it('rejects an unparseable date', async () => {
    const app = createApp({ now: fixedNow });
    const res = await request(app).get('/events?from=yesterday');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validation_error');
  });
});
