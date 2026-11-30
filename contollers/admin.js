const bcrypt = require('bcryptjs');
const Admin = require('../models/admin');
const { Unauthorized } = require('../errors/unauthorized');
const { getJwtToken } = require('../utils/jwt');

const login = async (req, res, next) => {
  try {
    const admin = await Admin.findOne({ email: req.body.email.toLowerCase() }).select('+password');
    if (!admin || !(await bcrypt.compare(req.body.password, admin.password))) {
      return next(new Unauthorized('Неверные учётные данные'));
    }
    return res.json({ token: getJwtToken(admin.id) });
  } catch (error) {
    return next(error);
  }
};

module.exports = { login };
