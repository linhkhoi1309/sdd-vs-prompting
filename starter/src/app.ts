import express from 'express';
import { errorHandler, notFoundHandler } from './errors';
import { eventsRouter } from './routes/events';
import { Store } from './store';

export interface AppOptions {
  /** Clock used for every time-based rule. Tests inject a fixed clock. */
  now?: () => Date;
}

export function createApp(options: AppOptions = {}) {
  const now = options.now ?? (() => new Date());
  const store = new Store();

  const app = express();
  app.use(express.json());
  app.use('/events', eventsRouter({ store, now }));
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
