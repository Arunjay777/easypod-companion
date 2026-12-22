(() => {
  const USERS_KEY = "easypod_auth_users_v1";
  const SESSION_KEY = "easypod_auth_session_v1";
  const AUDIT_KEY = "easypod_auth_audit_v1";
  const PRO_KEY = "easypod_pro_v3";
  const EXTRA_KEY = "easypod_extras_v2";
  const $ = (id) => document.getElementById(id);

  // Salted SHA-256 helper (WebCrypto with safe pure-JS fallback for file:// WebViews)
  function sha256Fallback(ascii) {
    function rr(v, a) { return (v >>> a) | (v << (32 - a)); }
    const mathPow = Math.pow, maxWord = mathPow(2, 32), l = ascii.length;
    let i, j, result = "";
    const words = [], hash = sha256Fallback.h = sha256Fallback.h || [], k = sha256Fallback.k = sha256Fallback.k || [];
    let primeCounter = k.length, isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += "\x80";
    while ((ascii.length % 64) - 56) ascii += "\x00";
    for (i = 0; i < ascii.length; i++) {
      j = ascii.charCodeAt(i);
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    const bitLength = l * 8;
    words[words.length] = (bitLength / maxWord) | 0;
    words[words.length] = bitLength;
    const h = hash.slice(0);
    for (j = 0; j < words.length;) {
      const w = words.slice(j, (j += 16));
      const oldHash = h.slice(0);
      for (i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = h[0], e = h[4];
        const temp1 = h[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & h[5]) ^ (~e & h[6])) + k[i] +
          (w[i] = i < 16 ? w[i] : (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0);
        const temp2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & h[1]) ^ (a & h[2]) ^ (h[1] & h[2]));
        h.unshift((temp1 + temp2) | 0);
        h[4] = (h[4] + temp1) | 0;
        h.pop();
      }
      for (i = 0; i < 8; i++) h[i] = (h[i] + oldHash[i]) | 0;
    }
    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        const b = (h[i] >> (j * 8)) & 255;
        result += (b < 16 ? "0" : "") + b.toString(16);
      }
    }
    return result;
  }

  async function hashPassword(password, salt) {
    const input = `${salt}:${password}`;
    try {
      if (window.crypto && crypto.subtle) {
        const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
        return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
      }
    } catch {}
    return sha256Fallback(input);
  }

  function makeSalt() {
    if (window.crypto && crypto.getRandomValues) {
      const a = new Uint8Array(8);
      crypto.getRandomValues(a);
      return Array.from(a).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    return Math.random().toString(36).slice(2, 14);
  }

  function loadJson(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || "null") || fallback; }
    catch { return fallback; }
  }
  function saveJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }

  let users = [];
  let auditLog = loadJson(AUDIT_KEY, []);
  let currentSession = loadJson(SESSION_KEY, null) || (() => {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null"); } catch { return null; }
  })();

  let selectedRole = "user";
  let authMode = "login"; // login | register

  function addAudit(actor, action) {
    auditLog.unshift({ ts: Date.now(), actor, action });
    if (auditLog.length > 60) auditLog = auditLog.slice(0, 60);
    saveJson(AUDIT_KEY, auditLog);
  }

  async function ensureSeedUsers() {
    const existing = loadJson(USERS_KEY, null);
    if (Array.isArray(existing) && existing.length) {
      users = existing;
      return;
    }
    const uSalt = makeSalt(), aSalt = makeSalt();
    users = [
      {
        id: "u_demo_patient",
        name: "Alex (Demo Patient)",
        email: "user@easypod.local",
        role: "user",
        status: "active",
        salt: uSalt,
        hash: await hashPassword("User@123", uSalt),
        createdAt: Date.now() - 14 * 86400000,
        lastLogin: Date.now() - 3600000
      },
      {
        id: "u_demo_admin",
        name: "Nurse Maya (Demo Admin)",
        email: "admin@easypod.local",
        role: "admin",
        status: "active",
        salt: aSalt,
        hash: await hashPassword("Admin@123", aSalt),
        createdAt: Date.now() - 30 * 86400000,
        lastLogin: null
      }
    ];
    saveJson(USERS_KEY, users);
    addAudit("System", "Initialized default demo User & Admin accounts");
  }

  function showToast(msg) {
    const t = $("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    setTimeout(() => t.classList.remove("show"), 2500);
  }

  function setError(msg) {
    const e = $("authError");
    if (!msg) { e.hidden = true; e.textContent = ""; return; }
    e.hidden = false;
    e.textContent = msg;
  }

  function updateAuthUI() {
    $("authRoleUser").classList.toggle("active", selectedRole === "user");
    $("authRoleAdmin").classList.toggle("active", selectedRole === "admin");

    const isReg = authMode === "register" && selectedRole === "user";
    $("authNameField").hidden = !isReg;
    $("authConfirmField").hidden = !isReg;
    $("authMetaRow").hidden = isReg;
    $("authSwitchLine").hidden = selectedRole === "admin";
    $("authPassword").setAttribute("autocomplete", isReg ? "new-password" : "current-password");

    if (selectedRole === "admin") {
      $("authHeading").textContent = "Admin / Nurse Sign In";
      $("authSub").textContent = "Manage accounts, roles, audit trail & MARS evaluations.";
      $("btnAuthSubmit").textContent = "Sign In as Admin";
      $("authDemoLabel").textContent = "Demo Admin:";
      $("authDemoCreds").textContent = "admin@easypod.local / Admin@123";
    } else if (isReg) {
      $("authHeading").textContent = "Create User Account";
      $("authSub").textContent = "Register a private local account on this device.";
      $("btnAuthSubmit").textContent = "Create Account";
      $("btnToggleAuthMode").textContent = "Already have an account? Sign In";
      $("authDemoLabel").textContent = "Demo User:";
      $("authDemoCreds").textContent = "user@easypod.local / User@123";
    } else {
      $("authHeading").textContent = "User Sign In";
      $("authSub").textContent = "Access your daily tracker, AR trainer & rewards.";
      $("btnAuthSubmit").textContent = "Sign In as User";
      $("btnToggleAuthMode").textContent = "Create a User Account";
      $("authDemoLabel").textContent = "Demo User:";
      $("authDemoCreds").textContent = "user@easypod.local / User@123";
    }
    setError("");
  }

  function applySession() {
    const activeUser = currentSession ? users.find((u) => u.id === currentSession.userId && u.status === "active") : null;
    if (!activeUser) {
      currentSession = null;
      try { localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(SESSION_KEY); } catch {}
      $("authOverlay").hidden = false;
      $("sideSessionCard").hidden = true;
      $("btnTopSignOut").hidden = true;
      $("navAdminItem").hidden = true;
      updateAuthUI();
      return;
    }

    $("authOverlay").hidden = true;
    $("sideSessionCard").hidden = false;
    $("btnTopSignOut").hidden = false;
    $("sideUserName").textContent = activeUser.name;
    $("sideUserRole").textContent = activeUser.role === "admin" ? "ADMIN / NURSE" : "PATIENT / USER";
    const av = $("sideUserAvatar");
    av.textContent = (activeUser.name || "U").trim().charAt(0).toUpperCase();
    av.className = `user-avatar-dot${activeUser.role === "admin" ? " admin" : ""}`;

    const isAdmin = activeUser.role === "admin";
    $("navAdminItem").hidden = !isAdmin;

    // Guard against non-admin viewing admin panel
    if (!isAdmin && $("view-admin").classList.contains("active")) {
      const dashBtn = document.querySelector('[data-view="dashboard"]');
      if (dashBtn) dashBtn.click();
    }
    if (isAdmin) renderAdmin();
  }

  function renderAdmin() {
    const proData = loadJson(PRO_KEY, { profiles: [] });
    const extraData = loadJson(EXTRA_KEY, { marsSubmissions: [] });
    const totalLogs = (proData.profiles || []).reduce((a, p) => a + ((p.logs && p.logs.length) || 0), 0);
    const subs = extraData.marsSubmissions || [];
    let marsMean = "—";
    if (subs.length) {
      const keys = ["engagement", "functionality", "aesthetics", "information", "subjective"];
      const sum = subs.reduce((a, s) => a + keys.reduce((x, k) => x + ((s.scores && s.scores[k]) || 0), 0) / keys.length, 0);
      marsMean = (sum / subs.length).toFixed(2) + "/5";
    }

    $("admTotalUsers").textContent = users.length;
    $("admActiveUsers").textContent = users.filter((u) => u.status === "active").length;
    $("admTotalLogs").textContent = totalLogs;
    $("admMarsAvg").textContent = marsMean;

    const q = ($("admSearchUser").value || "").trim().toLowerCase();
    const list = users.filter((u) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
    const tbody = $("admUsersTbody");
    tbody.innerHTML = "";
    list.forEach((u) => {
      const isSelf = currentSession && currentSession.userId === u.id;
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong>${escapeHtml(u.name)}</strong>${isSelf ? ` <span class="pill teal">You</span>` : ""}</td>
        <td>${escapeHtml(u.email)}</td>
        <td><span class="pill ${u.role === "admin" ? "purple" : "teal"}">${u.role === "admin" ? "Admin" : "User"}</span></td>
        <td><span class="pill ${u.status === "active" ? "green" : "red"}">${u.status === "active" ? "Active" : "Suspended"}</span></td>
        <td>${u.lastLogin ? new Date(u.lastLogin).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "Never"}</td>
        <td>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            ${!isSelf ? `<button type="button" class="xs-btn" data-role-toggle="${u.id}">${u.role === "admin" ? "Make User" : "Make Admin"}</button>` : ""}
            ${!isSelf ? `<button type="button" class="xs-btn" data-status-toggle="${u.id}">${u.status === "active" ? "Suspend" : "Activate"}</button>` : ""}
            <button type="button" class="xs-btn" data-reset-pw="${u.id}">Reset PW</button>
            ${!isSelf ? `<button type="button" class="xs-btn del" data-del-user="${u.id}">Delete</button>` : ""}
          </div>
        </td>`;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll("[data-role-toggle]").forEach((b) => b.addEventListener("click", () => {
      const u = users.find((x) => x.id === b.dataset.roleToggle);
      if (!u) return;
      u.role = u.role === "admin" ? "user" : "admin";
      saveJson(USERS_KEY, users);
      addAudit(currentSession.email, `Changed ${u.email} role to ${u.role}`);
      renderAdmin();
      showToast(`${u.name} is now ${u.role}`);
    }));

    tbody.querySelectorAll("[data-status-toggle]").forEach((b) => b.addEventListener("click", () => {
      const u = users.find((x) => x.id === b.dataset.statusToggle);
      if (!u) return;
      u.status = u.status === "active" ? "suspended" : "active";
      saveJson(USERS_KEY, users);
      addAudit(currentSession.email, `${u.status === "active" ? "Activated" : "Suspended"} ${u.email}`);
      renderAdmin();
      showToast(`Account ${u.status}`);
    }));

    tbody.querySelectorAll("[data-reset-pw]").forEach((b) => b.addEventListener("click", async () => {
      const u = users.find((x) => x.id === b.dataset.resetPw);
      if (!u) return;
      const np = prompt(`Set new password for ${u.email} (min 6 chars):`);
      if (!np || np.length < 6) return showToast("Cancelled (min 6 characters)");
      u.salt = makeSalt();
      u.hash = await hashPassword(np, u.salt);
      saveJson(USERS_KEY, users);
      addAudit(currentSession.email, `Reset password for ${u.email}`);
      renderAdmin();
      showToast(`Password updated for ${u.email}`);
    }));

    tbody.querySelectorAll("[data-del-user]").forEach((b) => b.addEventListener("click", () => {
      const u = users.find((x) => x.id === b.dataset.delUser);
      if (!u || !confirm(`Delete account ${u.email}?`)) return;
      users = users.filter((x) => x.id !== u.id);
      saveJson(USERS_KEY, users);
      addAudit(currentSession.email, `Deleted account ${u.email}`);
      renderAdmin();
      showToast("Account deleted");
    }));

    const al = $("admAuditList");
    al.innerHTML = auditLog.length ? auditLog.map((e) => `
      <div class="log-row">
        <div class="log-info">
          <div class="log-title">${escapeHtml(e.action)}</div>
          <div class="log-meta">${escapeHtml(e.actor)} · ${new Date(e.ts).toLocaleString()}</div>
        </div>
      </div>`).join("") : `<div class="empty-state">No audit events yet.</div>`;
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function updateFbBadge() {
    const badge = $("fbStatusBadge");
    if (!badge) return;
    const connected = window.FirebaseService && FirebaseService.isConnected();
    if (connected) {
      const cfg = FirebaseService.getConfig();
      badge.textContent = `Firebase Connected (${cfg ? cfg.projectId : "cloud"})`;
      badge.className = "pill green";
    } else {
      badge.textContent = "Local Auth Mode";
      badge.className = "pill teal";
    }
  }

  async function loginWith(email, password, remember) {
    const cleanEmail = email.trim().toLowerCase();
    // Use real Firebase Auth if connected
    if (window.FirebaseService && FirebaseService.isConnected()) {
      try {
        const fbUser = await FirebaseService.signIn(cleanEmail, password);
        if (fbUser.status === "suspended") return setError("This account is suspended. Contact an Admin.");
        if (selectedRole === "admin" && fbUser.role !== "admin") {
          await FirebaseService.signOut();
          return setError("This Firebase account does not have Admin role.");
        }
        let local = users.find((u) => u.email.toLowerCase() === cleanEmail);
        if (!local) {
          local = { id: fbUser.uid, name: fbUser.name, email: cleanEmail, role: fbUser.role, status: "active", salt: "", hash: "", createdAt: fbUser.createdAt || Date.now(), lastLogin: Date.now() };
          users.push(local);
        } else {
          local.lastLogin = Date.now();
          local.role = fbUser.role;
        }
        saveJson(USERS_KEY, users);
        currentSession = { userId: local.id, email: local.email, role: local.role, loginAt: Date.now(), firebase: true };
        if (remember) saveJson(SESSION_KEY, currentSession);
        else try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(currentSession)); } catch {}
        addAudit(cleanEmail, `Signed in via Firebase (${local.role})`);
        $("authPassword").value = "";
        applySession();
        showToast(`Welcome back, ${local.name}!`);
        if (local.role === "admin") $("navAdminItem").click();
        return;
      } catch (err) {
        return setError(err.message || "Firebase sign-in failed.");
      }
    }

    const user = users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user) return setError("Account not found for that email.");
    if (user.status !== "active") return setError("This account is suspended. Contact an Admin.");
    if (selectedRole === "admin" && user.role !== "admin") {
      return setError("This account does not have Admin privileges. Switch to User / Patient tab.");
    }
    const checkHash = await hashPassword(password, user.salt);
    if (checkHash !== user.hash) return setError("Incorrect password. Please try again.");

    user.lastLogin = Date.now();
    saveJson(USERS_KEY, users);
    currentSession = { userId: user.id, email: user.email, role: user.role, loginAt: Date.now() };
    if (remember) {
      saveJson(SESSION_KEY, currentSession);
      try { sessionStorage.removeItem(SESSION_KEY); } catch {}
    } else {
      try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(currentSession)); localStorage.removeItem(SESSION_KEY); } catch {}
    }
    addAudit(user.email, `Signed in (${user.role})`);
    $("authPassword").value = "";
    applySession();
    showToast(`Welcome back, ${user.name}!`);
    if (user.role === "admin") {
      const admBtn = $("navAdminItem");
      if (admBtn) admBtn.click();
    }
  }

  async function signOut() {
    if (window.FirebaseService && FirebaseService.isConnected()) {
      await FirebaseService.signOut();
    }
    if (currentSession) addAudit(currentSession.email, "Signed out");
    currentSession = null;
    try { localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(SESSION_KEY); } catch {}
    applySession();
    showToast("Signed out");
  }

  // Wire Auth Events
  $("authRoleUser").addEventListener("click", () => { selectedRole = "user"; updateAuthUI(); });
  $("authRoleAdmin").addEventListener("click", () => { selectedRole = "admin"; authMode = "login"; updateAuthUI(); });
  $("btnToggleAuthMode").addEventListener("click", () => { authMode = authMode === "login" ? "register" : "login"; updateAuthUI(); });
  $("btnTogglePw").addEventListener("click", () => {
    const inp = $("authPassword");
    const show = inp.type === "password";
    inp.type = show ? "text" : "password";
    $("btnTogglePw").textContent = show ? "Hide" : "Show";
  });

  $("btnQuickDemoLogin").addEventListener("click", async () => {
    const isAdm = selectedRole === "admin";
    const demoEmail = isAdm ? "admin@easypod.local" : "user@easypod.local";
    const demoPass = isAdm ? "Admin@123" : "User@123";
    const local = users.find((u) => u.email.toLowerCase() === demoEmail && u.status === "active");
    if (local) {
      local.lastLogin = Date.now();
      saveJson(USERS_KEY, users);
      currentSession = { userId: local.id, email: local.email, role: local.role, loginAt: Date.now(), demo: true };
      saveJson(SESSION_KEY, currentSession);
      addAudit(local.email, `Demo quick sign-in (${local.role})`);
      applySession();
      showToast(`Signed in as ${local.name}`);
      if (local.role === "admin") $("navAdminItem").click();
      return;
    }
    await loginWith(demoEmail, demoPass, true);
  });

  $("authForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    setError("");
    const email = $("authEmail").value.trim().toLowerCase();
    const password = $("authPassword").value;
    const remember = $("authRemember").checked;

    if (authMode === "register" && selectedRole === "user") {
      const name = $("authName").value.trim();
      const confirmPw = $("authConfirm").value;
      if (!name) return setError("Please enter your full name.");
      if (password.length < 6) return setError("Password must be at least 6 characters.");
      if (password !== confirmPw) return setError("Passwords do not match.");
      if (window.FirebaseService && FirebaseService.isConnected()) {
        try {
          const fbUser = await FirebaseService.signUp(name, email, password, "user");
          const uObj = { id: fbUser.uid, name, email, role: "user", status: "active", salt: "", hash: "", createdAt: Date.now(), lastLogin: Date.now() };
          users.push(uObj);
          saveJson(USERS_KEY, users);
          currentSession = { userId: uObj.id, email, role: "user", loginAt: Date.now(), firebase: true };
          saveJson(SESSION_KEY, currentSession);
          addAudit(email, "Registered via Firebase Auth");
          $("authForm").reset();
          authMode = "login";
          applySession();
          showToast(`Firebase account created — welcome, ${name}!`);
          return;
        } catch (err) {
          return setError(err.message || "Firebase registration failed.");
        }
      }

      if (users.some((u) => u.email.toLowerCase() === email)) return setError("An account with this email already exists.");

      const salt = makeSalt();
      const newUser = {
        id: "u_" + Date.now(),
        name,
        email,
        role: "user",
        status: "active",
        salt,
        hash: await hashPassword(password, salt),
        createdAt: Date.now(),
        lastLogin: Date.now()
      };
      users.push(newUser);
      saveJson(USERS_KEY, users);
      addAudit(email, "Registered new User account");
      currentSession = { userId: newUser.id, email: newUser.email, role: "user", loginAt: Date.now() };
      saveJson(SESSION_KEY, currentSession);
      $("authForm").reset();
      authMode = "login";
      applySession();
      showToast(`Account created — welcome, ${name}!`);
    } else {
      await loginWith(email, password, remember);
    }
  });

  $("btnSideSignOut").addEventListener("click", signOut);
  $("btnTopSignOut").addEventListener("click", signOut);
  $("navAdminItem").addEventListener("click", renderAdmin);
  $("admSearchUser").addEventListener("input", renderAdmin);

  $("admCreateUserForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("admNewName").value.trim();
    const role = $("admNewRole").value;
    const email = $("admNewEmail").value.trim().toLowerCase();
    const pass = $("admNewPass").value;
    if (users.some((u) => u.email.toLowerCase() === email)) return showToast("Email already exists");
    const salt = makeSalt();
    users.push({
      id: "u_" + Date.now(),
      name,
      email,
      role,
      status: "active",
      salt,
      hash: await hashPassword(pass, salt),
      createdAt: Date.now(),
      lastLogin: null
    });
    saveJson(USERS_KEY, users);
    addAudit(currentSession.email, `Created ${role} account ${email}`);
    $("admCreateUserForm").reset();
    renderAdmin();
    showToast(`Created ${role} account: ${email}`);
  });

  $("btnAdmClearAudit").addEventListener("click", () => {
    auditLog = [];
    saveJson(AUDIT_KEY, auditLog);
    renderAdmin();
  });

  $("btnAdmExportUsers").addEventListener("click", () => {
    const rows = ["Name,Email,Role,Status,Created,Last Login"];
    users.forEach((u) => {
      rows.push(`"${u.name.replace(/"/g, '""')}",${u.email},${u.role},${u.status},${new Date(u.createdAt).toISOString()},${u.lastLogin ? new Date(u.lastLogin).toISOString() : "Never"}`);
    });
    const csv = rows.join("\n") + "\n";
    if (window.AndroidBridge && AndroidBridge.shareText) {
      AndroidBridge.shareText(csv, "easypod_users.csv", "text/csv");
    } else {
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      const a = document.createElement("a"); a.href = url; a.download = "easypod_users.csv";
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    }
    addAudit(currentSession.email, "Exported users CSV");
    renderAdmin();
    showToast("Users CSV exported");
  });

  $("btnForgotPw").addEventListener("click", async () => {
    const email = ($("authEmail").value || "").trim().toLowerCase();
    if (window.FirebaseService && FirebaseService.isConnected()) {
      if (!email) return setError("Enter your email address first, then click Forgot password.");
      try {
        await FirebaseService.sendPasswordReset(email);
        showToast(`Password reset email sent to ${email}`);
        setError("");
      } catch (err) {
        setError(err.message || "Could not send reset email.");
      }
    } else {
      setError("Local mode: ask an Admin to reset your password, or use Demo User / Demo Admin quick sign-in.");
    }
  });

  $("btnOpenFbModal").addEventListener("click", () => {
    const cfg = window.FirebaseService && FirebaseService.getConfig();
    $("fbConfigInput").value = cfg ? JSON.stringify(cfg, null, 2) : "";
    $("firebaseModal").hidden = false;
  });
  $("btnCloseFbModal").addEventListener("click", () => { $("firebaseModal").hidden = true; });
  $("btnSaveFbConfig").addEventListener("click", async () => {
    try {
      const cfg = JSON.parse($("fbConfigInput").value.trim());
      FirebaseService.saveConfig(cfg);
      const res = await FirebaseService.init(cfg);
      updateFbBadge();
      $("firebaseModal").hidden = true;
      showToast(res.connected ? `Connected to Firebase: ${res.projectId}` : `Saved config (status: ${res.reason})`);
    } catch (e) {
      showToast("Invalid JSON config: " + e.message);
    }
  });
  $("btnDisconnectFb").addEventListener("click", () => {
    if (window.FirebaseService) FirebaseService.clearConfig();
    updateFbBadge();
    $("firebaseModal").hidden = true;
    showToast("Switched back to Local Auth Mode");
  });

  // Boot
  ensureSeedUsers().then(async () => {
    if (window.FirebaseService) await FirebaseService.init();
    updateFbBadge();
    applySession();
  });
})();
