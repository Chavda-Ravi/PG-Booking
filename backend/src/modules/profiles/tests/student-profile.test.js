import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';
import { app } from '../../../app.js';
import { UserModel } from '../../users/models/User.js';

test('student profile API protects and validates profile data', async (t) => {
  const secret = 'local-test-secret-with-more-than-32-characters';
  process.env.JWT_SECRET = secret;
  process.env.JWT_EXPIRES_IN_SECONDS = '3600';
  const roles = ['student', 'student', 'pg_owner', 'super_admin'];
  const users = roles.map((role, index) => ({
    _id: new Types.ObjectId(), name: `User ${index}`, email: `user${index}@example.com`,
    phoneNumber: '+1 202 555 0100', passwordHash: 'test-hash', role, accountStatus: 'active',
  }));
  const tokens = users.map(({ _id }) => jwt.sign({}, secret, { subject: _id.toString(), expiresIn: 300 }));
  function findUser(filter) {
    return users.find((user) => user._id.equals(filter._id) &&
      (!filter.role || user.role === filter.role) &&
      (!filter.accountStatus || user.accountStatus === filter.accountStatus));
  }

  t.mock.method(UserModel.collection, 'findOne', async (filter) => findUser(filter) ?? null);
  const update = t.mock.method(UserModel.collection, 'findOneAndUpdate', async (
    filter,
    update,
  ) => {
    assert.equal(filter.role, 'student');
    assert.equal(filter.accountStatus, 'active');
    const user = findUser(filter);
    return user ? Object.assign(user, update.$set) : null;
  });

  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const url = `http://127.0.0.1:${address.port}/api/student/profile`;

    async function request(token, changes, suffix = '') {
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      if (changes !== undefined) headers['Content-Type'] = 'application/json';
      return fetch(`${url}${suffix}`, {
        method: changes === undefined ? 'GET' : 'PATCH', headers,
        body: changes === undefined ? undefined : JSON.stringify(changes),
      });
    }

    await t.test('returns the signed-in student profile with blank optional fields', async () => {
      const result = await request(tokens[0]);
      assert.equal(result.status, 200);
      assert.deepEqual(await result.json(), { profile: {
        name: users[0].name, email: users[0].email, phoneNumber: users[0].phoneNumber, collegeName: '', city: '',
      } });
    });

    await t.test('updates and persists trimmed editable fields and can clear optional fields', async () => {
      const expected = {
        name: 'New Name', email: users[0].email, phoneNumber: '+91 98765 43210', collegeName: 'Example College', city: 'Surat',
      };
      const result = await request(tokens[0], {
        name: ' New Name ', phoneNumber: expected.phoneNumber, collegeName: ' Example College ', city: ' Surat ',
      });
      assert.equal(result.status, 200);
      assert.deepEqual(await result.json(), { profile: expected });
      assert.deepEqual(await (await request(tokens[0])).json(), { profile: expected });
      const cleared = await request(tokens[0], { collegeName: '', city: '' });
      assert.equal(cleared.status, 200);
      assert.deepEqual(await cleared.json(), { profile: { ...expected, collegeName: '', city: '' } });
    });

    await t.test('rejects invalid and uneditable input without writing', async () => {
      const writes = update.mock.callCount();
      for (const [input, message] of [
        [{}, /at least one/], [{ name: ' ' }, /Name is required/], [{ name: 'n'.repeat(101) }, /100 characters/],
        [{ phoneNumber: '123' }, /7 to 15 digits/], [{ phoneNumber: 12345678 }, /7 to 15 digits/],
        [{ collegeName: 'c'.repeat(121) }, /120 characters/], [{ city: 'c'.repeat(101) }, /100 characters/],
        [{ email: 'updated@example.com', name: 'Changed' }, /only your name/], [{ role: 'super_admin' }, /only your name/],
        [{ $set: { passwordHash: 'changed' } }, /only your name/],
      ]) {
        const result = await request(tokens[0], input);
        assert.equal(result.status, 400);
        assert.match((await result.json()).message, message);
      }
      assert.equal(update.mock.callCount(), writes);
    });

    await t.test('blocks unauthenticated sessions, non-students, and suspended accounts', async () => {
      users[1].accountStatus = 'suspended';
      for (const fields of [undefined, { city: 'Surat' }]) {
        assert.equal((await request(undefined, fields)).status, 401);
        assert.equal((await request('bad-token', fields)).status, 401);
        assert.equal((await request(tokens[1], fields)).status, 401);
        assert.equal((await request(tokens[2], fields)).status, 403);
        assert.equal((await request(tokens[3], fields)).status, 403);
      }
      users[1].accountStatus = 'active';
    });

    await t.test('cannot view or update a different student by submitting their ID', async () => {
      const other = await (await request(tokens[1])).json();
      const otherId = users[1]._id.toString();
      const result = await request(tokens[0], undefined, `?id=${otherId}`);
      assert.equal((await result.json()).profile.email, users[0].email);
      assert.equal((await request(tokens[0], undefined, `/${otherId}`)).status, 404);
      assert.equal((await request(tokens[0], { city: 'Surat' }, `/${otherId}`)).status, 404);
      assert.equal((await request(tokens[0], { _id: otherId, city: 'Surat' })).status, 400);
      const ownUpdate = await request(tokens[0], { city: 'Surat' }, `?id=${otherId}`);
      assert.equal(ownUpdate.status, 200);
      assert.equal((await ownUpdate.json()).profile.email, users[0].email);
      assert.deepEqual(await (await request(tokens[1])).json(), other);
    });
  } finally {
    server.close();
    await once(server, 'close');
  }
});
