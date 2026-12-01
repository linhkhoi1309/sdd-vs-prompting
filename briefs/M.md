# Feature M: bookings with a waitlist and cancellation refunds

People can book a place at an event. When the event is full they join a waitlist. They can cancel, and the refund depends on how early they cancel.

## Behaviour

### Book: `POST /events/:id/bookings`

Body: `{ "name": string, "email": string }`.

- `201` with `{ "data": booking }`. A booking is `{ id, eventId, name, email, status, waitlistPosition, createdAt }`.
- `status` is `"confirmed"` if the event still has a free place (confirmed bookings < `capacity`), otherwise `"waitlisted"`.
- `waitlistPosition` is the 1-based place in the waitlist for a waitlisted booking, and `null` otherwise.
- `400 validation_error` if `name` is empty or `email` does not look like an email (`something@something.something`).
- `404 not_found` if the event does not exist.
- `409 duplicate_booking` if the same email (compared ignoring case) already has a confirmed or waitlisted booking for this event.
- `409 event_started` if `now()` is at or after the event's `startsAt`.

### List: `GET /events/:id/bookings`

- `200` with `{ "data": [ ...bookings ] }`: confirmed bookings first, then waitlisted bookings in waitlist order. Cancelled bookings are not listed.
- `404 not_found` if the event does not exist.

### Event details: `GET /events/:id`

The event now also has `seatsLeft` (capacity minus confirmed bookings) and `waitlistLength`. `GET /events` includes the same two fields.

### Cancel: `DELETE /bookings/:bookingId`

- `200` with `{ "data": booking }`, where the booking now has `status: "cancelled"`, `waitlistPosition: null` and `refundPercent`.
- `refundPercent` for a confirmed booking, measured from `now()` to the event's `startsAt`:
  - 48 hours or more before: `100`
  - 24 hours or more, but less than 48 hours: `50`
  - less than 24 hours: `0`
- `refundPercent` is `0` for a waitlisted booking (nothing was paid).
- When a confirmed booking is cancelled, the first waitlisted booking becomes `confirmed`, and everyone behind it moves up one place.
- `404 not_found` if the booking does not exist.
- `409 already_cancelled` if the booking is already cancelled.
- `409 event_started` if `now()` is at or after the event's `startsAt`.

## Constraints

- Keep the existing stack (Express 5, TypeScript, Vitest). Do not add npm dependencies.
- Keep every existing endpoint working as documented in `README.md`, apart from the change described here.
- All time-based logic must use the injected `now()` from `createApp({ now })`.
- Keep the response shapes `{ data: ... }` and `{ error: { code, message } }`.
- Do not edit or delete the existing files in `tests/`. You may add tests.
- There is nobody to answer questions during this task. Where this brief is silent, choose a reasonable behaviour and continue.
