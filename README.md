# GURU AMUTHAM – Herbal Handmade Soap Shop

Node.js + Express + MongoDB. Storefront at `/`, admin dashboard at `/admin.html`.

## 1. Requirements
- Node.js 18+ (https://nodejs.org)
- A MongoDB database: **local MongoDB**, or free **MongoDB Atlas** (https://www.mongodb.com/atlas): create a free cluster, create a database user, allow network access, then Connect → Drivers → copy the connection string.

## 2. Run
```
npm install
cp .env.example .env        # Windows: copy .env.example .env
# edit .env: MONGODB_URI, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm run dev                 # or: npm start
```
Open http://localhost:3000 (shop) and http://localhost:3000/admin.html (admin).
Generate a JWT secret: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
If your password contains `#` or spaces, put it in double quotes in `.env`.

## 3. Admin login
The admin account is created from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env` on every start (change the password in `.env` and restart to reset it). Passwords are stored hashed (bcrypt). Never share `.env`.

## 4. First-time setup (admin dashboard)
1. **Products → Edit** each soap: set price, weight, stock, description, ingredients, usage. Prices start blank; a soap with no price cannot be ordered.
2. If a soap shows the wrong photo, Edit it and upload the correct original photo.
3. Optionally upload an ingredient background photo per soap (otherwise a drawn leaf/petal pattern is shown).
4. **Contact & Delivery**: WhatsApp number (digits with country code), phone, email, address, delivery charge.
Changes appear on the shop immediately.

## 4a. Upgrading an existing Stage 3 project
Copy these files over your project (keep your `.env`, `node_modules` and `public/uploads`), then `npm install` and restart. Your database, products, orders and reviews are kept. On the first start the site runs a **one-time update**: the five soaps are set to ₹70 and the business details (Tirunelveli, Tamil Nadu · 8825973889 · revprincess2423@gmail.com · WhatsApp 918825973889) are saved. After that your admin edits are never overwritten. The WhatsApp link uses India's country code (91) + 8825973889; change it in Admin → Contact & Delivery if needed.

## 4b. Ingredient background photographs (important)
Each soap card has two layers: **(1)** a real ingredient photograph as the background and **(2)** your original soap photograph in front. The website does not contain any ingredient photographs – you must upload them. Until you do, the card shows a dashed placeholder naming the missing ingredient (never a wrong or drawn one).

Upload them in Admin → **Ingredients** → Edit: Rose (roses and petals), Kuppaimeni (kuppaimeni leaves), Mysore Sandal/Sandalwood (sandalwood pieces), Aloe Vera (fresh aloe leaves), Neem (neem leaves). Use your own photographs or images you have the licence to use (for example from free-licence sites such as Pexels or Unsplash – check each licence). Landscape photos (4:3, at least 1200 px wide, JPG/PNG/WEBP, up to 8 MB) look best. A single soap can also have its own background (Products → Edit). The admin Products list shows a ⚠ warning for any soap still missing its background.

## 4c. Product details you will add later
Admin → Products → Edit: name, description, ingredients, benefits, weight, usage, price, stock, photos. Ingredients, benefits, weight and usage are blank until you fill them and are shown on the product page only when filled. Soaps with no stock number show "Available"; set stock to 0 to show "Out of stock".

## 4d. Ingredient backgrounds (details)
Admin → **Ingredients**: upload one background photo per ingredient (Rose, Kuppaimeni, Mysore Sandal/Sandalwood, Aloe Vera, Neem). Every soap with that ingredient uses it behind your original soap photo. For a new soap variety, first add its ingredient here, then pick it when adding the soap. A single soap can also have its own custom background (Products → Edit). Until an image is uploaded, a drawn leaf/petal pattern is shown. Your soap photographs are never edited by the site.

## 5. Orders
Customers choose Cash on Delivery or WhatsApp. Both save the order in MongoDB (prices come from the database, never from the browser) and reduce stock if stock is tracked. View orders and change status under **Orders**; cancelling restores stock. No online payment is configured and none is shown.

## 5b. Order tracking and reviews
- Customers click the 📦 icon: they can track an order with **order number + mobile number**, and see recent orders placed on their device.
- Reviews are genuine-only: a customer can rate a soap only with the order number and mobile of a real order, only after you mark it **Delivered**, once per soap per order. Reviews appear on the shop only after you approve them (Admin → Reviews: approve, hide or delete). No sample reviews exist.
- Sales summary (all orders, pending, value of orders, units per soap) is under Admin → Sales.

## 5c. Animations and accessibility
Elephant mascot (click it to hop), floating leaves and petals, hero and section entrances, add-to-cart feedback. Soap photographs are never animated or distorted. Users with "reduce motion" enabled in their device settings see no animations (leaves are not created).
WhatsApp: a floating "WhatsApp us" button appears once you save a WhatsApp number in Admin → Contact & Delivery.

## 6. Deploy (example: Render + MongoDB Atlas)
1. Push this folder to GitHub (`.env` is git-ignored).
2. Render → New Web Service → connect the repo. Build: `npm install`. Start: `npm start`.
3. Add the four environment variables from `.env.example` (use your Atlas URI).
4. In Atlas Network Access allow Render (0.0.0.0/0).
5. Your public URL is `https://<name>.onrender.com`.
**Important:** photos uploaded in the admin are saved in `public/uploads` on the server disk. On hosts with temporary disks (e.g. Render free tier) they can be erased on redeploy/restart. Use a host with a persistent disk (mount it at `public/uploads`) or move to cloud image storage. The five original soap photos are in the repo and are safe.

## Structure
`server/` API (routes, models, auth, upload, seed) · `public/` storefront + `admin.html` · `data/products.json` starter products (first run only) · `public/uploads/` uploaded images
