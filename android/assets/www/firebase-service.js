// Real Firebase Auth + Cloud Firestore service connected to easypod-companion-ar-777
window.EASYPOD_FIREBASE_CONFIG = {
  projectId: "easypod-companion-ar-777",
  appId: "1:500949352648:web:78214ab3b69453b38b65fd",
  storageBucket: "easypod-companion-ar-777.firebasestorage.app",
  apiKey: "AIzaSyAmuFlS5REQKJ7Srvddv9V6hatZ1Q8787o",
  authDomain: "easypod-companion-ar-777.firebaseapp.com",
  messagingSenderId: "500949352648"
};
(() => {
  const FB_CFG_KEY = "easypod_firebase_config_v1";
  let fbApp = null;
  let fbAuth = null;
  let fbDb = null;
  let connected = false;
  let sdkLoaded = false;

  function loadConfig() {
    try {
      if (window.EASYPOD_FIREBASE_CONFIG && window.EASYPOD_FIREBASE_CONFIG.apiKey) {
        return window.EASYPOD_FIREBASE_CONFIG;
      }
      const raw = localStorage.getItem(FB_CFG_KEY);
      if (!raw) return null;
      const cfg = JSON.parse(raw);
      return cfg && cfg.apiKey && cfg.projectId ? cfg : null;
    } catch {
      return null;
    }
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) return resolve();
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("Failed to load " + src));
      document.head.appendChild(s);
    });
  }

  async function ensureSdk() {
    if (sdkLoaded && window.firebase) return true;
    try {
      await loadScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
      await loadScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js");
      await loadScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js");
      sdkLoaded = !!window.firebase;
      return sdkLoaded;
    } catch {
      return false;
    }
  }

  async function init(overrideCfg) {
    const cfg = overrideCfg || loadConfig();
    if (!cfg) {
      connected = false;
      return { connected: false, reason: "not_configured" };
    }
    const ok = await ensureSdk();
    if (!ok) {
      connected = false;
      return { connected: false, reason: "offline" };
    }
    try {
      if (!window.firebase.apps.length) {
        fbApp = window.firebase.initializeApp(cfg);
      } else {
        fbApp = window.firebase.app();
      }
      fbAuth = window.firebase.auth();
      fbDb = window.firebase.firestore();
      connected = true;
      return { connected: true, projectId: cfg.projectId };
    } catch (e) {
      connected = false;
      return { connected: false, reason: e.message || "init_error" };
    }
  }

  function saveConfig(cfgObj) {
    if (!cfgObj || !cfgObj.apiKey || !cfgObj.projectId) {
      throw new Error("Config must include apiKey and projectId");
    }
    localStorage.setItem(FB_CFG_KEY, JSON.stringify(cfgObj));
  }

  function clearConfig() {
    localStorage.removeItem(FB_CFG_KEY);
    connected = false;
  }

  async function signUp(name, email, password, role) {
    if (!connected || !fbAuth) throw new Error("Firebase not connected");
    const cred = await fbAuth.createUserWithEmailAndPassword(email, password);
    if (cred.user && name) await cred.user.updateProfile({ displayName: name });
    const doc = {
      name,
      email,
      role: role || "user",
      status: "active",
      createdAt: Date.now(),
      lastLogin: Date.now()
    };
    await fbDb.collection("users").doc(cred.user.uid).set(doc);
    return { uid: cred.user.uid, ...doc };
  }

  async function signIn(email, password) {
    if (!connected || !fbAuth) throw new Error("Firebase not connected");
    const cred = await fbAuth.signInWithEmailAndPassword(email, password);
    const uid = cred.user.uid;
    const snap = await fbDb.collection("users").doc(uid).get();
    let profile = snap.exists ? snap.data() : {
      name: cred.user.displayName || email.split("@")[0],
      email,
      role: "user",
      status: "active",
      createdAt: Date.now()
    };
    profile.lastLogin = Date.now();
    await fbDb.collection("users").doc(uid).set(profile, { merge: true });
    return { uid, ...profile };
  }

  async function sendPasswordReset(email) {
    if (!connected || !fbAuth) throw new Error("Firebase not connected");
    await fbAuth.sendPasswordResetEmail(email);
  }

  async function signOut() {
    if (connected && fbAuth) {
      try { await fbAuth.signOut(); } catch {}
    }
  }

  async function syncAppData(uid, dataObj) {
    if (!connected || !fbDb || !uid) return;
    try {
      await fbDb.collection("user_data").doc(uid).set({ updatedAt: Date.now(), payload: dataObj }, { merge: true });
    } catch {}
  }

  async function loadAppData(uid) {
    if (!connected || !fbDb || !uid) return null;
    try {
      const snap = await fbDb.collection("user_data").doc(uid).get();
      return snap.exists ? snap.data().payload : null;
    } catch {
      return null;
    }
  }

  async function listUsers() {
    if (!connected || !fbDb) return [];
    const snap = await fbDb.collection("users").get();
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async function saveMarsSurvey(entry) {
    if (!connected || !fbDb) return;
    try {
      await fbDb.collection("mars_surveys").add({ ...entry, syncedAt: Date.now() });
    } catch {}
  }

  window.FirebaseService = {
    isConnected: () => connected,
    getConfig: loadConfig,
    saveConfig,
    clearConfig,
    init,
    signUp,
    signIn,
    signOut,
    sendPasswordReset,
    syncAppData,
    loadAppData,
    listUsers,
    saveMarsSurvey
  };
})();
