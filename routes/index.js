const { Router } = require('express');
const rateLimit = require('express-rate-limit');
const { login } = require('../contollers/admin');
const { getAllCards } = require('../contollers/card');
const { validateLogin } = require('../middlewares/validation');
const auth = require('../middlewares/auth');
const cardRouter = require('./card');
const { connect } = require('../utils/database');

module.exports = (readOnly) => {
  const router = Router();
  const database = (req, res, next) => connect().then(() => next()).catch(next);
  router.get('/cards', database, getAllCards);
  if (!readOnly) {
    router.post('/signin', rateLimit({ windowMs: 60000, max: 10 }), validateLogin, database, login);
    router.use('/cards', database, auth, cardRouter);
  }

  return router;
};
