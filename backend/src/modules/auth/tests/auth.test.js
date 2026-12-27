import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { app } from '../../../app.js';
import { UserModel } from '../../users/models/User.js';

test('login and protected routes enforce credentials, status and role', async (t) => {
  process.env.JWT_SECRET = 'local-test-secret-with-more-than-32-characters';
  process.env.JWT_EXPIRES_IN_SECONDS = '3600';
  const hash = await bcrypt.hash('correct-password', 4);
  const users = ['student', 'pg_owner', 'super_admin'].map((role) => ({
    _id: new mongoose.Types.ObjectId(), name: role, email: `${role}@example.com`,
    passwordHash: hash, role, accountStatus: 'active',
  }));
  const originalFindOne = UserModel.collection.findOne;
  Object.defineProperty(UserModel.collection, 'findOne', {
    configurable: true, writable: true,
    value: async (query) =>
      users.find((user) => query.email ? user.email === query.email : user._id.equals(query._id)) ?? null,
  });
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const base = `http://127.0.0.1:${address.port}/api/auth`;
    async function login(email, password) {
      return fetch(`${base}/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
    }
    async function get(path, token) {
      return fetch(`${base}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    }

    await t.test('logs in every role and restricts dashboards', async () => {
      for (const user of users) {
        const response = await login(user.email.toUpperCase(), 'correct-password');
        assert.equal(response.status, 200);
        const result = await response.json();
        const expected = { id: user._id.toString(), name: user.name, email: user.email, role: user.role };
        assert.deepEqual(result, { token: result.token, expiresIn: 3600, user: expected });
        assert.ok(!JSON.stringify(result).includes(hash));
        for (const path of ['/me', '/dashboard/' + user.role]) {
          const session = await get(path, result.token);
          assert.equal(session.status, 200);
          assert.deepEqual(await session.json(), { user: expected });
        }
        const otherRole = user.role === 'student' ? 'pg_owner' : 'student';
        assert.equal((await get(`/dashboard/${otherRole}`, result.token)).status, 403);
      }
    });
    await t.test('uses generic errors for incorrect credentials and blocks suspended accounts', async () => {
      const wrong = await login(users[0].email, 'wrong-password');
      const missing = await login('missing@example.com', 'wrong-password');
      assert.equal(wrong.status, 401);
      assert.equal(missing.status, 401);
      assert.deepEqual(await wrong.json(), await missing.json());
      assert.equal((await login('invalid', '')).status, 400);
      users[0].accountStatus = 'suspended';
      assert.equal((await login(users[0].email, 'correct-password')).status, 403);
      users[0].accountStatus = 'active';
    });
    await t.test('does not expose database errors', async (t) => {
      t.mock.method(UserModel.collection, 'findOne', async () => {
        throw new Error('private database details');
      });
      const result = await login(users[0].email, 'correct-password');
      assert.equal(result.status, 500);
      assert.deepEqual(await result.json(), { message: 'Unable to log in. Please try again later.' });
    });

    await t.test('rejects missing, expired, tampered and suspended sessions', async () => {
      assert.equal((await get('/me')).status, 401);
      assert.equal((await get('/me', 'bad-token')).status, 401);
      const expired = jwt.sign({}, process.env.JWT_SECRET, { subject: users[0]._id.toString(), expiresIn: -1 });
      assert.equal((await get('/me', expired)).status, 401);
      const valid = await (await login(users[0].email, 'correct-password')).json();
      users[0].role = 'pg_owner';
      assert.equal((await get('/dashboard/student', valid.token)).status, 403);
      assert.equal((await get('/dashboard/pg_owner', valid.token)).status, 200);
      users[0].accountStatus = 'suspended';
      assert.equal((await get('/me', valid.token)).status, 401);
    });
  } finally {
    server.close();
    await once(server, 'close');
    UserModel.collection.findOne = originalFindOne;
  }
});
