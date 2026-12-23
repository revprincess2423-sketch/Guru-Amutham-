const fs = require('fs'), path = require('path');
const { Product, Ingredient, getSettings } = require('./models');
const OLD = ['94438', '51832'].join('');
const FIVE = ['rose', 'kuppaimeni', 'mysore-sandal', 'aloe-vera', 'neem'];
// One-time update (runs once per database, then never again, so later admin edits are kept):
// sets the five soaps to ₹70 and stores the business contact details. Existing orders/products are not touched otherwise.
async function newNumber() {
  // One-time: swap the old number in an existing database. Other values are left alone.
  const s = await getSettings();
  if (s.migrations.includes('v5-number')) return;
  if (s.whatsapp === '91' + OLD) s.whatsapp = '918825973889';
  if (s.phone === OLD) s.phone = '8825973889';
  s.migrations.push('v5-number'); await s.save();
}
// One-time: replace only the old default descriptions; anything typed in the admin is kept.
async function descriptions() {
  const s = await getSettings();
  if (s.migrations.includes('v6-descriptions')) return;
  for (const [slug, what] of [['rose', 'rose'], ['kuppaimeni', 'kuppaimeni'], ['mysore-sandal', 'sandalwood'], ['aloe-vera', 'aloe vera'], ['neem', 'neem']])
    await Product.updateOne({ slug, description: /^Handmade herbal soap with/i }, { $set: { description: `Handmade coconut oil soap with ${what}.` } });
  s.migrations.push('v6-descriptions'); await s.save();
}
async function migrate() {
  const s = await getSettings();
  if (s.migrations.includes('v4-price70-contact')) return;
  await Product.updateMany({ slug: { $in: FIVE } }, { $set: { price: 70 } });
  s.whatsapp = '918825973889'; s.phone = '8825973889'; s.email = 'revprincess2423@gmail.com'; s.address = 'Tirunelveli, Tamil Nadu';
  s.migrations.push('v4-price70-contact'); await s.save();
  console.log('Applied update: soaps priced ₹70, contact details saved.');
}
module.exports = async () => {
  await getSettings();
  // Ingredient list for background images (images are uploaded by the owner in the admin)
  await Ingredient.bulkWrite([['rose', 'Rose'], ['kuppaimeni', 'Kuppaimeni'], ['sandal', 'Mysore Sandal (Sandalwood)'], ['aloe', 'Aloe Vera'], ['neem', 'Neem']]
    .map(([key, name]) => ({ updateOne: { filter: { key }, update: { $setOnInsert: { key, name, image: '' } }, upsert: true } })));
  if (await Product.countDocuments()) return migrate().then(newNumber).then(descriptions);
  const j = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/products.json'), 'utf8'));
  // Prices/stock stay blank (null) until the owner enters them in the admin dashboard.
  await Product.insertMany(j.products.map(p => ({ slug: p.id, name: p.name, category: p.category, ingredient: p.ingredient,
    description: p.description, image: '/' + p.image, bestSeller: p.bestSeller, price: null, stock: null })));
  console.log('Seeded 5 starter soaps.'); await migrate(); await newNumber();
};
