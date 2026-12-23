const r = require('express').Router();
const rateLimit = require('express-rate-limit');
const { Product, Order, Ingredient, Review, getSettings, site, pub } = require('../models');
const { wrap, bad, clean } = require('../util');
const orderLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false });

r.get('/products', wrap(async (req, res) => {
  const [list, s, ings, ag, revs] = await Promise.all([Product.find({ active: true }).sort({ createdAt: 1 }), getSettings(), Ingredient.find().sort({ createdAt: 1 }),
    Review.aggregate([{ $match: { status: 'approved' } }, { $group: { _id: '$product', avg: { $avg: '$rating' }, n: { $sum: 1 } } }]),
    Review.find({ status: 'approved' }).sort({ createdAt: -1 }).limit(12)]);
  res.set('Cache-Control', 'no-store').json({ site: site(s), products: list.map(pub),
    ingredients: ings.map(i => ({ key: i.key, name: i.name, image: i.image })),
    ratings: Object.fromEntries(ag.map(x => [x._id, { avg: Math.round(x.avg * 10) / 10, n: x.n }])),
    reviews: revs.map(v => ({ name: v.name, rating: v.rating, comment: v.comment, product: v.productName, date: v.createdAt })) });
}));

r.post('/orders', orderLimit, wrap(async (req, res) => {
  const { customer: c = {}, method, items } = req.body || {};
  const cu = { name: clean(c.name, 80), mobile: clean(c.mobile, 10), address: clean(c.address, 300), city: clean(c.city, 60), district: clean(c.district, 60), pincode: clean(c.pincode, 6) };
  if (!cu.name || !cu.address || !cu.city || !cu.district) throw bad('Please fill all customer details');
  if (!/^\d{10}$/.test(cu.mobile)) throw bad('Mobile number must be 10 digits');
  if (!/^\d{6}$/.test(cu.pincode)) throw bad('Pincode must be 6 digits');
  if (!['cod', 'wa'].includes(method)) throw bad('Invalid order method');
  if (!Array.isArray(items) || !items.length || items.length > 20) throw bad('Cart is empty');
  const reserved = [], lines = [];
  try {
    for (const it of items) {
      const qty = Math.floor(Number(it.qty));
      if (!(qty >= 1 && qty <= 50)) throw bad('Invalid quantity');
      const p = await Product.findOne({ slug: String(it.id), active: true });
      if (!p) throw bad('A product in your cart is no longer available');
      if (p.price == null) throw bad(`${p.name} cannot be ordered yet (no price set)`);
      if (p.stock != null) {
        const u = await Product.findOneAndUpdate({ _id: p._id, stock: { $gte: qty } }, { $inc: { stock: -qty } });
        if (!u) throw bad(`Not enough stock for ${p.name}`);
        reserved.push([p._id, qty]);
      }
      lines.push({ slug: p.slug, name: p.name, price: p.price, qty });
    }
    const s = await getSettings();
    const subtotal = lines.reduce((t, l) => t + l.price * l.qty, 0), delivery = s.deliveryCharge || 0;
    const orderId = 'GA' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
    const o = await Order.create({ orderId, customer: cu, items: lines, subtotal, delivery, total: subtotal + delivery, method });
    res.status(201).json({ id: o.orderId, total: o.total, method: o.method, status: o.status, items: o.items, delivery });
  } catch (e) { for (const [id, q] of reserved) await Product.updateOne({ _id: id }, { $inc: { stock: q } }); throw e; }
}));

// Order history: needs BOTH the order number and the mobile used on that order
r.get('/orders/lookup', orderLimit, wrap(async (req, res) => {
  const o = await Order.findOne({ orderId: clean(req.query.orderId, 20).toUpperCase(), 'customer.mobile': clean(req.query.mobile, 10) });
  if (!o) throw bad('Order not found', 404);
  const reviewed = (await Review.find({ orderId: o.orderId })).map(v => v.product);
  res.json({ id: o.orderId, status: o.status, total: o.total, delivery: o.delivery, method: o.method, items: o.items, createdAt: o.createdAt, reviewed });
}));

// Reviews: only a real customer can review – needs order number + the order's mobile, and the order must be Delivered and contain the soap.
// New reviews wait for the owner's approval before they appear on the shop.
r.post('/reviews', orderLimit, wrap(async (req, res) => {
  const b = req.body || {}, rating = Math.floor(Number(b.rating));
  if (!(rating >= 1 && rating <= 5)) throw bad('Please choose a rating from 1 to 5');
  const o = await Order.findOne({ orderId: clean(b.orderId, 20).toUpperCase(), 'customer.mobile': clean(b.mobile, 10) });
  if (!o) throw bad('Order not found', 404);
  if (o.status !== 'Delivered') throw bad('You can review a soap after your order is delivered');
  const line = o.items.find(l => l.slug === String(b.product)); if (!line) throw bad('That soap is not in this order');
  try {
    await Review.create({ product: line.slug, productName: line.name, orderId: o.orderId, name: o.customer.name.split(/\s+/)[0].slice(0, 40), rating, comment: clean(b.comment, 500) });
  } catch (e) { if (e.code === 11000) throw bad('You have already reviewed this soap for this order', 409); throw e; }
  res.status(201).json({ ok: true, message: 'Thank you! Your review will appear after approval.' });
}));
module.exports = r;
