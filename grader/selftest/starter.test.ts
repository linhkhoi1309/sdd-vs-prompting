// Pipeline self-test (not part of the experiment): checks that grading a patched starter works end to end.
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

const fixedNow = () => new Date('2027-01-10T09:00:00.000Z');

describe('selftest', () => {
  it('creates an event', async () => {
    const res = await request(createApp({ now: fixedNow }))
      .post('/events')
      .send({ title: 'Meetup', startsAt: '2027-02-01T18:00:00Z', capacity: 30 });
    expect(res.status).toBe(201);
    expect(res.body.data.createdAt).toBe('2027-01-10T09:00:00.000Z');
  });

  it('rejects invalid input', async () => {
    const res = await request(createApp({ now: fixedNow })).post('/events').send({ title: '' });
    expect(res.status).toBe(400);
  });

  it('lists events', async () => {
    const res = await request(createApp({ now: fixedNow })).get('/events');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('returns not_found for an unknown event', async () => {
    const res = await request(createApp({ now: fixedNow })).get('/events/999');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('not_found');
  });
});
