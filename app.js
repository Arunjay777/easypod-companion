(() => {
  const STORE_KEY = "easypod_pro_v3";
  const DOW = ["S", "M", "T", "W", "T", "F", "S"];
  const SITES = [
    { id: "left_abdomen", label: "Left Abdomen", short: "L. Abd", isFront: true, x: 168, y: 152, tip: "Stay 2–3 cm from the navel and shift slightly each dose." },
    { id: "right_abdomen", label: "Right Abdomen", short: "R. Abd", isFront: true, x: 112, y: 152, tip: "Stay 2–3 cm from the navel and shift slightly each dose." },
    { id: "left_thigh", label: "Left Thigh", short: "L. Thigh", isFront: true, x: 166, y: 224, tip: "Middle outer third of the front thigh, away from knee & hip." },
    { id: "right_thigh", label: "Right Thigh", short: "R. Thigh", isFront: true, x: 114, y: 224, tip: "Middle outer third of the front thigh, away from knee & hip." },
    { id: "left_arm", label: "Left Upper Arm", short: "L. Arm", isFront: true, x: 208, y: 108, tip: "Outer fleshy area of upper arm (caregiver can help)." },
    { id: "right_arm", label: "Right Upper Arm", short: "R. Arm", isFront: true, x: 72, y: 108, tip: "Outer fleshy area of upper arm (caregiver can help)." },
    { id: "left_buttock", label: "Left Buttock", short: "L. Butt", isFront: false, x: 114, y: 175, tip: "Upper outer quadrant of the buttock." },
    { id: "right_buttock", label: "Right Buttock", short: "R. Butt", isFront: false, x: 166, y: 175, tip: "Upper outer quadrant of the buttock." }
  ];

  const GUIDED_STEPS = [
    { title: "Wash Hands Thoroughly", desc: "Use warm water and soap for at least 15 seconds, then dry with a clean towel.", sec: 15 },
    { title: "Attach New Sterile Needle", desc: "Check the needle shield is intact and attach a fresh needle to your Easypod™ device.", sec: 10 },
    { title: "Clean & Dry Injection Site", desc: "Clean the recommended site with soap & water or alcohol swab. Wait for skin to dry completely.", sec: 15 },
    { title: "Deliver Dose Flat Against Skin", desc: "Press the Easypod™ skin sensor flat against your chosen site and start the automated injection.", sec: 10 },
    { title: "Dispose Safely & Log", desc: "Detach the needle safely into a sharps container and record your injection right now.", sec: 5 }
  ];

  const SKIN_LABELS = { clear: "Clear", redness: "Mild Redness", bruise: "Bruising", sore: "Sore", lump: "Lump" };
  const MAX_RT_MS = 7 * 24 * 3600 * 1000;

  function makeDemoProfile() {
    const now = Date.now();
    const order = ["left_abdomen", "right_abdomen", "left_thigh", "right_thigh", "left_arm", "right_arm", "left_buttock", "right_buttock"];
    const logs = [];
    for (let i = 13; i >= 1; i--) {
      if (i === 5) continue; // realistic single missed day in 14d
      const siteId = order[(13 - i) % order.length];
      const dt = new Date(now - i * 86400000);
      dt.setHours(20, (i * 3) % 25, 0, 0);
      logs.push({
        id: "demo_" + i,
        ts: dt.getTime(),
        doseMg: 0.5,
        siteId,
        comfort: i === 3 ? 3 : (i % 2 === 0 ? 5 : 4),
        skin: i === 3 ? "redness" : "clear",
        newNeedle: true,
        cleaned: true,
        note: i === 1 ? "Very smooth, painless" : (i === 3 ? "Slight redness faded in 20m" : "")
      });
    }
    const nextMonth = new Date(now + 24 * 86400000);
    return {
      id: "p_demo",
      name: "Alex (Sample)",
      dailyDoseMg: 0.5,
      scheduleDays: [0, 1, 2, 3, 4, 5, 6],
      cartridgeSizeMg: 12,
      cartridgeStartMs: now - 13 * 86400000,
      cartridgeUsedMg: 6.0,
      batch: "SZ-2026-418",
      printedExp: "2027-08-31",
      rtAccumulatedMs: 31 * 3600 * 1000,
      outOfFridgeSince: null,
      supplies: { needles: 22, swabs: 25, cartridges: 2 },
      comfortNote: { injSpeed: "Medium", depth: "6 mm" },
      reminderTime: "20:00",
      reminderEnabled: true,
      clinicDate: `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, "0")}-${String(nextMonth.getDate()).padStart(2, "0")}`,
      clinicDoctor: "Dr. Nair · Pediatric Endo",
      clinicNotes: "Bring 30-day Easypod adherence summary & growth chart.",
      questions: [
        { id: "q1", text: "Confirm next dose adjustment based on height velocity", done: false },
        { id: "q2", text: "Ask about needle depth comfort setting", done: false }
      ],
      logs,
      growth: [
        { id: "g1", date: "2026-03-15", heightCm: 126.2, weightKg: 26.4 },
        { id: "g2", date: "2026-06-15", heightCm: 128.5, weightKg: 27.6 },
        { id: "g3", date: "2026-09-15", heightCm: 130.9, weightKg: 28.9 },
        { id: "g4", date: "2026-12-15", heightCm: 133.4, weightKg: 30.2 }
      ]
    };
  }

  function makeBlankProfile(name) {
    return {
      id: "p_" + Math.random().toString(36).slice(2, 9),
      name,
      dailyDoseMg: 0.5,
      scheduleDays: [0, 1, 2, 3, 4, 5, 6],
      cartridgeSizeMg: 12,
      cartridgeStartMs: Date.now(),
      cartridgeUsedMg: 0,
      batch: "",
      printedExp: "",
      rtAccumulatedMs: 0,
      outOfFridgeSince: null,
      supplies: { needles: 30, swabs: 30, cartridges: 2 },
      comfortNote: { injSpeed: "Medium", depth: "6 mm" },
      reminderTime: "20:00",
      reminderEnabled: true,
      clinicDate: "",
      clinicDoctor: "",
      clinicNotes: "",
      questions: [],
      logs: [],
      growth: []
    };
  }

  function defaultRoot() {
    const p = makeDemoProfile();
    return { isDemo: true, theme: "light", units: "metric", activeProfileId: p.id, profiles: [p] };
  }

  function loadRoot() {
    try {
      let raw = localStorage.getItem(STORE_KEY);
      if (!raw && window.AndroidBridge && typeof window.AndroidBridge.loadData === "function") {
        raw = window.AndroidBridge.loadData();
      }
      if (!raw) return defaultRoot();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.profiles) || !parsed.profiles.length) return defaultRoot();
      return parsed;
    } catch {
      return defaultRoot();
    }
  }

  let root = loadRoot();
  let view = "dashboard";
  let showFront = true;
  let selSiteId = "left_abdomen";
  let fComfort = 5;
  let fSkin = "clear";
  let histMode = "list";
  let calYear = new Date().getFullYear();
  let calMonth = new Date().getMonth();
  let guidedIdx = 0;
  let guidedRemaining = 15;
  let guidedRunning = false;
  let guidedInterval = null;
  let toastT = null;
  let deferredPrompt = null;

  const $ = (id) => document.getElementById(id);
  const P = () => root.profiles.find((p) => p.id === root.activeProfileId) || root.profiles[0];
  const sById = (id) => SITES.find((s) => s.id === id) || SITES[0];
  const dk = (ts) => {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const sortedLogs = () => [...P().logs].sort((a, b) => b.ts - a.ts);
  const daysSet = () => new Set(P().logs.map((l) => dk(l.ts)));
  const isTodayLogged = () => daysSet().has(dk(Date.now()));
  const haptic = () => { try { if (window.AndroidBridge && AndroidBridge.vibrate) AndroidBridge.vibrate(25); else if (navigator.vibrate) navigator.vibrate(20); } catch {} };

  function save() {
    const json = JSON.stringify(root);
    try { localStorage.setItem(STORE_KEY, json); } catch {}
    try { if (window.AndroidBridge && AndroidBridge.saveData) AndroidBridge.saveData(json); } catch {}
  }

  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => el.classList.remove("show"), 2500);
  }

  function formatHeight(cm) {
    if (root.units === "imperial") {
      const totalIn = cm / 2.54;
      const ft = Math.floor(totalIn / 12);
      const inch = Math.round(totalIn - ft * 12);
      return `${ft}'${inch}"`;
    }
    return `${cm.toFixed(1)} cm`;
  }
  function formatWeight(kg) {
    if (!kg) return "—";
    return root.units === "imperial" ? `${(kg * 2.20462).toFixed(1)} lb` : `${kg.toFixed(1)} kg`;
  }

  function getStreaks() {
    const ds = daysSet();
    if (!ds.size) return { cur: 0, best: 0 };
    const c = new Date();
    if (!ds.has(dk(c.getTime()))) c.setDate(c.getDate() - 1);
    let cur = 0;
    while (ds.has(dk(c.getTime()))) { cur++; c.setDate(c.getDate() - 1); }
    const sorted = [...ds].sort();
    let best = 1, run = 1;
    for (let i = 1; i < sorted.length; i++) {
      const diff = (new Date(sorted[i]) - new Date(sorted[i - 1])) / 86400000;
      if (Math.round(diff) === 1) { run++; best = Math.max(best, run); } else run = 1;
    }
    return { cur, best: Math.max(best, cur) };
  }

  function getAdherencePct(days) {
    const ds = daysSet();
    const sched = P().scheduleDays;
    let due = 0, done = 0;
    const c = new Date();
    for (let i = 0; i < days; i++) {
      if (sched.includes(c.getDay())) {
        due++;
        if (ds.has(dk(c.getTime()))) done++;
      }
      c.setDate(c.getDate() - 1);
    }
    return due ? Math.round((done / due) * 100) : 0;
  }

  function lastLogForSite(siteId) {
    return sortedLogs().find((l) => l.siteId === siteId) || null;
  }
  function daysSinceTs(ts) {
    return ts == null ? -1 : Math.floor(Math.max(0, Date.now() - ts) / 86400000);
  }
  function hasActiveSkinAlert(siteId) {
    const last = lastLogForSite(siteId);
    if (!last || !last.skin || last.skin === "clear") return false;
    return daysSinceTs(last.ts) < 5;
  }
  function rotationQueue() {
    return [...SITES].sort((a, b) => {
      const af = hasActiveSkinAlert(a.id) ? 1 : 0;
      const bf = hasActiveSkinAlert(b.id) ? 1 : 0;
      if (af !== bf) return af - bf;
      const la = lastLogForSite(a.id);
      const lb = lastLogForSite(b.id);
      if (!la && !lb) return 0;
      if (!la) return -1;
      if (!lb) return 1;
      return la.ts - lb.ts;
    });
  }
  function avgComfort(list) {
    const rated = list.filter((l) => l.comfort >= 1);
    return rated.length ? rated.reduce((a, b) => a + b.comfort, 0) / rated.length : null;
  }
  function getRtElapsedMs() {
    const p = P();
    return p.rtAccumulatedMs + (p.outOfFridgeSince ? Math.max(0, Date.now() - p.outOfFridgeSince) : 0);
  }
  function formatDuration(ms) {
    const sec = Math.floor(Math.max(0, ms) / 1000);
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${d}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
  }
  function estRunoutDate(dosesLeft) {
    if (dosesLeft <= 0) return "Now";
    const schedCount = Math.max(1, P().scheduleDays.length);
    const calDays = Math.ceil((dosesLeft / schedCount) * 7);
    const dt = new Date(Date.now() + calDays * 86400000);
    return dt.toLocaleDateString(undefined, { day: "numeric", month: "short" });
  }

  function switchView(next) {
    view = next;
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${next}`));
    document.querySelectorAll(".nav-item, .mnav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === next));
    const meta = {
      dashboard: ["Dashboard", `${P().name} · Easypod™ companion overview`],
      log: ["Log Dose", "Backdate, rate comfort & check skin"],
      sites: ["Site Rotation Map", "Smart 8-site queue & skin alerts"],
      history: ["History & Charts", "Calendar heatmap, filters & clinic report"],
      cartridge: ["Cartridge & Stock", "Volume gauge, room-temp timer & inventory"],
      growth: ["Growth & Clinic", "Height/weight velocity & doctor prep"],
      travel: ["Travel & Reminders", "Packing calculator & daily alarms"],
      ar: ["AR Device Trainer", "Interactive 3D model, live camera AR & quiz"],
      rewards: ["Rewards & Streaks", "XP, badges, sticker chart & encouragement"],
      psp: ["Nurse / PSP Hub", "Onboarding, telehealth log & MARS survey"],
      admin: ["Admin Console", "Manage users, roles, audit logs & analytics"],
      settings: ["Settings & APK", "Profiles, backup & device installs"]
    };
    $("pageTitle").textContent = meta[next][0];
    $("pageSub").textContent = meta[next][1];
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  // Expose back button handler for Android WebView
  window.__handleAndroidBack = () => {
    if (!$("guidedModal").hidden) { closeGuided(); return true; }
    if (!$("growthModal").hidden) { $("growthModal").hidden = true; return true; }
    if (view !== "dashboard") { switchView("dashboard"); return true; }
    return false;
  };

  function renderAll() {
    document.documentElement.dataset.theme = root.theme === "dark" ? "dark" : "light";
    $("demoBanner").hidden = !root.isDemo;

    const p = P();
    const sel = $("sideProfileSelect");
    sel.innerHTML = root.profiles.map((x) => `<option value="${x.id}">${x.name}</option>`).join("");
    sel.value = p.id;

    // Alerts
    const remMg = Math.max(0, p.cartridgeSizeMg - p.cartridgeUsedMg);
    const daysLeft = Math.max(0, 28 - Math.floor(Math.max(0, Date.now() - p.cartridgeStartMs) / 86400000));
    const rtDays = getRtElapsedMs() / 86400000;
    const alerts = [];
    if (daysLeft <= 3) alerts.push(`Active cartridge hits 28-day limit in ${daysLeft}d`);
    if (rtDays >= 6) alerts.push(`Room-temp exposure ${rtDays.toFixed(1)}/7d`);
    if (remMg < p.dailyDoseMg) alerts.push("Cartridge nearly empty — prepare a replacement");
    if (p.supplies.needles < 7) alerts.push(`Low sterile needles (${p.supplies.needles} left)`);
    $("alertsBar").hidden = !alerts.length;
    $("alertsBar").textContent = "Alerts: " + alerts.join(" • ");

    renderDashboard();
    renderLogFormHelpers();
    renderSites();
    renderHistory();
    renderCartridge();
    renderGrowth();
    renderTravel();
    renderSettings();
    updateLiveClocks();
  }

  function renderDashboard() {
    const p = P();
    const logs = sortedLogs();
    const { cur, best } = getStreaks();
    const adh30 = getAdherencePct(30);
    const avgC = avgComfort(logs);
    const doneToday = isTodayLogged();
    const remMg = Math.max(0, p.cartridgeSizeMg - p.cartridgeUsedMg);
    const pct = p.cartridgeSizeMg ? Math.min(100, Math.round((remMg / p.cartridgeSizeMg) * 100)) : 0;
    const dosesLeft = p.dailyDoseMg > 0 ? Math.floor((remMg + 1e-6) / p.dailyDoseMg) : 0;
    const daysLeft = Math.max(0, 28 - Math.floor(Math.max(0, Date.now() - p.cartridgeStartMs) / 86400000));
    const queue = rotationQueue();
    const next = queue[0];

    $("heroDate").textContent = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" }).toUpperCase();
    $("heroDoseNum").textContent = p.dailyDoseMg.toFixed(2);
    const badge = $("heroStatusBadge");
    if (doneToday) {
      badge.textContent = "LOGGED TODAY"; badge.className = "badge green";
      $("heroDoseSub").textContent = "Recorded! Great adherence today.";
    } else if (!p.scheduleDays.includes(new Date().getDay())) {
      badge.textContent = "REST DAY"; badge.className = "badge green";
      $("heroDoseSub").textContent = "Not scheduled today.";
    } else {
      badge.textContent = "DUE TODAY"; badge.className = "badge amber";
      $("heroDoseSub").textContent = `Configured dose · Next site: ${next.label}`;
    }

    const circ = 213.6;
    $("heroAdhRing").style.strokeDashoffset = String(circ * (1 - adh30 / 100));
    $("heroAdhPct").textContent = `${adh30}%`;

    const ds = daysSet();
    let strip = "";
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const hit = ds.has(dk(d.getTime()));
      const off = !p.scheduleDays.includes(d.getDay());
      strip += `<span class="${hit ? "done" : (off ? "off" : "")}">${hit ? "✓" : DOW[d.getDay()]}</span>`;
    }
    $("heroDowStrip").innerHTML = strip;

    $("kpiStreak").textContent = `${cur}d`;
    $("kpiBestStreak").textContent = `Best: ${best}d`;
    $("kpiCartRem").textContent = `${remMg.toFixed(1)} mg`;
    $("kpiCartDays").textContent = `${daysLeft}d in-use left`;
    $("kpiComfort").textContent = avgC ? `${avgC.toFixed(1)}/5` : "—";
    const flagged = SITES.filter((s) => hasActiveSkinAlert(s.id)).length;
    $("kpiLastSkin").textContent = flagged ? `${flagged} site reaction(s)` : "Skin: All clear";
    if (p.clinicDate) {
      const diff = Math.ceil((new Date(p.clinicDate + "T09:00") - Date.now()) / 86400000);
      $("kpiClinicDays").textContent = diff >= 0 ? `${diff}d` : "Past";
      $("kpiClinicDate").textContent = p.clinicDate;
    } else {
      $("kpiClinicDays").textContent = "—";
      $("kpiClinicDate").textContent = "Set in Growth tab";
    }

    // 7-day SVG bar chart
    let wkDone = 0;
    const bars = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const ok = ds.has(dk(d.getTime()));
      if (ok) wkDone++;
      bars.push({ label: DOW[d.getDay()], ok, dose: ok ? p.dailyDoseMg : 0 });
    }
    $("dashWeekSummary").textContent = `${wkDone} / 7 logged`;
    $("dashWeekChart").innerHTML = `<svg viewBox="0 0 280 120" width="100%" height="120">${bars.map((b, i) => {
      const x = 14 + i * 38;
      const h = b.ok ? 72 : 12;
      const y = 92 - h;
      return `<rect x="${x}" y="${y}" width="24" height="${h}" rx="7" fill="${b.ok ? "#0a6c74" : "#cbd5e1"}" opacity="${b.ok ? 1 : 0.45}"/>
        <text x="${x + 12}" y="${y - 5}" fill="${b.ok ? "#0a6c74" : "#94a3b8"}" font-size="10" font-weight="700" text-anchor="middle">${b.ok ? "✓" : "–"}</text>
        <text x="${x + 12}" y="110" fill="#7c93aa" font-size="11" font-weight="700" text-anchor="middle">${b.label}</text>`;
    }).join("")}</svg>`;

    $("dashNextSiteName").textContent = next.label;
    const nl = lastLogForSite(next.id);
    $("dashNextSiteMeta").textContent = nl ? `Last used ${daysSinceTs(nl.ts)}d ago` : "Never used yet";
    $("dashQueuePreview").innerHTML = queue.slice(1, 4).map((s, i) => `<span>#${i + 2} ${s.short}</span>`).join("");

    $("dashCartPill").textContent = `${p.cartridgeSizeMg} mg`;
    $("dashCartFillV").style.height = `${pct}%`;
    $("dashCartMg").textContent = `${remMg.toFixed(2)} mg`;
    $("dashCartDoses").textContent = `~${dosesLeft} doses left`;
    $("dashCartRefill").textContent = `Est. empty: ${estRunoutDate(dosesLeft)}`;
    $("dashRtPill").textContent = `Room temp: ${(getRtElapsedMs() / 86400000).toFixed(1)} / 7.0d`;

    const supN = $("dashSupNeedles"); supN.textContent = p.supplies.needles; supN.className = p.supplies.needles < 7 ? "low" : "";
    $("dashSupSwabs").textContent = p.supplies.swabs;
    $("dashSupCarts").textContent = p.supplies.cartridges;

    const rec = $("dashRecentList");
    rec.innerHTML = logs.slice(0, 4).map((l) => `
      <div class="log-row">
        <div class="log-icon${l.skin && l.skin !== "clear" ? " warn" : ""}">${l.skin && l.skin !== "clear" ? "!" : "✓"}</div>
        <div class="log-info">
          <div class="log-title">${sById(l.siteId).label}</div>
          <div class="log-meta">${new Date(l.ts).toLocaleDateString(undefined, { day: "numeric", month: "short" })} · Comfort ${l.comfort}/5 · ${SKIN_LABELS[l.skin || "clear"]}</div>
        </div>
        <span class="dose-tag">${Number(l.doseMg).toFixed(2)} mg</span>
      </div>`).join("") || `<div class="empty-state">No logs yet — click <strong>+ Quick Log</strong> above.</div>`;
  }

  function renderLogFormHelpers() {
    const p = P();
    const fSite = $("fSite");
    if (!fSite.options.length) {
      fSite.innerHTML = SITES.map((s) => `<option value="${s.id}">${s.label}</option>`).join("");
    }
    if (!$("editLogId").value) {
      const now = new Date();
      if (!$("fDate").value) $("fDate").value = dk(now.getTime());
      if (!$("fTime").value) $("fTime").value = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      fSite.value = rotationQueue()[0].id;
      $("fDose").value = p.dailyDoseMg.toFixed(2);
    }
    const remMg = Math.max(0, p.cartridgeSizeMg - p.cartridgeUsedMg);
    const dosesLeft = p.dailyDoseMg > 0 ? Math.floor((remMg + 1e-6) / p.dailyDoseMg) : 0;
    $("mathCartSize").textContent = `${p.cartridgeSizeMg} mg`;
    $("mathRem").textContent = `${remMg.toFixed(2)} mg`;
    $("mathDoses").textContent = `~${dosesLeft}`;
    $("mathRunout").textContent = estRunoutDate(dosesLeft);
    $("logSiteTipText").textContent = sById(fSite.value).tip;
  }

  function renderSites() {
    $("btnMapFront").classList.toggle("active", showFront);
    $("btnMapBack").classList.toggle("active", !showFront);
    const queue = rotationQueue();
    const next = queue[0];
    const svg = $("siteMapSvg");
    const bodyPath = `M 128 64 L 128 72 Q 86 74 74 90 L 56 172 Q 56 184 66 184 Q 74 182 79 167 L 95 112 L 100 152 Q 91 178 96 206 L 102 300 Q 103 314 116 314 Q 126 314 128 300 L 134 195 Q 140 189 146 195 L 152 300 Q 154 314 164 314 Q 177 314 178 300 L 184 206 Q 189 178 180 152 L 185 112 L 201 167 Q 206 182 214 184 Q 224 184 224 172 L 206 90 Q 194 74 152 72 L 152 64 Z`;
    let h = `<text x="16" y="156" fill="#7c93aa" font-size="12" font-weight="700">${showFront ? "R" : "L"}</text>
      <text x="264" y="156" fill="#7c93aa" font-size="12" font-weight="700" text-anchor="end">${showFront ? "L" : "R"}</text>
      <circle cx="140" cy="42" r="23" fill="#e6eef3" stroke="#b9cbd8" stroke-width="2"/>
      <path d="${bodyPath}" fill="#e6eef3" stroke="#b9cbd8" stroke-width="2"/>
      ${showFront ? `<line x1="114" y1="86" x2="166" y2="86" stroke="#9fb3c8" stroke-width="1.5"/><circle cx="140" cy="152" r="4.5" fill="none" stroke="#9fb3c8" stroke-width="1.5"/>` : `<line x1="140" y1="80" x2="140" y2="158" stroke="#9fb3c8" stroke-width="1.5"/><path d="M 102 176 Q 140 202 178 176" fill="none" stroke="#9fb3c8" stroke-width="1.5"/>`}`;

    SITES.filter((s) => s.isFront === showFront).forEach((s) => {
      const last = lastLogForSite(s.id);
      const d = last ? daysSinceTs(last.ts) : -1;
      const alert = hasActiveSkinAlert(s.id);
      const isRec = s.id === next.id;
      const isSel = s.id === selSiteId;
      const fill = alert ? "#dc2626" : (isRec ? "#0a6c74" : (d >= 0 && d < 3 ? "#d97706" : "#168557"));
      const r = isSel ? 16 : 13.5;
      h += `<g style="cursor:pointer" data-sid="${s.id}">
        ${(isSel || isRec) ? `<circle cx="${s.x}" cy="${s.y}" r="${r + 5}" fill="none" stroke="${isSel ? "#0f2537" : "#6cc5cc"}" stroke-width="2.8"/>` : ""}
        <circle cx="${s.x}" cy="${s.y}" r="${r}" fill="${fill}" stroke="#fff" stroke-width="2"/>
        <text x="${s.x}" y="${s.y + 4}" fill="#fff" font-size="10" font-weight="700" text-anchor="middle">${alert ? "!" : (isRec ? "★" : (d < 0 ? "–" : `${d}d`))}</text>
        <text x="${s.x}" y="${s.y + r + 14}" fill="${isSel ? "#0a6c74" : "#486581"}" font-size="10" font-weight="700" text-anchor="middle">${s.short}</text>
      </g>`;
    });
    svg.innerHTML = h;
    svg.querySelectorAll("[data-sid]").forEach((g) => g.addEventListener("click", () => { selSiteId = g.dataset.sid; renderSites(); }));

    const sel = sById(selSiteId);
    const sl = lastLogForSite(sel.id);
    const sd = sl ? daysSinceTs(sl.ts) : -1;
    const sc = P().logs.filter((l) => l.siteId === sel.id);
    const sa = avgComfort(sc);
    $("selSiteTitle").textContent = sel.label;
    $("selSiteMeta").textContent = `Last used: ${sd < 0 ? "Never" : (sd === 0 ? "Today" : sd + "d ago")} · ${sc.length} total${sa ? ` · Avg comfort ${sa.toFixed(1)}/5` : ""}`;
    $("selSiteTip").textContent = hasActiveSkinAlert(sel.id) ? `Skin alert logged (${SKIN_LABELS[sl.skin]}) — letting this spot rest is recommended.` : `Tip: ${sel.tip}`;
    const b = $("selSiteBadge");
    if (hasActiveSkinAlert(sel.id)) { b.textContent = "SKIN ALERT"; b.className = "pill red"; }
    else if (sel.id === next.id) { b.textContent = "NEXT"; b.className = "pill teal"; }
    else if (sd >= 0 && sd < 3) { b.textContent = "RECENT"; b.className = "pill amber"; }
    else { b.textContent = "READY"; b.className = "pill green"; }

    const qList = $("siteQueueList");
    qList.innerHTML = "";
    queue.forEach((s, idx) => {
      const l = lastLogForSite(s.id);
      const d = l ? daysSinceTs(l.ts) : -1;
      const alert = hasActiveSkinAlert(s.id);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `q-item${s.id === selSiteId ? " selected" : ""}`;
      btn.innerHTML = `<span><span class="q-rank">${idx + 1}</span><strong>${s.label}</strong></span>
        <span class="pill ${alert ? "red" : (idx === 0 ? "teal" : "green")}">${alert ? "Rest" : (d < 0 ? "New" : d + "d ago")}</span>`;
      btn.addEventListener("click", () => { selSiteId = s.id; showFront = s.isFront; renderSites(); });
      qList.appendChild(btn);
    });

    // Comfort average bars by site
    $("siteComfortChart").innerHTML = SITES.map((s) => {
      const a = avgComfort(P().logs.filter((l) => l.siteId === s.id));
      const pct = a ? Math.round((a / 5) * 100) : 0;
      return `<div class="bar-chart-row"><span class="lbl">${s.short}</span><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div><strong>${a ? a.toFixed(1) : "—"}</strong></div>`;
    }).join("");
  }

  function renderHistory() {
    const logs = sortedLogs();
    const totalMg = logs.reduce((a, b) => a + Number(b.doseMg), 0);
    const avgC = avgComfort(logs);
    $("hTotal").textContent = logs.length;
    $("hRate30").textContent = `${getAdherencePct(30)}%`;
    $("hTotalMg").textContent = `${totalMg.toFixed(1)} mg`;
    $("hAvgComfort").textContent = avgC ? `${avgC.toFixed(1)}/5` : "—";

    const sf = $("hFilterSite");
    if (sf.options.length <= 1) {
      sf.innerHTML = `<option value="">All sites</option>` + SITES.map((s) => `<option value="${s.id}">${s.label}</option>`).join("");
    }

    // 14-day SVG trend chart
    const trendPts = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const dayLogs = logs.filter((l) => dk(l.ts) === dk(d.getTime()));
      trendPts.push({ label: d.getDate(), mg: dayLogs.reduce((a, b) => a + Number(b.doseMg), 0), comfort: dayLogs[0] ? dayLogs[0].comfort : 0 });
    }
    const maxMg = Math.max(0.5, ...trendPts.map((x) => x.mg));
    $("histTrendChart").innerHTML = `<svg viewBox="0 0 560 115" width="100%" height="115">${trendPts.map((pt, i) => {
      const x = 18 + i * 38;
      const h = pt.mg > 0 ? Math.max(18, Math.round((pt.mg / maxMg) * 70)) : 8;
      const y = 90 - h;
      const col = pt.mg === 0 ? "#cbd5e1" : (pt.comfort >= 4 ? "#0a6c74" : "#d97706");
      return `<rect x="${x}" y="${y}" width="22" height="${h}" rx="6" fill="${col}" opacity="${pt.mg ? 1 : 0.45}"/>
        <text x="${x + 11}" y="108" fill="#7c93aa" font-size="10" text-anchor="middle">${pt.label}</text>`;
    }).join("")}</svg>`;

    $("btnHistList").classList.toggle("active", histMode === "list");
    $("btnHistCal").classList.toggle("active", histMode === "calendar");
    $("histListWrap").hidden = histMode !== "list";
    $("histCalWrap").hidden = histMode !== "calendar";

    const q = ($("hSearch").value || "").toLowerCase();
    const fSite = $("hFilterSite").value;
    const fSkin = $("hFilterSkin").value;
    const filt = logs.filter((l) => {
      if (fSite && l.siteId !== fSite) return false;
      if (fSkin === "clear" && l.skin && l.skin !== "clear") return false;
      if (fSkin === "issues" && (!l.skin || l.skin === "clear")) return false;
      if (q && !sById(l.siteId).label.toLowerCase().includes(q) && !(l.note || "").toLowerCase().includes(q)) return false;
      return true;
    });

    const wrap = $("histListWrap");
    wrap.innerHTML = filt.length ? "" : `<div class="empty-state">No matching injections found.</div>`;
    filt.forEach((l) => {
      const dt = new Date(l.ts).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
      const row = document.createElement("div");
      row.className = "log-row";
      row.innerHTML = `
        <div class="log-icon${l.skin && l.skin !== "clear" ? " warn" : ""}">${l.skin && l.skin !== "clear" ? "!" : "✓"}</div>
        <div class="log-info">
          <div class="log-title">${sById(l.siteId).label}</div>
          <div class="log-meta">${dt} · Comfort ${l.comfort}/5 · ${SKIN_LABELS[l.skin || "clear"]}${l.note ? " · " + l.note : ""}</div>
        </div>
        <div class="log-actions">
          <span class="dose-tag">${Number(l.doseMg).toFixed(2)} mg</span>
          <button type="button" class="xs-btn" data-edit="${l.id}">Edit</button>
          <button type="button" class="xs-btn del" data-del="${l.id}">Delete</button>
        </div>`;
      row.querySelector("[data-edit]").addEventListener("click", () => startEditLog(l));
      row.querySelector("[data-del]").addEventListener("click", () => {
        P().logs = P().logs.filter((x) => x.id !== l.id);
        if (l.ts >= P().cartridgeStartMs) P().cartridgeUsedMg = Math.max(0, P().cartridgeUsedMg - Number(l.doseMg));
        save(); renderAll(); toast("Entry deleted");
      });
      wrap.appendChild(row);
    });

    // Calendar
    const md = new Date(calYear, calMonth, 1);
    $("calTitle").textContent = md.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    const cg = $("calGrid"); cg.innerHTML = "";
    const first = md.getDay(), daysInM = new Date(calYear, calMonth + 1, 0).getDate();
    const byDay = {};
    logs.forEach((l) => { const k = dk(l.ts); byDay[k] = (byDay[k] || 0) + 1; });
    const tk = dk(Date.now());
    for (let i = 0; i < first; i++) cg.innerHTML += `<div class="cal-cell empty"></div>`;
    for (let d = 1; d <= daysInM; d++) {
      const k = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `cal-cell${byDay[k] ? " done" : ""}${k === tk ? " today" : ""}`;
      btn.innerHTML = `<span>${d}</span>${byDay[k] ? `<small>✓${byDay[k] > 1 ? byDay[k] : ""}</small>` : ""}`;
      btn.addEventListener("click", () => {
        $("fDate").value = k;
        switchView("log");
      });
      cg.appendChild(btn);
    }
  }

  function renderCartridge() {
    const p = P();
    const rem = Math.max(0, p.cartridgeSizeMg - p.cartridgeUsedMg);
    const pct = Math.min(100, Math.round((rem / p.cartridgeSizeMg) * 100));
    const dosesLeft = p.dailyDoseMg > 0 ? Math.floor((rem + 1e-6) / p.dailyDoseMg) : 0;
    const expDate = new Date(p.cartridgeStartMs + 28 * 86400000);
    $("csCartBadge").textContent = `${p.cartridgeSizeMg} mg`;
    $("csTubeFill").style.height = `${pct}%`;
    $("csTubePct").textContent = `${pct}%`;
    $("csRemText").textContent = `${rem.toFixed(2)} mg left`;
    $("csDosesText").textContent = `~${dosesLeft} doses remaining`;
    $("csExpiryText").textContent = `28-day limit: ${expDate.toLocaleDateString(undefined, { day: "numeric", month: "short" })}`;
    $("csRunoutText").textContent = `Est. empty: ${estRunoutDate(dosesLeft)}`;
    $("csBatch").value = p.batch || "";
    $("csPrintedExp").value = p.printedExp || "";
    $("csSize").value = String(p.cartridgeSizeMg);
    $("invNeedles").textContent = p.supplies.needles;
    $("invSwabs").textContent = p.supplies.swabs;
    $("invCarts").textContent = p.supplies.cartridges;
  }

  function renderGrowth() {
    const p = P();
    const g = [...p.growth].sort((a, b) => a.date.localeCompare(b.date));
    const latest = g[g.length - 1], first = g[0];
    $("gLastH").textContent = latest ? formatHeight(latest.heightCm) : "—";
    $("gLastW").textContent = latest ? formatWeight(latest.weightKg) : "—";
    if (g.length >= 2) {
      const yrs = Math.max(0.05, (new Date(latest.date) - new Date(first.date)) / (365.25 * 86400000));
      const vel = (latest.heightCm - first.heightCm) / yrs;
      $("gVelocity").textContent = `${vel.toFixed(1)} cm/yr`;
    } else $("gVelocity").textContent = "—";

    const svg = $("gSvg");
    if (!g.length) {
      svg.innerHTML = `<text x="210" y="95" fill="#7c93aa" font-size="13" text-anchor="middle">Add height entries to plot growth curve</text>`;
    } else {
      const ys = g.map((x) => x.heightCm);
      const minY = Math.floor(Math.min(...ys) - 1), maxY = Math.ceil(Math.max(...ys) + 1), span = Math.max(1, maxY - minY);
      const pts = g.map((x, i) => ({ x: 46 + (g.length === 1 ? 175 : (i / (g.length - 1)) * 340), y: 20 + (1 - (x.heightCm - minY) / span) * 130, d: x }));
      const path = pts.map((pt, i) => `${i ? "L" : "M"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(" ");
      svg.innerHTML = `<line x1="46" y1="20" x2="46" y2="150" stroke="#94a3b8" stroke-width="1"/>
        <line x1="46" y1="150" x2="395" y2="150" stroke="#94a3b8" stroke-width="1"/>
        <text x="38" y="24" fill="#7c93aa" font-size="10" text-anchor="end">${maxY}</text>
        <text x="38" y="152" fill="#7c93aa" font-size="10" text-anchor="end">${minY}</text>
        ${pts.length > 1 ? `<path d="${path}" fill="none" stroke="#0a6c74" stroke-width="3" stroke-linejoin="round"/>` : ""}
        ${pts.map((pt) => `<circle cx="${pt.x}" cy="${pt.y}" r="5" fill="#14919b" stroke="#fff" stroke-width="2"/><text x="${pt.x}" y="168" fill="#7c93aa" font-size="9.5" text-anchor="middle">${pt.d.date.slice(2, 7)}</text>`).join("")}`;
    }

    const gl = $("gList"); gl.innerHTML = "";
    [...g].reverse().forEach((e) => {
      const r = document.createElement("div"); r.className = "log-row";
      r.innerHTML = `<div class="log-info"><div class="log-title">${formatHeight(e.heightCm)}${e.weightKg ? ` · ${formatWeight(e.weightKg)}` : ""}</div><div class="log-meta">${e.date}</div></div><button type="button" class="xs-btn del">Delete</button>`;
      r.querySelector("button").addEventListener("click", () => { p.growth = p.growth.filter((x) => x.id !== e.id); save(); renderAll(); });
      gl.appendChild(r);
    });

    $("clinicDate").value = p.clinicDate || "";
    $("clinicDoctor").value = p.clinicDoctor || "";
    $("clinicNotes").value = p.clinicNotes || "";
    if (p.clinicDate) {
      const d = Math.ceil((new Date(p.clinicDate + "T09:00") - Date.now()) / 86400000);
      $("clinicCountdownBadge").textContent = d >= 0 ? `In ${d} days` : "Past";
    } else $("clinicCountdownBadge").textContent = "Set Date";

    const ql = $("questionsList"); ql.innerHTML = "";
    p.questions.forEach((q) => {
      const row = document.createElement("div"); row.className = "log-row";
      row.innerHTML = `<label class="check-item" style="flex:1"><input type="checkbox" ${q.done ? "checked" : ""}/><span>${q.done ? `<s>${q.text}</s>` : q.text}</span></label><button type="button" class="xs-btn del">×</button>`;
      row.querySelector("input").addEventListener("change", (ev) => { q.done = ev.target.checked; save(); renderGrowth(); });
      row.querySelector("button").addEventListener("click", () => { p.questions = p.questions.filter((x) => x.id !== q.id); save(); renderGrowth(); });
      ql.appendChild(row);
    });
  }

  function renderTravel() {
    const p = P();
    if (!$("trStart").value) {
      const s = new Date(Date.now() + 3 * 86400000);
      const e = new Date(Date.now() + 10 * 86400000);
      $("trStart").value = dk(s.getTime());
      $("trEnd").value = dk(e.getTime());
    }
    const start = new Date($("trStart").value);
    const end = new Date($("trEnd").value);
    const buf = parseInt($("trBuffer").value, 10) || 0;
    const days = Math.max(1, Math.round((end - start) / 86400000) + 1);
    let doses = 0;
    for (let i = 0; i < days; i++) {
      const c = new Date(start.getTime() + i * 86400000);
      if (p.scheduleDays.includes(c.getDay())) doses++;
    }
    const totalDoses = doses + buf;
    const totalMg = totalDoses * p.dailyDoseMg;
    const cartsNeeded = Math.max(1, Math.ceil(totalMg / p.cartridgeSizeMg));
    $("travelSummary").innerHTML = `
      <div class="math-box"><span class="muted">Trip + Buffer</span><strong>${days}d (+${buf}d)</strong></div>
      <div class="math-box"><span class="muted">Doses Needed</span><strong>${totalDoses} (${totalMg.toFixed(1)} mg)</strong></div>
      <div class="math-box"><span class="muted">Needles &amp; Swabs</span><strong>${totalDoses + 2} each</strong></div>
      <div class="math-box"><span class="muted">Cartridges to Pack</span><strong>${cartsNeeded} × ${p.cartridgeSizeMg} mg</strong></div>`;
    $("travelChecklist").innerHTML = [
      `Easypod™ device (check battery level)`,
      `${cartsNeeded} × ${p.cartridgeSizeMg} mg Saizen® cartridge(s) + spare`,
      `${totalDoses + 2} sterile needles + travel sharps container`,
      `${totalDoses + 2} alcohol swabs`,
      `Insulated cool bag (if >7 days out of fridge or >25°C)`,
      `Doctor prescription letter for carry-on airport security`
    ].map((t) => `<label class="check-item"><input type="checkbox"/><span>${t}</span></label>`).join("");

    $("remTime").value = p.reminderTime || "20:00";
    $("remStatePill").textContent = p.reminderEnabled ? "ACTIVE" : "PAUSED";
    const dw = $("trDowPills"); dw.innerHTML = "";
    DOW.forEach((lbl, idx) => {
      const b = document.createElement("button"); b.type = "button";
      b.className = `dow-btn${p.scheduleDays.includes(idx) ? " active" : ""}`;
      b.textContent = lbl;
      b.addEventListener("click", () => {
        if (p.scheduleDays.includes(idx)) { if (p.scheduleDays.length > 1) p.scheduleDays = p.scheduleDays.filter((x) => x !== idx); }
        else p.scheduleDays.push(idx);
        save(); renderAll();
      });
      dw.appendChild(b);
    });
  }

  function renderSettings() {
    const p = P();
    $("sDose").value = p.dailyDoseMg.toFixed(2);
    $("sUnits").value = root.units || "metric";
    $("sInjSpeed").value = p.comfortNote.injSpeed || "Medium";
    $("sDepth").value = p.comfortNote.depth || "6 mm";

    const pl = $("profilesList"); pl.innerHTML = "";
    root.profiles.forEach((pr) => {
      const row = document.createElement("div"); row.className = "log-row";
      row.innerHTML = `<div class="log-info"><div class="log-title">${pr.name}${pr.id === p.id ? " (Active)" : ""}</div><div class="log-meta">${pr.dailyDoseMg.toFixed(2)} mg · ${pr.logs.length} logs</div></div>
        <div class="log-actions">${pr.id !== p.id ? `<button type="button" class="xs-btn" data-sw>Switch</button>` : ""}${root.profiles.length > 1 ? `<button type="button" class="xs-btn del" data-dl>Remove</button>` : ""}</div>`;
      const sw = row.querySelector("[data-sw]"); if (sw) sw.addEventListener("click", () => { root.activeProfileId = pr.id; save(); renderAll(); });
      const dl = row.querySelector("[data-dl]"); if (dl) dl.addEventListener("click", () => {
        root.profiles = root.profiles.filter((x) => x.id !== pr.id);
        root.activeProfileId = root.profiles[0].id;
        save(); renderAll(); toast("Profile removed");
      });
      pl.appendChild(row);
    });
  }

  function updateLiveClocks() {
    const p = P();
    // Next reminder countdown
    const [hh, mm] = (p.reminderTime || "20:00").split(":").map(Number);
    const target = new Date(); target.setHours(hh, mm, 0, 0);
    if (target <= new Date()) target.setDate(target.getDate() + 1);
    const diff = target - Date.now();
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    const txt = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    $("topCountdownText").textContent = `Next: ${txt}`;
    $("remBigClock").textContent = txt;

    // Room temp live clock
    const rtMs = getRtElapsedMs();
    $("rtClock").textContent = formatDuration(rtMs);
    $("rtBar").style.width = `${Math.min(100, (rtMs / MAX_RT_MS) * 100).toFixed(1)}%`;
    $("rtStatusPill").textContent = p.outOfFridgeSince ? "OUT OF FRIDGE" : "IN FRIDGE";
    $("rtStatusPill").className = `pill ${p.outOfFridgeSince ? "amber" : "green"}`;
    $("btnToggleFridge").textContent = p.outOfFridgeSince ? "Put Back in Fridge" : "Take Out of Fridge";
  }

  function startEditLog(l) {
    $("editLogId").value = l.id;
    $("logFormTitle").textContent = "Edit Injection Log";
    $("btnSubmitLog").textContent = "Update Injection Log";
    $("btnResetLogForm").hidden = false;
    const d = new Date(l.ts);
    $("fDate").value = dk(l.ts);
    $("fTime").value = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    $("fSite").value = l.siteId;
    $("fDose").value = Number(l.doseMg).toFixed(2);
    $("fNeedle").checked = !!l.newNeedle;
    $("fSwab").checked = l.cleaned !== false;
    $("fNote").value = l.note || "";
    setComfort(l.comfort || 5);
    setSkin(l.skin || "clear");
    switchView("log");
  }
  function resetLogForm() {
    $("editLogId").value = "";
    $("logFormTitle").textContent = "Record Injection";
    $("btnSubmitLog").textContent = "Save Injection Log";
    $("btnResetLogForm").hidden = true;
    const now = new Date();
    $("fDate").value = dk(now.getTime());
    $("fTime").value = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    $("fNote").value = "";
    setComfort(5);
    setSkin("clear");
    renderLogFormHelpers();
  }
  function setComfort(r) {
    fComfort = r;
    document.querySelectorAll("#fComfortRow button").forEach((b) => b.classList.toggle("active", Number(b.dataset.r) === r));
  }
  function setSkin(s) {
    fSkin = s;
    document.querySelectorAll("#fSkinRow button").forEach((b) => b.classList.toggle("active", b.dataset.skin === s));
  }

  // Guided Injection Modal
  function openGuided() {
    guidedIdx = 0; guidedRunning = false; clearInterval(guidedInterval);
    $("guidedModal").hidden = false;
    renderGuided();
  }
  function closeGuided() {
    guidedRunning = false; clearInterval(guidedInterval);
    $("guidedModal").hidden = true;
  }
  function renderGuided() {
    const st = GUIDED_STEPS[guidedIdx];
    guidedRemaining = st.sec;
    $("guidedDots").innerHTML = GUIDED_STEPS.map((_, i) => `<span class="${i < guidedIdx ? "done" : (i === guidedIdx ? "active" : "")}"></span>`).join("");
    $("guidedStepTag").textContent = `Step ${guidedIdx + 1} of ${GUIDED_STEPS.length}`;
    $("guidedStepTitle").textContent = st.title;
    $("guidedStepDesc").textContent = st.desc;
    $("guidedTimer").textContent = `00:${String(guidedRemaining).padStart(2, "0")}`;
    $("btnGuidedTimerToggle").textContent = "Start Timer";
    $("btnGuidedPrev").disabled = guidedIdx === 0;
    $("btnGuidedNext").textContent = guidedIdx === GUIDED_STEPS.length - 1 ? "Finish & Log Dose →" : "Next Step →";
  }

  function exportFile(content, filename, mime) {
    if (window.AndroidBridge && typeof AndroidBridge.shareText === "function") {
      AndroidBridge.shareText(content, filename, mime);
      return;
    }
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const a = document.createElement("a"); a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  }
  function exportCsv() {
    const logs = sortedLogs();
    if (!logs.length) return toast("No logs to export");
    const rows = ["Date,Time,Dose (mg),Site,Comfort (1-5),Skin Check,New Needle,Notes"];
    logs.forEach((l) => {
      const d = new Date(l.ts);
      rows.push(`${dk(l.ts)},${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")},${Number(l.doseMg).toFixed(2)},"${sById(l.siteId).label}",${l.comfort || ""},${SKIN_LABELS[l.skin || "clear"]},${l.newNeedle ? "Yes" : "No"},"${(l.note || "").replace(/"/g, '""')}"`);
    });
    exportFile(rows.join("\n") + "\n", "easypod_injection_log.csv", "text/csv");
    toast("CSV exported");
  }
  function doPrint() {
    switchView("history");
    histMode = "list";
    renderHistory();
    if (window.AndroidBridge && AndroidBridge.printPage) AndroidBridge.printPage();
    else window.print();
  }

  // Bind all events
  document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => { haptic(); switchView(b.dataset.view); }));
  document.querySelectorAll("[data-jump]").forEach((b) => b.addEventListener("click", () => switchView(b.dataset.jump)));
  $("btnTheme").addEventListener("click", () => { root.theme = root.theme === "dark" ? "light" : "dark"; save(); renderAll(); });
  $("btnTopQuickLog").addEventListener("click", () => { resetLogForm(); switchView("log"); });
  $("btnHeroQuickLog").addEventListener("click", () => { resetLogForm(); switchView("log"); });
  $("btnHeroGuided").addEventListener("click", openGuided);
  $("btnLaunchGuidedFromLog").addEventListener("click", openGuided);
  $("cardDashNextSite").addEventListener("click", () => { const n = rotationQueue()[0]; selSiteId = n.id; showFront = n.isFront; switchView("sites"); renderSites(); });
  $("btnDashCsv").addEventListener("click", exportCsv);
  $("btnHistCsv").addEventListener("click", exportCsv);
  $("btnDashPrint").addEventListener("click", doPrint);
  $("btnHistPrint").addEventListener("click", doPrint);

  $("sideProfileSelect").addEventListener("change", (e) => { root.activeProfileId = e.target.value; save(); renderAll(); });
  $("btnClearDemoStartFresh").addEventListener("click", () => {
    const fresh = makeBlankProfile("My Profile");
    root = { ...root, isDemo: false, activeProfileId: fresh.id, profiles: [fresh] };
    save(); renderAll(); toast("Ready for your real data!");
  });

  $("fSite").addEventListener("change", (e) => { $("logSiteTipText").textContent = sById(e.target.value).tip; });
  document.querySelectorAll("#fComfortRow button").forEach((b) => b.addEventListener("click", () => setComfort(Number(b.dataset.r))));
  document.querySelectorAll("#fSkinRow button").forEach((b) => b.addEventListener("click", () => setSkin(b.dataset.skin)));
  $("btnResetLogForm").addEventListener("click", resetLogForm);
  $("mainLogForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const p = P();
    const id = $("editLogId").value;
    const dose = parseFloat($("fDose").value);
    if (!Number.isFinite(dose) || dose <= 0 || dose > 20) return toast("Enter valid dose");
    const [y, m, d] = $("fDate").value.split("-").map(Number);
    const [hh, mm] = $("fTime").value.split(":").map(Number);
    const ts = new Date(y, m - 1, d, hh, mm).getTime();
    const siteId = $("fSite").value;
    const newNeedle = $("fNeedle").checked;
    const cleaned = $("fSwab").checked;
    const note = $("fNote").value.trim();

    if (id) {
      const ex = p.logs.find((x) => x.id === id);
      if (ex) {
        if (ex.ts >= p.cartridgeStartMs) p.cartridgeUsedMg = Math.max(0, p.cartridgeUsedMg - Number(ex.doseMg));
        Object.assign(ex, { ts, doseMg: dose, siteId, comfort: fComfort, skin: fSkin, newNeedle, cleaned, note });
        if (ts >= p.cartridgeStartMs) p.cartridgeUsedMg += dose;
      }
      toast("Injection updated");
    } else {
      p.logs.unshift({ id: "l_" + Date.now(), ts, doseMg: dose, siteId, comfort: fComfort, skin: fSkin, newNeedle, cleaned, note });
      if (ts >= p.cartridgeStartMs) p.cartridgeUsedMg += dose;
      if (newNeedle && p.supplies.needles > 0) p.supplies.needles--;
      if (cleaned && p.supplies.swabs > 0) p.supplies.swabs--;
      haptic();
      toast(`Logged ${dose.toFixed(2)} mg at ${sById(siteId).label}`);
    }
    root.isDemo = false;
    selSiteId = rotationQueue()[0].id;
    resetLogForm();
    save(); renderAll(); switchView("dashboard");
  });

  // Sites
  $("btnMapFront").addEventListener("click", () => { showFront = true; renderSites(); });
  $("btnMapBack").addEventListener("click", () => { showFront = false; renderSites(); });
  $("btnLogFromMap").addEventListener("click", () => { resetLogForm(); $("fSite").value = selSiteId; $("logSiteTipText").textContent = sById(selSiteId).tip; switchView("log"); });

  // History
  $("btnHistList").addEventListener("click", () => { histMode = "list"; renderHistory(); });
  $("btnHistCal").addEventListener("click", () => { histMode = "calendar"; renderHistory(); });
  $("hSearch").addEventListener("input", renderHistory);
  $("hFilterSite").addEventListener("change", renderHistory);
  $("hFilterSkin").addEventListener("change", renderHistory);
  $("btnCalPrev").addEventListener("click", () => { calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } renderHistory(); });
  $("btnCalNext").addEventListener("click", () => { calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } renderHistory(); });

  // Cartridge & Supplies
  $("btnStartNewCart").addEventListener("click", () => {
    const p = P();
    p.cartridgeStartMs = Date.now(); p.cartridgeUsedMg = 0; p.rtAccumulatedMs = 0; p.outOfFridgeSince = null;
    if (p.supplies.cartridges > 0) p.supplies.cartridges--;
    save(); renderAll(); toast("Fresh cartridge started (28d timer reset)");
  });
  $("csSize").addEventListener("change", (e) => { P().cartridgeSizeMg = Number(e.target.value); save(); renderAll(); });
  $("csBatch").addEventListener("change", (e) => { P().batch = e.target.value.trim(); save(); });
  $("csPrintedExp").addEventListener("change", (e) => { P().printedExp = e.target.value; save(); });
  $("btnToggleFridge").addEventListener("click", () => {
    const p = P();
    if (p.outOfFridgeSince) { p.rtAccumulatedMs += Math.max(0, Date.now() - p.outOfFridgeSince); p.outOfFridgeSince = null; toast("Stored back in fridge"); }
    else { p.outOfFridgeSince = Date.now(); toast("Room-temp timer running"); }
    save(); renderAll();
  });
  $("btnAddRtDay").addEventListener("click", () => { P().rtAccumulatedMs = Math.min(MAX_RT_MS, P().rtAccumulatedMs + 86400000); save(); renderAll(); });
  $("btnResetRt").addEventListener("click", () => { P().rtAccumulatedMs = 0; P().outOfFridgeSince = null; save(); renderAll(); });
  document.querySelectorAll("[data-sup]").forEach((b) => b.addEventListener("click", () => {
    const k = b.dataset.sup; P().supplies[k] = Math.max(0, (P().supplies[k] || 0) + Number(b.dataset.d));
    save(); renderAll();
  }));
  $("btnRestock30").addEventListener("click", () => { P().supplies.needles += 30; P().supplies.swabs += 30; save(); renderAll(); toast("+30 needles & swabs added"); });

  // Growth & Clinic
  $("btnAddGrowthModal").addEventListener("click", () => { $("gmDate").value = dk(Date.now()); $("gmHeight").value = ""; $("gmWeight").value = ""; $("growthModal").hidden = false; });
  $("btnCloseGrowth").addEventListener("click", () => $("growthModal").hidden = true);
  $("btnCancelGrowth").addEventListener("click", () => $("growthModal").hidden = true);
  $("growthForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const h = parseFloat($("gmHeight").value); const w = parseFloat($("gmWeight").value);
    P().growth.push({ id: "g_" + Date.now(), date: $("gmDate").value, heightCm: h, weightKg: Number.isFinite(w) ? w : null });
    save(); $("growthModal").hidden = true; renderAll(); toast("Growth entry saved");
  });
  $("clinicDate").addEventListener("change", (e) => { P().clinicDate = e.target.value; save(); renderAll(); });
  $("clinicDoctor").addEventListener("change", (e) => { P().clinicDoctor = e.target.value.trim(); save(); });
  $("clinicNotes").addEventListener("change", (e) => { P().clinicNotes = e.target.value; save(); });
  $("btnAddQuestion").addEventListener("click", () => {
    const t = $("newQuestionInput").value.trim(); if (!t) return;
    P().questions.push({ id: "q_" + Date.now(), text: t, done: false });
    $("newQuestionInput").value = ""; save(); renderGrowth();
  });

  // Travel & Reminders
  $("trStart").addEventListener("change", renderTravel);
  $("trEnd").addEventListener("change", renderTravel);
  $("trBuffer").addEventListener("input", renderTravel);
  $("remTime").addEventListener("change", (e) => {
    P().reminderTime = e.target.value;
    const [hh, mm] = e.target.value.split(":").map(Number);
    if (window.AndroidBridge && AndroidBridge.scheduleReminder) AndroidBridge.scheduleReminder(hh, mm, true);
    save(); updateLiveClocks(); toast(`Reminder set for ${e.target.value}`);
  });
  $("btnToggleNotif").addEventListener("click", async () => {
    if (window.AndroidBridge && AndroidBridge.scheduleReminder) {
      const [hh, mm] = (P().reminderTime || "20:00").split(":").map(Number);
      AndroidBridge.scheduleReminder(hh, mm, true);
      return toast("Native Android daily reminder scheduled!");
    }
    if (!("Notification" in window)) return toast("Notifications unavailable on this browser");
    const perm = await Notification.requestPermission();
    toast(perm === "granted" ? "Browser reminders enabled!" : "Permission blocked");
  });

  // Settings
  $("sDose").addEventListener("change", (e) => { const v = parseFloat(e.target.value); if (v > 0 && v <= 20) { P().dailyDoseMg = v; save(); renderAll(); } });
  $("sUnits").addEventListener("change", (e) => { root.units = e.target.value; save(); renderAll(); });
  $("sInjSpeed").addEventListener("change", (e) => { P().comfortNote.injSpeed = e.target.value; save(); });
  $("sDepth").addEventListener("change", (e) => { P().comfortNote.depth = e.target.value.trim(); save(); });
  $("btnAddProfile").addEventListener("click", () => {
    const n = $("sNewProfile").value.trim(); if (!n) return toast("Enter a name");
    const np = makeBlankProfile(n); root.profiles.push(np); root.activeProfileId = np.id; root.isDemo = false;
    $("sNewProfile").value = ""; save(); renderAll(); toast(`Added ${n}`);
  });
  $("btnExportJson").addEventListener("click", () => { exportFile(JSON.stringify(root, null, 2), "easypod_backup.json", "application/json"); toast("JSON backup saved"); });
  $("inputImportJson").addEventListener("change", (e) => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const parsed = JSON.parse(r.result);
        if (!Array.isArray(parsed.profiles) || !parsed.profiles.length) throw new Error();
        root = parsed; save(); renderAll(); toast("Backup restored!");
      } catch { toast("Invalid backup JSON"); }
    };
    r.readAsText(f);
  });
  $("btnLoadDemo").addEventListener("click", () => { const d = makeDemoProfile(); root = { ...root, isDemo: true, activeProfileId: d.id, profiles: [d] }; save(); renderAll(); toast("Demo data loaded"); });
  $("btnWipeAll").addEventListener("click", () => {
    if (!confirm("Reset all data and start blank?")) return;
    const f = makeBlankProfile("My Profile");
    root = { ...root, isDemo: false, activeProfileId: f.id, profiles: [f] };
    save(); renderAll(); toast("Reset complete");
  });

  // Guided Modal Controls
  $("btnCloseGuided").addEventListener("click", closeGuided);
  $("btnGuidedPrev").addEventListener("click", () => { if (guidedIdx > 0) { guidedIdx--; guidedRunning = false; clearInterval(guidedInterval); renderGuided(); } });
  $("btnGuidedNext").addEventListener("click", () => {
    if (guidedIdx < GUIDED_STEPS.length - 1) { guidedIdx++; guidedRunning = false; clearInterval(guidedInterval); renderGuided(); }
    else { closeGuided(); resetLogForm(); switchView("log"); toast("Prep complete — save your dose!"); }
  });
  $("btnGuidedTimerToggle").addEventListener("click", () => {
    if (guidedRunning) { guidedRunning = false; clearInterval(guidedInterval); $("btnGuidedTimerToggle").textContent = "Resume Timer"; return; }
    guidedRunning = true; $("btnGuidedTimerToggle").textContent = "Pause";
    guidedInterval = setInterval(() => {
      guidedRemaining--;
      $("guidedTimer").textContent = `00:${String(Math.max(0, guidedRemaining)).padStart(2, "0")}`;
      if (guidedRemaining <= 0) { clearInterval(guidedInterval); guidedRunning = false; haptic(); $("btnGuidedTimerToggle").textContent = "Done ✓"; }
    }, 1000);
  });

  // PWA & SW
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredPrompt = e; $("btnInstallPwa").hidden = false; });
  $("btnInstallPwa").addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; $("btnInstallPwa").hidden = true;
  });

  // Live 1s loop
  setInterval(updateLiveClocks, 1000);

  selSiteId = rotationQueue()[0].id;
  renderAll();
})();
