const multer = require('multer'), path = require('path'), fs = require('fs'), crypto = require('crypto');
const dir = path.join(__dirname, '../public/uploads'); fs.mkdirSync(dir, { recursive: true });
const ext = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
// Files are stored exactly as uploaded – no resizing or editing of the soap photographs.
const upload = multer({
  storage: multer.diskStorage({ destination: dir, filename: (q, f, cb) => cb(null, crypto.randomBytes(12).toString('hex') + ext[f.mimetype]) }),
  limits: { fileSize: 8 * 1024 * 1024, files: 2 },
  fileFilter: (q, f, cb) => ext[f.mimetype] ? cb(null, true) : cb(Object.assign(new Error('Only JPG, PNG or WEBP images allowed'), { status: 400 }))
}).fields([{ name: 'image', maxCount: 1 }, { name: 'bgImage', maxCount: 1 }]);
const removeFile = p => { if (p && p.startsWith('/uploads/') && !p.includes('..')) fs.unlink(path.join(dir, path.basename(p)), () => {}); };
module.exports = { upload, removeFile };
