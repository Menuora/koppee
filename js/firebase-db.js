// Firebase and Fallback Client-Side Database Layer for Koppee Template

(function () {
  const DEFAULTS = {
    settings: {
      siteName: "KOPPEE",
      facebook: "#",
      instagram: "#",
      twitter: "#",
      mapsEmbed: "",
      openingTime: "08:00 AM",
      closingTime: "10:00 PM"
    },
    images: {
      heroImage1: "img/carousel-1.jpg",
      heroImage1Secondary: "img/menu-1.jpg",
      heroImage2: "img/carousel-2.jpg",
      heroImage2Secondary: "img/menu-2.jpg",
      heroImage3: "img/bg.jpg",
      heroImage4: "img/service-1.jpg",
      heroImage5: "img/service-2.jpg",
      heroImage6: "img/service-4.jpg",
      aboutImage1: "img/about.png",
      aboutImage2: "img/service-1.jpg",
      bookingImage: "img/bg.jpg",
      menuHeaderImage: "img/bg.jpg",
      galleryHeaderImage: "img/bg.jpg",
      contactHeaderImage: "img/bg.jpg"
    }
  };

  // Helper to detect if Firebase credentials are fully configured
  function isFirebaseConfigured() {
    const config = window.ENV && window.ENV.firebase;
    return !!(
      config &&
      config.apiKey &&
      !config.apiKey.includes("YOUR_FIREBASE_API_KEY") &&
      config.projectId &&
      !config.projectId.includes("YOUR_FIREBASE_PROJECT_ID")
    );
  }

  const useFirebase = isFirebaseConfigured();
  let db = null;
  let auth = null;

  if (useFirebase) {
    console.log("Koppee: Initializing Firebase SDK backend...");
    try {
      firebase.initializeApp(window.ENV.firebase);
      db = firebase.firestore();
      auth = firebase.auth();
    } catch (e) {
      console.error("Failed to initialize Firebase SDK:", e);
    }
  } else {
    console.warn("Koppee: Firebase credentials not set or incomplete. Running in Client-Side Fallback Mode (using LocalStorage).");
  }

  // --- LOCAL FALLBACK HELPERS ---
  function getLocal(key, defaultValue) {
    const val = localStorage.getItem(key);
    if (!val) return defaultValue;
    try {
      return JSON.parse(val);
    } catch (e) {
      return defaultValue;
    }
  }

  function setLocal(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  // Ensure initial fallback data exists
  if (!useFirebase) {
    if (!localStorage.getItem("koppee_settings")) {
      setLocal("koppee_settings", DEFAULTS.settings);
    }
    if (!localStorage.getItem("koppee_images")) {
      setLocal("koppee_images", DEFAULTS.images);
    }
    if (!localStorage.getItem("koppee_bookings")) {
      setLocal("koppee_bookings", []);
    }
    if (!localStorage.getItem("koppee_media")) {
      setLocal("koppee_media", []);
    }
    if (!localStorage.getItem("koppee_admin_password")) {
      localStorage.setItem("koppee_admin_password", "password");
    }
  }

  // --- INTERFACE EXPORTS ---
  const dbApi = {
    isFirebaseMode: function () {
      return useFirebase;
    },

    // 1. GET SETTINGS & IMAGES
    dbGetSettings: async function () {
      if (useFirebase) {
        try {
          const settingsDoc = await db.collection("config").doc("settings").get();
          const imagesDoc = await db.collection("config").doc("images").get();

          const settings = settingsDoc.exists ? settingsDoc.data() : DEFAULTS.settings;
          const images = imagesDoc.exists ? imagesDoc.data() : DEFAULTS.images;

          return { settings, images };
        } catch (e) {
          console.error("Error reading Firestore settings:", e);
          return { settings: DEFAULTS.settings, images: DEFAULTS.images };
        }
      } else {
        return {
          settings: getLocal("koppee_settings", DEFAULTS.settings),
          images: getLocal("koppee_images", DEFAULTS.images)
        };
      }
    },

    // 2. GET MEDIA ITEMS (GALLERY)
    dbGetMedia: async function () {
      if (useFirebase) {
        try {
          const snapshot = await db.collection("media").orderBy("createdAt", "desc").get();
          const items = [];
          snapshot.forEach(doc => {
            items.push({ id: doc.id, ...doc.data() });
          });
          return items;
        } catch (e) {
          console.error("Error fetching Firestore media:", e);
          return [];
        }
      } else {
        return getLocal("koppee_media", []);
      }
    },

    // 3. GET BOOKINGS
    dbGetBookings: async function () {
      if (useFirebase) {
        try {
          const snapshot = await db.collection("bookings").orderBy("createdAt", "desc").get();
          const bookings = [];
          snapshot.forEach(doc => {
            bookings.push({ id: doc.id, ...doc.data() });
          });
          return bookings;
        } catch (e) {
          console.error("Error fetching Firestore bookings:", e);
          return [];
        }
      } else {
        return getLocal("koppee_bookings", []);
      }
    },

    // 4. ADD BOOKING
    dbAddBooking: async function (bookingData) {
      const booking = {
        name: bookingData.name,
        phone: bookingData.phone,
        email: bookingData.email || "",
        date: bookingData.date,
        time: bookingData.time,
        guests: bookingData.guests || "2",
        message: bookingData.message || "",
        status: "new",
        createdAt: new Date().toISOString()
      };

      if (useFirebase) {
        const docRef = await db.collection("bookings").add(booking);
        booking.id = docRef.id;
        return booking;
      } else {
        const list = getLocal("koppee_bookings", []);
        booking.id = Date.now().toString(36);
        list.unshift(booking);
        setLocal("koppee_bookings", list);
        return booking;
      }
    },

    // 5. DELETE BOOKING
    dbDeleteBooking: async function (bookingId) {
      if (useFirebase) {
        await db.collection("bookings").doc(bookingId).delete();
      } else {
        let list = getLocal("koppee_bookings", []);
        list = list.filter(b => b.id !== bookingId);
        setLocal("koppee_bookings", list);
      }
      return { ok: true };
    },

    // 6. UPDATE SETTINGS
    dbUpdateSettings: async function (newSettings) {
      if (useFirebase) {
        const mapsEmbed = dbApi.normalizeMap(newSettings.mapsEmbed);
        const data = { ...newSettings, mapsEmbed };
        await db.collection("config").doc("settings").set(data, { merge: true });
      } else {
        const current = getLocal("koppee_settings", DEFAULTS.settings);
        const mapsEmbed = dbApi.normalizeMap(newSettings.mapsEmbed);
        const updated = { ...current, ...newSettings, mapsEmbed };
        setLocal("koppee_settings", updated);
      }
      return { ok: true };
    },

    // 7. UPDATE HOMEPAGE IMAGES
    dbUpdateImages: async function (newImages) {
      if (useFirebase) {
        await db.collection("config").doc("images").set(newImages, { merge: true });
      } else {
        const current = getLocal("koppee_images", DEFAULTS.images);
        const updated = { ...current, ...newImages };
        setLocal("koppee_images", updated);
      }
      return { ok: true };
    },

    // 8. ADD MEDIA ITEM
    dbAddMediaItem: async function (title, type, url) {
      const item = {
        title: title || (type === "restaurant" ? "Restaurant Image" : "Menu Image"),
        type: ["full-menu", "item", "restaurant"].includes(type) ? type : "item",
        url,
        createdAt: new Date().toISOString()
      };

      if (useFirebase) {
        const docRef = await db.collection("media").add(item);
        item.id = docRef.id;
        return item;
      } else {
        const list = getLocal("koppee_media", []);
        item.id = Date.now().toString(36);
        list.unshift(item);
        setLocal("koppee_media", list);
        return item;
      }
    },

    // 9. DELETE MEDIA ITEM
    dbDeleteMediaItem: async function (itemId) {
      if (useFirebase) {
        await db.collection("media").doc(itemId).delete();
      } else {
        let list = getLocal("koppee_media", []);
        list = list.filter(item => item.id !== itemId);
        setLocal("koppee_media", list);
      }
      return { ok: true };
    },

    // 10. AUTH: LOGIN
    dbLogin: async function (usernameOrEmail, password) {
      if (useFirebase) {
        let email = usernameOrEmail;
        if (!email.includes("@")) {
          email = email + "@koppee.com";
        }
        const userCredential = await auth.signInWithEmailAndPassword(email, password);
        await dbApi.ensureFirestoreInitialized();
        return userCredential.user;
      } else {
        const storedPassword = localStorage.getItem("koppee_admin_password") || "password";
        const email = usernameOrEmail.includes("@") ? usernameOrEmail.split("@")[0] : usernameOrEmail;
        if (email === "admin" && password === storedPassword) {
          sessionStorage.setItem("koppee_admin_auth", "true");
          return { email: "admin@koppee.com", uid: "fallback-admin-id" };
        } else {
          throw new Error("Invalid admin username or password.");
        }
      }
    },

    // 11. AUTH: LOGOUT
    dbLogout: async function () {
      if (useFirebase) {
        await auth.signOut();
      } else {
        sessionStorage.removeItem("koppee_admin_auth");
      }
      return { ok: true };
    },

    // 12. AUTH: CHECK ACTIVE SESSION
    dbCheckAuth: function (callback) {
      if (useFirebase) {
        auth.onAuthStateChanged(function (user) {
          callback(user);
        });
      } else {
        const isAuthed = sessionStorage.getItem("koppee_admin_auth") === "true";
        setTimeout(() => {
          callback(isAuthed ? { email: "admin@koppee.com", uid: "fallback-admin-id" } : null);
        }, 50);
      }
    },

    // 13. AUTH: CHANGE PASSWORD
    dbChangePassword: async function (currentPassword, newPassword) {
      if (useFirebase) {
        const user = auth.currentUser;
        if (!user) throw new Error("No authenticated user found.");
        const credential = firebase.auth.EmailAuthProvider.credential(user.email, currentPassword);
        await user.reauthenticateWithCredential(credential);
        await user.updatePassword(newPassword);
      } else {
        const storedPassword = localStorage.getItem("koppee_admin_password") || "password";
        if (currentPassword !== storedPassword) {
          throw new Error("Current password is incorrect.");
        }
        localStorage.setItem("koppee_admin_password", newPassword);
      }
      return { ok: true };
    },

    // 14. HELPER: CLOUDINARY CLIENT UPLOAD
    dbUploadImage: async function (file) {
      const cloudName = window.ENV && window.ENV.cloudinary && window.ENV.cloudinary.cloudName;
      const uploadPreset = window.ENV && window.ENV.cloudinary && window.ENV.cloudinary.uploadPreset;

      const isCloudinaryConfigured = cloudName && !cloudName.includes("YOUR_CLOUDINARY_CLOUD_NAME") &&
                                     uploadPreset && !uploadPreset.includes("YOUR_CLOUDINARY_UPLOAD_PRESET");

      if (isCloudinaryConfigured) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("upload_preset", uploadPreset);

        const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
          method: "POST",
          body: formData
        });
        if (!res.ok) {
          const errorData = await res.json().catch(() => ({}));
          throw new Error(errorData.error?.message || "Cloudinary upload failed");
        }
        const data = await res.json();
        return data.secure_url;
      } else {
        // Fallback: convert file to Base64 dataURL for client-side persistence preview
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = (e) => reject(new Error("File reading failed"));
          reader.readAsDataURL(file);
        });
      }
    },

    normalizeMap: function (input) {
      const value = String(input || "").trim();
      const srcMatch = value.match(/src=["']([^"']+)["']/i);
      return srcMatch ? srcMatch[1] : value;
    },

    // Helper to auto-create Firestore default docs if they don't exist
    ensureFirestoreInitialized: async function () {
      if (!useFirebase) return;
      try {
        const settingsRef = db.collection("config").doc("settings");
        const settingsDoc = await settingsRef.get();
        if (!settingsDoc.exists) {
          await settingsRef.set(DEFAULTS.settings);
        }

        const imagesRef = db.collection("config").doc("images");
        const imagesDoc = await imagesRef.get();
        if (!imagesDoc.exists) {
          await imagesRef.set(DEFAULTS.images);
        }
      } catch (e) {
        console.warn("Failed to auto-initialize defaults in Firestore (might be due to permission rules):", e);
      }
    }
  };

  window.dbApi = dbApi;
})();
