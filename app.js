(() => {
  const STORE_KEY = "easypod_companion_pwa_v2";
  const SITES = [
    { id: "left_abdomen", label: "Left Abdomen", short: "L. Abd", isFront: true, x: 155, y: 142, tip: "Stay 2–3 cm away from the navel and shift spots each dose." },
    { id: "right_abdomen", label: "Right Abdomen", short: "R. Abd", isFront: true, x: 105, y: 142, tip: "Stay 2–3 cm away from the navel and shift spots each dose." },
    { id: "left_thigh", label: "Left Thigh", short: "L. Thigh", isFront: true, x: 154, y: 212, tip: "Middle outer third of front thigh, away from knee & hip." },
    { id: "right_thigh", label: "Right Thigh", short: "R. Thigh", isFront: true, x: 106, y: 212, tip: "Middle outer third of front thigh, away from knee & hip." },
    { id: "left_arm", label: "Left Upper Arm", short: "L. Arm", isFront: true, x: 193, y: 102, tip: "Outer fleshy area of upper arm (caregiver can assist)." },
    { id: "right_arm", label: "Right Upper Arm", short: "R. Arm", isFront: true, x: 67, y: 102, tip: "Outer fleshy area of upper arm (caregiver can assist)." },
    { id: "left_buttock", label: "Left Buttock", short: "L. Butt", isFront: false, x: 106, y: 165, tip: "Upper outer quadrant of the buttock." },
    { id: "right_buttock", label: "Right Buttock", short: "R. Butt", isFront: false, x: 154, y: 165, tip: "Upper outer quadrant of the buttock." }
  ];
  const DOW = ["S", "M", "T", "W", "T", "F", "S"];

  function createProfile(name) {
    return {
      id: "p_" + Math.random().toString(36).slice(2, 9),
      name,
      dailyDoseMg: 0.5,
      scheduleDays: [0, 1, 2, 3, 4, 5, 6],
      cartridgeSizeMg: 12,
      cartridgeStartMs: Date.now(),
      cartridgeUsedMg: 0,
      roomTempDays: 0,
      supplies: { needles: 28, swabs: 30, cartridges: 2 },
      comfort: { injSpeed: "Medium", needleSpeed: "Medium", depthNote: "6 mm" },
      logs: [],
      growth: []
    };
  }

  function defaultRoot() {
    const p = createProfile("Default");
    return { theme: "light", activeProfileId: p.id, profiles: [p] };
  }

  function loadRoot() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return defaultRoot();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.profiles) || parsed.profiles.length === 0) return defaultRoot();
      return parsed;
    } catch { return defaultRoot(); }
  }

  let root = loadRoot();
  let currentTab = "today";
  let showFront = true;
  let selectedSiteId = "left_abdomen";
  let histMode = "list";
  let calYear = new Date().getFullYear();
  let calMonth = new Date().getMonth();
  let modalRating = 5;
  let toastTimer = null;
  let deferredInstallPrompt = null;

  const $ = (id) => document.getElementById(id);
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(root)); } catch {} };
  const P = () => root.profiles.find((x) => x.id === root.activeProfileId) || root.profiles[0];
  const siteById = (id) => SITES.find((s) => s.id === id) || SITES[0];
  const dayKey = (ts) => {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const sortedLogs = () => [...P().logs].sort((a, b) => b.ts - a.ts);
  const daysSet = () => new Set(P().logs.map((l) => dayKey(l.ts)));
  const isLoggedToday = () => daysSet().has(dayKey(Date.now()));

  function getStreak() {
    const s = daysSet();
    if (!s.size) return 0;
    const c = new Date();
    if (!s.has(dayKey(c.getTime()))) {
      c.setDate(c.getDate() - 1);
      if (!s.has(dayKey(c.getTime()))) return 0;
    }
    let n = 0;
    while (s.has(dayKey(c.getTime()))) { n++; c.setDate(c.getDate() - 1); }
    return n;
  }

  function getLastNDaysRate(n) {
    const s = daysSet();
    const sched = P().scheduleDays || [0,1,2,3,4,5,6];
    let due = 0, done = 0;
    const c = new Date();
    for (let i = 0; i < n; i++) {
      if (sched.includes(c.getDay())) {
        due++;
        if (s.has(dayKey(c.getTime()))) done++;
      }
      c.setDate(c.getDate() - 1);
    }
    return due ? Math.round((done / due) * 100) : 0;
  }

  function getLastUsedTs(siteId) {
    const hit = sortedLogs().find((l) => l.siteId === siteId);
    return hit ? hit.ts : -1;
  }
  const getDaysSince = (ts) => ts < 0 ? -1 : Math.floor(Math.max(0, Date.now() - ts) / 86400000);
  const formatAgo = (d) => d < 0 ? "Never" : (d === 0 ? "Today" : (d === 1 ? "Yesterday" : `${d}d ago`));
  const siteStats = (siteId) => {
    const items = P().logs.filter((l) => l.siteId === siteId);
    const rated = items.filter((l) => l.comfort >= 1);
    const avg = rated.length ? (rated.reduce((a, b) => a + b.comfort, 0) / rated.length).toFixed(1) : null;
    return { count: items.length, avg };
  };
  function suggestedSite() {
    let best = SITES[0], oldest = Infinity;
    for (const s of SITES) {
      const ts = getLastUsedTs(s.id);
      if (ts < 0) return s;
      if (ts < oldest) { oldest = ts; best = s; }
    }
    return best;
  }
  function avgComfortAll() {
    const rated = P().logs.filter((l) => l.comfort >= 1);
    return rated.length ? (rated.reduce((a, b) => a + b.comfort, 0) / rated.length).toFixed(1) + "/5" : "—";
  }

  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  function applyTheme() {
    document.documentElement.dataset.theme = root.theme === "dark" ? "dark" : "light";
  }

  function renderAll() {
    applyTheme();
    const prof = P();
    const streak = getStreak();
    const doneToday = isLoggedToday();
    const next = suggestedSite();
    const remMg = Math.max(0, prof.cartridgeSizeMg - prof.cartridgeUsedMg);
    const pct = prof.cartridgeSizeMg > 0 ? Math.min(100, Math.round((remMg / prof.cartridgeSizeMg) * 100)) : 0;
    const dosesLeft = prof.dailyDoseMg > 0 ? Math.floor((remMg + 1e-6) / prof.dailyDoseMg) : 0;
    const daysLeft = Math.max(0, 28 - Math.floor(Math.max(0, Date.now() - prof.cartridgeStartMs) / 86400000));
    const dateStr = new Date().toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
    const nextAvg = siteStats(next.id).avg;

    // Profile selector
    const ps = $("profileSelect");
    ps.innerHTML = root.profiles.map((x) => `<option value="${x.id}">${x.name}</option>`).join("");
    ps.value = prof.id;
    $("appProfileChip").textContent = prof.name;
    $("appStreakBadge").textContent = `${streak}d streak`;

    // Phone mockup sync
    $("mockProfileName").textContent = prof.name === "Default" ? "Easypod Companion" : prof.name;
    $("mockDateLabel").textContent = dateStr;
    $("mockStreakPill").textContent = `${streak}d streak`;
    $("mockDoseVal").textContent = prof.dailyDoseMg.toFixed(2);
    $("mockStatusBadge").textContent = doneToday ? "LOGGED" : "DUE";
    $("mockStatusBadge").className = `mock-badge${doneToday ? " done" : ""}`;
    $("mockSiteVal").textContent = next.label;
    $("mockComfortVal").textContent = nextAvg ? `Comfort avg: ${nextAvg}/5` : "Comfort avg: —";
    $("mockCartChip").textContent = `${prof.cartridgeSizeMg} mg`;
    $("mockCartRem").textContent = `${remMg.toFixed(2)} mg left`;
    $("mockCartBar").style.width = `${pct}%`;
    $("mockCartDays").textContent = `${daysLeft}d left · Room temp ${prof.roomTempDays}/7d`;

    // Smart alerts
    const alerts = [];
    if (daysLeft <= 3) alerts.push(`Cartridge expires in ${daysLeft} day(s) (28-day limit).`);
    if (prof.roomTempDays >= 6) alerts.push(`Room-temp exposure is ${prof.roomTempDays}/7 days max.`);
    if (remMg < prof.dailyDoseMg) alerts.push("Low cartridge volume — prepare a fresh cartridge.");
    if (prof.supplies.needles < 7) alerts.push(`Low sterile needles (${prof.supplies.needles} left).`);
    const strip = $("todayAlerts");
    if (alerts.length) {
      strip.hidden = false;
      strip.textContent = "Heads up: " + alerts.join(" • ");
    } else strip.hidden = true;

    // Today hero
    const isSchedToday = prof.scheduleDays.includes(new Date().getDay());
    $("todayDateText").textContent = dateStr.toUpperCase();
    $("todayDoseText").textContent = prof.dailyDoseMg.toFixed(2);
    const tb = $("todayStatusBadge");
    if (doneToday) {
      tb.textContent = "LOGGED TODAY"; tb.className = "status-badge green";
      $("todaySubText").textContent = "Recorded! Great job staying consistent.";
      $("btnOpenLogModal").textContent = "+ Log Extra Dose";
    } else if (!isSchedToday) {
      tb.textContent = "REST DAY"; tb.className = "status-badge green";
      $("todaySubText").textContent = "No injection scheduled today.";
      $("btnOpenLogModal").textContent = "+ Log Injection";
    } else {
      tb.textContent = "DUE TODAY"; tb.className = "status-badge amber";
      $("todaySubText").textContent = "Configured dose · Log after using your Easypod™";
      $("btnOpenLogModal").textContent = "+ Log Injection";
    }
    $("todayScheduleChip").innerHTML = DOW.map((d, i) => `<span class="${prof.scheduleDays.includes(i) ? "" : "off"}">${d}</span>`).join("");

    // Next site & cartridge
    $("suggestedSiteName").textContent = next.label;
    const sd = getDaysSince(getLastUsedTs(next.id));
    $("suggestedSiteMeta").textContent = sd < 0 ? "Never used yet · Open map" : `Last used ${formatAgo(sd)} · Open map`;
    $("cartTypePill").textContent = `${prof.cartridgeSizeMg} mg`;
    $("cartRemText").textContent = `${remMg.toFixed(2)} mg left`;
    $("cartDosesLeft").textContent = `~${dosesLeft} doses`;
    $("cartProgressBar").style.width = `${pct}%`;
    $("cartShelfText").textContent = `${daysLeft}d left in-use · Room temp: ${prof.roomTempDays}/7d`;

    // 7-day strip
    const ds = daysSet();
    const row = $("sevenDaysRow");
    row.innerHTML = "";
    let wk = 0;
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const hit = ds.has(dayKey(d.getTime()));
      const isT = i === 0;
      if (hit) wk++;
      const col = document.createElement("div");
      col.className = "day-col";
      col.innerHTML = `<div class="day-circle ${hit ? "done" : (isT ? "today" : "empty")}">${hit ? "✓" : d.getDate()}</div><div class="day-label${isT ? " today" : ""}">${DOW[d.getDay()]}</div>`;
      row.appendChild(col);
    }
    $("weekAdherenceText").textContent = `${wk} / 7 logged`;

    // Mini supplies
    const nEl = $("miniNeedles"); nEl.textContent = prof.supplies.needles; nEl.className = `mini-num${prof.supplies.needles < 7 ? " low" : ""}`;
    $("miniSwabs").textContent = prof.supplies.swabs;
    $("miniCartridges").textContent = prof.supplies.cartridges;

    // Recent list
    const recList = $("todayRecentList");
    const rec = sortedLogs().slice(0, 3);
    recList.innerHTML = rec.length ? "" : `<div class="empty-state">No entries yet — click <strong>+ Log Injection</strong> or load sample data in Settings.</div>`;
    rec.forEach((l) => {
      const div = document.createElement("div");
      div.className = "log-item compact";
      const dt = new Date(l.ts).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
      div.innerHTML = `<div class="log-check">✓</div><div class="log-main"><div class="log-site">${siteById(l.siteId).label}</div><div class="log-time">${dt}${l.comfort ? ` · Comfort ${l.comfort}/5` : ""}</div></div><div class="log-dose">${Number(l.doseMg).toFixed(2)} mg</div>`;
      recList.appendChild(div);
    });

    renderSites(next);
    renderHistory(streak);
    renderGrowthAndSupplies();
    renderSettings();
  }

  function renderSites(next) {
    $("btnViewFront").classList.toggle("active", showFront);
    $("btnViewBack").classList.toggle("active", !showFront);
    const svg = $("bodyMapSvg");
    const path = `M 118 60 L 118 68 Q 82 70 70 84 L 52 162 Q 52 174 62 174 Q 70 172 74 158 L 88 106 L 93 144 Q 85 168 89 194 L 95 282 Q 96 296 108 296 Q 118 296 119 282 L 124 184 Q 130 178 136 184 L 141 282 Q 142 296 152 296 Q 164 296 165 282 L 171 194 Q 175 168 167 144 L 172 106 L 186 158 Q 190 172 198 174 Q 208 174 208 162 L 190 84 Q 178 70 142 68 L 142 60 Z`;
    let inner = `
      <text x="16" y="146" fill="#829ab1" font-size="11" font-weight="700">${showFront ? "R" : "L"}</text>
      <text x="244" y="146" fill="#829ab1" font-size="11" font-weight="700" text-anchor="end">${showFront ? "L" : "R"}</text>
      <circle cx="130" cy="39" r="22" fill="#ebf2f5" stroke="#c2d3dc" stroke-width="2" />
      <path d="${path}" fill="#ebf2f5" stroke="#c2d3dc" stroke-width="2" />
      ${showFront ? `<line x1="106" y1="81" x2="154" y2="81" stroke="#9fb3c8" stroke-width="1.5"/><circle cx="130" cy="142" r="4" fill="none" stroke="#9fb3c8" stroke-width="1.5"/>` : `<line x1="130" y1="76" x2="130" y2="150" stroke="#9fb3c8" stroke-width="1.5"/><path d="M 94 166 Q 130 192 166 166" fill="none" stroke="#9fb3c8" stroke-width="1.5"/>`}
    `;
    for (const s of SITES.filter((x) => x.isFront === showFront)) {
      const days = getDaysSince(getLastUsedTs(s.id));
      const isRec = s.id === next.id, isSel = s.id === selectedSiteId;
      const fill = isRec ? "#0a6c74" : (days >= 0 && days < 3 ? "#d97706" : "#18865a");
      const r = isSel ? 15 : 12.5;
      inner += `<g class="site-pin" data-site="${s.id}">
        ${(isSel || isRec) ? `<circle cx="${s.x}" cy="${s.y}" r="${r + 4.5}" fill="none" stroke="${isSel ? "#102a43" : "#6cc5cc"}" stroke-width="${isSel ? 3 : 2.5}"/>` : ""}
        <circle cx="${s.x}" cy="${s.y}" r="${r}" fill="${fill}" stroke="#fff" stroke-width="2"/>
        <text x="${s.x}" y="${s.y + 3.5}" fill="#fff" font-size="9.5" font-weight="700" text-anchor="middle">${isRec ? "★" : (days < 0 ? "–" : `${days}d`)}</text>
        <text x="${s.x}" y="${s.y + r + 13}" fill="${isSel ? "#14919b" : "#627d98"}" font-size="9.5" font-weight="700" text-anchor="middle">${s.short}</text>
      </g>`;
    }
    svg.innerHTML = inner;
    svg.querySelectorAll(".site-pin").forEach((g) => g.addEventListener("click", () => { selectedSiteId = g.dataset.site; renderSites(next); }));

    const sel = siteById(selectedSiteId);
    const sd = getDaysSince(getLastUsedTs(sel.id));
    const st = siteStats(sel.id);
    $("selectedSiteTitle").textContent = sel.label;
    $("selectedSiteStats").textContent = `Last used: ${formatAgo(sd)} · Used ${st.count}×${st.avg ? ` · Avg comfort ${st.avg}/5` : ""}`;
    $("selectedSiteTip").textContent = `Tip: ${sel.tip}`;
    const b = $("selectedSiteBadge");
    if (sel.id === next.id) { b.textContent = "RECOMMENDED"; b.className = "pill-teal"; }
    else if (sd >= 0 && sd < 3) { b.textContent = "RECENT"; b.className = "pill-amber"; }
    else { b.textContent = "READY"; b.className = "pill-green"; }

    const maxCnt = Math.max(1, ...SITES.map((s) => siteStats(s.id).count));
    const list = $("sitesOverviewList");
    list.innerHTML = "";
    SITES.forEach((s) => {
      const d = getDaysSince(getLastUsedTs(s.id));
      const { count, avg } = siteStats(s.id);
      const isRec = s.id === next.id;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `site-row${s.id === selectedSiteId ? " selected" : ""}`;
      btn.innerHTML = `
        <div class="site-row-top">
          <span class="site-row-name">${s.label}${s.isFront ? "" : " (Back)"}</span>
          <span class="${isRec ? "pill-teal" : (d >= 0 && d < 3 ? "pill-amber" : "pill-green")}">${isRec ? "Next" : (d >= 0 && d < 3 ? "Rest" : "Ready")}</span>
        </div>
        <div class="site-row-meta">${count}× · Last: ${formatAgo(d)}${avg ? ` · Comfort ${avg}/5` : ""}</div>
        <div class="mini-bar"><span style="width:${Math.round((count / maxCnt) * 100)}%"></span></div>
      `;
      btn.addEventListener("click", () => { selectedSiteId = s.id; showFront = s.isFront; renderSites(next); });
      list.appendChild(btn);
    });
  }

  function renderHistory(streak) {
    const logs = sortedLogs();
    $("histTotal").textContent = String(logs.length);
    $("histRate30").textContent = `${getLastNDaysRate(30)}%`;
    $("histStreak").textContent = `${streak}d`;
    $("histComfort").textContent = avgComfortAll();

    $("btnHistListMode").classList.toggle("active", histMode === "list");
    $("btnHistCalMode").classList.toggle("active", histMode === "calendar");
    $("historyListWrap").hidden = histMode !== "list";
    $("historyCalendarWrap").hidden = histMode !== "calendar";

    const q = ($("histSearch").value || "").trim().toLowerCase();
    const filtered = logs.filter((l) => {
      if (!q) return true;
      return siteById(l.siteId).label.toLowerCase().includes(q) || (l.note || "").toLowerCase().includes(q);
    });
    const list = $("historyList");
    list.innerHTML = "";
    if (!filtered.length) {
      list.innerHTML = `<div class="empty-state">${logs.length ? "No logs match your search." : "No injections logged yet."}</div>`;
    } else {
      filtered.forEach((l) => {
        const dt = new Date(l.ts).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
        const el = document.createElement("div");
        el.className = "log-item";
        el.innerHTML = `
          <div class="log-check">✓</div>
          <div class="log-main">
            <div class="log-site">${siteById(l.siteId).label}</div>
            <div class="log-time">${dt}${l.newNeedle ? " · New needle" : ""}${l.comfort ? ` · Comfort ${l.comfort}/5` : ""}</div>
            ${l.note ? `<div class="log-note"></div>` : ""}
          </div>
          <div class="log-right">
            <span class="log-dose">${Number(l.doseMg).toFixed(2)} mg</span>
            <button type="button" class="mini-action" data-edit="${l.id}">Edit</button>
            <button type="button" class="mini-action del" data-del="${l.id}">Delete</button>
          </div>`;
        if (l.note) el.querySelector(".log-note").textContent = l.note;
        el.querySelector("[data-edit]").addEventListener("click", () => openLogModal(l.siteId, l));
        el.querySelector("[data-del]").addEventListener("click", () => {
          P().logs = P().logs.filter((x) => x.id !== l.id);
          if (l.ts >= P().cartridgeStartMs) P().cartridgeUsedMg = Math.max(0, P().cartridgeUsedMg - Number(l.doseMg));
          save(); renderAll(); toast("Entry deleted");
        });
        list.appendChild(el);
      });
    }

    // Calendar grid
    const monthDate = new Date(calYear, calMonth, 1);
    $("calMonthTitle").textContent = monthDate.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    const grid = $("calGrid");
    grid.innerHTML = "";
    const firstDow = monthDate.getDay();
    const totalDays = new Date(calYear, calMonth + 1, 0).getDate();
    const byDay = {};
    logs.forEach((l) => { const k = dayKey(l.ts); byDay[k] = (byDay[k] || 0) + 1; });
    const todayK = dayKey(Date.now());
    for (let i = 0; i < firstDow; i++) grid.innerHTML += `<div class="cal-day empty"></div>`;
    for (let d = 1; d <= totalDays; d++) {
      const k = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `cal-day${byDay[k] ? " done" : ""}${k === todayK ? " today" : ""}`;
      btn.innerHTML = `<span>${d}</span>${byDay[k] ? `<small>✓${byDay[k] > 1 ? byDay[k] : ""}</small>` : ""}`;
      btn.addEventListener("click", () => openLogModal(suggestedSite().id, null, k));
      grid.appendChild(btn);
    }
  }

  function renderGrowthAndSupplies() {
    const prof = P();
    $("supNeedles").textContent = prof.supplies.needles;
    $("supSwabs").textContent = prof.supplies.swabs;
    $("supCartridges").textContent = prof.supplies.cartridges;
    $("selInjSpeed").value = prof.comfort.injSpeed || "Medium";
    $("selNeedleSpeed").value = prof.comfort.needleSpeed || "Medium";
    $("inputDepthNote").value = prof.comfort.depthNote || "";

    const g = [...prof.growth].sort((a, b) => a.date.localeCompare(b.date));
    const latest = g[g.length - 1], prev = g[g.length - 2];
    $("growthLatestHeight").textContent = latest ? `${latest.heightCm.toFixed(1)} cm` : "—";
    $("growthLatestWeight").textContent = latest && latest.weightKg ? `${latest.weightKg.toFixed(1)} kg` : "—";
    $("growthHeightDelta").textContent = latest && prev ? `${(latest.heightCm - prev.heightCm >= 0 ? "+" : "")}${(latest.heightCm - prev.heightCm).toFixed(1)} cm since prev` : "Latest height";
    $("growthWeightDelta").textContent = latest && prev && latest.weightKg && prev.weightKg ? `${(latest.weightKg - prev.weightKg >= 0 ? "+" : "")}${(latest.weightKg - prev.weightKg).toFixed(1)} kg since prev` : "Latest weight";

    // Draw SVG chart
    const svg = $("growthChartSvg");
    if (g.length === 0) {
      svg.innerHTML = `<text x="210" y="92" fill="#829ab1" font-size="13" text-anchor="middle">Add height entries to plot growth curve</text>`;
    } else {
      const padL = 42, padR = 16, padT = 18, padB = 26, w = 420 - padL - padR, h = 175 - padT - padB;
      const ys = g.map((x) => x.heightCm);
      const minY = Math.floor(Math.min(...ys) - 1), maxY = Math.ceil(Math.max(...ys) + 1);
      const spanY = Math.max(1, maxY - minY);
      const pts = g.map((x, idx) => ({
        x: padL + (g.length === 1 ? w / 2 : (idx / (g.length - 1)) * w),
        y: padT + h - ((x.heightCm - minY) / spanY) * h,
        d: x
      }));
      const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
      svg.innerHTML = `
        <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + h}" stroke="#cbd5e1" stroke-width="1"/>
        <line x1="${padL}" y1="${padT + h}" x2="${padL + w}" y2="${padT + h}" stroke="#cbd5e1" stroke-width="1"/>
        <text x="${padL - 6}" y="${padT + 4}" fill="#829ab1" font-size="10" text-anchor="end">${maxY}</text>
        <text x="${padL - 6}" y="${padT + h}" fill="#829ab1" font-size="10" text-anchor="end">${minY}</text>
        ${pts.length > 1 ? `<path d="${line}" fill="none" stroke="#0a6c74" stroke-width="2.5" stroke-linejoin="round"/>` : ""}
        ${pts.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#14919b" stroke="#fff" stroke-width="1.5"/><text x="${p.x}" y="${padT + h + 15}" fill="#829ab1" font-size="9.5" text-anchor="middle">${p.d.date.slice(5)}</text>`).join("")}
      `;
    }

    const gl = $("growthList");
    gl.innerHTML = "";
    [...g].reverse().slice(0, 4).forEach((entry) => {
      const row = document.createElement("div");
      row.className = "log-item compact";
      row.innerHTML = `<div class="log-main"><div class="log-site">${entry.heightCm.toFixed(1)} cm${entry.weightKg ? ` · ${entry.weightKg.toFixed(1)} kg` : ""}</div><div class="log-time">${entry.date}</div></div><button type="button" class="mini-action del">Delete</button>`;
      row.querySelector("button").addEventListener("click", () => {
        prof.growth = prof.growth.filter((x) => x.id !== entry.id);
        save(); renderGrowthAndSupplies();
      });
      gl.appendChild(row);
    });
  }

  function renderSettings() {
    const prof = P();
    $("inputDailyDose").value = prof.dailyDoseMg.toFixed(2);
    $("selectCartSize").value = String(prof.cartridgeSizeMg);
    $("roomTempVal").textContent = `${prof.roomTempDays}/7`;
    const dowWrap = $("scheduleDowPills");
    dowWrap.innerHTML = "";
    DOW.forEach((lbl, idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `dow-btn${prof.scheduleDays.includes(idx) ? " active" : ""}`;
      b.textContent = lbl;
      b.addEventListener("click", () => {
        if (prof.scheduleDays.includes(idx)) {
          if (prof.scheduleDays.length > 1) prof.scheduleDays = prof.scheduleDays.filter((x) => x !== idx);
        } else prof.scheduleDays.push(idx);
        save(); renderAll();
      });
      dowWrap.appendChild(b);
    });
  }

  function switchTab(tab) {
    currentTab = tab;
    document.querySelectorAll(".app-tab, .mb-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    document.querySelectorAll(".app-panel").forEach((p) => p.classList.toggle("active", p.id === `panel-${tab}`));
    const meta = {
      today: ["Easypod Companion", "Daily injection tracker"],
      sites: ["Injection Sites", "Interactive rotation map & balance"],
      history: ["History & Calendar", "Search, edit, export & print"],
      growth: ["Growth & Supplies", "Height/weight chart & inventory"],
      settings: ["Settings & Profiles", "Dose, schedule & backup"]
    };
    $("appHeaderTitle").textContent = meta[tab][0];
    $("appHeaderSub").textContent = meta[tab][1];
  }

  function setModalRating(r) {
    modalRating = r;
    document.querySelectorAll("#modalRatingRow button").forEach((b) => b.classList.toggle("active", Number(b.dataset.rate) === r));
  }

  function openLogModal(defaultSiteId, editingLog = null, presetDateStr = null) {
    const sel = $("modalSiteSelect");
    sel.innerHTML = SITES.map((s) => `<option value="${s.id}">${s.label}</option>`).join("");
    const d = editingLog ? new Date(editingLog.ts) : new Date();
    const dateVal = presetDateStr || dayKey(d.getTime());
    const timeVal = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

    $("logModalTitle").textContent = editingLog ? "Edit Injection Log" : "Log Injection";
    $("btnSaveLog").textContent = editingLog ? "Update Log" : "Save Log";
    $("modalLogId").value = editingLog ? editingLog.id : "";
    $("modalDateInput").value = dateVal;
    $("modalTimeInput").value = timeVal;
    sel.value = editingLog ? editingLog.siteId : (defaultSiteId || suggestedSite().id);
    $("modalDoseInput").value = (editingLog ? Number(editingLog.doseMg) : P().dailyDoseMg).toFixed(2);
    $("modalNeedleCheck").checked = editingLog ? editingLog.newNeedle : true;
    $("modalNoteInput").value = editingLog ? (editingLog.note || "") : "";
    setModalRating(editingLog && editingLog.comfort ? editingLog.comfort : 5);
    $("logModal").hidden = false;
  }

  function closeModal(id) { $(id).hidden = true; }

  // Event bindings
  document.querySelectorAll(".app-tab, .mb-btn").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
  document.querySelectorAll("#modalRatingRow button").forEach((b) => b.addEventListener("click", () => setModalRating(Number(b.dataset.rate))));
  document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => closeModal(b.dataset.close)));
  document.querySelectorAll(".modal-backdrop").forEach((m) => m.addEventListener("click", (e) => { if (e.target === m) m.hidden = true; }));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") ["logModal", "checklistModal", "growthModal"].forEach(closeModal); });

  $("btnThemeToggle").addEventListener("click", () => { root.theme = root.theme === "dark" ? "light" : "dark"; save(); applyTheme(); });
  $("btnToggleFullscreen").addEventListener("click", () => {
    const fs = $("appShell").classList.toggle("fullscreen");
    $("btnToggleFullscreen").textContent = fs ? "Exit Fullscreen" : "Expand";
  });

  $("profileSelect").addEventListener("change", (e) => { root.activeProfileId = e.target.value; save(); renderAll(); });
  $("btnAddProfile").addEventListener("click", () => {
    const name = $("newProfileName").value.trim();
    if (!name) return toast("Enter a profile name");
    const np = createProfile(name);
    root.profiles.push(np);
    root.activeProfileId = np.id;
    $("newProfileName").value = "";
    save(); renderAll(); toast(`Profile "${name}" created`);
  });
  $("btnDeleteProfile").addEventListener("click", () => {
    if (root.profiles.length <= 1) return toast("Keep at least one profile");
    if (!confirm(`Delete profile "${P().name}" and all its data?`)) return;
    root.profiles = root.profiles.filter((x) => x.id !== root.activeProfileId);
    root.activeProfileId = root.profiles[0].id;
    save(); renderAll(); toast("Profile deleted");
  });

  $("btnOpenLogModal").addEventListener("click", () => openLogModal());
  $("btnLogSelectedSite").addEventListener("click", () => openLogModal(selectedSiteId));
  $("btnJumpToNextSite").addEventListener("click", () => { const n = suggestedSite(); selectedSiteId = n.id; showFront = n.isFront; switchTab("sites"); renderAll(); });
  $("btnGoSupplies").addEventListener("click", () => switchTab("growth"));
  $("btnGoHistory").addEventListener("click", () => switchTab("history"));
  $("btnViewFront").addEventListener("click", () => { showFront = true; if (!siteById(selectedSiteId).isFront) selectedSiteId = "left_abdomen"; renderSites(suggestedSite()); });
  $("btnViewBack").addEventListener("click", () => { showFront = false; if (siteById(selectedSiteId).isFront) selectedSiteId = "left_buttock"; renderSites(suggestedSite()); });

  $("btnOpenChecklistModal").addEventListener("click", () => {
    document.querySelectorAll(".chk-step").forEach((c) => c.checked = false);
    $("checklistProgress").textContent = "0 of 5 steps checked";
    $("checklistProgress").className = "pill-teal";
    $("checklistModal").hidden = false;
  });
  document.querySelectorAll(".chk-step").forEach((c) => c.addEventListener("change", () => {
    const done = document.querySelectorAll(".chk-step:checked").length;
    $("checklistProgress").textContent = `${done} of 5 steps checked`;
    $("checklistProgress").className = done === 5 ? "pill-green" : "pill-teal";
  }));
  $("btnChecklistProceed").addEventListener("click", () => { closeModal("checklistModal"); openLogModal(); });

  $("logForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const prof = P();
    const id = $("modalLogId").value;
    const dose = parseFloat($("modalDoseInput").value);
    if (!Number.isFinite(dose) || dose <= 0 || dose > 20) return toast("Enter valid dose (0.01–20 mg)");
    const [y, m, d] = $("modalDateInput").value.split("-").map(Number);
    const [hh, mm] = $("modalTimeInput").value.split(":").map(Number);
    const ts = new Date(y, m - 1, d, hh, mm).getTime();
    const siteId = $("modalSiteSelect").value;
    const newNeedle = $("modalNeedleCheck").checked;
    const note = $("modalNoteInput").value.trim();

    if (id) {
      const existing = prof.logs.find((x) => x.id === id);
      if (existing) {
        if (existing.ts >= prof.cartridgeStartMs) prof.cartridgeUsedMg = Math.max(0, prof.cartridgeUsedMg - existing.doseMg);
        Object.assign(existing, { ts, doseMg: dose, siteId, newNeedle, note, comfort: modalRating });
        if (ts >= prof.cartridgeStartMs) prof.cartridgeUsedMg += dose;
        toast("Injection updated");
      }
    } else {
      prof.logs.unshift({ id: "l_" + Date.now() + Math.random().toString(36).slice(2, 5), ts, doseMg: dose, siteId, newNeedle, note, comfort: modalRating });
      if (ts >= prof.cartridgeStartMs) prof.cartridgeUsedMg += dose;
      if (newNeedle && prof.supplies.needles > 0) prof.supplies.needles--;
      if (prof.supplies.swabs > 0) prof.supplies.swabs--;
      toast(`Logged ${dose.toFixed(2)} mg · ${siteById(siteId).label}`);
    }
    selectedSiteId = suggestedSite().id;
    save(); closeModal("logModal"); renderAll();
  });

  $("btnHistListMode").addEventListener("click", () => { histMode = "list"; renderHistory(getStreak()); });
  $("btnHistCalMode").addEventListener("click", () => { histMode = "calendar"; renderHistory(getStreak()); });
  $("histSearch").addEventListener("input", () => renderHistory(getStreak()));
  $("btnCalPrev").addEventListener("click", () => { calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } renderHistory(getStreak()); });
  $("btnCalNext").addEventListener("click", () => { calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } renderHistory(getStreak()); });
  $("btnPrintReport").addEventListener("click", () => { switchTab("history"); histMode = "list"; renderHistory(getStreak()); window.print(); });

  $("btnExportCsv").addEventListener("click", () => {
    const logs = sortedLogs();
    if (!logs.length) return toast("No logs to export");
    const rows = ["Date,Time,Dose (mg),Site,Comfort (1-5),New Needle,Notes"];
    logs.forEach((l) => {
      const d = new Date(l.ts);
      rows.push(`${dayKey(l.ts)},${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")},${Number(l.doseMg).toFixed(2)},"${siteById(l.siteId).label}",${l.comfort || ""},${l.newNeedle ? "Yes" : "No"},"${(l.note || "").replace(/"/g, '""')}"`);
    });
    downloadBlob(new Blob([rows.join("\n") + "\n"], { type: "text/csv" }), `${P().name.toLowerCase().replace(/\W+/g, "_")}_easypod_log.csv`);
    toast("CSV exported");
  });

  $("btnOpenGrowthModal").addEventListener("click", () => {
    $("growthDateInput").value = dayKey(Date.now());
    $("growthHeightInput").value = "";
    $("growthWeightInput").value = "";
    $("growthModal").hidden = false;
  });
  $("growthForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const h = parseFloat($("growthHeightInput").value);
    const w = parseFloat($("growthWeightInput").value);
    if (!Number.isFinite(h) || h < 30) return toast("Enter valid height");
    P().growth.push({ id: "g_" + Date.now(), date: $("growthDateInput").value, heightCm: h, weightKg: Number.isFinite(w) ? w : null });
    save(); closeModal("growthModal"); renderGrowthAndSupplies(); toast("Growth entry saved");
  });

  document.querySelectorAll("[data-supply]").forEach((b) => b.addEventListener("click", () => {
    const key = b.dataset.supply, delta = Number(b.dataset.delta);
    P().supplies[key] = Math.max(0, (P().supplies[key] || 0) + delta);
    save(); renderAll();
  }));
  $("btnRestockBox").addEventListener("click", () => {
    P().supplies.needles += 30; P().supplies.swabs += 30;
    save(); renderAll(); toast("Restocked +30 needles & +30 swabs");
  });

  $("selInjSpeed").addEventListener("change", (e) => { P().comfort.injSpeed = e.target.value; save(); });
  $("selNeedleSpeed").addEventListener("change", (e) => { P().comfort.needleSpeed = e.target.value; save(); });
  $("inputDepthNote").addEventListener("change", (e) => { P().comfort.depthNote = e.target.value.trim(); save(); });

  $("inputDailyDose").addEventListener("change", (e) => {
    const v = parseFloat(e.target.value);
    if (v > 0 && v <= 20) { P().dailyDoseMg = v; save(); renderAll(); toast(`Dose updated to ${v.toFixed(2)} mg`); }
  });
  $("selectCartSize").addEventListener("change", (e) => { P().cartridgeSizeMg = Number(e.target.value); save(); renderAll(); });
  $("btnTempMinus").addEventListener("click", () => { P().roomTempDays = Math.max(0, P().roomTempDays - 1); save(); renderAll(); });
  $("btnTempPlus").addEventListener("click", () => { P().roomTempDays = Math.min(7, P().roomTempDays + 1); save(); renderAll(); });

  function resetCart() {
    P().cartridgeStartMs = Date.now(); P().cartridgeUsedMg = 0; P().roomTempDays = 0;
    save(); renderAll(); toast("Started fresh cartridge (28d timer reset)");
  }
  $("btnQuickReplaceCart").addEventListener("click", () => confirm("Start a new cartridge today?") && resetCart());
  $("btnSettingsResetCart").addEventListener("click", () => confirm("Start a new cartridge today?") && resetCart());

  $("btnEnableReminder").addEventListener("click", async () => {
    if (!("Notification" in window)) return toast("Notifications not supported in this browser");
    const perm = await Notification.requestPermission();
    $("reminderStatusDesc").textContent = perm === "granted" ? "Browser notifications enabled" : "Notifications blocked in browser";
    if (perm === "granted") {
      new Notification("Easypod Companion", { body: "Reminders enabled! Log your next dose anytime.", icon: "icon.png" });
    }
  });

  $("btnExportJson").addEventListener("click", () => {
    downloadBlob(new Blob([JSON.stringify(root, null, 2)], { type: "application/json" }), "easypod_companion_backup.json");
    toast("JSON backup exported");
  });
  $("inputImportJson").addEventListener("change", (e) => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!Array.isArray(data.profiles) || !data.profiles.length) throw new Error();
        root = data; save(); renderAll(); toast("Backup restored!");
      } catch { toast("Invalid backup JSON file"); }
    };
    reader.readAsText(file);
  });

  $("btnSettingsSeedDemo").addEventListener("click", () => {
    const prof = P(), now = Date.now();
    const order = ["left_abdomen", "right_abdomen", "left_thigh", "right_thigh", "left_arm", "right_arm", "left_buttock"];
    prof.logs = order.map((siteId, idx) => ({
      id: "demo_" + idx, ts: now - (idx + 1) * 86400000, doseMg: prof.dailyDoseMg,
      siteId, newNeedle: true, comfort: [5, 5, 4, 5, 4, 5, 5][idx], note: idx === 0 ? "Very comfortable" : ""
    }));
    prof.cartridgeStartMs = now - 7 * 86400000;
    prof.cartridgeUsedMg = prof.logs.length * prof.dailyDoseMg;
    prof.roomTempDays = 2;
    prof.growth = [
      { id: "g1", date: "2026-06-01", heightCm: 128.4, weightKg: 27.6 },
      { id: "g2", date: "2026-08-01", heightCm: 130.1, weightKg: 28.4 },
      { id: "g3", date: "2026-10-01", heightCm: 131.9, weightKg: 29.2 },
      { id: "g4", date: "2026-12-01", heightCm: 133.6, weightKg: 30.1 }
    ];
    selectedSiteId = suggestedSite().id;
    save(); renderAll(); toast("Sample injections & growth chart loaded");
  });

  $("btnClearAllData").addEventListener("click", () => {
    if (!confirm(`Clear all logs for "${P().name}"?`)) return;
    P().logs = []; P().cartridgeUsedMg = 0; P().growth = [];
    save(); renderAll(); toast("Profile logs cleared");
  });

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  }

  // Register Service Worker & PWA install prompt
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    $("btnInstallPwa").hidden = false;
  });
  $("btnInstallPwa").addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    $("btnInstallPwa").hidden = true;
  });

  selectedSiteId = suggestedSite().id;
  renderAll();
})();
