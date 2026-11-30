const { Router } = require('express');
const { getAllCards } = require('../contollers/card');
const { connect } = require('../utils/database');

module.exports = (readOnly) => {
  const router = Router();
  const database = (req, res, next) => connect().then(() => next()).catch(next);
  router.get('/cards', database, getAllCards);
  if (!readOnly) {
    let writeRouter;
    router.use((req, res, next) => {
      writeRouter ??= import('./write.mjs').then(({ default: createRouter }) => createRouter(database));
      writeRouter.then((routes) => routes(req, res, next)).catch(next);
    });
  }

  return router;
};
