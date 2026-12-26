import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import bcrypt from 'bcrypt';
import { app } from '../app.js';
import { UserModel } from '../models/user.js';

test('registration API validates and safely creates public accounts', async (t) => {
  const saved = new Map<string, Record<string, unknown>>();
  const originalFindOne = UserModel.collection.findOne;
  const originalInsertOne = UserModel.collection.insertOne;
  let simulateRace = false;
  Object.defineProperty(UserModel.collection, 'findOne', {
    configurable: true,
    writable: true,
    value: async (filter: { email: string }) => simulateRace ? null : saved.get(filter.email) ?? null,
  });
  Object.defineProperty(UserModel.collection, 'insertOne', {
    configurable: true,
    writable: true,
    value: async (document: Record<string, unknown>) => {
      const email = document.email as string;
      if (saved.has(email)) {
        throw Object.assign(new Error('duplicate'), { code: 11000, keyPattern: { email: 1 } });
      }
      saved.set(email, document);
      return { acknowledged: true, insertedId: document._id };
    },
  });

  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const url = `http://127.0.0.1:${address.port}/api/auth/register`;
    const valid = {
      name: ' Test Student ',
      email: ' Student@Example.com ',
      phoneNumber: '+91 98765 43210',
      password: 'a-test-password',
      role: 'student',
    };
    async function post(body: unknown) {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      return { status: response.status, body: await response.json() };
    }

    await t.test('creates student and PG owner with a bcrypt hash and safe response', async () => {
      for (const [role, email] of [['student', valid.email], ['pg_owner', 'owner@example.com']]) {
        const result = await post({ ...valid, role, email });
        assert.equal(result.status, 201);
        assert.equal(result.body.user.role, role);
        assert.equal(result.body.user.accountStatus, 'active');
        assert.equal(result.body.user.email, email.trim().toLowerCase());
        assert.ok(!('passwordHash' in result.body.user));
        assert.ok(!JSON.stringify(result.body).includes(valid.password));
        const document = saved.get(email.trim().toLowerCase());
        assert.ok(document);
        assert.notEqual(document.passwordHash, valid.password);
        assert.equal(await bcrypt.compare(valid.password, document.passwordHash as string), true);
      }
    });

    await t.test('rejects invalid input and privileged roles', async () => {
      for (const body of [
        {}, { ...valid, email: 'invalid' }, { ...valid, phoneNumber: '1' },
        { ...valid, password: 'short' }, { ...valid, password: 'a'.repeat(73) },
        { ...valid, role: 'super_admin' }, { ...valid, role: ['student'] },
      ]) {
        const result = await post(body);
        assert.equal(result.status, 400);
        assert.equal(typeof result.body.message, 'string');
      }
    });

    await t.test('rejects existing and simultaneous duplicate emails', async () => {
      assert.equal((await post(valid)).status, 409);
      simulateRace = true;
      const race = { ...valid, email: 'race@example.com' };
      const results = await Promise.all([post(race), post(race)]);
      assert.deepEqual(results.map((result) => result.status).sort(), [201, 409]);
      simulateRace = false;
    });

    await t.test('reports malformed JSON clearly', async () => {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{',
      });
      assert.equal(response.status, 400);
      assert.equal((await response.json()).message, 'Request body must contain valid JSON.');
    });
  } finally {
    server.close();
    await once(server, 'close');
    UserModel.collection.findOne = originalFindOne;
    UserModel.collection.insertOne = originalInsertOne;
  }
});
