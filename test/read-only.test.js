const assert = require('node:assert/strict');
const test = require('node:test');
const mongoose = require('mongoose');

test('Vercel exposes read routes and coalesces cold starts without collection or index creation', async () => {
  process.env.VERCEL = '1';
  process.env.API_READ_ONLY = 'false';
  process.env.MONGODB_URI = 'mongodb+srv://example.invalid/herodb';
  process.env.CORS_ALLOWED_ORIGINS = 'https://catalog.example.invalid';
  delete process.env.JWT_SECRET;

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
  const app = require('../app');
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
    const response = await fetch(base + '/cards', { headers: { Origin: 'https://catalog.example.invalid' } });
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('access-control-allow-origin'), 'https://catalog.example.invalid');
    assert.equal(attempts, 2);
  } finally {
    mongoose.connect = originalConnect;
    await new Promise((resolve) => server.close(resolve));
  }
});
