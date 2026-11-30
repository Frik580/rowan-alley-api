const jwt = require('jsonwebtoken');
const { jwtSecret } = require('./config');

const issuer = 'rowan-recovery';
const getJwtToken = (id) => jwt.sign({ _id: id }, jwtSecret(), {
  expiresIn: '1h',
  algorithm: 'HS256',
  issuer,
});
const getPayload = (token) => jwt.verify(token, jwtSecret(), { algorithms: ['HS256'], issuer });

module.exports = { getJwtToken, getPayload };
