process.env.ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'pass';
process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'smoke-secret';

const app = require('../api/index');

const server = app.listen(0, async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const admin = await fetch(`${base}/admin`);
    const blocked = await fetch(`${base}/api/admin/bookings`);
    const settings = await fetch(`${base}/api/settings`);
    const gallery = await fetch(`${base}/gallery.html`);
    const booking = await fetch(`${base}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Smoke Guest', phone: '1234567890', date: '2026-06-15', time: '19:00', guests: '2' })
    });
    const login = await fetch(`${base}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: process.env.ADMIN_USERNAME, password: process.env.ADMIN_PASSWORD })
    });
    const cookie = login.headers.get('set-cookie');
    const bookings = await fetch(`${base}/api/admin/bookings`, { headers: { cookie } });
    const results = {
      adminLoads: admin.status === 200,
      protectedBlocksBeforeLogin: blocked.status === 401,
      settingsWorks: settings.status === 200,
      publicGalleryLoads: gallery.status === 200,
      bookingCreateWorks: booking.status === 201,
      adminLoginWorks: login.status === 200,
      bookingsVisibleAfterLogin: bookings.status === 200
    };
    console.log(JSON.stringify(results, null, 2));
    if (Object.values(results).some((ok) => !ok)) process.exitCode = 1;
  } finally {
    server.close();
  }
});
