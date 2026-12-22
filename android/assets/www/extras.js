(() => {
  const PRO_KEY = "easypod_pro_v3";
  const EXTRA_KEY = "easypod_extras_v2";
  const $ = (id) => document.getElementById(id);

  function loadExtras() {
    try {
      const raw = localStorage.getItem(EXTRA_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return {
      arCompleted: false,
      quizScore: 0,
      quizAnswers: {},
      onboard: [true, true, true, false, false, false, false],
      calls: [
        {
          id: "c1",
          date: new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10),
          channel: "Video Telehealth",
          nurse: "Nurse Maya (PSP)",
          summary: "Walked through Easypod AR trainer and abdomen site rotation. Family confident for daily home dosing."
        }
      ],
      marsSubmissions: [
        {
          ts: Date.now() - 86400000,
          role: "PSP Nurse / Clinician",
          scores: { engagement: 4, functionality: 5, aesthetics: 5, information: 4, subjective: 5 },
          feedback: "Clear AR alignment guide and helpful sticker stars for younger patients."
        }
      ]
    };
  }

  let ex = loadExtras();
  const saveEx = () => { try { localStorage.setItem(EXTRA_KEY, JSON.stringify(ex)); } catch {} };

  function loadMainState() {
    try {
      const parsed = JSON.parse(localStorage.getItem(PRO_KEY) || "null");
      if (parsed && Array.isArray(parsed.profiles) && parsed.profiles.length) {
        return parsed.profiles.find((p) => p.id === parsed.activeProfileId) || parsed.profiles[0];
      }
    } catch {}
    return { logs: [], growth: [], clinicDate: "" };
  }

  function showToast(msg) {
    const t = $("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    setTimeout(() => t.classList.remove("show"), 2500);
  }

  // ===== 1. AR & 3D INTERACTIVE DEVICE TRAINER =====
  const HOTSPOTS = [
    { id: "screen", label: "LCD Display", desc: "Displays preset daily dose, remaining cartridge volume, skin sensor confirmation, and history icon." },
    { id: "cartridge", label: "Cartridge Chamber", desc: "Holds the Saizen® multi-dose liquid cartridge (6, 12, or 20 mg). Check solution is clear and unexpired." },
    { id: "sensor", label: "Skin Sensor Ring", desc: "Must rest flat (90°) against clean, dry skin before Easypod™ allows automated delivery." },
    { id: "button", label: "Injection Button", desc: "Flashes green when ready. Press once to trigger automatic needle insertion, delivery, and retraction." },
    { id: "needle", label: "Shielded Needle Cap", desc: "Always attach a new sterile needle with shield intact. Remove and place straight into a sharps container." }
  ];

  const AR_STEPS = [
    { tag: "STEP 1", title: "Inspect Cartridge & Device", desc: "Confirm Saizen® liquid cartridge is clear, colorless, unexpired, and properly stored (2°C–8°C).", part: "cartridge" },
    { tag: "STEP 2", title: "Load Cartridge Securely", desc: "Open the rear/side door, align the cartridge inside the chamber, and close until it clicks.", part: "cartridge" },
    { tag: "STEP 3", title: "Attach New Sterile Needle", desc: "Twist a brand-new shielded needle firmly onto the tip. Keep shield on until ready.", part: "needle" },
    { tag: "STEP 4", title: "Place Skin Sensor Flat (90°)", desc: "Hold the device flat against your clean, dry rotation site until the LCD shows ready.", part: "sensor" },
    { tag: "STEP 5", title: "Press Button & Dispose Safely", desc: "Press the glowing button for automatic delivery. Afterward, detach needle into a sharps bin.", part: "button" }
  ];

  const QUIZ = [
    { q: "How long can an in-use Saizen® cartridge be kept (refrigerated)?", opts: ["7 days", "28 days", "90 days"], ans: 1 },
    { q: "Max cumulative days an in-use cartridge can stay at room temp (≤25°C)?", opts: ["2 days", "7 days", "28 days"], ans: 1 },
    { q: "Why should you rotate injection sites every day?", opts: ["To prevent skin thickening/hollowing", "To make needles sharper", "To cool the cartridge"], ans: 0 },
    { q: "How far should abdomen injections stay from the navel?", opts: ["Right next to it", "At least 2–3 cm away", "Doesn't matter"], ans: 1 },
    { q: "How often should you attach a new sterile needle?", opts: ["Every single injection", "Once a week", "Once per cartridge"], ans: 0 }
  ];

  const AR_GUIDES = {
    sensor: ["AR Guide: Skin Sensor Alignment", "Align this ring on a clean, dry subcutaneous site (90° flat)."],
    abdomen: ["AR Guide: Abdomen Safe Zone", "Keep ring 2–3 cm away from the navel and shift slightly each day."],
    thigh: ["AR Guide: Thigh Outer Third", "Center over the middle outer third of the front thigh, away from knee & hip."],
    needle: ["AR Guide: Needle Attachment", "Verify sterile needle shield is intact, then twist straight onto device tip."]
  };

  let arMode = "3d";
  let arStream = null;
  let arFacing = "environment";
  let yaw = -0.35;
  let autoSpin = true;
  let dragging = false;
  let lastX = 0;
  let activeHotspot = "screen";
  let arStepIdx = 0;

  function draw3dDevice() {
    const c = $("arCanvas");
    if (!c) return;
    const ctx = c.getContext("2d");
    const w = c.width, h = c.height;
    ctx.clearRect(0, 0, w, h);

    const isCamActive = arMode === "cam" && !!arStream;
    const cx = w / 2, cy = h / 2 + 12;
    ctx.save();

    if (isCamActive) {
      // Translucent AR floating alignment guide drawn over live camera video
      ctx.strokeStyle = "rgba(141, 240, 220, 0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 28, cy - 12); ctx.lineTo(cx + 28, cy - 12);
      ctx.moveTo(cx, cy - 40); ctx.lineTo(cx, cy + 16);
      ctx.stroke();

      // Subtle translucent ghost device outline so user aligns Easypod flat
      ctx.globalAlpha = 0.42;
    } else {
      // Subtle radial lab grid floor for 3D / Simulated AR mode
      ctx.strokeStyle = "rgba(141, 240, 220, 0.16)";
      ctx.lineWidth = 1;
      for (let r = 45; r <= 180; r += 45) {
        ctx.beginPath();
        ctx.ellipse(cx, cy + 118, r * 1.15, r * 0.24, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 3D pseudo-perspective width & depth factor from yaw
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const faceW = 108 * Math.max(0.28, Math.abs(cosY));
    const sideW = 34 * Math.abs(sinY);
    const bodyH = 228;
    const topY = cy - bodyH / 2 - 12;

    // Ground shadow
    ctx.fillStyle = "rgba(0,0,0,0.34)";
    ctx.beginPath();
    ctx.ellipse(cx, cy + 118, 66 + Math.abs(sinY) * 16, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Side extruded face
    const sideX = sinY >= 0 ? cx + faceW / 2 - 6 : cx - faceW / 2 - sideW + 6;
    ctx.fillStyle = "#b9d5dc";
    roundRect(ctx, sideX, topY + 6, sideW + 6, bodyH - 10, 18);
    ctx.fill();

    // Front main shell (white medical plastic)
    const grad = ctx.createLinearGradient(cx - faceW / 2, topY, cx + faceW / 2, topY + bodyH);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.65, "#eaf3f6");
    grad.addColorStop(1, "#cbe0e6");
    ctx.fillStyle = grad;
    roundRect(ctx, cx - faceW / 2, topY, faceW, bodyH, 26);
    ctx.fill();
    ctx.strokeStyle = "#8ab4be";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Only show front UI details when facing forward
    if (cosY > -0.15) {
      const innerScale = Math.max(0.25, cosY);

      // Cartridge window (upper left/back indicator)
      const isCart = activeHotspot === "cartridge";
      ctx.fillStyle = isCart ? "#14919b" : "#c7e7ea";
      roundRect(ctx, cx - (faceW * 0.36), topY + 126, faceW * 0.72, 42, 10);
      ctx.fill();
      ctx.strokeStyle = isCart ? "#8df0dc" : "#7cb0ba";
      ctx.lineWidth = isCart ? 2.5 : 1.2;
      ctx.stroke();
      ctx.fillStyle = isCart ? "#e6fafb" : "#0a6c74";
      ctx.font = `bold ${Math.round(9 * innerScale + 2)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("SAIZEN 12 mg", cx, topY + 151);

      // LCD Screen
      const isScr = activeHotspot === "screen";
      ctx.fillStyle = "#082c34";
      roundRect(ctx, cx - faceW * 0.36, topY + 26, faceW * 0.72, 62, 12);
      ctx.fill();
      if (isScr) {
        ctx.strokeStyle = "#8df0dc";
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.fillStyle = "#8df0dc";
      ctx.font = `bold ${Math.round(14 * innerScale + 3)}px sans-serif`;
      ctx.fillText("0.50 mg", cx, topY + 55);
      ctx.fillStyle = "#bfecef";
      ctx.font = `${Math.round(7.5 * innerScale + 2)}px sans-serif`;
      ctx.fillText("READY · 90°", cx, topY + 73);

      // Injection Button
      const isBtn = activeHotspot === "button";
      ctx.fillStyle = isBtn ? "#22c55e" : "#16a34a";
      ctx.beginPath();
      ctx.ellipse(cx, topY + 106, 14 * innerScale + 3, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isBtn ? "#bbf7d0" : "#86efac";
      ctx.lineWidth = isBtn ? 3 : 1.5;
      ctx.stroke();
    }

    // Skin Sensor Ring & Shielded Needle tip at bottom
    const isSen = activeHotspot === "sensor";
    const isNdl = activeHotspot === "needle";
    ctx.fillStyle = isSen ? "#14919b" : "#0a6c74";
    roundRect(ctx, cx - faceW * 0.33, topY + bodyH - 36, faceW * 0.66, 30, 9);
    ctx.fill();
    if (isSen) {
      ctx.strokeStyle = "#8df0dc";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = isNdl ? "#8df0dc" : "#dff5f6";
    roundRect(ctx, cx - 16 * Math.max(0.35, Math.abs(cosY)), topY + bodyH - 8, 32 * Math.max(0.35, Math.abs(cosY)), 14, 5);
    ctx.fill();

    // Active hotspot callout pill
    ctx.globalAlpha = 1;
    if (!isCamActive) {
      const hs = HOTSPOTS.find((x) => x.id === activeHotspot) || HOTSPOTS[0];
      ctx.fillStyle = "rgba(9, 29, 38, 0.85)";
      roundRect(ctx, 14, 14, Math.min(w - 28, 320), 48, 12);
      ctx.fill();
      ctx.strokeStyle = "rgba(141, 240, 220, 0.5)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#8df0dc";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(hs.label, 26, 33);
      ctx.fillStyle = "#e2f2f4";
      ctx.font = "11px sans-serif";
      const shortDesc = hs.desc.length > 52 ? hs.desc.slice(0, 50) + "…" : hs.desc;
      ctx.fillText(shortDesc, 26, 50);

      // Bottom rotation hint
      ctx.fillStyle = "rgba(213, 241, 244, 0.72)";
      ctx.font = "11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`Yaw: ${Math.round(((yaw * 180) / Math.PI) % 360)}° · Drag horizontally to rotate 360°`, cx, h - 10);
    }
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function animate3d() {
    if (autoSpin && !dragging) yaw += 0.008;
    draw3dDevice();
    requestAnimationFrame(animate3d);
  }

  async function startCameraAr() {
    stopCameraAr();
    const vid = $("arVideo");
    const canvas = $("arCanvas");
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Camera API unavailable on this device/browser");
      }
      arStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: arFacing }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      vid.srcObject = arStream;
      await vid.play();
      vid.hidden = false;
      canvas.style.visibility = "visible";
      $("arHud").hidden = false;
      $("btnArCamToggle").textContent = "Stop Camera AR";
      $("arModeBadge").textContent = "LIVE AR";
      $("arHintText").textContent = "Live camera active — align the pulsing AR ring flat against your site.";
      showToast("Live Camera AR started!");
    } catch (e) {
      arStream = null;
      vid.hidden = true;
      canvas.style.visibility = "visible";
      $("arHud").hidden = false;
      $("btnArCamToggle").textContent = "Retry Camera AR";
      $("arModeBadge").textContent = "SIMULATED AR";
      $("arHintText").textContent = "Camera blocked/unavailable — showing interactive Simulated AR overlay.";
      showToast("Using Simulated AR mode (allow camera permission for live feed)");
    }
  }

  function stopCameraAr() {
    if (arStream) {
      arStream.getTracks().forEach((t) => t.stop());
      arStream = null;
    }
    if ($("arVideo")) {
      $("arVideo").srcObject = null;
      $("arVideo").hidden = true;
    }
    if ($("arCanvas")) $("arCanvas").style.visibility = "visible";
    if ($("btnArCamToggle")) $("btnArCamToggle").textContent = "Start Camera AR";
  }

  function setArMode(mode) {
    arMode = mode;
    $("btnArMode3d").classList.toggle("active", mode === "3d");
    $("btnArModeCam").classList.toggle("active", mode === "cam");
    $("btnArCamToggle").hidden = mode !== "cam";
    $("btnArFlipCam").hidden = mode !== "cam";
    $("arGuideSelect").hidden = mode !== "cam";
    $("btnArAutoSpin").hidden = mode !== "3d";
    $("arHud").hidden = mode !== "cam";
    if (mode === "cam") {
      $("arModeBadge").textContent = "STARTING AR…";
      startCameraAr();
    } else {
      stopCameraAr();
      $("arModeBadge").textContent = "3D VIRTUAL";
      $("arHintText").textContent = "Drag on the 3D device to rotate 360° or tap a part below.";
    }
  }

  function renderArPanel() {
    const hsWrap = $("arHotspots");
    hsWrap.innerHTML = HOTSPOTS.map((h) => `<button type="button" class="hs-chip${h.id === activeHotspot ? " active" : ""}" data-hs="${h.id}">${h.label}</button>`).join("");
    hsWrap.querySelectorAll("[data-hs]").forEach((b) => b.addEventListener("click", () => {
      activeHotspot = b.dataset.hs;
      renderArPanel();
      draw3dDevice();
    }));

    const st = AR_STEPS[arStepIdx];
    $("arStepProg").textContent = `${arStepIdx + 1} / ${AR_STEPS.length}`;
    $("arStepBadge").textContent = st.tag;
    $("arStepTitle").textContent = st.title;
    $("arStepDesc").textContent = st.desc;
    $("btnArStepPrev").disabled = arStepIdx === 0;
    activeHotspot = st.part;

    const qb = $("arQuizBox");
    let correct = 0;
    qb.innerHTML = QUIZ.map((item, qi) => {
      const picked = ex.quizAnswers[qi];
      if (picked === item.ans) correct++;
      return `<div class="quiz-q"><p>${qi + 1}. ${item.q}</p><div class="quiz-opts">${item.opts.map((opt, oi) => {
        let cls = "quiz-opt";
        if (picked !== undefined) {
          if (oi === item.ans) cls += " correct";
          else if (oi === picked) cls += " wrong";
        }
        return `<button type="button" class="${cls}" data-q="${qi}" data-o="${oi}">${opt}</button>`;
      }).join("")}</div></div>`;
    }).join("");
    ex.quizScore = correct;
    $("quizScoreBadge").textContent = `${correct} / ${QUIZ.length}`;
    qb.querySelectorAll("[data-q]").forEach((b) => b.addEventListener("click", () => {
      ex.quizAnswers[Number(b.dataset.q)] = Number(b.dataset.o);
      if (QUIZ.every((_, idx) => ex.quizAnswers[idx] !== undefined)) {
        const sc = QUIZ.reduce((a, q, i) => a + (ex.quizAnswers[i] === q.ans ? 1 : 0), 0);
        if (sc >= 4 && !ex.arCompleted) {
          ex.arCompleted = true;
          fireConfetti();
          showToast("Quiz passed! AR Graduate badge unlocked 🎉");
        }
      }
      saveEx();
      renderArPanel();
      renderRewards();
    }));
  }

  // ===== 2. GAMIFICATION & REWARDS =====
  const LEVELS = [
    { min: 0, title: "Starter Explorer", avatar: "🌱" },
    { min: 100, title: "Brave Voyager", avatar: "🚀" },
    { min: 250, title: "Steady Champion", avatar: "⭐" },
    { min: 450, title: "Growth Hero", avatar: "🦸" },
    { min: 700, title: "Consistency Legend", avatar: "🏆" }
  ];

  const QUOTES = [
    "Every small dose is a giant step toward your goals! 🌟",
    "Great job taking care of yourself today — consistency builds superpowers.",
    "Brave minds, steady routines. You've got this!",
    "Remember to rotate your spot so your skin stays happy and comfy."
  ];

  function computeStreak(logs) {
    const ds = new Set(logs.map((l) => new Date(l.ts).toISOString().slice(0, 10)));
    if (!ds.size) return 0;
    const c = new Date();
    if (!ds.has(c.toISOString().slice(0, 10))) c.setDate(c.getDate() - 1);
    let n = 0;
    while (ds.has(c.toISOString().slice(0, 10))) { n++; c.setDate(c.getDate() - 1); }
    return n;
  }

  function renderRewards() {
    const p = loadMainState();
    const logs = p.logs || [];
    const streak = computeStreak(logs);
    const uniqueSites = new Set(logs.map((l) => l.siteId)).size;
    const gentleCount = logs.filter((l) => (l.comfort || 5) >= 4).length;
    const needleCount = logs.filter((l) => l.newNeedle).length;
    const onboardDone = ex.onboard.filter(Boolean).length;

    const xp = logs.length * 25 + (ex.arCompleted ? 50 : 0) + onboardDone * 20 + uniqueSites * 10;
    let lvlIdx = 0;
    LEVELS.forEach((l, i) => { if (xp >= l.min) lvlIdx = i; });
    const curLvl = LEVELS[lvlIdx];
    const nextLvl = LEVELS[lvlIdx + 1];
    const pct = nextLvl ? Math.min(100, Math.round(((xp - curLvl.min) / (nextLvl.min - curLvl.min)) * 100)) : 100;

    $("rwAvatar").textContent = curLvl.avatar;
    $("rwLevelTag").textContent = `LEVEL ${lvlIdx + 1}`;
    $("rwLevelTitle").textContent = curLvl.title;
    $("rwXpSummary").textContent = `${xp} XP total · ${nextLvl ? `${nextLvl.min - xp} XP to ${nextLvl.title}` : "Max Level!"}`;
    $("rwXpPct").textContent = `${pct}%`;
    $("rwXpFill").style.width = `${pct}%`;

    // Weekly Sticker Star Chart
    const ds = new Set(logs.map((l) => {
      const d = new Date(l.ts);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }));
    const row = $("rwStickerRow");
    row.innerHTML = "";
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const hit = ds.has(k);
      row.innerHTML += `<div class="sticker-cell${hit ? " earned" : ""}"><div class="sticker-star">⭐</div><div class="tiny-note">${d.toLocaleDateString(undefined, { weekday: "short" })}</div></div>`;
    }

    const BADGES = [
      { emoji: "👣", title: "First Step", desc: "Log 1 injection", ok: logs.length >= 1 },
      { emoji: "🔥", title: "3-Day Spark", desc: "3-day streak", ok: streak >= 3 },
      { emoji: "🌟", title: "7-Day Hero", desc: "7-day streak", ok: streak >= 7 },
      { emoji: "🏆", title: "14-Day Legend", desc: "14-day streak", ok: streak >= 14 },
      { emoji: "🗺️", title: "Smart Rotator", desc: "4+ unique sites", ok: uniqueSites >= 4 },
      { emoji: "🎯", title: "Full Map Master", desc: "All 8 sites used", ok: uniqueSites >= 8 },
      { emoji: "◈", title: "AR Graduate", desc: "Finish AR trainer/quiz", ok: !!ex.arCompleted },
      { emoji: "😌", title: "Gentle Pro", desc: "5 doses rated 4–5", ok: gentleCount >= 5 },
      { emoji: "🛡️", title: "Safety First", desc: "10+ sterile needles", ok: needleCount >= 10 },
      { emoji: "🩺", title: "Clinic Ready", desc: "Log growth or visit", ok: (p.growth && p.growth.length > 0) || !!p.clinicDate }
    ];
    const unlocked = BADGES.filter((b) => b.ok).length;
    $("rwBadgeCount").textContent = `${unlocked} / ${BADGES.length} unlocked`;
    $("rwBadgesGrid").innerHTML = BADGES.map((b) => `<div class="badge-card ${b.ok ? "unlocked" : "locked"}"><div class="badge-emoji">${b.emoji}</div><div class="badge-title">${b.title}</div><div class="badge-desc">${b.desc}</div></div>`).join("");
    $("rwQuote").textContent = QUOTES[new Date().getDate() % QUOTES.length];
  }

  function fireConfetti() {
    const canvas = $("confettiCanvas");
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const ctx = canvas.getContext("2d");
    const colors = ["#0a6c74", "#14919b", "#8df0dc", "#f59e0b", "#22c55e", "#ec4899"];
    const pieces = Array.from({ length: 70 }, () => ({
      x: canvas.width / 2,
      y: canvas.height / 2,
      vx: (Math.random() - 0.5) * 14,
      vy: -Math.random() * 14 - 4,
      size: 6 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 1
    }));
    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      pieces.forEach((p) => {
        if (p.life <= 0) return;
        alive = true;
        p.x += p.vx; p.y += p.vy; p.vy += 0.35; p.life -= 0.015;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size * 0.6);
      });
      ctx.globalAlpha = 1;
      if (alive) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    tick();
  }

  // ===== 3. NURSE-LED PSP SUPPORT & MARS SURVEY =====
  const ONBOARD_ITEMS = [
    "Initial device orientation & Easypod AR walkthrough",
    "First supervised self- or caregiver-administered dose",
    "Fridge storage (2°C–8°C) & 28-day expiry rule reviewed",
    "8-site subcutaneous rotation map practiced",
    "Sharps disposal container set up safely at home",
    "Travel cool-bag & prescription letter guidance received",
    "Week-1 telehealth nurse follow-up completed"
  ];
  const MARS_DOMAINS = [
    { key: "engagement", label: "Engagement (fun, interactive, target-group fit)" },
    { key: "functionality", label: "Functionality (navigation, speed, ease of use)" },
    { key: "aesthetics", label: "Aesthetics (layout, graphics, visual appeal)" },
    { key: "information", label: "Information (clarity, accuracy, visual guides)" },
    { key: "subjective", label: "Subjective Quality (overall recommendation)" }
  ];
  let curMars = { engagement: 5, functionality: 5, aesthetics: 5, information: 4, subjective: 5 };

  function renderPsp() {
    const done = ex.onboard.filter(Boolean).length;
    $("pspOnboardPct").textContent = `${done} / ${ONBOARD_ITEMS.length}`;
    $("pspOnboardBar").style.width = `${Math.round((done / ONBOARD_ITEMS.length) * 100)}%`;
    const ol = $("pspOnboardList");
    ol.innerHTML = ONBOARD_ITEMS.map((t, i) => `<label class="check-item"><input type="checkbox" data-ob="${i}" ${ex.onboard[i] ? "checked" : ""}/><span>${ex.onboard[i] ? `<s>${t}</s>` : t}</span></label>`).join("");
    ol.querySelectorAll("[data-ob]").forEach((cb) => cb.addEventListener("change", () => {
      ex.onboard[Number(cb.dataset.ob)] = cb.checked;
      saveEx();
      renderPsp();
      renderRewards();
    }));

    if (!$("pspDate").value) $("pspDate").value = new Date().toISOString().slice(0, 10);
    const cl = $("pspCallsList");
    cl.innerHTML = ex.calls.length ? ex.calls.map((c) => `
      <div class="log-row">
        <div class="log-icon">✚</div>
        <div class="log-info">
          <div class="log-title">${c.nurse} · ${c.channel}</div>
          <div class="log-meta">${c.date} — ${c.summary}</div>
        </div>
        <button type="button" class="xs-btn del" data-delcall="${c.id}">×</button>
      </div>`).join("") : `<div class="empty-state">No nurse check-ins recorded yet.</div>`;
    cl.querySelectorAll("[data-delcall]").forEach((b) => b.addEventListener("click", () => {
      ex.calls = ex.calls.filter((x) => x.id !== b.dataset.delcall);
      saveEx(); renderPsp();
    }));

    // MARS rating UI
    const mb = $("marsRatingsBox");
    mb.innerHTML = MARS_DOMAINS.map((d) => `<div class="mars-domain-row"><span>${d.label}</span><div class="star-rate">${[1,2,3,4,5].map((n) => `<button type="button" class="star-btn${curMars[d.key] === n ? " active" : ""}" data-mk="${d.key}" data-mv="${n}">${n}</button>`).join("")}</div></div>`).join("");
    mb.querySelectorAll("[data-mk]").forEach((b) => b.addEventListener("click", () => {
      curMars[b.dataset.mk] = Number(b.dataset.mv);
      renderPsp();
    }));

    // MARS chart of averages across submissions
    const subs = ex.marsSubmissions;
    if (subs.length) {
      const avgs = MARS_DOMAINS.map((d) => ({
        label: d.label.split(" (")[0],
        val: subs.reduce((a, s) => a + (s.scores[d.key] || 0), 0) / subs.length
      }));
      const overall = avgs.reduce((a, x) => a + x.val, 0) / avgs.length;
      $("marsOverallBadge").textContent = `Mean: ${overall.toFixed(2)}/5 (${subs.length})`;
      $("marsChartBox").innerHTML = avgs.map((a) => `<div class="bar-chart-row"><span class="lbl">${a.label}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.round((a.val / 5) * 100)}%"></div></div><strong>${a.val.toFixed(1)}</strong></div>`).join("");
    }
  }

  // ===== Wire Events =====
  $("btnArMode3d").addEventListener("click", () => setArMode("3d"));
  $("btnArModeCam").addEventListener("click", () => setArMode("cam"));
  $("btnArCamToggle").addEventListener("click", () => { if (arStream) stopCameraAr(); else startCameraAr(); });
  $("btnArFlipCam").addEventListener("click", () => { arFacing = arFacing === "environment" ? "user" : "environment"; if (arStream) startCameraAr(); });
  $("arGuideSelect").addEventListener("change", (e) => {
    const g = AR_GUIDES[e.target.value] || AR_GUIDES.sensor;
    $("arHudGuideLabel").textContent = g[0];
    $("arHudTip").textContent = g[1];
  });
  $("btnArAutoSpin").addEventListener("click", () => {
    autoSpin = !autoSpin;
    $("btnArAutoSpin").textContent = autoSpin ? "Pause Rotation" : "Auto-Rotate";
  });

  const canvas = $("arCanvas");
  canvas.addEventListener("pointerdown", (e) => { dragging = true; autoSpin = false; lastX = e.clientX; });
  window.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    yaw += (e.clientX - lastX) * 0.015;
    lastX = e.clientX;
  });
  window.addEventListener("pointerup", () => { dragging = false; });

  $("btnArStepPrev").addEventListener("click", () => { if (arStepIdx > 0) { arStepIdx--; renderArPanel(); } });
  $("btnArStepNext").addEventListener("click", () => { if (arStepIdx < AR_STEPS.length - 1) { arStepIdx++; renderArPanel(); } });
  $("btnArMarkComplete").addEventListener("click", () => {
    ex.arCompleted = true;
    saveEx();
    fireConfetti();
    renderRewards();
    showToast("AR Device Training completed! +50 XP earned 🎉");
  });

  $("btnCelebrate").addEventListener("click", () => { fireConfetti(); showToast("Awesome consistency — keep shining! ⭐"); });

  $("pspCallForm").addEventListener("submit", (e) => {
    e.preventDefault();
    ex.calls.unshift({
      id: "c_" + Date.now(),
      date: $("pspDate").value,
      channel: $("pspChannel").value,
      nurse: $("pspNurseName").value.trim(),
      summary: $("pspSummary").value.trim()
    });
    $("pspNurseName").value = "";
    $("pspSummary").value = "";
    saveEx();
    renderPsp();
    showToast("Nurse check-in logged");
  });

  $("btnSubmitMars").addEventListener("click", () => {
    ex.marsSubmissions.unshift({
      ts: Date.now(),
      role: $("marsRole").value,
      scores: { ...curMars },
      feedback: $("marsFeedback").value.trim()
    });
    $("marsFeedback").value = "";
    saveEx();
    renderPsp();
    fireConfetti();
    showToast("MARS evaluation saved!");
  });

  $("btnExportMarsCsv").addEventListener("click", () => {
    const rows = ["Timestamp,Role,Engagement,Functionality,Aesthetics,Information,Subjective,Overall,Feedback"];
    ex.marsSubmissions.forEach((s) => {
      const vals = MARS_DOMAINS.map((d) => s.scores[d.key] || 0);
      const mean = (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2);
      rows.push(`${new Date(s.ts).toISOString()},"${s.role}",${vals.join(",")},${mean},"${(s.feedback || "").replace(/"/g, '""')}"`);
    });
    const csv = rows.join("\n") + "\n";
    if (window.AndroidBridge && AndroidBridge.shareText) {
      AndroidBridge.shareText(csv, "easypod_mars_survey.csv", "text/csv");
    } else {
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      const a = document.createElement("a"); a.href = url; a.download = "easypod_mars_survey.csv";
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    }
    showToast("MARS CSV exported");
  });

  // Re-render Rewards whenever switching to Rewards or Dashboard
  document.querySelectorAll('[data-view="rewards"], [data-jump="rewards"]').forEach((b) => b.addEventListener("click", renderRewards));
  document.querySelectorAll('[data-view="ar"], [data-jump="ar"]').forEach((b) => b.addEventListener("click", renderArPanel));
  document.querySelectorAll('[data-view="psp"], [data-jump="psp"]').forEach((b) => b.addEventListener("click", renderPsp));

  renderArPanel();
  renderRewards();
  renderPsp();
  animate3d();
})();
