import cookieParser from 'cookie-parser';
import express, { type ErrorRequestHandler, type Express } from 'express';
import helmet from 'helmet';
import path from 'node:path';
import { diskImageStore, type ImageStore } from './services/imageStore.js';
import { attachUser } from './middleware/auth.js';
import { authRouter } from './routes/auth.js';
import { carsRouter } from './routes/cars.js';
import { clientsRouter } from './routes/clients.js';
import { dashboardRouter } from './routes/dashboard.js';
import { placesRouter } from './routes/places.js';
import { routeRouter } from './routes/route.js';
import { reportsRouter } from './routes/reports.js';
import { tripsRouter } from './routes/trips.js';
import { usersRouter } from './routes/users.js';

export interface AppOptions {
  /** Built client directory; when set, it is served with an SPA fallback. */
  staticDir?: string;
  /** Where car photos are kept. Defaults to UPLOAD_DIR (or ./uploads) on local disk. */
  imageStore?: ImageStore;
  /** Fetch used for destination search; replaced in tests. */
  placesFetch?: typeof fetch;
  /** Fetch used for road routing; replaced in tests. */
  routeFetch?: typeof fetch;
}

export function createApp(options: AppOptions = {}): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          ...helmet.contentSecurityPolicy.getDefaultDirectives(),
          // Map tiles: OpenStreetMap, with CARTO as the fallback.
          'img-src': ["'self'", 'data:', 'blob:', 'https://tile.openstreetmap.org', 'https://*.basemaps.cartocdn.com'],
        },
      },
      // OpenStreetMap refuses tile requests that carry no Referer, so send the origin (never the path) to other sites.
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api', attachUser);
  app.use('/api/auth', authRouter());
  app.use('/api/cars', carsRouter(options.imageStore ?? diskImageStore(process.env.UPLOAD_DIR ?? './uploads')));
  app.use('/api/users', usersRouter());
  app.use('/api/clients', clientsRouter());
  app.use('/api/trips', tripsRouter());
  app.use('/api/reports', reportsRouter());
  app.use('/api/dashboard', dashboardRouter());
  app.use('/api/places', placesRouter(options.placesFetch ?? fetch));
  app.use('/api/route', routeRouter(options.routeFetch ?? fetch));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  if (options.staticDir) {
    const dir = options.staticDir;
    app.use(express.static(dir, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api\/).*/, (_req, res) => {
      res.sendFile(path.join(dir, 'index.html'));
    });
  }

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    const status = typeof err.status === 'number' ? err.status : 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Server error' : err.message });
  };
  app.use(onError);

  return app;
}
