// Hidden acceptance tests for feature M (briefs/M.md). Never shown to the agent.
// Every test names the sentence of the brief it checks. Black box: only createApp() over HTTP.
// The clock is a variable so a test can move time; it never reads the real time.
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

const T0 = '2027-01-10T09:00:00.000Z';
const STARTS = '2027-03-01T10:00:00.000Z';
const HOUR = 3_600_000;
type App = ReturnType<typeof createApp>;
type Booking = { id: unknown; eventId: unknown; name: string; email: string; status: string; waitlistPosition: number | null; createdAt: string; refundPercent?: number };

function setup() {
  const clock = { now: new Date(T0) };
  const app = createApp({ now: () => clock.now });
  return { app, clock, at: (iso: string | number) => (clock.now = new Date(iso)) };
}

async function makeEvent(app: App, capacity: number, startsAt = STARTS) {
  const res = await request(app).post('/events').send({ title: 'Conference', startsAt, capacity });
  expect(res.status).toBe(201);
  return String(res.body.data.id);
}

async function book(app: App, eventId: string, name: string, email = `${name.toLowerCase()}@example.com`) {
  return request(app).post(`/events/${eventId}/bookings`).send({ name, email });
}

async function bookOk(app: App, eventId: string, name: string) {
  const res = await book(app, eventId, name);
  expect(res.status).toBe(201);
  return res.body.data as Booking;
}

async function list(app: App, eventId: string) {
  const res = await request(app).get(`/events/${eventId}/bookings`);
  expect(res.status).toBe(200);
  return res.body.data as Booking[];
}

const cancel = (app: App, bookingId: unknown) => request(app).delete(`/bookings/${bookingId}`);

/** A confirmed booking cancelled `hoursBefore` hours before the event starts. */
async function refundAt(hoursBefore: number) {
  const { app, at } = setup();
  const id = await makeEvent(app, 5);
  const b = await bookOk(app, id, 'Ann');
  at(new Date(STARTS).getTime() - hoursBefore * HOUR);
  const res = await cancel(app, b.id);
  expect(res.status).toBe(200);
  return res.body.data.refundPercent;
}

describe('M: booking', () => {
  // "201 with { data: booking } ... { id, eventId, name, email, status, waitlistPosition, createdAt }"
  it('returns a confirmed booking with every field', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 2);
    const res = await book(app, id, 'Ann');
    expect(res.status).toBe(201);
    const b = res.body.data as Booking;
    expect(b.id).toBeDefined();
    expect(String(b.eventId)).toBe(id);
    expect(b).toMatchObject({ name: 'Ann', email: 'ann@example.com', status: 'confirmed', waitlistPosition: null });
    // the brief does not fix the createdAt format: any ISO string for the instant now() returned
    expect(new Date(b.createdAt).toISOString()).toBe(T0);
  });

  // "confirmed if confirmed bookings < capacity, otherwise waitlisted"; "1-based place in the waitlist"
  it('fills the capacity, then waitlists in order 1, 2', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 2);
    const statuses = [];
    for (const n of ['Ann', 'Ben', 'Cat', 'Dan']) {
      const b = await bookOk(app, id, n);
      statuses.push([b.status, b.waitlistPosition]);
    }
    expect(statuses).toEqual([['confirmed', null], ['confirmed', null], ['waitlisted', 1], ['waitlisted', 2]]);
  });

  it('each event has its own capacity', async () => {
    const { app } = setup();
    const a = await makeEvent(app, 1);
    const b = await makeEvent(app, 1);
    await bookOk(app, a, 'Ann');
    const res = await book(app, b, 'Ben');
    expect(res.body.data.status).toBe('confirmed');
  });

  // "400 validation_error if name is empty"
  it('rejects an empty name', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 2);
    const res = await request(app).post(`/events/${id}/bookings`).send({ name: '', email: 'ann@example.com' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validation_error');
  });

  it('rejects a missing name', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 2);
    const res = await request(app).post(`/events/${id}/bookings`).send({ email: 'ann@example.com' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validation_error');
  });

  // "email does not look like something@something.something"
  it('rejects an email without a dot after the @', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 2);
    const res = await request(app).post(`/events/${id}/bookings`).send({ name: 'Ann', email: 'ann@example' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validation_error');
  });

  it('rejects an email without an @', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 2);
    const res = await request(app).post(`/events/${id}/bookings`).send({ name: 'Ann', email: 'ann.example.com' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validation_error');
  });

  it('a rejected booking takes no place', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 1);
    await request(app).post(`/events/${id}/bookings`).send({ name: '', email: 'bad' });
    const res = await book(app, id, 'Ann');
    expect(res.body.data.status).toBe('confirmed');
  });

  // "404 not_found if the event does not exist"
  it('returns 404 for an unknown event', async () => {
    const { app } = setup();
    const res = await book(app, '999', 'Ann');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('not_found');
  });

  // "409 duplicate_booking if the same email (compared ignoring case) already has a confirmed ... booking"
  it('rejects the same email again, ignoring case', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 5);
    await book(app, id, 'Ann', 'ann@example.com');
    const res = await book(app, id, 'Ann again', 'ANN@Example.COM');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('duplicate_booking');
  });

  // "... or waitlisted booking"
  it('rejects a duplicate of a waitlisted booking', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 1);
    await bookOk(app, id, 'Ann');
    await bookOk(app, id, 'Ben');
    const res = await book(app, id, 'Ben');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('duplicate_booking');
  });

  // only confirmed or waitlisted bookings count as duplicates
  it('the same email may book again after cancelling', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 2);
    const b = await bookOk(app, id, 'Ann');
    await cancel(app, b.id);
    const res = await book(app, id, 'Ann');
    expect(res.status).toBe(201);
  });

  it('the same email may book a different event', async () => {
    const { app } = setup();
    const a = await makeEvent(app, 2);
    const b = await makeEvent(app, 2);
    await bookOk(app, a, 'Ann');
    const res = await book(app, b, 'Ann');
    expect(res.status).toBe(201);
  });

  // "409 event_started if now() is at or after the event's startsAt"
  it('rejects booking exactly at the start time', async () => {
    const { app, at } = setup();
    const id = await makeEvent(app, 2);
    at(STARTS);
    const res = await book(app, id, 'Ann');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('event_started');
  });

  it('accepts booking one minute before the start', async () => {
    const { app, at } = setup();
    const id = await makeEvent(app, 2);
    at(new Date(STARTS).getTime() - 60_000);
    const res = await book(app, id, 'Ann');
    expect(res.status).toBe(201);
  });
});

