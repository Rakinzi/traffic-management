import { describe, expect, it } from 'vitest';
import { Car } from '../src/models/car.js';
import { Trip } from '../src/models/trip.js';
import { User } from '../src/models/user.js';
import { seedDemo } from '../src/services/seedDemo.js';
import { setupTestDb } from './helpers.js';

setupTestDb();

describe('seedDemo', () => {
  it('adds a demo driver and one trip that moves the car on, and does nothing the second time', async () => {
    await Car.create({ name: 'Bike', plate: 'AER2304', currentMileage: 100 });
    expect(await seedDemo({ password: 'a-demo-password-1', plate: 'AER2304' })).toEqual({ user: true, trip: true });
    expect(await seedDemo({ password: 'a-demo-password-1', plate: 'AER2304' })).toEqual({ user: false, trip: false });
    expect(await User.countDocuments({ username: 'demo.driver', role: 'driver' })).toBe(1);
    expect(await Trip.countDocuments()).toBe(1);
    expect((await Car.findOne({ plate: 'AER2304' }))!.currentMileage).toBe(115);
    const trip = await Trip.findOne();
    expect(trip).toMatchObject({ startMileage: 100, endMileage: 115 });
  });

  it('adds the driver but no trip when the car is missing or inactive', async () => {
    await Car.create({ name: 'Bike', plate: 'AER2304', isActive: false });
    expect(await seedDemo({ password: 'a-demo-password-1', plate: 'AER2304' })).toEqual({ user: true, trip: false });
    expect(await Trip.countDocuments()).toBe(0);
  });
});
