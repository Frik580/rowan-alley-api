const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const { errors } = require('celebrate');
const { origin, jwtSecret, mediaRoot } = require('./utils/config');
const { connect, readOnly, cloud } = require('./utils/database');
const { MEDIA_PATH } = require('./utils/media');
mongoose.set('strictQuery', true);
mongoose.set('bufferCommands', false);
mongoose.set('autoCreate', false);
mongoose.set('autoIndex', false);
const router = require('./routes');
let startupStage = 'configuration';

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  const allowedOrigins = new Set((process.env.CORS_ALLOWED_ORIGINS || process.env.FRONTEND_ORIGINS || '')
    .split(',').map((value) => value.trim()).filter(Boolean).map(origin));
  if (cloud && [...allowedOrigins].some((value) => !value.startsWith('https://'))) {
    throw new Error('Vercel CORS origins must use HTTPS');
  }
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: (value, next) => next(null, allowedOrigins.has(value)) }));
  app.get('/health', async (req, res) => {
    try {
      await connect();
      await mongoose.connection.db.command({ ping: 1 }, { maxTimeMS: 1000 });
      res.json({ status: 'ok' });
    } catch {
      console.error('MongoDB недоступна');
      res.status(503).json({ status: 'unavailable' });
    }
  });
  if (!cloud && process.env.MEDIA_ROOT) {
    app.use('/media', (req, res, next) => {
      if (!MEDIA_PATH.test('/media' + req.path)) return res.sendStatus(404);
      return next();
    }, express.static(mediaRoot(), { dotfiles: 'deny', index: false, redirect: false }), (req, res) => res.sendStatus(404));
  }
  if (readOnly) {
    app.use((req, res, next) => (
      ['GET', 'HEAD', 'OPTIONS'].includes(req.method)
        ? next()
        : res.status(405).set('Allow', 'GET, HEAD, OPTIONS').json({ message: 'Доступно только чтение' })
    ));
  } else {
    app.use(express.json({ limit: '128kb' }));
  }
  app.use(router(readOnly));
  app.use((req, res) => res.status(404).json({ message: 'Маршрут не найден' }));
  app.use(errors());
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const databaseUnavailable = error.code === 50 || ['MongoServerSelectionError', 'MongooseServerSelectionError',
      'MongoNetworkError', 'MongoNetworkTimeoutError', 'MongoNotConnectedError',
      'MongoWaitQueueTimeoutError'].includes(error.name);
    const status = databaseUnavailable ? 503 : error.code === 11000 ? 409 : error.name === 'ValidationError' ? 400
      : [400, 401, 403, 404, 413].includes(error.statusCode || error.status) ? error.statusCode || error.status : 500;
    if (status >= 500) console.error('Не удалось обработать запрос');
    return res.status(status).json({ message: status < 500 ? 'Запрос отклонён' : 'Ошибка сервера' });
  });
  return app;
}

const app = createApp();

async function start() {
  if (!readOnly) jwtSecret();
  startupStage = 'database';
  await connect();
  if (!readOnly) {
    startupStage = 'indexes';
    await Promise.all([
      require('./models/card').createIndexes(),
      require('./models/admin').createIndexes(),
    ]);
  }
  const server = app.listen(Number(process.env.PORT || 3001), process.env.HTTP_BIND || '127.0.0.1');
  server.once('listening', () => console.log('API готов'));
  server.once('error', async () => {
    console.error('Не удалось открыть порт API');
    await mongoose.disconnect();
    process.exitCode = 1;
  });
  const stop = () => {
    server.close(async () => {
      await mongoose.disconnect();
      process.exitCode = 0;
    });
    server.closeIdleConnections();
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
  return server;
}

if (require.main === module) {
  start().catch(async (error) => {
    const failure = error.code && /^\d+$/.test(String(error.code)) ? error.code : error.name;
    console.error('Не удалось запустить API (' + startupStage + ', ' + failure + ').');
    await mongoose.disconnect();
    process.exitCode = 1;
  });
}

module.exports = app;
