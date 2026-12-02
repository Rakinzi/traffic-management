import { createApp } from './app.js';
import { config } from './config.js';
import { connectDb } from './db.js';
import { seedAdmin } from './seed.js';

await connectDb(config.mongoUri);
if (await seedAdmin()) console.log(`Seeded admin '${config.adminSeed.username}' (must change password on first login)`);
createApp().listen(config.port, () => {
  console.log(`Fleet Logbook API on :${config.port}`);
});
