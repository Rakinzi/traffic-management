import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/user.js';
import { agentWithLogin, makeUser, setupTestDb } from './helpers.js';

setupTestDb();

describe('auth', () => {
  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    app = createApp();
  });

  it('login sets a cookie and /me returns the role', async () => {
    const { user, password } = await makeUser('driver');
    const agent = request.agent(app);
    const login = await agent.post('/api/auth/login').send({ username: user.username, password });
    expect(login.status).toBe(200);
    expect(login.headers['set-cookie']?.[0]).toMatch(/httponly/i);
    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.role).toBe('driver');
    expect(me.body.passwordHash).toBeUndefined();
  });

  it('login also works with email, case-insensitively', async () => {
    const { user, password } = await makeUser('driver', { email: 'Sam@Example.com' });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'sam@example.COM', password });
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(String(user._id));
  });

  it('wrong password and unknown username return identical 401 bodies', async () => {
    const { user } = await makeUser('driver');
    const a = await request(app).post('/api/auth/login').send({ username: user.username, password: 'nope' });
    const b = await request(app).post('/api/auth/login').send({ username: 'ghost', password: 'nope' });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body).toEqual(b.body);
  });

  it('inactive driver login returns the same generic 401', async () => {
    const { user, password } = await makeUser('driver', { isActive: false });
    const res = await request(app).post('/api/auth/login').send({ username: user.username, password });
    const ghost = await request(app).post('/api/auth/login').send({ username: 'ghost', password });
    expect(res.status).toBe(401);
    expect(res.body).toEqual(ghost.body);
  });

  it('driver deactivated after login gets 401 on /me', async () => {
    const { agent, user } = await agentWithLogin(app, 'driver');
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    await User.updateOne({ _id: user._id }, { isActive: false });
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('11th failed login within a minute is rate limited', async () => {
    let last = 0;
    for (let i = 0; i < 11; i += 1) {
      last = (await request(app).post('/api/auth/login').send({ username: 'ghost', password: 'x' })).status;
    }
    expect(last).toBe(429);
  });

  it('logout clears the session', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    expect((await agent.post('/api/auth/logout')).status).toBe(200);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('mustChangePassword users can only call change-password and me', async () => {
    const { user, password } = await makeUser('driver', { mustChangePassword: true });
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ username: user.username, password });
    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.mustChangePassword).toBe(true);
    const cars = await agent.get('/api/cars/available');
    expect(cars.status).toBe(403);
    expect(cars.body.code).toBe('PASSWORD_CHANGE_REQUIRED');
    const change = await agent
      .post('/api/auth/change-password')
      .send({ currentPassword: password, newPassword: 'BrandNewPass1' });
    expect(change.status).toBe(200);
    expect((await agent.get('/api/auth/me')).body.mustChangePassword).toBe(false);
  });

  it('change-password rejects a wrong current password and a short new one', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    const bad = await agent.post('/api/auth/change-password').send({ currentPassword: 'wrong', newPassword: 'BrandNewPass1' });
    expect(bad.status).toBe(401);
    const short = await agent.post('/api/auth/change-password').send({ currentPassword: 'Passw0rd!x', newPassword: 'short' });
    expect(short.status).toBe(422);
  });

  it('changing the password signs out other sessions but keeps the current one', async () => {
    const { user, password } = await makeUser('driver');
    const a = request.agent(app);
    const b = request.agent(app);
    await a.post('/api/auth/login').send({ username: user.username, password });
    await b.post('/api/auth/login').send({ username: user.username, password });
    const change = await a
      .post('/api/auth/change-password')
      .send({ currentPassword: password, newPassword: 'BrandNewPass1' });
    expect(change.status).toBe(200);
    expect((await a.get('/api/auth/me')).status).toBe(200);
    expect((await b.get('/api/auth/me')).status).toBe(401);
  });

  it('failed logins are also limited per account across different IPs', async () => {
    let last = 0;
    for (let i = 0; i < 11; i += 1) {
      last = (
        await request(app).post('/api/auth/login').set('X-Forwarded-For', `10.0.0.${i + 1}`).send({ username: 'Victim', password: 'x' })
      ).status;
    }
    expect(last).toBe(429);
    const other = await request(app).post('/api/auth/login').set('X-Forwarded-For', '10.9.9.9').send({ username: 'someone-else', password: 'x' });
    expect(other.status).toBe(401);
  });
});
