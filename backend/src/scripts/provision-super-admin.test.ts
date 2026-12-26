import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcrypt';
import { UserModel } from '../models/user.js';
import { provisionSuperAdmin } from './provision-super-admin.js';

const credentials = {
  name: ' Example Admin ',
  email: ' Admin@Example.com ',
  phoneNumber: '+1 202 555 0100',
  password: 'example-test-password',
};

test('provisions Super Admins against the unique email index', async (t) => {
  const email = 'admin@example.com';
  const saved = new Map<string, Record<string, unknown>>();
  let indexReady = false;
  let simulateRace = false;
  let inserts = 0;

  t.mock.method(UserModel, 'createIndexes', async () => {
    indexReady = true;
  });
  t.mock.method(UserModel.collection, 'findOne', async (filter: { email: string }) => {
    assert.equal(indexReady, true);
    return simulateRace ? null : saved.get(filter.email) ?? null;
  });
  t.mock.method(UserModel.collection, 'insertOne', async (document: Record<string, unknown>) => {
    assert.equal(indexReady, true);
    inserts++;
    const address = document.email as string;
    if (saved.has(address)) {
      throw Object.assign(new Error('duplicate'), { code: 11000, keyPattern: { email: 1 } });
    }
    saved.set(address, document);
    return { acknowledged: true, insertedId: document._id };
  });

  await t.test('rejects invalid credentials before any database work', async () => {
    for (const input of [
      { ...credentials, email: 'invalid' },
      { ...credentials, phoneNumber: '1' },
      { ...credentials, password: 'short' },
      { ...credentials, password: ' '.repeat(8) },
      { ...credentials, password: 'é'.repeat(37) },
    ]) {
      assert.equal((await provisionSuperAdmin(input)).created, false);
    }
    assert.equal(indexReady, false);
    assert.equal(inserts, 0);
  });

  await t.test('creates an active account with a normalized email and a bcrypt hash', async () => {
    assert.deepEqual(await provisionSuperAdmin(credentials), {
      created: true,
      message: 'Super Admin account created.',
    });
    const user = saved.get(email);
    assert.ok(user);
    assert.equal(user.name, 'Example Admin');
    assert.equal(user.phoneNumber, credentials.phoneNumber);
    assert.equal(user.role, 'super_admin');
    assert.equal(user.accountStatus, 'active');
    const hash = user.passwordHash as string;
    assert.equal(bcrypt.getRounds(hash), 12);
    assert.equal(await bcrypt.compare(credentials.password, hash), true);
  });

  await t.test('leaves existing accounts intact and reports a concurrent duplicate', async () => {
    const existing = { email, role: 'student', passwordHash: 'existing-test-hash' };
    saved.set(email, { ...existing });
    const duplicate = { created: false, message: 'An account with this email already exists.' };
    assert.deepEqual(await provisionSuperAdmin(credentials), duplicate);
    assert.equal(inserts, 1);
    assert.deepEqual(saved.get(email), existing);

    simulateRace = true;
    assert.deepEqual(await provisionSuperAdmin(credentials), duplicate);
    assert.equal(inserts, 2);
    assert.deepEqual(saved.get(email), existing);
  });
});

test('the command rejects non-interactive credentials without echoing them', () => {
  const script = fileURLToPath(new URL('./create-super-admin.js', import.meta.url));
  const result = spawnSync(process.execPath, [script], {
    input: Object.values(credentials).join('\n'),
    encoding: 'utf8',
    timeout: 5000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /interactive terminal/);
  assert.ok(!result.stderr.includes(credentials.password));
});
