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
    if (window.dbApi) {
      window.dbApi.dbCheckAuth((user) => {
        if (user) {
          showDashboard();
        } else {
          showLogin();
        }
      });
    } else {
      try {
        await request('/api/admin/me');
        showDashboard();
      } catch {
        showLogin();
      }
    }
  }

  function showLogin() {
    $('loginPanel').classList.remove('d-none');
    $('dashboardPanel').classList.add('d-none');
  }

  function showDashboard() {
    $('loginPanel').classList.add('d-none');
    $('dashboardPanel').classList.remove('d-none');
    loadAll();
  }

  async function loadAll() {
    try {
      let settings, images;
      if (window.dbApi) {
        const data = await window.dbApi.dbGetSettings();
        settings = data.settings;
        images = data.images;
      } else {
        const publicData = await request('/api/settings');
        settings = publicData.settings;
        images = publicData.images;
      }
      fillSettings(settings);
      fillImages(images);
      loadBookings();
      loadMedia();
      loadRestaurantImages();
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    }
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
    try {
      let bookings = [];
      if (window.dbApi) {
        bookings = await window.dbApi.dbGetBookings();
      } else {
        const data = await request('/api/admin/bookings');
        bookings = data.bookings || [];
      }
      $('bookingsList').innerHTML = bookings.length ? `
        <table class="admin-table"><thead><tr><th>Date</th><th>Guest</th><th>Contact</th><th>Message</th><th></th></tr></thead><tbody>
        ${bookings.map((b) => `<tr><td>${b.date}<br>${b.time}<br>${b.guests} guests</td><td>${b.name}</td><td>${b.phone}<br>${b.email || ''}</td><td>${b.message || '-'}</td><td><button class="btn btn-sm btn-secondary" data-delete-booking="${b.id}">Delete</button></td></tr>`).join('')}
        </tbody></table>` : '<p>No bookings yet.</p>';
    } catch (error) {
      console.error('Error loading bookings:', error);
    }
  }

  async function loadMedia() {
    try {
      let media = [];
      if (window.dbApi) {
        media = await window.dbApi.dbGetMedia();
      } else {
        const data = await request('/api/media');
        media = data.media || [];
      }
      const menuMedia = media.filter((item) => item.type === 'full-menu' || item.type === 'item');
      $('mediaList').innerHTML = menuMedia.length ? menuMedia.map((item) => `
        <article class="media-card"><img src="${item.url}" alt="${item.title}"><div><strong>${item.title}</strong><p>${item.type}</p><button class="btn btn-sm btn-secondary" data-delete-media="${item.id}">Delete</button></div></article>
      `).join('') : '<p>No uploaded menu images yet.</p>';
    } catch (error) {
      console.error('Error loading media:', error);
    }
  }

  async function loadRestaurantImages() {
    try {
      let media = [];
      if (window.dbApi) {
        media = await window.dbApi.dbGetMedia();
      } else {
        const data = await request('/api/media');
        media = data.media || [];
      }
      const restaurantMedia = media.filter((item) => item.type === 'restaurant');
      $('restaurantList').innerHTML = restaurantMedia.length ? restaurantMedia.map((item) => `
        <article class="media-card"><img src="${item.url}" alt="${item.title}"><div><strong>${item.title}</strong><p>Restaurant gallery</p><button class="btn btn-sm btn-secondary" data-delete-media="${item.id}">Delete</button></div></article>
      `).join('') : '<p>No restaurant gallery images yet.</p>';
    } catch (error) {
      console.error('Error loading restaurant images:', error);
    }
  }

  $('loginForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    $('loginMessage').textContent = '';
    const username = event.target.elements.username.value;
    const password = event.target.elements.password.value;
    try {
      if (window.dbApi) {
        await window.dbApi.dbLogin(username, password);
      } else {
        await request('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) });
      }
      showDashboard();
    } catch (error) {
      $('loginMessage').textContent = error.message;
    }
  });

  $('logoutBtn').addEventListener('click', async () => {
    if (window.dbApi) {
      await window.dbApi.dbLogout();
    } else {
      await request('/api/admin/logout', { method: 'POST' });
    }
    location.reload();
  });

  $('refreshBookings').addEventListener('click', loadBookings);

  $('settingsForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(event.target));
    try {
      if (window.dbApi) {
        await window.dbApi.dbUpdateSettings(payload);
      } else {
        await request('/api/admin/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      }
      $('settingsMessage').textContent = 'Settings saved.';
    } catch (error) {
      $('settingsMessage').textContent = error.message;
    }
  });

  $('imagesForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(event.target));
    try {
      if (window.dbApi) {
        await window.dbApi.dbUpdateImages(payload);
      } else {
        await request('/api/admin/images', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      }
      $('imagesMessage').textContent = 'Image URLs saved.';
    } catch (error) {
      $('imagesMessage').textContent = error.message;
    }
  });

  $('mediaForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    $('mediaMessage').textContent = 'Uploading...';
    try {
      const formData = new FormData(event.target);
      const title = formData.get('title');
      const type = formData.get('type');
      const file = event.target.querySelector('input[type="file"]').files[0];

      if (window.dbApi) {
        if (!file) throw new Error('File is required.');
        const url = await window.dbApi.dbUploadImage(file);
        await window.dbApi.dbAddMediaItem(title, type, url);
      } else {
        await request('/api/admin/media', { method: 'POST', body: formData });
      }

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
      const formData = new FormData(event.target);
      const title = formData.get('title');
      const file = event.target.querySelector('input[type="file"]').files[0];

      if (window.dbApi) {
        if (!file) throw new Error('File is required.');
        const url = await window.dbApi.dbUploadImage(file);
        await window.dbApi.dbAddMediaItem(title, 'restaurant', url);
      } else {
        await request('/api/admin/media', { method: 'POST', body: formData });
      }

      event.target.reset();
      $('restaurantMessage').textContent = 'Restaurant image uploaded.';
      loadRestaurantImages();
    } catch (error) {
      $('restaurantMessage').textContent = error.message;
    }
  });

  $('passwordForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    $('passwordMessage').textContent = '';
    const currentPassword = event.target.elements.currentPassword.value;
    const newPassword = event.target.elements.newPassword.value;
    const confirmPassword = event.target.elements.confirmPassword.value;

    if (newPassword !== confirmPassword) {
      $('passwordMessage').textContent = 'New passwords do not match.';
      return;
    }

    try {
      if (window.dbApi) {
        await window.dbApi.dbChangePassword(currentPassword, newPassword);
        $('passwordMessage').textContent = 'Password updated successfully.';
        event.target.reset();
      } else {
        $('passwordMessage').textContent = 'Password update is only supported in Firebase/LocalStorage mode.';
      }
    } catch (error) {
      $('passwordMessage').textContent = error.message;
    }
  });

  document.addEventListener('click', async (event) => {
    const bookingId = event.target.getAttribute('data-delete-booking');
    const mediaId = event.target.getAttribute('data-delete-media');
    if (bookingId) {
      try {
        if (window.dbApi) {
          await window.dbApi.dbDeleteBooking(bookingId);
        } else {
          await request(`/api/admin/bookings/${bookingId}`, { method: 'DELETE' });
        }
        loadBookings();
      } catch (error) {
        alert(error.message);
      }
    }
    if (mediaId) {
      try {
        if (window.dbApi) {
          await window.dbApi.dbDeleteMediaItem(mediaId);
        } else {
          await request(`/api/admin/media/${encodeURIComponent(mediaId)}`, { method: 'DELETE' });
        }
        loadMedia();
        loadRestaurantImages();
      } catch (error) {
        alert(error.message);
      }
    }
  });

  boot();
})();
