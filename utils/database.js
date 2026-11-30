const mongoose = require('mongoose');
const { required, mongoUri, atlasOptions } = require('./config');

const cloud = Boolean(process.env.VERCEL);
const production = cloud || process.env.NODE_ENV === 'production';
const mode = process.env.API_READ_ONLY;
if (mode !== undefined && !['true', 'false'].includes(mode)) {
  throw new Error('API_READ_ONLY must be true or false');
}
const readOnly = production || Boolean(process.env.MONGODB_URI) || mode === 'true';
let connection;

async function connect() {
  if (!connection) {
    const uri = production ? required('MONGODB_URI') : process.env.MONGODB_URI;
    connection = mongoose.connect(uri || mongoUri(), {
      ...(uri ? atlasOptions(uri) : { serverSelectionTimeoutMS: 5000 }),
      autoCreate: false,
      autoIndex: false,
      maxPoolSize: 5,
      minPoolSize: 0,
      maxIdleTimeMS: 60000,
      waitQueueTimeoutMS: 3000,
      socketTimeoutMS: 10000,
    }).catch((error) => {
      connection = undefined;
      throw error;
    });
  }
  await connection;
  if (mongoose.connection.readyState !== 1) {
    throw new mongoose.Error.MongooseServerSelectionError('MongoDB unavailable');
  }
}

module.exports = { connect, readOnly, cloud };
