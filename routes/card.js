const { Router } = require('express');
const { createCard, deleteCard, updateCard } = require('../contollers/card');

module.exports = ({ validateDeleteCard, validateCreateCard, validateUpdateCard }) => {
  const router = Router();
  router.post('/', validateCreateCard, createCard);
  router.patch('/:_id', validateUpdateCard, updateCard);
  router.delete('/:_id', validateDeleteCard, deleteCard);
  return router;
};
