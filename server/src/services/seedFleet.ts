import { Car } from '../models/car.js';

/** The fleet as it stood in the PHP logbook: name, plate and the odometer reading to continue from. */
export const STARTING_FLEET = [
  { name: 'Toyota Allex', plate: 'AEQ9639', currentMileage: 177817 },
  { name: 'Toyota Fielder', plate: 'AGI2489', currentMileage: 99723 },
  { name: 'Mercedes Benz', plate: 'AEF8596', currentMileage: 54000 },
  { name: 'Toyota Hiace', plate: 'AFY7146', currentMileage: 88000 },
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
