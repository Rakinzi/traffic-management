import argon2 from 'argon2';
import { Car } from '../models/car.js';
import { Trip } from '../models/trip.js';
import { User } from '../models/user.js';

const DEMO_NOTE = 'Demo trip for testing. Safe to ignore.';

/**
 * Adds a demo driver and one short demo trip so a new environment has something to look at. Insert-only and safe to
 * run again: it skips the driver if the username exists and the trip if it was already added. The trip goes on the car
 * with the given plate, moving its odometer on by the trip's distance, exactly as a driver recording it would.
 */
export async function seedDemo(opts: { password: string; plate: string }): Promise<{ user: boolean; trip: boolean }> {
  let userAdded = false;
  let driver = await User.findOne({ username: 'demo.driver' });
  if (!driver) {
    driver = await User.create({
      name: 'Demo Driver',
      username: 'demo.driver',
      passwordHash: await argon2.hash(opts.password),
      role: 'driver',
      isActive: true,
      mustChangePassword: false,
    });
    userAdded = true;
  }

  if (await Trip.exists({ driverId: driver._id, description: DEMO_NOTE })) return { user: userAdded, trip: false };
  const car = await Car.findOne({ plate: opts.plate, isActive: true });
  if (!car) return { user: userAdded, trip: false };

  const start = car.currentMileage;
  const end = start + 15;
  const advanced = await Car.findOneAndUpdate({ _id: car._id, currentMileage: start }, { currentMileage: end });
  if (!advanced) return { user: userAdded, trip: false };
  await Trip.create({
    driverId: driver._id,
    carId: car._id,
    destination: 'Eastgate Mall, Harare',
    description: DEMO_NOTE,
    location: { lat: -17.8306, lon: 31.0547 },
    origin: { lat: -17.8292, lon: 31.0522 },
    startMileage: start,
    endMileage: end,
    date: new Date(),
  });
  return { user: userAdded, trip: true };
}