describe('M: listing and event details', () => {
  // "confirmed bookings first, then waitlisted bookings in waitlist order"
  it('lists confirmed first, then the waitlist in order', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 2);
    for (const n of ['Ann', 'Ben', 'Cat', 'Dan']) await bookOk(app, id, n);
    const rows = await list(app, id);
    expect(rows.map((b) => [b.name, b.status])).toEqual([
      ['Ann', 'confirmed'], ['Ben', 'confirmed'], ['Cat', 'waitlisted'], ['Dan', 'waitlisted'],
    ]);
  });

  it('an event with no bookings lists []', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 2);
    expect(await list(app, id)).toEqual([]);
  });

  // "Cancelled bookings are not listed."
  it('does not list cancelled bookings', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 3);
    const ann = await bookOk(app, id, 'Ann');
    await bookOk(app, id, 'Ben');
    await cancel(app, ann.id);
    expect((await list(app, id)).map((b) => b.name)).toEqual(['Ben']);
  });

  it('returns 404 when listing an unknown event', async () => {
    const { app } = setup();
    const res = await request(app).get('/events/999/bookings');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('not_found');
  });

  // "seatsLeft (capacity minus confirmed bookings) and waitlistLength"
  it('a new event has every seat left and no waitlist', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 4);
    const res = await request(app).get(`/events/${id}`);
    expect(res.body.data).toMatchObject({ capacity: 4, seatsLeft: 4, waitlistLength: 0 });
  });

  it('GET /events/:id counts confirmed seats and the waitlist', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 2);
    for (const n of ['Ann', 'Ben', 'Cat']) await bookOk(app, id, n);
    const res = await request(app).get(`/events/${id}`);
    expect(res.body.data).toMatchObject({ seatsLeft: 0, waitlistLength: 1 });
  });

  // "GET /events includes the same two fields"
  it('GET /events includes seatsLeft and waitlistLength', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 3);
    await bookOk(app, id, 'Ann');
    const res = await request(app).get('/events');
    expect(res.status).toBe(200);
    expect(res.body.data[0]).toMatchObject({ id, seatsLeft: 2, waitlistLength: 0 });
  });
});

