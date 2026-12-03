import path from 'node:path';
import { createApp } from './app.js';
import { config } from './config.js';
import { connectDb } from './db.js';
import { migrateLegacyPhotos } from './services/carPhotos.js';
import { diskImageStore } from './services/imageStore.js';
import { seedAdmin } from './seed.js';
import { seedDemo } from './services/seedDemo.js';
import { seedFleet } from './services/seedFleet.js';

await connectDb(config.mongoUri);
if (await seedAdmin()) console.log(`Seeded admin '${config.adminSeed.username}' (must change password on first login)`);
// Opt-in, for loading the starting fleet into a new environment (SEED_FLEET=1). Remove the variable afterwards.
if (process.env.SEED_FLEET === '1') console.log(`Seeded ${await seedFleet()} starting car(s)`);
// Opt-in (SEED_DEMO_PASSWORD), for trying a new environment out. Remove the variable afterwards.
if (process.env.SEED_DEMO_PASSWORD) {
  const demo = await seedDemo({ password: process.env.SEED_DEMO_PASSWORD, plate: 'AER2304' });
  console.log(`Demo data: driver ${demo.user ? 'added' : 'already there'}, trip ${demo.trip ? 'added' : 'not added'}`);
}
const imageStore = diskImageStore(process.env.UPLOAD_DIR ?? './uploads');
const moved = await migrateLegacyPhotos(imageStore);
if (moved) console.log(`Moved ${moved} car photo(s) to the new layout`);
// In production the API also serves the built client (client/dist).
const staticDir = config.isProd ? path.resolve(import.meta.dirname, '../../client/dist') : undefined;
createApp({ staticDir, imageStore }).listen(config.port, () => {
  console.log(`Dicomm Traffic API on :${config.port}`);
});
