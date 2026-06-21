require('dotenv').config();

const fs = require('fs');
const path = require('path');
const express = require('express');
const session = require('express-session');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } });
const dataFile = path.join(process.cwd(), 'data', 'site-data.json');
const rawPublicId = 'koppee-template/site-data';

const defaults = {
  bookings: [],
  media: [],
  settings: {
    siteName: 'KOPPEE',
    facebook: '#',
    instagram: '#',
    twitter: '#',
    mapsEmbed: '',
    openingTime: '08:00 AM',
    closingTime: '10:00 PM'
  },
  images: {
    heroImage1: 'img/carousel-1.jpg',
    heroImage1Secondary: 'img/menu-1.jpg',
    heroImage2: 'img/carousel-2.jpg',
    heroImage2Secondary: 'img/menu-2.jpg',
    heroImage3: 'img/bg.jpg',
    heroImage4: 'img/service-1.jpg',
    heroImage5: 'img/service-2.jpg',
    heroImage6: 'img/service-4.jpg',
    aboutImage1: 'img/about.png',
    aboutImage2: 'img/service-1.jpg',
    bookingImage: 'img/bg.jpg',
    menuHeaderImage: 'img/bg.jpg',
    galleryHeaderImage: 'img/bg.jpg',
    contactHeaderImage: 'img/bg.jpg'
  }
};

function hasCloudinary() {
  return process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET;
}

if (hasCloudinary()) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
  });
}

function mergeData(data) {
  return {
    bookings: Array.isArray(data.bookings) ? data.bookings : [],
    media: Array.isArray(data.media) ? data.media : [],
    settings: { ...defaults.settings, ...(data.settings || {}) },
    images: { ...defaults.images, ...(data.images || {}) }
  };
}

function readLocal() {
  try {
    return mergeData(JSON.parse(fs.readFileSync(dataFile, 'utf8')));
  } catch {
    return mergeData(defaults);
  }
}

function writeLocal(data) {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  fs.writeFileSync(dataFile, JSON.stringify(mergeData(data), null, 2));
}

async function loadData() {
  if (hasCloudinary()) {
    try {
      const resource = await cloudinary.api.resource(rawPublicId, { resource_type: 'raw' });
      const response = await fetch(resource.secure_url);
      if (response.ok) return mergeData(await response.json());
    } catch {
      return readLocal();
    }
  }
  return readLocal();
}

async function saveData(data) {
  const next = mergeData(data);
  writeLocal(next);
  if (hasCloudinary()) {
    try {
      const encoded = Buffer.from(JSON.stringify(next, null, 2)).toString('base64');
      await cloudinary.uploader.upload(`data:application/json;base64,${encoded}`, {
        resource_type: 'raw',
        public_id: rawPublicId,
        overwrite: true,
        invalidate: true
      });
    } catch (error) {
      console.warn('Cloudinary data sync failed:', error.message);
    }
  }
  return next;
}

function authRequired(req, res, next) {
  if (req.session && req.session.admin) return next();
  return res.status(401).json({ error: 'Login required' });
}

function normalizeMap(input = '') {
  const trimmed = String(input).trim();
  const match = trimmed.match(/src=["']([^"']+)["']/i);
  return match ? match[1] : trimmed;
}

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(session({
  name: 'koppee_admin',
  secret: process.env.SESSION_SECRET || 'local-dev-secret-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: false, maxAge: 1000 * 60 * 60 * 8 }
}));

app.use(express.static(process.cwd()));
app.get('/admin', (req, res) => res.sendFile(path.join(process.cwd(), 'admin.html')));

app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body || {};
  if (username === process.env.ADMIN_USERNAME && password === process.env.ADMIN_PASSWORD) {
    req.session.admin = true;
    return res.json({ ok: true });
  }
  return res.status(401).json({ error: 'Invalid username or password' });
});

app.post('/api/admin/logout', authRequired, (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.get('/api/admin/me', authRequired, (req, res) => res.json({ ok: true }));

app.get('/api/settings', async (req, res) => {
  const data = await loadData();
  res.json({ settings: data.settings, images: data.images });
});

app.put('/api/admin/settings', authRequired, async (req, res) => {
  const data = await loadData();
  data.settings = { ...data.settings, ...(req.body || {}) };
  data.settings.mapsEmbed = normalizeMap(data.settings.mapsEmbed);
  res.json(await saveData(data));
});

app.put('/api/admin/images', authRequired, async (req, res) => {
  const data = await loadData();
  data.images = { ...data.images, ...(req.body || {}) };
  res.json(await saveData(data));
});

app.post('/api/bookings', async (req, res) => {
  const body = req.body || {};
  const required = ['name', 'phone', 'date', 'time', 'guests'];
  const missing = required.filter((key) => !String(body[key] || '').trim());
  if (missing.length) return res.status(400).json({ error: `Missing: ${missing.join(', ')}` });
  const data = await loadData();
  data.bookings.unshift({
    id: Date.now().toString(36),
    name: String(body.name).trim(),
    phone: String(body.phone).trim(),
    email: String(body.email || '').trim(),
    date: String(body.date).trim(),
    time: String(body.time).trim(),
    guests: String(body.guests).trim(),
    message: String(body.message || '').trim(),
    createdAt: new Date().toISOString()
  });
  await saveData(data);
  res.status(201).json({ ok: true });
});

app.get('/api/admin/bookings', authRequired, async (req, res) => {
  const data = await loadData();
  res.json({ bookings: data.bookings });
});

app.delete('/api/admin/bookings/:id', authRequired, async (req, res) => {
  const data = await loadData();
  data.bookings = data.bookings.filter((booking) => booking.id !== req.params.id);
  res.json(await saveData(data));
});

app.get('/api/media', async (req, res) => {
  const data = await loadData();
  res.json({ media: data.media });
});

app.post('/api/admin/media', authRequired, upload.single('image'), async (req, res) => {
  const { type = 'item', title = 'Menu image' } = req.body || {};
  if (!req.file) return res.status(400).json({ error: 'Image file is required' });
  if (!hasCloudinary()) return res.status(400).json({ error: 'Cloudinary credentials are not configured' });
  const result = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder: `koppee-template/${type}` }, (error, uploaded) => {
      if (error) reject(error);
      else resolve(uploaded);
    });
    stream.end(req.file.buffer);
  });
  const data = await loadData();
  const item = {
    id: result.public_id,
    type: ['full-menu', 'item', 'restaurant'].includes(type) ? type : 'item',
    title: String(title || 'Menu image').trim(),
    url: result.secure_url,
    createdAt: new Date().toISOString()
  };
  data.media.unshift(item);
  await saveData(data);
  res.status(201).json({ item });
});

app.delete('/api/admin/media/:id', authRequired, async (req, res) => {
  const data = await loadData();
  const item = data.media.find((entry) => entry.id === req.params.id);
  data.media = data.media.filter((entry) => entry.id !== req.params.id);
  if (hasCloudinary() && item) {
    try { await cloudinary.uploader.destroy(item.id); } catch {}
  }
  res.json(await saveData(data));
});

module.exports = app;