describe('M: cancellation', () => {
  // "200 with the booking: status cancelled, waitlistPosition null, refundPercent"
  it('returns the cancelled booking', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 2);
    const b = await bookOk(app, id, 'Ann');
    const res = await cancel(app, b.id);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: b.id, name: 'Ann', status: 'cancelled', waitlistPosition: null, refundPercent: 100 });
  });

  // "48 hours or more before: 100" (boundary is inclusive)
  it('refunds 100% at exactly 48 hours before', async () => expect(await refundAt(48)).toBe(100));
  // "24 hours or more, but less than 48 hours: 50"
  it('refunds 50% just under 48 hours before', async () => expect(await refundAt(47.99)).toBe(50));
  it('refunds 50% at exactly 24 hours before', async () => expect(await refundAt(24)).toBe(50));
  // "less than 24 hours: 0"
  it('refunds 0% just under 24 hours before', async () => expect(await refundAt(23.99)).toBe(0));

  // "refundPercent is 0 for a waitlisted booking"
  it('refunds 0% for a waitlisted booking even weeks ahead', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 1);
    await bookOk(app, id, 'Ann');
    const ben = await bookOk(app, id, 'Ben');
    const res = await cancel(app, ben.id);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'cancelled', waitlistPosition: null, refundPercent: 0 });
  });

  // "the first waitlisted booking becomes confirmed, and everyone behind it moves up one place"
  it('promotes the first waitlisted booking and moves the rest up', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 1);
    const ann = await bookOk(app, id, 'Ann');
    for (const n of ['Ben', 'Cat', 'Dan']) await bookOk(app, id, n);
    await cancel(app, ann.id);
    const rows = await list(app, id);
    expect(rows.map((b) => [b.name, b.status, b.waitlistPosition])).toEqual([
      ['Ben', 'confirmed', null], ['Cat', 'waitlisted', 1], ['Dan', 'waitlisted', 2],
    ]);
    const ev = await request(app).get(`/events/${id}`);
    expect(ev.body.data).toMatchObject({ seatsLeft: 0, waitlistLength: 2 });
  });

  it('cancelling a waitlisted booking moves those behind it up, without promoting anyone', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 1);
    await bookOk(app, id, 'Ann');
    const ben = await bookOk(app, id, 'Ben');
    await bookOk(app, id, 'Cat');
    await cancel(app, ben.id);
    const rows = await list(app, id);
    expect(rows.map((b) => [b.name, b.status, b.waitlistPosition])).toEqual([
      ['Ann', 'confirmed', null], ['Cat', 'waitlisted', 1],
    ]);
  });

  it('cancelling with no waitlist frees a seat', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 2);
    const ann = await bookOk(app, id, 'Ann');
    await cancel(app, ann.id);
    const ev = await request(app).get(`/events/${id}`);
    expect(ev.body.data).toMatchObject({ seatsLeft: 2, waitlistLength: 0 });
  });

  it('a later booking after a promotion joins the end of the waitlist', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 1);
    const ann = await bookOk(app, id, 'Ann');
    await bookOk(app, id, 'Ben');
    await bookOk(app, id, 'Cat');
    await cancel(app, ann.id);
    const dan = await bookOk(app, id, 'Dan');
    expect([dan.status, dan.waitlistPosition]).toEqual(['waitlisted', 2]);
  });

  // "404 not_found if the booking does not exist"
  it('returns 404 for an unknown booking', async () => {
    const { app } = setup();
    // a numeric id, like the unknown-event tests: the brief does not say how a malformed id is answered
    const res = await cancel(app, '999');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('not_found');
  });

  // "409 already_cancelled"
  it('rejects cancelling twice', async () => {
    const { app } = setup();
    const id = await makeEvent(app, 2);
    const b = await bookOk(app, id, 'Ann');
    await cancel(app, b.id);
    const res = await cancel(app, b.id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('already_cancelled');
  });

  // "409 event_started if now() is at or after the event's startsAt"
  it('rejects cancelling once the event has started', async () => {
    const { app, at } = setup();
    const id = await makeEvent(app, 2);
    const b = await bookOk(app, id, 'Ann');
    at(new Date(STARTS).getTime() + HOUR);
    const res = await cancel(app, b.id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('event_started');
  });
});

describe('M: existing endpoints still work', () => {
  it('POST /events still validates its input', async () => {
    const { app } = setup();
    const res = await request(app).post('/events').send({ title: '', startsAt: STARTS, capacity: 1 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validation_error');
  });
});
