import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Car } from '../src/models/car.js';
import { StatusChange } from '../src/models/statusChange.js';
import { Trip } from '../src/models/trip.js';
import { User } from '../src/models/user.js';
import { agentWithLogin, makeUser, setupTestDb } from './helpers.js';

setupTestDb();
const app = createApp();

describe('PATCH /api/users/:id', () => {
  it('lets an admin change a name, email and role, and signs that user out', async () => {
    const { agent } = await agentWithLogin(app, 'admin');
    const { user } = await makeUser('driver');
    const res = await agent.patch(`/api/users/${user._id}`).send({ name: 'New Name', email: 'new@x.com', role: 'admin' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: 'New Name', email: 'new@x.com', role: 'admin' });
    expect((await User.findById(user._id))!.tokenVersion).toBe(1);
  });

  it('does not sign anyone out for a name-only change', async () => {
    const { agent } = await agentWithLogin(app, 'admin');
    const { user } = await makeUser('driver');
    await agent.patch(`/api/users/${user._id}`).send({ name: 'Renamed' });
    expect((await User.findById(user._id))!.tokenVersion).toBe(0);
  });

  it('refuses to change your own role', async () => {
    const { agent, user } = await agentWithLogin(app, 'admin');
    await makeUser('admin');
    const res = await agent.patch(`/api/users/${user._id}`).send({ role: 'driver' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/own role/i);
  });
});

describe('DELETE /api/users/:id', () => {
  it('deletes a user who has no trips, along with their status history', async () => {
    const { agent, user: admin } = await agentWithLogin(app, 'admin');
    const { user } = await makeUser('driver');
    await StatusChange.create({ entityType: 'user', entityId: user._id, active: false, changedBy: admin._id });
    const res = await agent.delete(`/api/users/${user._id}`);
    expect(res.status).toBe(204);
    expect(await User.findById(user._id)).toBeNull();
    expect(await StatusChange.countDocuments({ entityId: user._id })).toBe(0);
  });

  it('refuses when the user has trips, and says to deactivate instead', async () => {
    const { agent } = await agentWithLogin(app, 'admin');
    const { user } = await makeUser('driver');
    const car = await Car.create({ name: 'C', plate: 'ZZ1', currentMileage: 0 });
    await Trip.create({ driverId: user._id, carId: car._id, destination: 'X', startMileage: 0, endMileage: 5, date: new Date() });
    const res = await agent.delete(`/api/users/${user._id}`);
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/deactivate/i);
    expect(await User.findById(user._id)).not.toBeNull();
  });

  it('refuses to delete yourself', async () => {
    const { agent, user } = await agentWithLogin(app, 'admin');
    const res = await agent.delete(`/api/users/${user._id}`);
    expect(res.status).toBe(409);
  });

  it('is admin only and 404s for unknown ids', async () => {
    const { agent: driver } = await agentWithLogin(app, 'driver');
    expect((await driver.delete('/api/users/6b0fc69358d8bbecad219699')).status).toBe(403);
    const { agent } = await agentWithLogin(app, 'admin');
    expect((await agent.delete('/api/users/6b0fc69358d8bbecad219699')).status).toBe(404);
    expect((await agent.delete('/api/users/nope')).status).toBe(404);
    expect((await request(app).delete('/api/users/x')).status).toBe(401);
  });
});
