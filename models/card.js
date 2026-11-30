const mongoose = require('mongoose');
const { MEDIA_PATH, VIDEO_URL } = require('../utils/media');

const awardSchema = new mongoose.Schema({
  name: { type: String, required: true },
  year: String,
  description: { type: String, match: MEDIA_PATH },
});
const cardSchema = new mongoose.Schema({
  name: { type: String, required: true },
  years: String,
  birthPlace: String,
  dutyStation: String,
  burialPlace: String,
  rank: String,
  award: [awardSchema],
  image: { type: String, match: MEDIA_PATH },
  trailerLink: { type: String, match: VIDEO_URL },
  cardId: { type: Number, required: true, unique: true, min: 1, max: 2147483647, validate: Number.isInteger },
  facts: [String],
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'admin', required: true },
});

module.exports = mongoose.model('card', cardSchema);
