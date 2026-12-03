import { describe, expect, it } from 'vitest';
import { Car } from '../src/models/car.js';
import { seedFleet, STARTING_FLEET } from '../src/services/seedFleet.js';
import { setupTestDb } from './helpers.js';

setupTestDb();

describe('seedFleet', () => {
  it('adds the starting cars once, and running it again adds nothing', async () => {
    expect(await seedFleet()).toBe(STARTING_FLEET.length);
    expect(await seedFleet()).toBe(0);
    expect(await Car.countDocuments()).toBe(STARTING_FLEET.length);
  });

  it('never touches a car that already exists: its odometer, photos and status are kept', async () => {
    await Car.create({ name: 'Renamed Allex', plate: 'AEQ9639', currentMileage: 200000, isActive: false, photos: [{ v: 1 }], imageVersion: 1 });
    expect(await seedFleet()).toBe(STARTING_FLEET.length - 1);
    const allex = await Car.findOne({ plate: 'AEQ9639' });
    expect(allex).toMatchObject({ name: 'Renamed Allex', currentMileage: 200000, isActive: false });
    expect(allex!.photos).toHaveLength(1);
  });
});
