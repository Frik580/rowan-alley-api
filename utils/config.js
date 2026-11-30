const path = require('node:path');

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error('Missing configuration: ' + name);
  return value;
}

function mongoUri() {
  const host = required('MONGO_HOST');
  const port = Number(required('MONGO_PORT'));
  if (!['mongodb', '127.0.0.1'].includes(host) || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Expected the recovery MongoDB service or a loopback host');
  }
  const credentials = ['MONGO_USER', 'MONGO_PASSWORD'].map((name) => encodeURIComponent(required(name)));
  return 'mongodb://' + credentials.join(':') + '@' + host + ':' + port + '/rowan_recovery?authSource=rowan_recovery';
}

function atlasOptions(uri) {
  const protocol = uri?.split('://', 1)[0];
  if (!['mongodb+srv', 'mongodb'].includes(protocol)) throw new Error('Expected a MongoDB URI');
  return {
    dbName: 'herodb',
    tls: true,
    tlsAllowInvalidCertificates: false,
    tlsAllowInvalidHostnames: false,
    serverSelectionTimeoutMS: 8000,
  };
}

function origin(value) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error('Expected an HTTP(S) origin without credentials or path');
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.origin !== value) {
    throw new Error('Expected an HTTP(S) origin without credentials or path');
  }
  return value;
}

function jwtSecret() {
  const value = required('JWT_SECRET');
  if (value.length < 32) throw new Error('JWT_SECRET must have at least 32 characters');
  return value;
}

module.exports = {
  required, mongoUri, atlasOptions, origin, jwtSecret,
  mediaRoot: () => path.resolve(required('MEDIA_ROOT')),
};
