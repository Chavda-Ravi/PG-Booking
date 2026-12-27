import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { app } from '../../../app.js';

test('health reports database availability', async (t) => {
  const server = app.listen(0, '127.0.0.1');

  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/api/health';
  const connection = mongoose.connection;
  const original = Object.getOwnPropertyDescriptor(connection, 'readyState');
  t.after(() => {
    server.close();
    if (original) Object.defineProperty(connection, 'readyState', original);
    else delete connection.readyState;
  });
  Object.defineProperty(connection, 'readyState', { configurable: true, writable: true, value: 0 });
  const offline = await fetch(url);
  assert.equal(offline.status, 503);
  assert.deepEqual(await offline.json(), { status: 'error', database: 'disconnected' });
  connection.readyState = 1;
  const online = await fetch(url);
  assert.equal(online.status, 200);
  assert.deepEqual(await online.json(), { status: 'ok', database: 'connected' });
});
