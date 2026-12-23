const r = require('express').Router();
const rateLimit = require('express-rate-limit');
const { Product, Admin, Order, Setting, Ingredient, Review, getSettings, site, pub } = require('../models');
const { sign, requireAdmin, bcrypt } = require('../auth');
const { upload, removeFile } = require('../upload');
const { wrap, bad, clean, slugify } = require('../util');

r.post('/login', rateLimit({ windowMs: 15 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false }), wrap(async (req, res) => {
  const a = await Admin.findOne({ email: clean(req.body.email, 100).toLowerCase() });
  if (!a || !(await bcrypt.compare(String(req.body.password || ''), a.hash))) throw bad('Wrong email or password', 401);
  res.json({ token: sign(a.id) });
}));
r.use(requireAdmin);

const num = v => { if (v === '' || v == null) return null; const n = Number(v); if (!Number.isFinite(n) || n < 0) throw bad('Price and stock must be numbers ≥ 0'); return n; };
const fields = b => {
  const o = {};
  for (const [k, max] of [['name', 100], ['category', 100], ['ingredient', 30], ['description', 600], ['ingredients', 600], ['benefits', 600], ['usage', 600], ['weight', 40]]) if (b[k] !== undefined) o[k] = clean(b[k], max);
  if (b.price !== undefined) o.price = num(b.price);
  if (b.stock !== undefined) o.stock = b.stock === '' ? null : Math.floor(num(b.stock));
  for (const k of ['bestSeller', 'active']) if (b[k] !== undefined) o[k] = b[k] === 'true' || b[k] === true;
  return o;
};
const withUpload = (req, res, next) => upload(req, res, e => e ? next(e) : next());
const path = f => f ? '/uploads/' + f[0].filename : undefined;

r.get('/products', wrap(async (q, res) => res.json((await Product.find().sort({ createdAt: 1 })).map(pub))));
r.post('/products', withUpload, wrap(async (req, res) => {
  const o = fields(req.body); if (!o.name) throw bad('Name is required');
  let slug = slugify(o.name); if (await Product.exists({ slug })) slug += '-' + Date.now().toString(36).slice(-4);
  const p = await Product.create({ ...o, slug, category: o.category || o.name, image: path(req.files?.image) || '', bgImage: path(req.files?.bgImage) || '' });
  res.status(201).json(pub(p));
}));
r.put('/products/:id', withUpload, wrap(async (req, res) => {
  const p = await Product.findOne({ slug: req.params.id }); if (!p) throw bad('Not found', 404);
  Object.assign(p, fields(req.body));
  const img = path(req.files?.image), bg = path(req.files?.bgImage);
  if (img) { removeFile(p.image); p.image = img; }
  if (bg) { removeFile(p.bgImage); p.bgImage = bg; } else if (req.body.removeBg === 'true') { removeFile(p.bgImage); p.bgImage = ''; }
  await p.save(); res.json(pub(p));
}));
r.delete('/products/:id', wrap(async (req, res) => {
  const p = await Product.findOneAndDelete({ slug: req.params.id }); if (!p) throw bad('Not found', 404);
  removeFile(p.image); removeFile(p.bgImage); res.json({ ok: true });
}));

r.get('/orders', wrap(async (q, res) => res.json(await Order.find().sort({ createdAt: -1 }).limit(500))));
r.patch('/orders/:id/status', wrap(async (req, res) => {
  const o = await Order.findOne({ orderId: req.params.id }); if (!o) throw bad('Not found', 404);
  const s = req.body.status; if (!Order.schema.path('status').enumValues.includes(s)) throw bad('Invalid status');
  if (s === 'Cancelled' && o.status !== 'Cancelled') for (const l of o.items) await Product.updateOne({ slug: l.slug, stock: { $ne: null } }, { $inc: { stock: l.qty } });
  if (o.status === 'Cancelled' && s !== 'Cancelled') for (const l of o.items) await Product.updateOne({ slug: l.slug, stock: { $ne: null } }, { $inc: { stock: -l.qty } });
  o.status = s; await o.save(); res.json(o);
}));
r.get('/stats', wrap(async (q, res) => {
  const orders = await Order.find({ status: { $ne: 'Cancelled' } });
  const byProduct = {}; orders.forEach(o => o.items.forEach(l => { byProduct[l.name] = (byProduct[l.name] || 0) + l.qty; }));
  const [totalOrders, pending, pendingReviews] = await Promise.all([Order.countDocuments(), Order.countDocuments({ status: 'Pending' }), Review.countDocuments({ status: 'pending' })]);
  res.json({ totalOrders, pending, pendingReviews, orders: orders.length, revenue: orders.reduce((t, o) => t + o.total, 0), delivered: orders.filter(o => o.status === 'Delivered').length, byProduct });
}));
r.get('/settings', wrap(async (q, res) => res.json(site(await getSettings()))));
r.put('/settings', wrap(async (req, res) => {
  const b = req.body, s = await getSettings();
  for (const [k, max] of [['phone', 30], ['email', 100], ['address', 300], ['about', 1000]]) if (b[k] !== undefined) s[k] = clean(b[k], max);
  if (b.whatsapp !== undefined) s.whatsapp = clean(b.whatsapp, 20).replace(/\D/g, '');
  if (b.deliveryCharge !== undefined) s.deliveryCharge = num(b.deliveryCharge) ?? 0;
  await s.save(); res.json(site(s));
}));

// Ingredients (background images shared by all soaps using that ingredient)
r.get('/ingredients', wrap(async (q, res) => res.json(await Ingredient.find().sort({ createdAt: 1 }))));
r.post('/ingredients', withUpload, wrap(async (req, res) => {
  const name = clean(req.body.name, 60); if (!name) throw bad('Name is required');
  let key = slugify(name); if (await Ingredient.exists({ key })) key += '-' + Date.now().toString(36).slice(-3);
  res.status(201).json(await Ingredient.create({ key, name, image: path(req.files?.image) || '' }));
}));
r.put('/ingredients/:key', withUpload, wrap(async (req, res) => {
  const i = await Ingredient.findOne({ key: req.params.key }); if (!i) throw bad('Not found', 404);
  if (req.body.name !== undefined && clean(req.body.name, 60)) i.name = clean(req.body.name, 60);
  const img = path(req.files?.image);
  if (img) { removeFile(i.image); i.image = img; } else if (req.body.removeImage === 'true') { removeFile(i.image); i.image = ''; }
  await i.save(); res.json(i);
}));
r.delete('/ingredients/:key', wrap(async (req, res) => {
  const used = await Product.countDocuments({ ingredient: req.params.key }); if (used) throw bad(`Used by ${used} soap(s) – change those soaps first`);
  const i = await Ingredient.findOneAndDelete({ key: req.params.key }); if (!i) throw bad('Not found', 404);
  removeFile(i.image); res.json({ ok: true });
}));
// Reviews moderation
r.get('/reviews', wrap(async (q, res) => res.json(await Review.find().sort({ createdAt: -1 }).limit(500))));
r.patch('/reviews/:id', wrap(async (req, res) => {
  if (!['pending', 'approved', 'hidden'].includes(req.body.status)) throw bad('Invalid status');
  const v = await Review.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true }); if (!v) throw bad('Not found', 404); res.json(v);
}));
r.delete('/reviews/:id', wrap(async (req, res) => { await Review.findByIdAndDelete(req.params.id); res.json({ ok: true }); }));
module.exports = r;
