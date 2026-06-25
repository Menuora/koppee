(async function () {
  const fallbackMap = 'https://maps.google.com/maps?q=restaurant&t=&z=13&ie=UTF8&iwloc=&output=embed';
  try {
    let settings, images;
    if (window.dbApi) {
      const data = await window.dbApi.dbGetSettings();
      settings = data.settings;
      images = data.images;
    } else {
      const response = await fetch('/api/settings');
      const data = await response.json();
      settings = data.settings;
      images = data.images;
    }

    document.querySelectorAll('[data-site-name]').forEach((el) => { el.textContent = settings.siteName || 'KOPPEE'; });
    document.querySelectorAll('[data-opening-hours]').forEach((el) => { el.textContent = `${settings.openingTime || '08:00 AM'} - ${settings.closingTime || '10:00 PM'}`; });
    document.querySelectorAll('[data-social="facebook"]').forEach((el) => { el.href = settings.facebook || '#'; });
    document.querySelectorAll('[data-social="instagram"]').forEach((el) => { el.href = settings.instagram || '#'; });
    document.querySelectorAll('[data-social="twitter"]').forEach((el) => { el.href = settings.twitter || '#'; });
    document.querySelectorAll('[data-map-frame]').forEach((el) => { el.src = settings.mapsEmbed || fallbackMap; });
    Object.entries(images || {}).forEach(([key, value]) => {
      if (!value) return;
      document.querySelectorAll(`[data-image-key="${key}"]`).forEach((el) => {
        if (el.tagName === 'IMG') el.src = value;
        else el.style.backgroundImage = `url('${value}')`;
      });
    });
  } catch (e) {
    console.error('Error loading settings:', e);
  }
})();
