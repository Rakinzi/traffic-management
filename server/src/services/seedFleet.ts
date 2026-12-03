import { Car } from '../models/car.js';

/**
 * The fleet as it stood in the PHP logbook's vehicle list: name, plate and the odometer to continue from.
 * The first four carry the readings from the original data; the rest start at 0 because the PHP list showed no
 * reading for them. A driver enters the real start reading on their first trip, and an admin can correct it on the car.
 */
export const STARTING_FLEET = [
  { name: 'Toyota Allex', plate: 'AEQ9639', currentMileage: 177817 },
  { name: 'Toyota Allex', plate: 'AEW7522', currentMileage: 0 },
  { name: 'Total Media Bike', plate: 'AER2304', currentMileage: 0 },
  { name: 'Toyota', plate: 'AEA0521', currentMileage: 0 },
  { name: 'Mercedes Benz', plate: 'AEF8596', currentMileage: 54000 },
  { name: 'Toyota Hiace', plate: 'AFY7146', currentMileage: 88000 },
  { name: 'Toyota Fielder', plate: 'AGI2489', currentMileage: 99723 },
  { name: 'Toyota Starlet', plate: 'AFO4575', currentMileage: 0 },
  { name: 'Blue Toyota Fielder', plate: 'AHC7460', currentMileage: 0 },
  { name: 'Silver Axio', plate: 'AGY6156', currentMileage: 0 },
  { name: 'Bronze Axio', plate: 'AHY1560', currentMileage: 0 },
];

/**
 * Adds the starting cars that are not in the database yet, matched by plate. Safe to run on every start: it never
 * changes or removes a car that exists (so odometers, photos and deactivations are left alone). Returns how many it added.
 */
export async function seedFleet(): Promise<number> {
  let added = 0;
  for (const car of STARTING_FLEET) {
    const result = await Car.updateOne({ plate: car.plate }, { $setOnInsert: { ...car, isActive: true, photos: [] } }, { upsert: true });
    if (result.upsertedCount) added++;
  }
  return added;
}
