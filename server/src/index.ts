import path from 'node:path';
import { createApp } from './app.js';
import { config } from './config.js';
import { connectDb } from './db.js';
import { seedAdmin } from './seed.js';

await connectDb(config.mongoUri);
if (await seedAdmin()) console.log(`Seeded admin '${config.adminSeed.username}' (must change password on first login)`);
// In production the API also serves the built client (client/dist).
const staticDir = config.isProd ? path.resolve(import.meta.dirname, '../../client/dist') : undefined;
createApp({ staticDir }).listen(config.port, () => {
  console.log(`Fleet Logbook API on :${config.port}`);
});
