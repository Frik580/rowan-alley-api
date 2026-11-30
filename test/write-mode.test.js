const assert = require('node:assert/strict');
const test = require('node:test');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'development';
process.env.API_READ_ONLY = 'false';
process.env.MONGO_HOST = '127.0.0.1';
process.env.MONGO_PORT = '27017';
process.env.MONGO_USER = 'test';
process.env.MONGO_PASSWORD = 'test';
process.env.JWT_SECRET = 'local-test-secret-'.repeat(2);
delete process.env.VERCEL;
delete process.env.MONGODB_URI;

const app = require('../app');
const Admin = require('../models/admin');
const Card = require('../models/card');
const { getJwtToken } = require('../utils/jwt');

test('local write routes preserve Celebrate schemas and HTTP validation errors', async (t) => {
  const id = '000000000000000000000001';
  const adminId = '000000000000000000000002';
  t.mock.method(mongoose, 'connect', async () => { mongoose.connection.readyState = 1; });
  t.mock.method(Admin, 'exists', async () => true);
  t.mock.method(Admin, 'findOne', ({ email }) => {
    assert.equal(email, 'test@example.com');
    return { select: async () => null };
  });
  const create = t.mock.method(Card, 'create', async (fields) => ({ ...fields, _id: id }));
  const update = t.mock.method(Card, 'findOneAndUpdate', (query, changes) => ({
    orFail: async () => ({ _id: query._id, cardId: 7, ...changes.$set }),
  }));
  const remove = t.mock.method(Card, 'findOneAndDelete', () => ({ orFail: async () => ({ _id: id }) }));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve, reject) => server.once('listening', resolve).once('error', reject));
  const base = 'http://127.0.0.1:' + server.address().port;
  const request = (method, path, body) => fetch(base + path, {
    method,
    headers: {
      Authorization: 'Bearer ' + getJwtToken(adminId),
      'Content-Type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  for (const [method, path, body, segment, key] of [
    ['POST', '/signin', { email: 'invalid', password: 'test' }, 'body', 'email'],
    ['POST', '/cards', { name: 'Test' }, 'body', 'cardId'],
    ['POST', '/cards', { name: 'Test', cardId: 7, image: 'https://example.com/image.png' }, 'body', 'image'],
    ['PATCH', '/cards/' + id, {}, 'body', undefined],
    ['PATCH', '/cards/bad-id', { name: 'Test' }, 'params', '_id'],
    ['DELETE', '/cards/bad-id', undefined, 'params', '_id'],
  ]) {
    const response = await request(method, path, body);
    assert.equal(response.status, 400);
    const error = await response.json();
    assert.equal(error.statusCode, 400);
    assert.equal(error.error, 'Bad Request');
    assert.equal(error.message, 'Validation failed');
    assert.equal(error.validation[segment].source, segment);
    if (key) assert.deepEqual(error.validation[segment].keys, [key]);
  }
  for (const operation of [create, update, remove]) assert.equal(operation.mock.callCount(), 0);

  assert.equal((await request('POST', '/signin', { email: 'Test@example.com', password: 'test' })).status, 401);
  assert.equal((await request('POST', '/cards', { name: 'Test', cardId: 7 })).status, 201);
  assert.deepEqual(create.mock.calls[0].arguments, [{ name: 'Test', cardId: 7, owner: adminId }]);
  assert.equal((await request('PATCH', '/cards/' + id, { name: 'Edited' })).status, 200);
  assert.deepEqual(update.mock.calls[0].arguments[1].$set, { name: 'Edited' });
  assert.equal((await request('DELETE', '/cards/' + id)).status, 204);
  assert.deepEqual(remove.mock.calls[0].arguments, [{ _id: id, owner: adminId }]);
});
