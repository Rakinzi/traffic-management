import type { Model } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Car } from '../src/models/car.js';
import { Client } from '../src/models/client.js';
import { Trip } from '../src/models/trip.js';
import { User } from '../src/models/user.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const has = (model: Model<any>, keys: Record<string, number>) =>
  model.schema.indexes().some(([k]) => JSON.stringify(k) === JSON.stringify(keys));

describe('indexes backing the list and report queries', () => {
  it('trips can be matched by date alone (reports) and sorted per driver by date and id', () => {
    expect(has(Trip, { date: 1 })).toBe(true);
    expect(has(Trip, { driverId: 1, date: -1, _id: -1 })).toBe(true);
  });
  it('admin lists sort by name without an in-memory sort', () => {
    expect(has(User, { name: 1 })).toBe(true);
    expect(has(User, { isActive: 1, name: 1 })).toBe(true);
    expect(has(Car, { isActive: 1, name: 1, plate: 1 })).toBe(true);
    expect(has(Car, { name: 1, plate: 1 })).toBe(true);
    expect(has(Client, { name: 1 })).toBe(true);
  });
});
