const router = require('express').Router();
const { createCard, deleteCard, updateCard } = require('../contollers/card');
const { validateDeleteCard, validateCreateCard, validateUpdateCard } = require('../middlewares/validation');

router.post('/', validateCreateCard, createCard);
router.patch('/:_id', validateUpdateCard, updateCard);
router.delete('/:_id', validateDeleteCard, deleteCard);

module.exports = router;
