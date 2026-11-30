import { celebrate, Joi } from 'celebrate';
import media from '../utils/media.js';

const { MEDIA_PATH, VIDEO_URL } = media;

const mongoId = Joi.string().hex().length(24).required();
const mediaPath = Joi.string().pattern(MEDIA_PATH);
const cardFields = {
  name: Joi.string().trim().max(200),
  years: Joi.string().trim().max(100),
  birthPlace: Joi.string().trim().max(500),
  dutyStation: Joi.string().trim().max(500),
  burialPlace: Joi.string().trim().max(500),
  rank: Joi.string().trim().max(200),
  image: mediaPath,
  trailerLink: Joi.string().pattern(VIDEO_URL),
  cardId: Joi.number().integer().min(1).max(2147483647),
  facts: Joi.array().max(100).items(Joi.string().trim().max(5000)),
  award: Joi.array().max(100).items(Joi.object({
    name: Joi.string().trim().max(200).required(),
    year: Joi.string().trim().max(50),
    description: mediaPath,
  })),
};

export const createCardSchema = Joi.object({
  ...cardFields,
  name: cardFields.name.required(),
  cardId: cardFields.cardId.required(),
});

export const validateCreateCard = celebrate({ body: createCardSchema });
export const validateUpdateCard = celebrate({
  params: Joi.object({ _id: mongoId }),
  body: Joi.object(cardFields).min(1),
});
export const validateDeleteCard = celebrate({ params: Joi.object({ _id: mongoId }) });
export const validateLogin = celebrate({
  body: Joi.object({
    email: Joi.string().email({ tlds: { allow: false } }).max(254).required(),
    password: Joi.string().max(72).required(),
  }),
});
