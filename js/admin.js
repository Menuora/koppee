(function () {
  const imageLabels = {
    heroImage1: 'Hero image 1',
    heroImage1Secondary: 'Hero image 1 corner / secondary image',
    heroImage2: 'Hero image 2',
    heroImage2Secondary: 'Hero image 2 corner / secondary image',
    heroImage3: 'Hero image 3',
    heroImage4: 'Hero image 4',
    heroImage5: 'Hero image 5',
    heroImage6: 'Hero image 6',
    aboutImage1: 'About image 1',
    aboutImage2: 'About image 2',
    bookingImage: 'Booking / reservation side image',
    menuHeaderImage: 'Menu page header image',
    galleryHeaderImage: 'Gallery / images page header image',
    contactHeaderImage: 'Contact page header image'
  };

  const $ = (id) => document.getElementById(id);
  const request = async (url, options = {}) => {
    const response = await fetch(url, { credentials: 'include', ...options });
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || 'Request failed');
    return response.json();
  };

  async function boot() {
    try {
      await request('/api/admin/me');
      showDashboard();
    } catch {
      $('loginPanel').classList.remove('d-none');
    }
  }

  function showDashboard() {
    $('loginPanel').classList.add('d-none');
    $('dashboardPanel').classList.remove('d-none');
    loadAll();
  }

  async function loadAll() {
    const publicData = await request('/api/settings');
    fillSettings(publicData.settings);
    fillImages(publicData.images);
    loadBookings();
    loadMedia();
    loadRestaurantImages();
  }

  function fillSettings(settings) {
    Object.entries(settings).forEach(([key, value]) => {
      const field = $('settingsForm').elements[key];
      if (field) field.value = value || '';
    });
  }

  function fillImages(images) {
    $('imagesForm').innerHTML = Object.entries(imageLabels).map(([key, label]) => `
      <label>${label}<input name="${key}" value="${images[key] || ''}" placeholder="https://res.cloudinary.com/..."></label>
    `).join('') + '<button class="btn btn-primary" type="submit">Save Image URLs</button><p id="imagesMessage" class="form-message wide"></p>';
  }

  async function loadBookings() {
    const { bookings } = await request('/api/admin/bookings');
    $('bookingsList').innerHTML = bookings.length ? `
      <table class="admin-table"><thead><tr><th>Date</th><th>Guest</th><th>Contact</th><th>Message</th><th></th></tr></thead><tbody>
      ${bookings.map((b) => `<tr><td>${b.date}<br>${b.time}<br>${b.guests} guests</td><td>${b.name}</td><td>${b.phone}<br>${b.email || ''}</td><td>${b.message || '-'}</td><td><button class="btn btn-sm btn-secondary" data-delete-booking="${b.id}">Delete</button></td></tr>`).join('')}
      </tbody></table>` : '<p>No bookings yet.</p>';
  }

  async function loadMedia() {
    const { media } = await request('/api/media');
    const menuMedia = media.filter((item) => item.type === 'full-menu' || item.type === 'item');
    $('mediaList').innerHTML = menuMedia.length ? menuMedia.map((item) => `
      <article class="media-card"><img src="${item.url}" alt="${item.title}"><div><strong>${item.title}</strong><p>${item.type}</p><button class="btn btn-sm btn-secondary" data-delete-media="${item.id}">Delete</button></div></article>
    `).join('') : '<p>No uploaded menu images yet.</p>';
  }

  async function loadRestaurantImages() {
    const { media } = await request('/api/media');
    const restaurantMedia = media.filter((item) => item.type === 'restaurant');
    $('restaurantList').innerHTML = restaurantMedia.length ? restaurantMedia.map((item) => `
      <article class="media-card"><img src="${item.url}" alt="${item.title}"><div><strong>${item.title}</strong><p>Restaurant gallery</p><button class="btn btn-sm btn-secondary" data-delete-media="${item.id}">Delete</button></div></article>
    `).join('') : '<p>No restaurant gallery images yet.</p>';
  }

  $('loginForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    $('loginMessage').textContent = '';
    try {
      await request('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(event.target))) });
      showDashboard();
    } catch (error) {
      $('loginMessage').textContent = error.message;
    }
  });

  $('logoutBtn').addEventListener('click', async () => {
    await request('/api/admin/logout', { method: 'POST' });
    location.reload();
  });

  $('refreshBookings').addEventListener('click', loadBookings);

  $('settingsForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    await request('/api/admin/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(event.target))) });
    $('settingsMessage').textContent = 'Settings saved.';
  });

  $('imagesForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    await request('/api/admin/images', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(event.target))) });
    $('imagesMessage').textContent = 'Image URLs saved.';
  });

  $('mediaForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    $('mediaMessage').textContent = 'Uploading...';
    try {
      await request('/api/admin/media', { method: 'POST', body: new FormData(event.target) });
      event.target.reset();
      $('mediaMessage').textContent = 'Image uploaded.';
      loadMedia();
    } catch (error) {
      $('mediaMessage').textContent = error.message;
    }
  });

  $('restaurantForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    $('restaurantMessage').textContent = 'Uploading...';
    try {
      await request('/api/admin/media', { method: 'POST', body: new FormData(event.target) });
      event.target.reset();
      $('restaurantMessage').textContent = 'Restaurant image uploaded.';
      loadRestaurantImages();
    } catch (error) {
      $('restaurantMessage').textContent = error.message;
    }
  });

  document.addEventListener('click', async (event) => {
    const bookingId = event.target.getAttribute('data-delete-booking');
    const mediaId = event.target.getAttribute('data-delete-media');
    if (bookingId) { await request(`/api/admin/bookings/${bookingId}`, { method: 'DELETE' }); loadBookings(); }
    if (mediaId) {
      await request(`/api/admin/media/${encodeURIComponent(mediaId)}`, { method: 'DELETE' });
      loadMedia();
      loadRestaurantImages();
    }
  });

  boot();
})();
