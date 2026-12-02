import mongoose from 'mongoose';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Car } from '../src/models/car.js';
import { StatusChange } from '../src/models/statusChange.js';
import { User } from '../src/models/user.js';
import { setActive } from '../src/services/status.js';
import { agentWithLogin, makeUser, setupTestDb } from './helpers.js';

setupTestDb();

describe('deactivate / reactivate', () => {
  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    app = createApp();
  });

  it('deactivating a car flips the flag and writes one history entry with actor and reason', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { agent, user: admin } = await agentWithLogin(app, 'admin');
    const res = await agent.patch(`/api/cars/${car._id}/status`).send({ active: false, reason: 'Sold' });
    expect(res.status).toBe(200);
    expect(res.body.isActive).toBe(false);
    const log = await StatusChange.find({ entityId: car._id });
    expect(log).toHaveLength(1);
    expect(log[0].active).toBe(false);
    expect(log[0].reason).toBe('Sold');
    expect(String(log[0].changedBy)).toBe(String(admin._id));
  });

  it('repeating the same change is 200 and writes no second entry', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { agent } = await agentWithLogin(app, 'admin');
    await agent.patch(`/api/cars/${car._id}/status`).send({ active: false });
    const again = await agent.patch(`/api/cars/${car._id}/status`).send({ active: false });
    expect(again.status).toBe(200);
    expect(again.body.isActive).toBe(false);
    expect(await StatusChange.countDocuments({ entityId: car._id })).toBe(1);
    // reactivating an already-active car is also a no-op
    await agent.patch(`/api/cars/${car._id}/status`).send({ active: true });
    const noop = await agent.patch(`/api/cars/${car._id}/status`).send({ active: true });
    expect(noop.status).toBe(200);
    expect(await StatusChange.countDocuments({ entityId: car._id })).toBe(2);
  });

  it('history is newest-first and includes the admin name', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { agent, user: admin } = await agentWithLogin(app, 'admin');
    await agent.patch(`/api/cars/${car._id}/status`).send({ active: false, reason: 'one' });
    await agent.patch(`/api/cars/${car._id}/status`).send({ active: true, reason: 'two' });
    const res = await agent.get(`/api/cars/${car._id}/history`);
    expect(res.status).toBe(200);
    expect(res.body.items.map((h: { reason: string }) => h.reason)).toEqual(['two', 'one']);
    expect(res.body.items[0].changedBy.name).toBe(admin.name);
  });

  it('a deactivated driver cannot log in and an open session dies', async () => {
    const { agent, user, password } = await agentWithLogin(app, 'driver');
    const { agent: admin } = await agentWithLogin(app, 'admin');
    expect((await admin.patch(`/api/users/${user._id}/status`).send({ active: false })).status).toBe(200);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
    const login = await request(app).post('/api/auth/login').send({ username: user.username, password });
    expect(login.status).toBe(401);
    await admin.patch(`/api/users/${user._id}/status`).send({ active: true });
    expect((await request(app).post('/api/auth/login').send({ username: user.username, password })).status).toBe(200);
  });

  it('non-admins cannot change status', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { agent } = await agentWithLogin(app, 'driver');
    expect((await agent.patch(`/api/cars/${car._id}/status`).send({ active: false })).status).toBe(403);
  });

  it('rejects a body without a boolean active', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { agent } = await agentWithLogin(app, 'admin');
    expect((await agent.patch(`/api/cars/${car._id}/status`).send({ active: 'no' })).status).toBe(422);
    expect((await agent.patch(`/api/cars/${new mongoose.Types.ObjectId()}/status`).send({ active: false })).status).toBe(404);
  });

  it('an admin cannot deactivate themself', async () => {
    const { agent, user } = await agentWithLogin(app, 'admin');
    const res = await agent.patch(`/api/users/${user._id}/status`).send({ active: false });
    expect(res.status).toBe(409);
    expect((await User.findById(user._id))!.isActive).toBe(true);
  });

  it('the last active admin cannot be deactivated (service level)', async () => {
    const { user: only } = await makeUser('admin');
    await expect(setActive('user', String(only._id), false, String(new mongoose.Types.ObjectId()))).rejects.toMatchObject({ status: 409 });
    expect((await User.findById(only._id))!.isActive).toBe(true);
    expect(await StatusChange.countDocuments({})).toBe(0);
  });

  it('two admins deactivating each other concurrently never leaves zero active admins', async () => {
    const { agent: a, user: ua } = await agentWithLogin(app, 'admin');
    const { agent: b, user: ub } = await agentWithLogin(app, 'admin');
    await Promise.all([
      a.patch(`/api/users/${ub._id}/status`).send({ active: false }),
      b.patch(`/api/users/${ua._id}/status`).send({ active: false }),
    ]);
    expect(await User.countDocuments({ role: 'admin', isActive: true })).toBeGreaterThanOrEqual(1);
  });

  it('admin lists users with filters and creates a driver who must change password', async () => {
    const { agent } = await agentWithLogin(app, 'admin');
    await makeUser('driver', { name: 'Tinashe Karodza', username: 'tkarodza', isActive: false });
    const inactive = await agent.get('/api/users?status=inactive&q=karo');
    expect(inactive.body.items).toHaveLength(1);
    expect(inactive.body.items[0].passwordHash).toBeUndefined();
    const created = await agent.post('/api/users').send({ name: 'New Driver', username: 'newdriver', password: 'TempPass123', role: 'driver' });
    expect(created.status).toBe(201);
    expect(created.body.passwordHash).toBeUndefined();
    expect((await User.findOne({ username: 'newdriver' }))!.mustChangePassword).toBe(true);
    expect((await agent.post('/api/users').send({ name: 'Dup', username: 'newdriver', password: 'TempPass123' })).status).toBe(409);
  });

  it('admin password reset forces a change and signs out existing sessions', async () => {
    const { agent: driver, user } = await agentWithLogin(app, 'driver');
    const { agent: admin } = await agentWithLogin(app, 'admin');
    const res = await admin.post(`/api/users/${user._id}/reset-password`).send({ password: 'ResetPass123' });
    expect(res.status).toBe(200);
    expect((await driver.get('/api/auth/me')).status).toBe(401);
    const fresh = await User.findById(user._id);
    expect(fresh!.mustChangePassword).toBe(true);
  });

  it('self-deactivation is refused even when the id is sent in upper case', async () => {
    await makeUser('admin');
    const { agent, user } = await agentWithLogin(app, 'admin');
    const res = await agent.patch(`/api/users/${String(user._id).toUpperCase()}/status`).send({ active: false });
    expect(res.status).toBe(409);
    expect((await User.findById(user._id))!.isActive).toBe(true);
  });

  it('concurrent mutual deactivation at service level never leaves zero active admins', async () => {
    for (let i = 0; i < 10; i += 1) {
      const { user: a } = await makeUser('admin');
      const { user: b } = await makeUser('admin');
      await User.updateMany({ role: 'admin', _id: { $nin: [a._id, b._id] } }, { isActive: false });
      const results = await Promise.allSettled([
        setActive('user', String(b._id), false, String(a._id)),
        setActive('user', String(a._id), false, String(b._id)),
      ]);
      const flipped = results.filter((r) => r.status === 'fulfilled' && r.value.changed).length;
      expect(await User.countDocuments({ role: 'admin', isActive: true })).toBeGreaterThanOrEqual(1);
      expect(await StatusChange.countDocuments({ entityId: { $in: [a._id, b._id] } })).toBe(flipped);
      await User.deleteMany({});
      await StatusChange.deleteMany({});
    }
  });

  it('email must be unique and usernames cannot contain @', async () => {
    const { agent } = await agentWithLogin(app, 'admin');
    const ok = await agent.post('/api/users').send({ name: 'A', username: 'amy', email: 'amy@example.com', password: 'TempPass123' });
    expect(ok.status).toBe(201);
    expect((await agent.post('/api/users').send({ name: 'B', username: 'bob', email: 'AMY@example.com', password: 'TempPass123' })).status).toBe(409);
    expect((await agent.post('/api/users').send({ name: 'C', username: 'amy@example.com', password: 'TempPass123' })).status).toBe(422);
    const bob = await agent.post('/api/users').send({ name: 'B', username: 'bob', password: 'TempPass123' });
    expect((await agent.patch(`/api/users/${bob.body._id}`).send({ email: 'amy@example.com' })).status).toBe(409);
  });
});
