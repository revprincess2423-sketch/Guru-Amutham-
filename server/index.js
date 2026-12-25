require('dotenv').config();
const path = require('path'), express = require('express'), mongoose = require('mongoose'), helmet = require('helmet');
const { MONGODB_URI, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, PORT = 3000 } = process.env;
if (!MONGODB_URI || !ADMIN_EMAIL || !ADMIN_PASSWORD || !JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('Set MONGODB_URI, JWT_SECRET (32+ chars), ADMIN_EMAIL and ADMIN_PASSWORD in .env (see .env.example)'); process.exit(1);
}
const app = express(); app.disable('x-powered-by'); app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: { useDefaults: false, directives: {
  defaultSrc: ["'self'"], scriptSrc: ["'self'", "'unsafe-inline'"], styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
  fontSrc: ['https://fonts.gstatic.com'], imgSrc: ["'self'", 'data:', 'blob:'], connectSrc: ["'self'"], objectSrc: ["'none'"], frameAncestors: ["'none'"] } } }));
app.use(express.json({ limit: '100kb' }));

// Public SEO endpoints. Keep these before the API 404 handler and static files.
const SITE_URL = 'https://guru-amutham.onrender.com';
app.get('/sitemap.xml', (req, res) => {
  res.status(200).type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
  </url>
</urlset>`);
});

app.get('/robots.txt', (req, res) => {
  res.status(200).type('text/plain').send(`User-agent: *
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml`);
});
app.use('/api', require('./routes/public'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api', (q, res) => res.status(404).json({ error: 'Not found' }));
app.use(express.static(path.join(__dirname, '../public'), { extensions: ['html'] }));
app.use((err, req, res, next) => {
  const status = err.status || (err.name === 'ValidationError' || err.name === 'MulterError' ? 400 : 500);
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Server error' : err.message });
});
if (require.main === module) {
  mongoose.connect(MONGODB_URI).then(async () => {
    await require('./seed')(); await require('./auth').ensureAdmin();
    app.listen(PORT, () => console.log(`GURU running → http://localhost:${PORT}  (admin: /admin.html)`));
  }).catch(e => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
}
module.exports = app;
