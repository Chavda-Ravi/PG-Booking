import assert from 'node:assert/strict';
import { test } from 'node:test';
import { UserModel, USER_ROLES } from './user.js';

function validUser() {
  return {
    name: '  A Student  ',
    email: '  STUDENT@Example.com  ',
    phoneNumber: '+91 98765 43210',
    passwordHash: 'example-hash',
    role: 'student',
  };
}

test('normalizes user fields and defaults the account status', () => {
  const user = new UserModel(validUser());
  assert.equal(user.validateSync(), undefined);
  assert.equal(user.name, 'A Student');
  assert.equal(user.email, 'student@example.com');
  assert.equal(user.accountStatus, 'active');
  assert.equal(user.schema.options.timestamps, true);
  assert.ok(user.schema.indexes().some(([fields, options]) => fields.email === 1 && options.unique));
});

test('requires name, email, phone number, password hash and role', () => {
  const error = new UserModel({}).validateSync();
  assert.ok(error);
  for (const field of ['name', 'email', 'phoneNumber', 'passwordHash', 'role']) {
    assert.ok(error.errors[field], `${field} must be required`);
  }
});

test('rejects invalid field values', () => {
  for (const [field, value] of [
    ['name', '   '],
    ['email', 'invalid-email'],
    ['phoneNumber', '123'],
    ['phoneNumber', '1234567xyz'],
    ['passwordHash', '   '],
    ['role', 'admin'],
    ['accountStatus', 'deleted'],
  ]) {
    const user = new UserModel({ ...validUser(), [field]: value });
    assert.ok(user.validateSync()?.errors[field], `${field} must reject ${value}`);
  }
});

test('accepts the supported roles and account statuses', () => {
  assert.deepEqual(USER_ROLES, ['student', 'pg_owner', 'super_admin']);
  for (const role of USER_ROLES) {
    for (const accountStatus of ['active', 'suspended']) {
      const user = new UserModel({ ...validUser(), role, accountStatus });
      assert.equal(user.validateSync(), undefined);
    }
  }
});

test('excludes password hashes from normal queries and serialized documents', async () => {
  assert.equal(UserModel.schema.path('passwordHash').options.select, false);
  const user = new UserModel(validUser());
  assert.equal(user.passwordHash, 'example-hash');
  assert.equal('passwordHash' in user.toJSON(), false);
  assert.equal('passwordHash' in user.toObject(), false);
  assert.equal(JSON.stringify(user).includes('example-hash'), false);

  const originalFindOne = UserModel.collection.findOne;
  try {
    Object.defineProperty(UserModel.collection, 'findOne', {
      configurable: true,
      writable: true,
      value: async (_filter: unknown, options: { projection?: unknown }) => {
        assert.deepEqual(options.projection, { passwordHash: 0 });
        return null;
      },
    });
    await UserModel.findOne().exec();
  } finally {
    UserModel.collection.findOne = originalFindOne;
  }
});
