const bad = (msg, status = 400) => Object.assign(new Error(msg), { status });
const wrap = fn => (req, res, next) => fn(req, res, next).catch(next);
const clean = (v, max) => String(v ?? '').trim().slice(0, max);
const slugify = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'soap';
module.exports = { bad, wrap, clean, slugify };
