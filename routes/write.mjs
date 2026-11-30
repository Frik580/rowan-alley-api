import express from 'express';
import rateLimit from 'express-rate-limit';
import { errors } from 'celebrate';
import admin from '../contollers/admin.js';
import auth from '../middlewares/auth.js';
import * as validation from '../middlewares/validation.mjs';
import createCardRouter from './card.js';

export default function createWriteRouter(database) {
  const router = express.Router();
  router.post('/signin', rateLimit({ windowMs: 60000, max: 10 }), validation.validateLogin, database, admin.login);
  router.use('/cards', database, auth, createCardRouter(validation));
  router.use(errors());
  return router;
}
