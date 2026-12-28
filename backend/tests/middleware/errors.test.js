import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { app } from '../../src/app.js';
import { UserModel } from '../../src/models/user.js';

test('application error responses', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  async function assertError(path, options, status, message) {
    const response = await fetch(baseUrl + path, options);
    assert.equal(response.status, status);
    assert.match(response.headers.get('content-type'), /^application\/json\b/);
    assert.deepEqual(await response.json(), { message });
  }

  const post = { method: 'POST', headers: { 'Content-Type': 'application/json' } };

  await t.test('unknown routes return JSON without reflecting the URL', async () => {
    await assertError('/api/missing?token=private', {}, 404, 'Route not found.');
    await assertError('/api/auth/missing', post, 404, 'Route not found.');
  });

  await t.test('malformed JSON takes precedence over the route fallback', async () => {
    await assertError('/api/missing', { ...post, body: '{"password":' },
      400, 'Request body must contain valid JSON.');
  });

  await t.test('oversized JSON retains the parser status', async () => {
    const body = JSON.stringify({ value: 'x'.repeat(102400) });
    await assertError('/api/auth/login', { ...post, body }, 413, 'Payload Too Large');
  });

  await t.test('unexpected async route failures expose no internal details', async (t) => {
    t.mock.method(UserModel.prototype, 'validateSync', () => {
      throw new Error('Database failure: mongodb://user:secret@private-host');
    });
    const body = JSON.stringify({
      name: 'Test Student', email: 'student@example.com', phoneNumber: '9876543210',
      password: 'a-test-password', role: 'student',
    });
    await assertError('/api/auth/register', { ...post, body }, 500, 'Internal server error.');
  });
});
