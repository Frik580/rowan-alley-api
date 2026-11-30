const assert = require('node:assert/strict');
const test = require('node:test');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'production';
process.env.VERCEL = '1';
process.env.API_READ_ONLY = 'false';
process.env.MONGODB_URI = 'mongodb+srv://example.invalid/herodb';
process.env.CORS_ALLOWED_ORIGINS = 'https://rowan-alley-front.vercel.app';
delete process.env.JWT_SECRET;

const app = require('../app');
const Card = require('../models/card');

test('Vercel exposes read routes and coalesces cold starts without collection or index creation', async () => {
  const originalConnect = mongoose.connect;
  let attempts = 0;
  mongoose.connect = async (_uri, options) => {
    attempts += 1;
    assert.equal(options.autoCreate, false);
    assert.equal(options.autoIndex, false);
    assert.equal(options.maxPoolSize, 5);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const error = new Error('private database details');
    error.name = 'MongoServerSelectionError';
    throw error;
  };
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise((resolve, reject) => server.once('listening', resolve).once('error', reject));
    const base = 'http://127.0.0.1:' + server.address().port;
    for (const [method, path] of [
      ['POST', '/signin'], ['POST', '/signup'], ['POST', '/users'], ['POST', '/cards'],
      ['PATCH', '/cards/000000000000000000000001'], ['DELETE', '/cards/000000000000000000000001'],
    ]) {
      assert.equal((await fetch(base + path, { method })).status, 405);
    }
    assert.equal((await fetch(base + '/users')).status, 404);
    assert.equal(attempts, 0);

    const results = await Promise.all(['/health', '/cards', '/cards'].map((path) => fetch(base + path)));
    for (const response of results) {
      assert.equal(response.status, 503);
      assert.doesNotMatch(await response.text(), /private database details/);
    }
    assert.equal(attempts, 1);
    const response = await fetch(base + '/cards', { headers: { Origin: process.env.CORS_ALLOWED_ORIGINS } });
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('access-control-allow-origin'), process.env.CORS_ALLOWED_ORIGINS);
    assert.equal(attempts, 2);
  } finally {
    mongoose.connect = originalConnect;
    await new Promise((resolve) => server.close(resolve));
  }
});

test('production serves public data without loading admin modules or writing to the database', async (t) => {
  const owner = '000000000000000000000002';
  const card = { _id: '000000000000000000000001', cardId: 1, name: 'Test', owner };
  const origin = process.env.CORS_ALLOWED_ORIGINS;
  const calls = [];
  t.mock.method(mongoose, 'connect', async (_uri, options) => {
    calls.push('connect');
    assert.equal(options.dbName, 'herodb');
    assert.equal(options.autoCreate, false);
    assert.equal(options.autoIndex, false);
    mongoose.connection.readyState = 1;
    mongoose.connection.db = {
      command: async (command) => {
        assert.deepEqual(command, { ping: 1 });
        calls.push('ping');
      },
    };
  });
  for (const method of ['create', 'findOneAndUpdate', 'findOneAndDelete', 'createCollection', 'createIndexes']) {
    t.mock.method(Card, method, () => assert.fail('Unexpected database operation: ' + method));
  }
  t.mock.method(Card, 'find', (query) => {
    assert.deepEqual(query, {});
    calls.push('find');
    return {
      select(fields) {
        assert.doesNotMatch(fields, /\bowner\b/);
        return this;
      },
      sort: () => ({ maxTimeMS: () => ({ lean: async () => [card] }) }),
    };
  });
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve, reject) => server.once('listening', resolve).once('error', reject));
  const base = 'http://127.0.0.1:' + server.address().port;
  const [health, cards] = await Promise.all([
    fetch(base + '/health'),
    fetch(base + '/cards', { headers: { Origin: origin } }),
  ]);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok' });
  assert.equal(cards.status, 200);
  assert.equal(cards.headers.get('access-control-allow-origin'), origin);
  assert.deepEqual(await cards.json(), [{ _id: card._id, cardId: 1, name: 'Test', facts: [], award: [] }]);
  const head = await fetch(base + '/cards', { method: 'HEAD', headers: { Origin: 'https://other.example' } });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  assert.equal(head.headers.get('access-control-allow-origin'), null);
  const options = await fetch(base + '/cards', {
    method: 'OPTIONS',
    headers: { Origin: origin, 'Access-Control-Request-Method': 'GET' },
  });
  assert.equal(options.status, 204);
  assert.equal(options.headers.get('access-control-allow-origin'), origin);
  assert.equal((await fetch(base + '/signin')).status, 404);
  assert.deepEqual(calls.sort(), ['connect', 'find', 'find', 'ping']);
  for (const modulePath of ['../contollers/admin', '../models/admin', '../middlewares/auth', '../routes/card']) {
    assert.equal(require.cache[require.resolve(modulePath)], undefined);
  }
});
