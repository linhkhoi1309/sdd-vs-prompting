import { Router } from 'express';
import { HttpError } from '../errors';
import type { Store } from '../store';

export interface Deps {
  store: Store;
  now: () => Date;
}

function validateEventInput(body: unknown) {
  const b = (body ?? {}) as Record<string, unknown>;
  const problems: string[] = [];
  if (typeof b.title !== 'string' || b.title.trim() === '') problems.push('title must be a non-empty string');
  if (typeof b.startsAt !== 'string' || Number.isNaN(Date.parse(b.startsAt))) problems.push('startsAt must be an ISO 8601 date-time');
  if (!Number.isInteger(b.capacity) || (b.capacity as number) < 1) problems.push('capacity must be a positive integer');
  if (problems.length) throw new HttpError(400, 'validation_error', problems.join('; '));
  return {
    title: (b.title as string).trim(),
    startsAt: new Date(b.startsAt as string).toISOString(),
    capacity: b.capacity as number,
  };
}

export function eventsRouter({ store, now }: Deps): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json({ data: store.listEvents() });
  });

  router.post('/', (req, res) => {
    const event = store.createEvent(validateEventInput(req.body), now());
    res.status(201).json({ data: event });
  });

  router.get('/:id', (req, res) => {
    const event = store.getEvent(req.params.id);
    if (!event) throw new HttpError(404, 'not_found', `Event ${req.params.id} not found`);
    res.json({ data: event });
  });

  return router;
}
