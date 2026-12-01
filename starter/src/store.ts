export interface Event {
  id: string;
  title: string;
  /** ISO 8601 date-time */
  startsAt: string;
  capacity: number;
  /** ISO 8601 date-time */
  createdAt: string;
}

/** In-memory storage. One instance per app, so every test starts empty. */
export class Store {
  private events = new Map<string, Event>();
  private nextId = 1;

  createEvent(input: Omit<Event, 'id' | 'createdAt'>, now: Date): Event {
    const event: Event = { id: String(this.nextId++), createdAt: now.toISOString(), ...input };
    this.events.set(event.id, event);
    return event;
  }

  getEvent(id: string): Event | undefined {
    return this.events.get(id);
  }

  listEvents(): Event[] {
    return [...this.events.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt) || Number(a.id) - Number(b.id));
  }
}
