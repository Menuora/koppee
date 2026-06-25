(function () {
  const forms = document.querySelectorAll('[data-booking-form]');
  forms.forEach((form) => {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const message = form.querySelector('[data-booking-message]');
      if (message) message.textContent = 'Sending booking...';
      try {
        const payload = Object.fromEntries(new FormData(form));
        if (window.dbApi) {
          await window.dbApi.dbAddBooking(payload);
        } else {
          const response = await fetch('/api/bookings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          const data = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(data.error || 'Booking failed');
        }
        form.reset();
        if (message) message.textContent = 'Thank you. Your table request has been sent.';
      } catch (error) {
        if (message) message.textContent = error.message;
      }
    });
  });
})();
