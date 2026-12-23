const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { Admin } = require('./models');
const { bad } = require('./util');
const sign = id => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '8h' });
const requireAdmin = (req, res, next) => {
  try { const t = (req.headers.authorization || '').replace('Bearer ', ''); jwt.verify(t, process.env.JWT_SECRET); next(); }
  catch { next(bad('Unauthorized', 401)); }
};
async function ensureAdmin() {
  const email = process.env.ADMIN_EMAIL.toLowerCase().trim();
  const a = await Admin.findOne({ email });
  if (!a) return Admin.create({ email, hash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12) });
  if (!(await bcrypt.compare(process.env.ADMIN_PASSWORD, a.hash))) { a.hash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12); await a.save(); }
}
module.exports = { sign, requireAdmin, ensureAdmin, bcrypt };
