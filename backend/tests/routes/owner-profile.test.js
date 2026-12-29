import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';
import { app } from '../../src/app.js';
import { UserModel } from '../../src/models/user.js';

test('owner profile API protects and validates profile data', async (t) => {
  const secret = 'local-test-secret-with-more-than-32-characters';
  process.env.JWT_SECRET = secret;
  process.env.JWT_EXPIRES_IN_SECONDS = '3600';
  const users = ['pg_owner', 'pg_owner', 'student', 'super_admin', 'pg_owner'].map((role, index) => ({
    _id: new Types.ObjectId(), name: `User ${index}`, email: `user${index}@example.com`,
    phoneNumber: '+1 202 555 0100', passwordHash: 'test-hash', role,
    accountStatus: index === 4 ? 'suspended' : 'active',
  }));
  const [owner, other, student, admin, suspended] = users.map(({ _id }) =>
    jwt.sign({}, secret, { subject: _id.toString(), expiresIn: 300 }));
  const expired = jwt.sign({}, secret, { subject: users[0]._id.toString(), expiresIn: -1 });
  const projection = {
    _id: 0, name: 1, email: 1, phoneNumber: 1, city: 1,
    businessName: 1, businessAddress: 1, alternatePhoneNumber: 1,
  };

  function findUser(filter) {
    return users.find((user) => user._id.equals(filter._id) &&
      (!filter.role || user.role === filter.role) &&
      (!filter.accountStatus || user.accountStatus === filter.accountStatus)) ?? null;
  }

  // Return full records even for projected queries to exercise response filtering.
  const read = t.mock.method(UserModel.collection, 'findOne', async (filter) => findUser(filter));
  const write = t.mock.method(UserModel.collection, 'findOneAndUpdate', async (filter, update) => {
    const user = findUser(filter);
    return user ? Object.assign(user, update.$set) : null;
  });

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/api/owner/profile`;
  function request(token, changes, suffix = '') {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (changes !== undefined) headers['Content-Type'] = 'application/json';
    return fetch(url + suffix, {
      method: changes === undefined ? 'GET' : 'PATCH',
      headers,
      body: JSON.stringify(changes),
    });
  }

  const filter = { _id: users[0]._id, role: 'pg_owner', accountStatus: 'active' };
  const blank = { city: '', businessName: '', businessAddress: '', alternatePhoneNumber: '' };
  await t.test('projects only profile fields and excludes password hash and account metadata', async () => {
    const result = await request(owner);
    assert.equal(result.status, 200);
    const { name, email, phoneNumber } = users[0];
    assert.deepEqual(await result.json(), { profile: { name, email, phoneNumber, ...blank } });
    const [query, options] = read.mock.calls.at(-1).arguments;
    assert.deepEqual(query, filter);
    assert.deepEqual(options.projection, projection);
  });

  await t.test('updates, trims and persists fields and clears optional values', async () => {
    const changes = {
      name: 'New Name', phoneNumber: '+91 98765 43210', city: 'Surat',
      businessName: 'River PG', businessAddress: '14 River Road', alternatePhoneNumber: '+1 (202) 555-0123',
    };
    const padded = Object.fromEntries(Object.entries(changes).map(([key, value]) => [key, ` ${value} `]));
    const result = await request(owner, padded);
    const profile = { ...changes, email: users[0].email };
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), { profile });
    const [query, update, options] = write.mock.calls.at(-1).arguments;
    assert.deepEqual(query, filter);
    assert.equal(update.$set.businessName, changes.businessName);
    assert.equal(options.returnDocument, 'after');
    assert.deepEqual(options.projection, projection);
    assert.deepEqual(await (await request(owner)).json(), { profile });
    const cleared = await request(owner, { ...blank, alternatePhoneNumber: '   ' });
    assert.equal(cleared.status, 200);
    assert.deepEqual(await cleared.json(), { profile: { ...profile, ...blank } });
    assert.deepEqual(await (await request(owner)).json(), { profile: { ...profile, ...blank } });
  });

  await t.test('rejects invalid bodies, types, lengths and phone numbers before writing', async () => {
    const writes = write.mock.callCount();
    const empty = await fetch(url, { method: 'PATCH', headers: { Authorization: `Bearer ${owner}` } });
    assert.equal(empty.status, 400);
    for (const input of [
      {}, [], [{ city: 'Surat' }], null, true, 1, 'name', { name: '  ' }, { name: 'a'.repeat(101) },
      { city: 'a'.repeat(101) }, { businessName: 'a'.repeat(121) }, { businessAddress: 'a'.repeat(301) },
      { phoneNumber: '' }, { phoneNumber: '123456' }, { alternatePhoneNumber: '1234567890123456' },
      { alternatePhoneNumber: '1234567abc' }, { alternatePhoneNumber: 12345678 },
      { city: null }, { businessName: ['PG'] }, { name: { $ne: null } },
    ]) {
      const result = await request(owner, input);
      assert.equal(result.status, 400, JSON.stringify(input));
      assert.equal(typeof (await result.json()).message, 'string');
    }
    assert.equal(write.mock.callCount(), writes);
  });

  await t.test('rejects protected, unknown, inherited and operator keys without partial writes', async () => {
    const writes = write.mock.callCount();
    for (const key of [
      'email', 'role', 'accountStatus', 'password', 'passwordHash', 'collegeName', 'unknown',
      '$set', '$unset', 'name.first', '__proto__', 'constructor', 'toString',
    ]) {
      assert.equal((await request(owner, { city: 'Surat', [key]: 'changed' })).status, 400, key);
    }
    assert.equal(write.mock.callCount(), writes);
  });

  await t.test('requires authenticated active owners for both operations', async () => {
    const writes = write.mock.callCount();
    for (const changes of [undefined, { city: 'Surat' }]) {
      for (const token of [undefined, 'bad-token', expired, suspended]) {
        assert.equal((await request(token, changes)).status, 401);
      }
      for (const token of [student, admin]) {
        assert.equal((await request(token, changes)).status, 403);
      }
    }
    assert.equal(write.mock.callCount(), writes);
  });

  await t.test('body, path and query IDs cannot target another owner', async () => {
    const before = await (await request(other)).json();
    const id = users[1]._id.toString();
    for (const key of ['id', '_id', 'userId']) {
      assert.equal((await request(owner, { [key]: id, city: 'Surat' })).status, 400);
    }
    for (const changes of [undefined, { city: 'Surat' }]) {
      assert.equal((await request(owner, changes, `/${id}`)).status, 404);
      const result = await request(owner, changes, `?id=${id}`);
      assert.equal(result.status, 200);
      assert.equal((await result.json()).profile.email, users[0].email);
    }
    assert.deepEqual(await (await request(other)).json(), before);
  });

  await t.test('rejects an account lost after authentication and sanitizes database failures', async () => {
    for (const [method, changes] of [[read, undefined], [write, { city: 'Surat' }]]) {
      for (const status of [401, 500]) {
        // GET uses the same collection method first for authentication, then for the profile.
        const index = method.mock.callCount() + (method === read ? 1 : 0);
        method.mock.mockImplementationOnce(async () => {
          if (status === 500) throw new Error('private database details');
          return null;
        }, index);
        const result = await request(owner, changes);
        assert.equal(result.status, status);
        if (status === 500) assert.deepEqual(await result.json(), { message: 'Internal server error.' });
      }
    }
  });
});
