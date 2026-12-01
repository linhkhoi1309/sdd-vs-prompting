import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

const fixedNow = () => new Date('2027-01-10T09:00:00.000Z');

describe('events', () => {
  it('creates an event and returns it with an id', async () => {
    const app = createApp({ now: fixedNow });
    const res = await request(app)
      .post('/events')
      .send({ title: 'Meetup', startsAt: '2027-02-01T18:00:00Z', capacity: 30 });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      id: '1',
      title: 'Meetup',
      startsAt: '2027-02-01T18:00:00.000Z',
      capacity: 30,
      createdAt: '2027-01-10T09:00:00.000Z',
    });
  });

  it('rejects invalid input with 400 validation_error', async () => {
    const app = createApp({ now: fixedNow });
    const res = await request(app).post('/events').send({ title: '', startsAt: 'soon', capacity: 0 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validation_error');
  });

  it('lists events sorted by start time', async () => {
    const app = createApp({ now: fixedNow });
    await request(app).post('/events').send({ title: 'Later', startsAt: '2027-03-01T10:00:00Z', capacity: 5 });
    await request(app).post('/events').send({ title: 'Sooner', startsAt: '2027-02-01T10:00:00Z', capacity: 5 });
    const res = await request(app).get('/events');
    expect(res.status).toBe(200);
    expect(res.body.data.map((e: { title: string }) => e.title)).toEqual(['Sooner', 'Later']);
  });

  it('returns 404 not_found for an unknown event', async () => {
    const app = createApp({ now: fixedNow });
    const res = await request(app).get('/events/999');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('not_found');
  });
});
