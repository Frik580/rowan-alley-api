const Admin = require('../models/admin');
const { getPayload } = require('../utils/jwt');
const { Unauthorized } = require('../errors/unauthorized');

module.exports = async (req, res, next) => {
  const unauthorized = () => new Unauthorized('Необходима авторизация');
  const match = /^Bearer (\S+)$/.exec(req.get('authorization') || '');
  if (!match) return next(unauthorized());
  let payload;
  try {
    payload = getPayload(match[1]);
  } catch {
    return next(unauthorized());
  }
  if (typeof payload?._id !== 'string' || !/^[a-f0-9]{24}$/.test(payload._id)) return next(unauthorized());
  try {
    if (!(await Admin.exists({ _id: payload._id }))) return next(unauthorized());
    req.user = payload;
    return next();
  } catch (error) {
    return next(error);
  }
};
