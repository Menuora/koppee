(async function () {
  const container = document.querySelector('[data-gallery-list]');
  if (!container) return;
  const mediaKind = container.getAttribute('data-media-kind') || 'all';
  try {
    const response = await fetch('/api/media');
    const data = await response.json();
    const media = (data.media || []).filter((item) => {
      if (mediaKind === 'menu') return item.type === 'full-menu' || item.type === 'item';
      if (mediaKind === 'restaurant') return item.type === 'restaurant';
      return true;
    });
    if (!media.length) {
      container.innerHTML = `<div class="col-12 text-center"><p>No uploaded ${mediaKind === 'restaurant' ? 'restaurant' : 'menu'} images yet.</p></div>`;
      return;
    }
    container.innerHTML = media.map((item) => `
      <div class="col-lg-4 col-md-6 mb-4">
        <div class="gallery-card">
          <img src="${item.url}" alt="${item.title}">
          <div class="p-4">
            <p class="text-primary text-uppercase mb-2">${item.type === 'restaurant' ? 'Restaurant Image' : item.type === 'full-menu' ? 'Full Menu' : 'Menu Item'}</p>
            <h4>${item.title}</h4>
          </div>
        </div>
      </div>
    `).join('');
  } catch {
    container.innerHTML = '<div class="col-12 text-center"><p>Gallery is temporarily unavailable.</p></div>';
  }
})();
