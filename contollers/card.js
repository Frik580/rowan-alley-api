const Card = require('../models/card');
const { MEDIA_PATH, VIDEO_URL } = require('../utils/media');
const { NotFound } = require('../errors/notfound');

function publicCard(card) {
  const { _id, cardId, name, years, birthPlace, dutyStation, burialPlace, rank, facts } = card;
  const url = (value) => value && MEDIA_PATH.test(value) ? value : undefined;
  return {
    _id, cardId, name, years, birthPlace, dutyStation, burialPlace, rank,
    facts: Array.isArray(facts) ? facts : [],
    image: url(card.image),
    trailerLink: VIDEO_URL.test(card.trailerLink || '') ? card.trailerLink : undefined,
    award: (card.award || []).map(({ _id: awardId, name: title, year, description }) => ({
      _id: awardId, name: title, year, description: url(description),
    })),
  };
}

const read = (req, res, next) => Card.find({})
  .select('_id cardId name years birthPlace dutyStation burialPlace rank facts image trailerLink award')
  .sort({ cardId: 1 }).maxTimeMS(3000).lean()
  .then((cards) => res.json(cards.map(publicCard)))
  .catch(next);

const create = (req, res, next) => Card.create({ ...req.body, owner: req.user._id })
  .then((card) => res.status(201).json(publicCard(card)))
  .catch(next);

const update = (req, res, next) => Card.findOneAndUpdate(
  { _id: req.params._id, owner: req.user._id }, { $set: req.body, $inc: { __v: 1 } }, { new: true, runValidators: true },
).orFail(() => new NotFound('Карточка недоступна'))
  .then((card) => res.json(publicCard(card)))
  .catch(next);

const remove = (req, res, next) => Card.findOneAndDelete({ _id: req.params._id, owner: req.user._id })
  .orFail(() => new NotFound('Карточка недоступна'))
  .then(() => res.sendStatus(204))
  .catch(next);

module.exports = { getAllCards: read, createCard: create, updateCard: update, deleteCard: remove, publicCard };
