const m = require('mongoose');
const str = (max, d = '') => ({ type: String, maxlength: max, default: d, trim: true });
const Product = m.model('Product', new m.Schema({
  slug: { type: String, unique: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  category: str(100), ingredient: str(30, 'neem'),
  description: str(600), ingredients: str(600), benefits: str(600), usage: str(600), weight: str(40),
  price: { type: Number, min: 0, default: null },
  stock: { type: Number, min: 0, default: null },
  image: str(300), bgImage: str(300),
  bestSeller: { type: Boolean, default: false }, active: { type: Boolean, default: true }
}, { timestamps: true }));
const Admin = m.model('Admin', new m.Schema({ email: { type: String, unique: true }, hash: String }));
const Order = m.model('Order', new m.Schema({
  orderId: { type: String, unique: true },
  customer: { name: String, mobile: String, address: String, city: String, district: String, pincode: String },
  items: [{ slug: String, name: String, price: Number, qty: Number }],
  subtotal: Number, delivery: Number, total: Number,
  method: { type: String, enum: ['cod', 'wa'] },
  status: { type: String, default: 'Pending', enum: ['Pending', 'Confirmed', 'Packed', 'Shipped', 'Delivered', 'Cancelled'] }
}, { timestamps: true }));
const Setting = m.model('Setting', new m.Schema({
  key: { type: String, unique: true }, whatsapp: str(20), phone: str(30), email: str(100),
  address: str(300), about: str(1000), deliveryCharge: { type: Number, default: 0, min: 0 }, migrations: [String]
}));
const getSettings = () => Setting.findOneAndUpdate({ key: 'site' }, { $setOnInsert: { key: 'site' } }, { upsert: true, new: true });
const site = s => ({ whatsapp: s.whatsapp, phone: s.phone, email: s.email, address: s.address, about: s.about, deliveryCharge: s.deliveryCharge, currency: '₹' });
const pub = p => ({ id: p.slug, name: p.name, category: p.category || p.name, ingredient: p.ingredient, description: p.description,
  ingredients: p.ingredients, benefits: p.benefits, usage: p.usage, weight: p.weight, price: p.price, stock: p.stock, image: p.image, bgImage: p.bgImage, bestSeller: p.bestSeller, active: p.active });
const Ingredient = m.model('Ingredient', new m.Schema({ key: { type: String, unique: true }, name: { type: String, required: true, trim: true, maxlength: 60 }, image: str(300) }));
const rs = new m.Schema({ product: String, productName: String, orderId: String, name: str(40), rating: { type: Number, min: 1, max: 5, required: true },
  comment: str(500), status: { type: String, enum: ['pending', 'approved', 'hidden'], default: 'pending' } }, { timestamps: true });
rs.index({ orderId: 1, product: 1 }, { unique: true });
const Review = m.model('Review', rs);
module.exports = { Product, Admin, Order, Setting, Ingredient, Review, getSettings, site, pub };
