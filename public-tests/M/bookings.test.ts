// Public tests for feature M (briefs/M.md). Given to the agent; they drive the fix rounds.
// A small subset of the brief on purpose: the hidden acceptance tests in grader/M cover the rest.
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

const fixedNow = () => new Date('2027-01-10T09:00:00.000Z');

async function makeEvent(app: ReturnType<typeof createApp>, capacity: number) {
  const res = await request(app).post('/events').send({ title: 'Workshop', startsAt: '2027-03-01T10:00:00Z', capacity });
  return res.body.data.id as string;
}

describe('bookings (public)', () => {
  it('confirms a booking while there is a free place', async () => {
    const app = createApp({ now: fixedNow });
    const id = await makeEvent(app, 2);
    const res = await request(app).post(`/events/${id}/bookings`).send({ name: 'Ann', email: 'ann@example.com' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ name: 'Ann', email: 'ann@example.com', status: 'confirmed', waitlistPosition: null });
  });

  it('puts a booking on the waitlist when the event is full', async () => {
    const app = createApp({ now: fixedNow });
    const id = await makeEvent(app, 1);
    await request(app).post(`/events/${id}/bookings`).send({ name: 'Ann', email: 'ann@example.com' });
    const res = await request(app).post(`/events/${id}/bookings`).send({ name: 'Ben', email: 'ben@example.com' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ status: 'waitlisted', waitlistPosition: 1 });
  });

  it('rejects an invalid email', async () => {
    const app = createApp({ now: fixedNow });
    const id = await makeEvent(app, 2);
    const res = await request(app).post(`/events/${id}/bookings`).send({ name: 'Ann', email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validation_error');
  });

  it('shows seats left on the event', async () => {
    const app = createApp({ now: fixedNow });
    const id = await makeEvent(app, 3);
    await request(app).post(`/events/${id}/bookings`).send({ name: 'Ann', email: 'ann@example.com' });
    const res = await request(app).get(`/events/${id}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ seatsLeft: 2, waitlistLength: 0 });
  });

  it('cancels a booking well before the event with a full refund', async () => {
    const app = createApp({ now: fixedNow });
    const id = await makeEvent(app, 2);
    const booked = await request(app).post(`/events/${id}/bookings`).send({ name: 'Ann', email: 'ann@example.com' });
    const res = await request(app).delete(`/bookings/${booked.body.data.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'cancelled', refundPercent: 100 });
  });
});
