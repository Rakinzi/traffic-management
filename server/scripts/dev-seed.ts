// Dev-only seed: a throwaway admin, a driver, some cars and clients so the UI can be tried locally.
// Refuses to run in production. Accounts are for local testing only.
import argon2 from 'argon2';
import mongoose from 'mongoose';
import { Car } from '../src/models/car.js';
import { Client } from '../src/models/client.js';
import { Trip } from '../src/models/trip.js';
import { User } from '../src/models/user.js';
import { clientKey } from '../src/services/clientKey.js';

if (process.env.NODE_ENV === 'production') throw new Error('dev-seed must not run in production');

const uri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/fleet_dev';
if (!/localhost|127\.0\.0\.1/.test(uri)) throw new Error('dev-seed only runs against a local MongoDB');

export const DEV_ACCOUNTS = {
  admin: { username: 'devadmin', password: 'dev-admin-pass-1', name: 'Dev Admin' },
  driver: { username: 'devdriver', password: 'dev-driver-pass-1', name: 'Tinashe Karodza (dev)' },
};

await mongoose.connect(uri);
await mongoose.connection.dropDatabase();

const admin = await User.create({
  ...DEV_ACCOUNTS.admin,
  role: 'admin',
  passwordHash: await argon2.hash(DEV_ACCOUNTS.admin.password),
});
const driver = await User.create({
  ...DEV_ACCOUNTS.driver,
  role: 'driver',
  passwordHash: await argon2.hash(DEV_ACCOUNTS.driver.password),
});
await User.create({
  name: 'Old Driver (dev)',
  username: 'olddriver',
  role: 'driver',
  isActive: false,
  passwordHash: await argon2.hash('dev-old-pass-1'),
});

const cars = await Car.create([
  { name: 'Toyota Allex', plate: 'AEQ9639', currentMileage: 177817 },
  { name: 'Toyota Fielder', plate: 'AGI2489', currentMileage: 99723 },
  { name: 'Mercedes Benz', plate: 'AEF8596', currentMileage: 54000 },
  { name: 'Toyota Hiace', plate: 'AFY7146', currentMileage: 88000 },
]);
await Client.create(
  ['Econet Wireless', 'Zuva', 'Stanbic Bank', 'Delta Corporation LTD'].map((name) => ({ name, key: clientKey(name) })),
);
await Trip.create({
  driverId: driver._id,
  carId: cars[1]._id,
  destination: 'Econet Centers',
  startMileage: 99701,
  endMileage: 99723,
  legs: [{ start: '09:27', end: '11:24' }],
  date: new Date('2025-09-12T00:00:00Z'),
});
console.log(`Seeded ${uri}: admin ${admin.username}, driver ${driver.username}, ${cars.length} cars`);
await mongoose.disconnect();
