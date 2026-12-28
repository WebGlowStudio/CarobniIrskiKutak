/* Čarobni irski kutak — Samo za Anu */
(function () {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ======================= STORAGE ======================= */
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
    },
    set(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* ignore */ } }
  };

  /* ======================= AUDIO: Celtic harp ======================= */
  const Audio = {
    ctx: null, master: null, muted: false, harpOn: false, loopTimer: null, step: 0, nextTime: 0,
    // D major pentatonic
    scale: [146.83, 164.81, 185.0, 220.0, 246.94, 293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0, 987.77, 1174.66],
    init() {
      if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {}); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      // gentle warmth
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = 5200;
      this.master.connect(lp); lp.connect(this.ctx.destination);
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    },
    pluck(freq, when, gain = 0.22, dur = 2.4) {
      if (!this.ctx || this.muted) return;
      const t = when == null ? this.ctx.currentTime : when;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
      g.gain.exponentialRampToValueAtTime(gain * 0.35, t + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const tone = this.ctx.createBiquadFilter();
      tone.type = "lowpass"; tone.frequency.setValueAtTime(Math.min(6000, freq * 6), t);
      tone.frequency.exponentialRampToValueAtTime(Math.max(300, freq * 1.5), t + dur * 0.6);
      g.connect(tone); tone.connect(this.master);
      // fundamental + soft octave + faint 3rd harmonic = plucked string
      [[1, "triangle", 1], [2, "sine", 0.28], [3, "sine", 0.08]].forEach(([mult, type, amp]) => {
        const o = this.ctx.createOscillator();
        o.type = type; o.frequency.value = freq * mult;
        const og = this.ctx.createGain(); og.gain.value = amp;
        o.connect(og); og.connect(g);
        o.start(t); o.stop(t + dur + 0.1);
      });
    },
    note(i, gain) { this.init(); this.pluck(this.scale[Math.max(0, Math.min(this.scale.length - 1, i))], null, gain); },
    chord(idxs, spread = 0.09, gain = 0.16) {
      this.init(); if (!this.ctx) return;
      const t0 = this.ctx.currentTime;
      idxs.forEach((i, k) => this.pluck(this.scale[Math.max(0, Math.min(this.scale.length - 1, i))], t0 + k * spread, gain, 3));
    },
    chirp() {
      this.init(); if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      [0, 0.12].forEach((d, k) => {
        const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(k ? 2100 : 1800, t + d);
        o.frequency.exponentialRampToValueAtTime(k ? 2900 : 2600, t + d + 0.08);
        g.gain.setValueAtTime(0.0001, t + d);
        g.gain.exponentialRampToValueAtTime(0.07, t + d + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.14);
        o.connect(g); g.connect(this.master); o.start(t + d); o.stop(t + d + 0.16);
      });
      this.pluck(this.scale[12], t + 0.26, 0.12, 1.6);
    },
    clink() {
      this.init(); if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      // gentle glass clink: short bright inharmonic partials
      [[2637, 0.06, 0.22], [4186, 0.035, 0.16], [5588, 0.02, 0.1]].forEach(([f, g0, d]) => {
        const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
        o.type = "sine"; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(g0, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g); g.connect(this.master); o.start(t); o.stop(t + d + 0.02);
      });
      // cheerful harp chime
      [10, 12, 14].forEach((i, k) => this.pluck(this.scale[i], t + 0.1 + k * 0.11, 0.13, 2.2));
    },
    setMuted(m) {
      this.muted = m;
      if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
      if (m) this.stopLoop(); else if (this.harpOn) this.startLoop();
    },
    // slow ambient lullaby in D
    melody: [
      [10, 0], [12, 1], [13, 2], [12, 3], [10, 4], [8, 5], [7, 6], [8, 7.5],
      [5, 9], [7, 10], [8, 11], [10, 12], [8, 13], [7, 14], [5, 15], [3, 16.5],
      [8, 18], [10, 19], [12, 20], [15, 21], [13, 22], [12, 23], [10, 24], [12, 25.5],
      [7, 27], [8, 28], [10, 29], [8, 30], [7, 31], [5, 32], [3, 33], [5, 34.5]
    ],
    bass: [[0, 0], [3, 9], [1, 18], [0, 27]],
    startLoop() {
      this.init(); if (!this.ctx || this.loopTimer || this.muted) return;
      this.nextTime = this.ctx.currentTime + 0.1;
      const beat = 0.62;
      const cycle = 36 * beat;
      const schedule = () => {
        if (!this.ctx) return;
        while (this.nextTime < this.ctx.currentTime + 1.2) {
          this.melody.forEach(([n, b]) => this.pluck(this.scale[n], this.nextTime + b * beat, 0.075, 3.2));
          this.bass.forEach(([n, b]) => this.pluck(this.scale[n], this.nextTime + b * beat, 0.06, 5));
          this.nextTime += cycle;
        }
      };
      schedule();
      this.loopTimer = setInterval(schedule, 400);
    },
    stopLoop() { if (this.loopTimer) { clearInterval(this.loopTimer); this.loopTimer = null; } }
  };

  // unlock audio on first gesture
  const unlock = () => { Audio.init(); if (Audio.harpOn && !Audio.muted) Audio.startLoop(); };
  ["pointerdown", "touchstart", "keydown"].forEach(ev => window.addEventListener(ev, unlock, { passive: true }));

  const harfaBtn = $("#harfaBtn"), zvukBtn = $("#zvukBtn");
  harfaBtn.addEventListener("click", () => {
    Audio.harpOn = !Audio.harpOn;
    harfaBtn.setAttribute("aria-pressed", String(Audio.harpOn));
    Audio.init();
    if (Audio.harpOn) { if (Audio.muted) { Audio.setMuted(false); zvukBtn.setAttribute("aria-pressed", "true"); } Audio.startLoop(); toast("Harfa tiho svira uspavanku."); }
    else { Audio.stopLoop(); }
  });
  zvukBtn.addEventListener("click", () => {
    const nowMuted = !Audio.muted;
    Audio.setMuted(nowMuted);
    zvukBtn.setAttribute("aria-pressed", String(!nowMuted));
    $("#zvukLabel").textContent = nowMuted ? "Bez zvuka" : "Zvuk";
    if (!nowMuted) Audio.note(10, 0.15);
  });

  let toastTimer = null;
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
  }

  /* ======================= TABS ======================= */
  const tabs = ["dolina", "mapa", "kutak", "tarot"];
  function showTab(name, push = true) {
    if (!tabs.includes(name)) name = "dolina";
    tabs.forEach(t => {
      const panel = $("#tab-" + t), btn = $("#nav-" + t);
      const on = t === name;
      panel.hidden = !on;
      btn.classList.toggle("active", on);
      if (on) btn.setAttribute("aria-current", "page"); else btn.removeAttribute("aria-current");
    });
    if (push) { try { history.replaceState(null, "", "#" + name); } catch (e) {} }
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
    if (name === "dolina") Valley.resize();
  }
  $$(".tab").forEach(b => b.addEventListener("click", () => { Audio.init(); Audio.note(7 + tabs.indexOf(b.dataset.tab), 0.1); showTab(b.dataset.tab); }));

  /* ======================= DOLINA ======================= */
  const AFFIRMATIONS = [
    "Ana, veče može da bude nežno. Smeš da usporiš i samo dišeš.",
    "Svetlo koje pališ večeras ostaje uz tebe i kad zatvoriš oči.",
    "Ne moraš danas sve da završiš. Dovoljno je da si tu, baš ovakva kakva jesi.",
    "Tvoje misli smeju da se smire, kao dolina pod tihim zvezdama.",
    "Zaslužuješ mir koji ne moraš ničim da zaradiš.",
    "Svaki mali korak koji si danas napravila vredi, Ana.",
    "Toplina ovog kutka čuva te dok se odmaraš.",
    "Noć je tiha i bezbedna, a ti si u svom ritmu. Laku noć, Ana."
  ];

  const Valley = {
    canvas: $("#valley"), ctx: null, w: 0, h: 0, dpr: 1,
    stars: [], fireflies: [], shooters: [], wishStars: [],
    lit: new Array(8).fill(false), glows: new Array(8).fill(0),
    spots: [], lastShot: 0, nextShotIn: 3500, t0: performance.now(), running: false, celebrated: false,
    init() {
      this.ctx = this.canvas.getContext("2d");
      this.wishStars = store.get("cik.wishes", []);
      this.resize();
      window.addEventListener("resize", () => this.resize());
      this.canvas.addEventListener("pointerdown", (e) => this.onTap(e));
      this.updateWishUI();
      this.running = true;
      requestAnimationFrame((t) => this.frame(t));
    },
    resize() {
      const r = this.canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = r.width; this.h = r.height;
      this.canvas.width = Math.round(r.width * this.dpr);
      this.canvas.height = Math.round(r.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.buildStars();
      this.buildSpots();
    },
    rnd(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; },
    buildStars() {
      const rand = this.rnd(42);
      const n = Math.round((this.w * this.h) / 2600);
      this.stars = [];
      for (let i = 0; i < n; i++) this.stars.push({ x: rand() * this.w, y: rand() * this.h * 0.62, r: 0.4 + rand() * 1.3, p: rand() * Math.PI * 2, s: 0.6 + rand() * 1.6 });
      if (!this.fireflies.length) {
        for (let i = 0; i < 16; i++) this.fireflies.push({ x: rand(), y: 0.55 + rand() * 0.4, p: rand() * 6.28, a: 0.02 + rand() * 0.03, sp: 0.3 + rand() * 0.6 });
      }
    },
    buildSpots() {
      const W = this.w, H = this.h;
      // positions relative: cottages & lanterns
      this.spots = [
        { x: 0.17 * W, y: 0.665 * H, type: "window" },
        { x: 0.30 * W, y: 0.735 * H, type: "lantern" },
        { x: 0.50 * W, y: 0.625 * H, type: "window" },
        { x: 0.43 * W, y: 0.80 * H, type: "lantern" },
        { x: 0.80 * W, y: 0.665 * H, type: "window" },
        { x: 0.69 * W, y: 0.765 * H, type: "lantern" },
        { x: 0.36 * W, y: 0.865 * H, type: "bridge" },
        { x: 0.62 * W, y: 0.865 * H, type: "bridge" }
      ];
    },
    frame(t) {
      if (!this.running) return;
      const time = (t - this.t0) / 1000;
      if (!$("#tab-dolina").hidden && this.w) this.draw(time, t);
      requestAnimationFrame((tt) => this.frame(tt));
    },
    hill(color, base, amp, freq, phase) {
      const c = this.ctx, W = this.w, H = this.h;
      c.beginPath(); c.moveTo(0, H);
      for (let x = 0; x <= W; x += 6) {
        const y = base * H + Math.sin(x / W * Math.PI * freq + phase) * amp * H + Math.sin(x / W * Math.PI * freq * 2.3 + phase * 1.7) * amp * 0.35 * H;
        c.lineTo(x, y);
      }
      c.lineTo(W, H); c.closePath(); c.fillStyle = color; c.fill();
    },
    draw(time, now) {
      const c = this.ctx, W = this.w, H = this.h;
      // sky
      const sky = c.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#05081a"); sky.addColorStop(0.45, "#0c1533"); sky.addColorStop(0.7, "#13243f"); sky.addColorStop(1, "#0b1a22");
      c.fillStyle = sky; c.fillRect(0, 0, W, H);
      // milky band
      c.save(); c.globalAlpha = 0.05; c.fillStyle = "#cfd8ff";
      c.beginPath(); c.ellipse(W * 0.5, H * 0.25, W * 0.7, H * 0.08, -0.35, 0, Math.PI * 2); c.fill(); c.restore();
      // stars
      this.stars.forEach(s => {
        const a = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * s.s + s.p));
        c.globalAlpha = a; c.fillStyle = s.r > 1.2 ? "#ffe9b0" : "#fff6dc";
        c.beginPath(); c.arc(s.x, s.y, s.r, 0, Math.PI * 2); c.fill();
        if (s.r > 1.45) { c.globalAlpha = a * 0.5; c.strokeStyle = "#ffe9b0"; c.lineWidth = 0.6; c.beginPath(); c.moveTo(s.x - 4, s.y); c.lineTo(s.x + 4, s.y); c.moveTo(s.x, s.y - 4); c.lineTo(s.x, s.y + 4); c.stroke(); }
      });
      c.globalAlpha = 1;
      // crescent moon
      const mx = W * 0.78, my = H * 0.15, mr = Math.min(W, H) * 0.07;
      const mg = c.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 3.2);
      mg.addColorStop(0, "rgba(246, 226, 168, 0.28)"); mg.addColorStop(1, "rgba(246, 226, 168, 0)");
      c.fillStyle = mg; c.beginPath(); c.arc(mx, my, mr * 3.2, 0, Math.PI * 2); c.fill();
      c.save();
      c.beginPath(); c.arc(mx, my, mr, 0, Math.PI * 2); c.clip();
      c.fillStyle = "#f7e6b0"; c.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
      c.globalCompositeOperation = "destination-out";
      c.beginPath(); c.arc(mx + mr * 0.45, my - mr * 0.25, mr * 0.88, 0, Math.PI * 2); c.fill();
      c.restore();

      // shooting stars
      this.updateShooters(now);
      // wish stars
      this.wishStars.forEach((w, i) => this.drawWishStar(w.x * W, w.y * H, time, i));

      // hills
      this.hill("#1d4a38", 0.56, 0.05, 2.2, 0.4);
      this.hill("#17402f", 0.64, 0.045, 3.1, 2.1);
      this.hill("#123526", 0.74, 0.04, 2.6, 4.0);
      this.hill("#0e2a1e", 0.86, 0.03, 1.8, 1.2);

      // stream
      c.save();
      const stream = c.createLinearGradient(0, H * 0.8, 0, H);
      stream.addColorStop(0, "#1b3550"); stream.addColorStop(1, "#0e2236");
      c.fillStyle = stream;
      c.beginPath(); c.moveTo(W * 0.40, H * 0.78);
      c.bezierCurveTo(W * 0.46, H * 0.86, W * 0.36, H * 0.92, W * 0.44, H);
      c.lineTo(W * 0.62, H);
      c.bezierCurveTo(W * 0.56, H * 0.92, W * 0.62, H * 0.86, W * 0.54, H * 0.78);
      c.closePath(); c.fill();
      // moon reflection shimmer
      c.strokeStyle = "rgba(230, 220, 180, 0.35)"; c.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        const y = H * (0.82 + i * 0.03); const cx = W * (0.49 + Math.sin(time * 0.8 + i) * 0.01);
        c.beginPath(); c.moveTo(cx - 8 - i, y); c.lineTo(cx + 8 + i, y); c.stroke();
      }
      c.restore();

      // bridge
      this.drawBridge();
      // cottages
      this.drawCottage(0.17 * W, 0.69 * H, Math.min(W * 0.24, 120), 0);
      this.drawCottage(0.50 * W, 0.65 * H, Math.min(W * 0.20, 100), 1);
      this.drawCottage(0.80 * W, 0.69 * H, Math.min(W * 0.24, 120), 2);

      // light spots
      this.spots.forEach((s, i) => {
        const target = this.lit[i] ? 1 : 0;
        this.glows[i] += (target - this.glows[i]) * 0.08;
        if (s.type === "lantern" || s.type === "bridge") this.drawLantern(s.x, s.y, this.glows[i], time, i);
        else this.drawWindowGlow(s.x, s.y, this.glows[i]);
      });

      // fireflies
      this.fireflies.forEach(f => {
        const x = (f.x + Math.sin(time * f.sp + f.p) * f.a) * W;
        const y = (f.y + Math.cos(time * f.sp * 0.7 + f.p) * f.a * 0.6) * H;
        const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 2 + f.p * 3));
        const g = c.createRadialGradient(x, y, 0, x, y, 7);
        g.addColorStop(0, "rgba(255, 214, 120, " + a + ")"); g.addColorStop(1, "rgba(255, 214, 120, 0)");
        c.fillStyle = g; c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill();
      });
    },
    drawBridge() {
      const c = this.ctx, W = this.w, H = this.h;
      const x0 = W * 0.30, x1 = W * 0.68, yTop = H * 0.80, yBot = H * 0.845;
      c.fillStyle = "#4a4742";
      c.beginPath();
      c.moveTo(x0, yBot); c.lineTo(x0, yTop);
      c.quadraticCurveTo(W * 0.49, yTop - H * 0.035, x1, yTop);
      c.lineTo(x1, yBot);
      c.quadraticCurveTo(W * 0.49, yBot - H * 0.03, x0, yBot);
      c.closePath(); c.fill();
      // arch opening
      c.fillStyle = "#0a1622";
      c.beginPath();
      c.moveTo(W * 0.43, H * 0.90);
      c.lineTo(W * 0.43, H * 0.855);
      c.quadraticCurveTo(W * 0.49, H * 0.815, W * 0.55, H * 0.855);
      c.lineTo(W * 0.55, H * 0.90);
      c.closePath(); c.fill();
      // stones
      c.strokeStyle = "rgba(20, 18, 16, 0.45)"; c.lineWidth = 0.8;
      for (let i = 1; i < 9; i++) { const x = x0 + (x1 - x0) * i / 9; c.beginPath(); c.moveTo(x, yTop - 2); c.lineTo(x, yBot - 1); c.stroke(); }
    },
    drawCottage(cx, baseY, w, variant) {
      const c = this.ctx, h = w * 0.55;
      const x = cx - w / 2, y = baseY - h;
      // wall
      c.fillStyle = variant === 1 ? "#5b5852" : "#54514c";
      c.fillRect(x, y, w, h);
      c.strokeStyle = "rgba(25, 22, 20, 0.35)"; c.lineWidth = 0.7;
      for (let r = 1; r < 4; r++) { c.beginPath(); c.moveTo(x, y + h * r / 4); c.lineTo(x + w, y + h * r / 4); c.stroke(); }
      // roof
      c.fillStyle = variant === 2 ? "#3a2e2a" : "#332a28";
      c.beginPath(); c.moveTo(x - w * 0.08, y + 2); c.lineTo(cx, y - h * 0.62); c.lineTo(x + w + w * 0.08, y + 2); c.closePath(); c.fill();
      // chimney
      c.fillStyle = "#4a4640"; c.fillRect(cx + w * 0.22, y - h * 0.55, w * 0.1, h * 0.4);
      // door
      c.fillStyle = "#2a1d16";
      const dw = w * 0.16, dh = h * 0.5;
      c.beginPath(); c.moveTo(cx + w * 0.18 - dw / 2 + dw, baseY); c.lineTo(cx + w * 0.18 - dw / 2, baseY); c.lineTo(cx + w * 0.18 - dw / 2, baseY - dh * 0.7); c.quadraticCurveTo(cx + w * 0.18, baseY - dh * 1.05, cx + w * 0.18 + dw / 2, baseY - dh * 0.7); c.closePath(); c.fill();
      // window frame (dark glass when unlit)
      const ww = w * 0.2, wh = h * 0.36;
      const wx = cx - w * 0.2 - ww / 2, wy = y + h * 0.3;
      c.fillStyle = "#1b2430"; c.fillRect(wx, wy, ww, wh);
      c.strokeStyle = "#2e2620"; c.lineWidth = 1.5; c.strokeRect(wx, wy, ww, wh);
      c.beginPath(); c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh); c.moveTo(wx, wy + wh / 2); c.lineTo(wx + ww, wy + wh / 2); c.stroke();
      // store window center for glow
      const idx = variant === 0 ? 0 : variant === 1 ? 2 : 4;
      if (this.spots[idx]) { this.spots[idx].x = wx + ww / 2; this.spots[idx].y = wy + wh / 2; this.spots[idx].ww = ww; this.spots[idx].wh = wh; }
    },
    drawWindowGlow(x, y, g) {
      const c = this.ctx;
      const s = this.spots.find(p => p.x === x && p.y === y) || {};
      const ww = s.ww || 18, wh = s.wh || 14;
      if (g > 0.02) {
        const rg = c.createRadialGradient(x, y, 2, x, y, ww * 3.2);
        rg.addColorStop(0, "rgba(255, 200, 110, " + 0.55 * g + ")"); rg.addColorStop(1, "rgba(255, 200, 110, 0)");
        c.fillStyle = rg; c.beginPath(); c.arc(x, y, ww * 3.2, 0, Math.PI * 2); c.fill();
        c.fillStyle = "rgba(255, 206, 120, " + g + ")"; c.fillRect(x - ww / 2, y - wh / 2, ww, wh);
        c.strokeStyle = "#2e2620"; c.lineWidth = 1.5; c.strokeRect(x - ww / 2, y - wh / 2, ww, wh);
        c.beginPath(); c.moveTo(x, y - wh / 2); c.lineTo(x, y + wh / 2); c.moveTo(x - ww / 2, y); c.lineTo(x + ww / 2, y); c.stroke();
      } else {
        // subtle hint ring
        c.strokeStyle = "rgba(246, 223, 160, 0.35)"; c.lineWidth = 1; c.setLineDash([2, 3]);
        c.beginPath(); c.arc(x, y, Math.max(ww, wh) * 0.95, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
      }
    },
    drawLantern(x, y, g, time, i) {
      const c = this.ctx;
      const s = Math.max(0.8, Math.min(this.w / 390, 1.5));
      const post = (i >= 6 ? 16 : 26) * s;
      c.strokeStyle = "#1d1a17"; c.lineWidth = 2.2 * s;
      c.beginPath(); c.moveTo(x, y + 6 * s); c.lineTo(x, y + post); c.stroke();
      if (g > 0.02) {
        const flick = 1 + Math.sin(time * 6 + i) * 0.04;
        const R = 46 * s * flick;
        const rg = c.createRadialGradient(x, y, 2, x, y, R);
        rg.addColorStop(0, "rgba(255, 206, 120, " + 0.75 * g + ")"); rg.addColorStop(0.4, "rgba(255, 184, 90, " + 0.28 * g + ")"); rg.addColorStop(1, "rgba(255, 184, 90, 0)");
        c.fillStyle = rg; c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.fill();
      }
      // lantern head
      c.fillStyle = g > 0.5 ? "#ffd98a" : "#3a3632";
      c.fillRect(x - 5 * s, y - 7 * s, 10 * s, 13 * s);
      c.strokeStyle = "#15120f"; c.lineWidth = 1.4 * s; c.strokeRect(x - 5 * s, y - 7 * s, 10 * s, 13 * s);
      c.fillStyle = "#15120f";
      c.beginPath(); c.moveTo(x - 7 * s, y - 7 * s); c.lineTo(x, y - 12 * s); c.lineTo(x + 7 * s, y - 7 * s); c.closePath(); c.fill();
      if (g <= 0.5) {
        c.strokeStyle = "rgba(246, 223, 160, 0.4)"; c.lineWidth = 1; c.setLineDash([2, 3]);
        c.beginPath(); c.arc(x, y, 14 * s, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
      }
    },
    drawWishStar(x, y, time, i) {
      const c = this.ctx;
      const tw = 0.6 + 0.4 * Math.sin(time * 2.2 + i * 1.3);
      const R = 16;
      const g = c.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, "rgba(255, 226, 150, " + 0.8 * tw + ")"); g.addColorStop(1, "rgba(255, 226, 150, 0)");
      c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.fill();
      c.save(); c.translate(x, y); c.fillStyle = "#fff1c2";
      c.beginPath();
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; const r = k % 2 === 0 ? 5.5 : 2.2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      c.closePath(); c.fill(); c.restore();
    },
    updateShooters(now) {
      const c = this.ctx;
      if (now - this.lastShot > this.nextShotIn) {
        this.lastShot = now; this.nextShotIn = 5000 + Math.random() * 5000;
        this.spawnShooter();
      }
      this.shooters = this.shooters.filter(s => now - s.born < s.life);
      this.shooters.forEach(s => {
        const p = (now - s.born) / s.life;
        const x = s.x + s.dx * p, y = s.y + s.dy * p;
        s.cx = x; s.cy = y;
        const alpha = p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85;
        const grad = c.createLinearGradient(x, y, x - s.dx * 0.18, y - s.dy * 0.18);
        grad.addColorStop(0, "rgba(255, 236, 180, " + 0.95 * alpha + ")"); grad.addColorStop(1, "rgba(255, 236, 180, 0)");
        c.strokeStyle = grad; c.lineWidth = 2; c.lineCap = "round";
        c.beginPath(); c.moveTo(x, y); c.lineTo(x - s.dx * 0.18, y - s.dy * 0.18); c.stroke();
        const g = c.createRadialGradient(x, y, 0, x, y, 12);
        g.addColorStop(0, "rgba(255, 244, 210, " + alpha + ")"); g.addColorStop(1, "rgba(255, 244, 210, 0)");
        c.fillStyle = g; c.beginPath(); c.arc(x, y, 12, 0, Math.PI * 2); c.fill();
      });
    },
    spawnShooter() {
      const W = this.w, H = this.h;
      const fromLeft = Math.random() < 0.5;
      this.shooters.push({
        x: fromLeft ? W * (0.05 + Math.random() * 0.3) : W * (0.6 + Math.random() * 0.3),
        y: H * (0.04 + Math.random() * 0.15),
        dx: (fromLeft ? 1 : -1) * W * (0.45 + Math.random() * 0.2),
        dy: H * (0.22 + Math.random() * 0.12),
        born: performance.now(), life: 2600, cx: -100, cy: -100
      });
    },
    onTap(e) {
      Audio.init();
      const r = this.canvas.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      // shooting star?
      for (const s of this.shooters) {
        if (Math.hypot(s.cx - x, s.cy - y) < 34) { openWish(); Audio.chord([10, 12, 13], 0.08, 0.12); return; }
      }
      // wish star?
      for (let i = 0; i < this.wishStars.length; i++) {
        const w = this.wishStars[i];
        if (Math.hypot(w.x * this.w - x, w.y * this.h - y) < 20) { showWish(i); Audio.note(13, 0.14); return; }
      }
      // light spots
      let best = -1, bd = 1e9;
      this.spots.forEach((s, i) => { const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = i; } });
      if (best >= 0 && bd < Math.max(30, this.w * 0.075)) this.light(best);
    },
    light(i) {
      if (this.lit[i]) { Audio.note(5 + i, 0.12); showAffirmation(AFFIRMATIONS[i]); return; }
      this.lit[i] = true;
      Audio.note(5 + i, 0.22);
      showAffirmation(AFFIRMATIONS[i]);
      const n = this.lit.filter(Boolean).length;
      $("#valleyCount").innerHTML = "Svetla: <b>" + n + "</b> / 8";
      $("#valleyHint").classList.add("gone");
      if (n === 8 && !this.celebrated) {
        this.celebrated = true;
        setTimeout(() => { $("#celebration").hidden = false; Audio.chord([5, 7, 8, 10, 12], 0.12, 0.16); }, 700);
      }
    },
    resetNight() {
      this.lit = new Array(8).fill(false); this.celebrated = false;
      $("#valleyCount").innerHTML = "Svetla: <b>0</b> / 8";
      $("#celebration").hidden = true;
      showAffirmation("Nova zvezdana noć počinje, Ana. Fenjeri čekaju tvoj dodir.");
      Audio.chord([12, 10, 8], 0.1, 0.12);
    },
    addWish(text) {
      // place in sky area, avoid edges
      let x, y, tries = 0;
      do { x = 0.08 + Math.random() * 0.84; y = 0.06 + Math.random() * 0.42; tries++; }
      while (tries < 20 && this.wishStars.some(w => Math.hypot(w.x - x, (w.y - y) * 1.5) < 0.08));
      this.wishStars.push({ x, y, text, at: Date.now() });
      store.set("cik.wishes", this.wishStars);
      this.updateWishUI();
    },
    updateWishUI() {
      $("#wishCount").innerHTML = "Tvoje želje svetle na nebu: <b>" + this.wishStars.length + "</b>";
      const ul = $("#wishList"); ul.innerHTML = "";
      this.wishStars.slice(-6).reverse().forEach((w) => {
        const idx = this.wishStars.indexOf(w);
        const li = document.createElement("li");
        const b = document.createElement("button"); b.type = "button"; b.textContent = w.text;
        b.addEventListener("click", () => showWish(idx));
        li.appendChild(b); ul.appendChild(li);
      });
    }
  };

  function showAffirmation(text) {
    const box = $("#affirmation");
    $("#affirmationText").textContent = text;
    box.classList.remove("pulse"); void box.offsetWidth; box.classList.add("pulse");
  }
  $("#freshNight").addEventListener("click", () => Valley.resetNight());

  /* lucky four-leaf clover */
  const LUCKY = [
    "Pronašla si detelinu sa 4 lista — neka ti donese sreću, mir i dobre vesti, Ana!",
    "Četiri lista, četiri želje: sreća, zdravlje, mir i ljubav. Sve to ti želi ova dolina, Ana.",
    "Irska ti šalje svoju najsrećniju detelinu. Neka ti sutra donese osmeh i lepe vesti, Ana!",
    "Detelina sa 4 lista sija samo za tebe. Sreća je već na putu ka tebi, Ana.",
    "Ko pronađe detelinu sa 4 lista, tog sreća prati. Ti si je pronašla, Ana — neka te prati svuda!"
  ];
  let luckyIdx = 0;
  $("#cloverBtn").addEventListener("click", () => {
    Audio.init();
    Audio.chord([8, 10, 12, 13, 15], 0.07, 0.15);
    const btn = $("#cloverBtn");
    btn.classList.remove("lucky"); void btn.offsetWidth; btn.classList.add("lucky");
    setTimeout(() => btn.classList.remove("lucky"), 1200);
    const box = $("#cloverSparks");
    const colors = ["#5fe08a", "#f6dfa0", "#9ff5b8", "#e9cd86", "#2fbf63", "#fff3c4"];
    for (let i = 0; i < 16; i++) {
      const s = document.createElement("span");
      s.className = "clover-spark";
      const a = (Math.PI * 2 * i) / 16 + Math.random() * 0.3;
      const d = 34 + Math.random() * 34;
      s.style.setProperty("--dx", (Math.cos(a) * d).toFixed(1) + "px");
      s.style.setProperty("--dy", (Math.sin(a) * d - 10).toFixed(1) + "px");
      s.style.background = colors[i % colors.length];
      s.style.animationDelay = (Math.random() * 0.12).toFixed(2) + "s";
      box.appendChild(s);
      setTimeout(() => s.remove(), 1400);
    }
    showAffirmation(LUCKY[luckyIdx % LUCKY.length]);
    luckyIdx++;
  });

  /* wish modal */
  let lastFocus = null;
  function openModal(id) { lastFocus = document.activeElement; $("#" + id).hidden = false; }
  function closeModal(id) { $("#" + id).hidden = true; if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  function openWish() { openModal("wishModal"); setTimeout(() => $("#wishInput").focus({ preventScroll: true }), 50); }
  function showWish(i) { const w = Valley.wishStars[i]; if (!w) return; $("#wishViewText").textContent = "„" + w.text + "“"; openModal("wishViewModal"); }
  $("#wishBtn").addEventListener("click", () => { Audio.init(); Valley.spawnShooter(); Audio.chord([10, 12, 13], 0.08, 0.12); openWish(); });
  $$("[data-close]").forEach(b => b.addEventListener("click", () => closeModal(b.dataset.close)));
  $$(".modal").forEach(m => m.addEventListener("click", (e) => { if (e.target === m) closeModal(m.id); }));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") $$(".modal").forEach(m => { if (!m.hidden) closeModal(m.id); }); });

  $("#wishForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("#wishInput");
    const text = input.value.trim();
    if (!text) { input.focus(); return; }
    Valley.addWish(text);
    input.value = "";
    closeModal("wishModal");
    Audio.chord([8, 10, 12, 13, 15], 0.09, 0.13);
    launchWishStar();
    showAffirmation("Tvoja želja je poletela među zvezde i tamo će svetleti, Ana.");
  });
  function launchWishStar() {
    const el = document.createElement("div");
    el.className = "wish-launch"; el.textContent = "✦";
    const startX = window.innerWidth / 2, startY = window.innerHeight * 0.55;
    el.style.left = startX + "px"; el.style.top = startY + "px";
    document.body.appendChild(el);
    const rect = Valley.canvas.getBoundingClientRect();
    const w = Valley.wishStars[Valley.wishStars.length - 1];
    requestAnimationFrame(() => {
      const tx = rect.left + w.x * rect.width - startX;
      const ty = rect.top + w.y * rect.height - startY;
      el.style.transform = "translate(" + tx + "px, " + ty + "px) scale(1.3)";
    });
    setTimeout(() => { el.style.opacity = "0"; }, 1200);
    setTimeout(() => el.remove(), 1600);
  }

  /* ======================= MAPA ======================= */
  const MAP_SPOTS = [
    { id: "sove", name: "Kula sova", x: 78, y: 122, icon: "owl",
      q: "Šta sove čuvaju u kuli dok dolina spava?",
      a: ["Zlatni ključ od podruma", "Tihe priče koje čekaju svetlost fenjera", "Prazan kavez bez pesme"], correct: 1,
      ok: "Tačno! Sove ti poveravaju tihu priču i zlatni pečat." },
    { id: "most", name: "Stari kameni most", x: 284, y: 126, icon: "bridge",
      q: "Šta kameni most spaja pod mesečinom?",
      a: ["Dva oblaka koja prolaze", "Dve staze koje se nikad ne sretnu", "Dve obale iste mirne doline"], correct: 2,
      ok: "Tačno! Most spaja obale, a tebi daruje zlatni pečat." },
    { id: "biblioteka", name: "Tajna biblioteka", x: 88, y: 408, icon: "book",
      q: "Koja knjiga se u biblioteci otvara samo noću?",
      a: ["Ona čije stranice mirišu na mahovinu i zvezdani prah", "Sveska bez ijednog slova", "Spisak ugašenih sveća"], correct: 0,
      ok: "Tačno! Knjiga se otvorila i ostavila zlatni pečat." },
    { id: "vrt", name: "Vrt zvezdanog bilja", x: 274, y: 408, icon: "leaf",
      q: "Šta tiho svetli u vrtu kad zvezde zasijaju?",
      a: ["Kamen bez mirisa", "Suvo lišće uz stazu", "Srebrno bilje koje čuva noćni mir"], correct: 2,
      ok: "Tačno! Srebrno bilje zasvetli i poklanja ti zlatni pečat." },
    { id: "dvorana", name: "Dvorana fenjera", x: 180, y: 420, icon: "lantern",
      q: "Čime se pali fenjer u dvorani?",
      a: ["Glasnim zvonom", "Nežnim dodirom i toplom željom", "Hladnim vetrom sa brda"], correct: 1,
      ok: "Tačno! Fenjer se pali nežnošću, a dvorana ti daje zlatni pečat." }
  ];
  const ICONS = {
    owl: '<path class="spot-icon" d="M-6 5 V-2 a6 6 0 0 1 12 0 V5 Z M-6 -6 l2 3 M6 -6 l-2 3 M-3 -1 a1.5 1.5 0 1 0 0.1 0 M3 -1 a1.5 1.5 0 1 0 0.1 0 M0 1 l-1.5 2 h3 Z"/>',
    bridge: '<path class="spot-icon" d="M-8 4 V-1 Q0 -6 8 -1 V4 M-4 4 V1 a4 4 0 0 1 8 0 V4 M-9 -1 H9"/>',
    book: '<path class="spot-icon" d="M0 -4 Q-4 -6 -8 -5 V5 Q-4 4 0 6 Q4 4 8 5 V-5 Q4 -6 0 -4 Z M0 -4 V6"/>',
    leaf: '<path class="spot-icon" d="M-6 6 C-8 -2 -2 -7 7 -6 C7 2 2 7 -6 6 Z M-6 6 L4 -3"/>',
    lantern: '<path class="spot-icon" d="M-4 -3 h8 v9 h-8 Z M-5 -3 L0 -7 L5 -3 M0 -7 V-9 M-2 1 h4"/>'
  };

  const MapGame = {
    open: false, solved: new Set(),
    init() {
      const g = $("#spots");
      MAP_SPOTS.forEach((s, i) => {
        const el = document.createElementNS("http://www.w3.org/2000/svg", "g");
        el.setAttribute("class", "spot"); el.setAttribute("transform", "translate(" + s.x + " " + s.y + ")");
        el.setAttribute("data-spot", s.id); el.setAttribute("tabindex", "0"); el.setAttribute("role", "button");
        el.setAttribute("aria-label", s.name);
        const ly = s.y > 300 ? 32 : -24;
        el.innerHTML = '<circle class="spot-glow" r="22"/>' +
          '<circle r="26" fill="transparent"/>' +
          '<circle class="spot-ring" r="14"/>' + ICONS[s.icon] +
          '<text class="map-label" y="' + ly + '" text-anchor="middle">' + s.name + '</text>' +
          '<g class="seal-stamp" transform="translate(11 10)"><circle r="8" fill="url(#sealGrad)" stroke="#6e4c16" stroke-width="0.8"/><path d="M0 -4.5 l1.3 3 3.2 .1 -2.5 2 .9 3.1L0 1.9 -2.9 3.7 -2 0.6 -4.5 -1.4 -1.3 -1.5Z" fill="#6e4c16"/></g>';
        el.addEventListener("click", () => this.tapSpot(i));
        el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this.tapSpot(i); } });
        g.appendChild(el);
      });
      this.buildFootsteps();
      $("#unlockMap").addEventListener("click", () => this.unlock());
      $("#foldMap").addEventListener("click", () => this.fold());
      $("#parchment").classList.add("sealed");
    },
    buildFootsteps() {
      const fg = $("#footsteps");
      ["pathA", "pathB", "pathC", "pathD", "pathE"].forEach((pid, pi) => {
        const path = $("#" + pid);
        const len = path.getTotalLength();
        const n = 7;
        for (let k = 1; k <= n; k++) {
          const d = len * (k / (n + 1));
          const p = path.getPointAtLength(d);
          const p2 = path.getPointAtLength(Math.min(len, d + 1));
          const ang = Math.atan2(p2.y - p.y, p2.x - p.x) * 180 / Math.PI + 90;
          const side = k % 2 ? 2.6 : -2.6;
          const nx = Math.cos((ang) * Math.PI / 180) * side, ny = Math.sin((ang) * Math.PI / 180) * side;
          const f = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
          f.setAttribute("class", "foot");
          f.setAttribute("cx", (p.x + nx).toFixed(1)); f.setAttribute("cy", (p.y + ny).toFixed(1));
          f.setAttribute("rx", "1.7"); f.setAttribute("ry", "3.1");
          f.setAttribute("transform", "rotate(" + ang.toFixed(1) + " " + (p.x + nx).toFixed(1) + " " + (p.y + ny).toFixed(1) + ")");
          f.style.animationDelay = ((k - 1) * 0.45 + pi * 0.3).toFixed(2) + "s";
          fg.appendChild(f);
        }
      });
    },
    unlock() {
      if (this.open) return;
      this.open = true;
      Audio.init();
      Audio.chord([5, 8, 10, 12], 0.11, 0.15);
      const p = $("#parchment");
      p.classList.remove("sealed", "folding");
      setTimeout(() => { $("#mapCover").style.opacity = "0"; $("#mapCover").style.pointerEvents = "none"; }, 350);
      setTimeout(() => {
        $$(".spot").forEach(s => s.classList.add("glow"));
        $("#footsteps").classList.add("walking");
        $("#foldMap").hidden = false;
      }, 900);
    },
    fold() {
      if (!this.open) return;
      this.open = false;
      Audio.chord([12, 10, 7, 5], 0.1, 0.13);
      const p = $("#parchment");
      $("#riddle").hidden = true;
      $("#footsteps").classList.remove("walking");
      $$(".spot").forEach(s => s.classList.remove("glow"));
      $("#mapCover").style.opacity = ""; $("#mapCover").style.pointerEvents = "";
      p.classList.add("folding");
      setTimeout(() => { p.classList.remove("folding"); p.classList.add("sealed"); $("#foldMap").hidden = true; }, 900);
    },
    tapSpot(i) {
      if (!this.open) return;
      const s = MAP_SPOTS[i];
      Audio.note(6 + i, 0.16);
      const box = $("#riddle");
      box.hidden = false;
      if (this.solved.has(s.id)) {
        box.innerHTML = '<p class="riddle-place">Zlatni pečat</p><h3>' + s.name + '</h3><p class="riddle-feedback ok">Ova tajna je već otkrivena. Pečat sija na mapi.</p>';
      } else {
        box.innerHTML = '<p class="riddle-place">Zagonetka</p><h3>' + s.name + '</h3><p class="riddle-q">' + s.q + '</p>' +
          '<div class="choices">' + s.a.map((t, k) => '<button class="choice" type="button" data-k="' + k + '"><span class="letter">' + "ABC"[k] + '</span><span>' + t + '</span></button>').join("") + '</div>' +
          '<p class="riddle-feedback" id="riddleFeedback"></p>';
        $$(".choice", box).forEach(btn => btn.addEventListener("click", () => this.answer(i, +btn.dataset.k, btn)));
      }
      setTimeout(() => box.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
    },
    answer(i, k, btn) {
      const s = MAP_SPOTS[i];
      const fb = $("#riddleFeedback");
      if (k === s.correct) {
        btn.classList.add("right");
        this.solved.add(s.id);
        $('.spot[data-spot="' + s.id + '"]').classList.add("solved");
        $("#sealCount").textContent = String(this.solved.size);
        Audio.chord([8, 10, 12, 15], 0.08, 0.15);
        fb.className = "riddle-feedback ok";
        fb.textContent = this.solved.size === 5 ? "Svih pet pečata sija! Mapa ti otkriva da je najveće blago doline mirno veče, Ana." : s.ok;
        $$(".choice").forEach(b => b.disabled = true);
      } else {
        btn.classList.add("wrong");
        Audio.note(3, 0.1);
        fb.className = "riddle-feedback";
        fb.textContent = "Skoro! Pokušaj ponovo, mapa je strpljiva.";
      }
    }
  };

  /* ======================= KUTAK ======================= */
  const Cozy = {
    count: 0,
    reactions: {
      pistaci: ["Doby veselo cvrkuće i klima glavicom. Pistaći su joj omiljeni!", "Dobrinka uzima pistać i zadovoljno ga okreće kljunićem. Hvala ti, Ana!", "Cvrkut, cvrkut! Doby, naša Dobrinka, je presrećna zbog poslastice."],
      moli_kolacic: ["Moli maše repićem i srećno prihvata kolačić.", "Moli poskakuje od radosti. Kolačić je nestao u trenu!"],
      moli_mazenje: ["Moli se privija uz tvoju ruku i uživa u maženju.", "Moli ti uzvraća najtoplijim pogledom. Maženje je primljeno sa ljubavlju."],
      mama_kolacic: ["Mia dostojanstveno prima kolačić, kao prava gazdarica kuće.", "Mia odobrava poslasticu i zadovoljno maše repom."],
      mama_mazenje: ["Mia, gazdarica kuće, zadovoljno se naslanja. Maženje je prihvaćeno.", "Mia ti dozvoljava maženje, a to je velika čast."],
      kakao: ["Topli kakao se puši u tvojoj šolji. Uzmi gutljaj i pusti da te veče ušuška, Ana.", "Kakao je spreman, topao i sladak. Ovo je tvoj trenutak mira."],
      caj: ["Biljni čaj miriše na livadu i mir. Neka te ugreje iznutra, Ana.", "Šolja biljnog čaja i tišina. Ništa više ti večeras ne treba."],
      pivo: ["Hladno svetlo pivo sa belom penom, pod irskim zvezdama. Živeli, Ana!", "Svetlo pivo, zlatno i osvežavajuće. Irska bi bila ponosna na ovaj izbor, Ana.", "Cink! Krigla svetlog piva za tebe. Nazdravi mirnom večeru pod zvezdama."]
    },
    pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; },
    init() {
      this.count = store.get("cik.cozy", 0) || 0;
      this.render();
      $$("[data-treat]").forEach(b => b.addEventListener("click", () => this.treat(b)));
      $$("[data-drink]").forEach(b => b.addEventListener("click", () => this.drink(b.dataset.drink)));
    },
    render() {
      $("#cozyCount").textContent = String(this.count);
      const hearts = Math.min(10, this.count);
      $("#cozyHearts").textContent = "♥".repeat(hearts) + "♡".repeat(10 - hearts);
    },
    bump() { this.count++; store.set("cik.cozy", this.count); this.render(); },
    say(text) {
      const box = $("#cozyReaction");
      $("#cozyText").textContent = text;
      box.classList.remove("pulse"); void box.offsetWidth; box.classList.add("pulse");
    },
    floaties(stage, chars) {
      for (let i = 0; i < 5; i++) {
        const f = document.createElement("span");
        f.className = "floaty"; f.textContent = chars[i % chars.length];
        f.style.left = (20 + Math.random() * 60) + "%";
        f.style.bottom = (30 + Math.random() * 30) + "%";
        f.style.animationDelay = (i * 0.12) + "s";
        stage.appendChild(f);
        setTimeout(() => f.remove(), 2000 + i * 120);
      }
    },
    animate(el, cls) { el.classList.remove(cls); void el.getBoundingClientRect(); el.classList.add(cls); setTimeout(() => el.classList.remove(cls), 1800); },
    treat(btn) {
      Audio.init();
      const kind = btn.dataset.treat;
      this.bump();
      if (kind === "pistaci") {
        Audio.chirp();
        this.animate($("#stage-tigrica .pet"), "chirp");
        this.floaties($("#stage-tigrica"), ["✦", "♥", "✧"]);
        this.say(this.pick(this.reactions.pistaci));
      } else {
        const who = btn.dataset.who;
        Audio.chord(kind === "mazenje" ? [7, 10, 12] : [8, 12], 0.1, 0.14);
        const pet = $("#stage-" + who + " .pet");
        this.animate(pet, kind === "mazenje" ? "loved" : "bounce");
        this.animate(pet, "wag");
        this.floaties($("#stage-" + who), kind === "mazenje" ? ["♥", "💛", "♥"] : ["✦", "♥", "✧"]);
        this.say(this.pick(this.reactions[who + "_" + kind]));
      }
    },
    drink(kind) {
      Audio.init();
      this.bump();
      const cup = $("#cupSvg");
      const beer = $("#beerSvg");
      const stage = $("#cupStage");
      $$("[data-drink]").forEach(b => b.classList.toggle("active", b.dataset.drink === kind));
      if (kind === "pivo") {
        Audio.clink();
        cup.setAttribute("hidden", "");
        cup.classList.remove("steaming");
        beer.removeAttribute("hidden");
        this.animate(beer, "pour");
        this.animate(stage, "fizzing");
        $("#cupTitle").textContent = "Čaša za tebe";
        this.floaties(stage, ["✦", "✧", "⋆"]);
      } else {
        Audio.chord([5, 8, 10], 0.14, 0.12);
        beer.setAttribute("hidden", "");
        beer.classList.remove("pour");
        stage.classList.remove("fizzing");
        cup.removeAttribute("hidden");
        $("#drink").style.fill = kind === "kakao" ? "#5a3a22" : "#9aa85a";
        cup.classList.add("steaming");
        $("#cupTitle").textContent = "Šolja za tebe";
        this.floaties(stage, ["♨", "✦"]);
      }
      this.say(this.pick(this.reactions[kind]));
    }
  };

  /* ======================= TAROT ======================= */
  const TAROT = [
    { name: "Zvezda", keys: "Nada · Mir · Isceljenje", art: "star", text: "Zvezda donosi tiho svetlo posle dugog dana. Podseća te da je nada uvek tu, čak i kad je ne vidiš odmah.", advice: "Večeras pusti jednu lepu želju i veruj da ima svoj put." },
    { name: "Mesec", keys: "Intuicija · Snovi · Nežnost", art: "moon", text: "Mesec osvetljava ono što osećaš, a ne izgovaraš. Tvoja intuicija večeras govori tiho, ali jasno.", advice: "Pre spavanja zapiši jedan osećaj koji te prati. Biće ti lakše." },
    { name: "Sunce", keys: "Radost · Jasnoća · Toplina", art: "sun", text: "Sunce donosi toplinu i jednostavnu radost. Podseća te da i male stvari mogu da obasjaju ceo dan.", advice: "Seti se jedne lepe stvari iz današnjeg dana i zadrži je uz sebe." },
    { name: "Carica", keys: "Nega · Obilje · Stvaranje", art: "empress", text: "Carica govori o brizi i stvaranju. Sve što neguješ s ljubavlju, polako raste i donosi plod.", advice: "Večeras pokloni malo nežnosti i sebi, ne samo drugima." },
    { name: "Čarobnjak", keys: "Namera · Veština · Početak", art: "magician", text: "Čarobnjak te podseća da već imaš sve što ti je potrebno. Tvoje ideje imaju snagu da postanu stvarnost.", advice: "Izaberi jednu malu nameru za sutra i izgovori je naglas." },
    { name: "Točak sreće", keys: "Promena · Tok · Prilika", art: "wheel", text: "Točak se okreće i donosi promenu. Ono što je stajalo, ponovo kreće, a nove prilike dolaze tišim putem.", advice: "Dozvoli sebi da ne kontrolišeš sve. Neke stvari se same slože." },
    { name: "Snaga", keys: "Blagost · Hrabrost · Strpljenje", art: "strength", text: "Snaga nije u glasnoći, već u blagosti i istrajnosti. Ti si jača nego što misliš, Ana.", advice: "Budi nežna prema sebi večeras. To je takođe hrabrost." },
    { name: "Ljubavnici", keys: "Sklad · Izbor srca · Povezanost", art: "lovers", text: "Ljubavnici govore o skladu i izborima koji dolaze iz srca. Oko tebe su oni koji te vole, i oni koji te čekaju kraj kamina.", advice: "Pošalji toplu misao nekome ko ti je drag." },
    { name: "Pustinjak", keys: "Tišina · Mudrost · Unutrašnje svetlo", art: "hermit", text: "Pustinjak nosi fenjer i pokazuje da je odgovor često u tišini. Malo samoće večeras može da ti donese jasnoću.", advice: "Ugasi brige na trenutak i poslušaj sopstvene misli." },
    { name: "Svet", keys: "Celina · Završetak · Ispunjenje", art: "world", text: "Svet označava celinu i lep završetak jednog kruga. Ono što si započela dobija svoj smisao.", advice: "Zahvali sebi za sve što si danas uradila." },
    { name: "Umerenost", keys: "Ravnoteža · Strpljenje · Sklad", art: "temperance", text: "Umerenost spaja suprotnosti i donosi ravnotežu. Sve dolazi u pravo vreme, kap po kap, bez žurbe.", advice: "Pronađi sredinu između rada i odmora. Veče je za odmor." },
    { name: "Luda", keys: "Novi početak · Poverenje · Lakoća", art: "fool", text: "Luda kreće na put sa lakim srcem i poverenjem. Novi početak ne traži savršen plan, već hrabar korak.", advice: "Dozvoli sebi malo igre i radoznalosti, kao dete pod zvezdama." }
  ];

  function tarotArt(kind) {
    const G = "#e9cd86";
    const s = 'fill="none" stroke="' + G + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
    const f = 'fill="' + G + '"';
    const star = (x, y, r) => { let p = ""; for (let k = 0; k < 8; k++) { const a = -Math.PI / 2 + k * Math.PI / 4; const rr = k % 2 ? r * 0.42 : r; p += (k ? "L" : "M") + (x + Math.cos(a) * rr).toFixed(1) + " " + (y + Math.sin(a) * rr).toFixed(1); } return '<path d="' + p + 'Z" ' + s + "/>"; };
    switch (kind) {
      case "star": return star(60, 78, 26) + '<path d="M60 118 C50 128 44 134 40 146 M60 118 V150" ' + s + '/><circle cx="34" cy="50" r="1.6" ' + f + '/><circle cx="88" cy="46" r="1.6" ' + f + '/><circle cx="92" cy="104" r="1.4" ' + f + '/><circle cx="28" cy="100" r="1.4" ' + f + '/>' + star(30, 70, 5) + star(90, 72, 5);
      case "moon": return '<path d="M70 46 a34 34 0 1 0 14 62 a28 28 0 0 1 -14 -62z" ' + s + '/><circle cx="40" cy="52" r="1.5" ' + f + '/>' + star(86, 120, 6) + '<path d="M30 140 Q60 132 90 140" ' + s + "/>";
      case "sun": return '<circle cx="60" cy="88" r="22" ' + s + '/><circle cx="60" cy="88" r="14" ' + s + ' opacity="0.6"/>' + Array.from({ length: 12 }, (_, k) => { const a = k * Math.PI / 6; return '<path d="M' + (60 + Math.cos(a) * 28).toFixed(1) + " " + (88 + Math.sin(a) * 28).toFixed(1) + " L" + (60 + Math.cos(a) * (k % 2 ? 36 : 42)).toFixed(1) + " " + (88 + Math.sin(a) * (k % 2 ? 36 : 42)).toFixed(1) + '" ' + s + "/>"; }).join("");
      case "empress": return '<path d="M36 70 L44 52 L52 64 L60 46 L68 64 L76 52 L84 70 Z" ' + s + '/><path d="M36 70 H84" ' + s + '/><circle cx="60" cy="100" r="16" ' + s + '/><path d="M60 116 V146 M48 132 H72" ' + s + '/><path d="M60 146 C50 140 46 130 50 124 M60 146 C70 140 74 130 70 124" ' + s + "/>";
      case "magician": return '<path d="M46 62 C46 52 56 52 60 62 C64 52 74 52 74 62 C74 72 64 72 60 62 C56 72 46 72 46 62 Z" ' + s + '/><path d="M40 140 L80 84" ' + s + '/><path d="M80 84 l6 -8" ' + s + "/>" + star(40, 140, 6) + '<path d="M34 104 H50 M42 96 V112" ' + s + "/>";
      case "wheel": return '<circle cx="60" cy="92" r="36" ' + s + '/><circle cx="60" cy="92" r="26" ' + s + '/><circle cx="60" cy="92" r="6" ' + s + "/>" + Array.from({ length: 8 }, (_, k) => { const a = k * Math.PI / 4; return '<path d="M' + (60 + Math.cos(a) * 6).toFixed(1) + " " + (92 + Math.sin(a) * 6).toFixed(1) + " L" + (60 + Math.cos(a) * 36).toFixed(1) + " " + (92 + Math.sin(a) * 36).toFixed(1) + '" ' + s + "/>"; }).join("") + star(60, 44, 5);
      case "strength": return '<path d="M46 64 C46 54 56 54 60 64 C64 54 74 54 74 64 C74 74 64 74 60 64 C56 74 46 74 46 64 Z" ' + s + '/><circle cx="60" cy="108" r="22" ' + s + "/>" + Array.from({ length: 10 }, (_, k) => { const a = k * Math.PI / 5; return '<path d="M' + (60 + Math.cos(a) * 24).toFixed(1) + " " + (108 + Math.sin(a) * 24).toFixed(1) + " L" + (60 + Math.cos(a) * 32).toFixed(1) + " " + (108 + Math.sin(a) * 32).toFixed(1) + '" ' + s + "/>"; }).join("") + '<circle cx="52" cy="104" r="1.8" ' + f + '/><circle cx="68" cy="104" r="1.8" ' + f + '/><path d="M55 114 Q60 118 65 114" ' + s + "/>";
      case "lovers": return '<circle cx="46" cy="96" r="18" ' + s + '/><circle cx="74" cy="96" r="18" ' + s + "/>" + star(60, 56, 9) + '<path d="M60 128 C54 122 50 118 50 114 a5 5 0 0 1 10 -1 a5 5 0 0 1 10 1 c0 4 -4 8 -10 14z" ' + s + "/>";
      case "hermit": return '<path d="M60 44 V56" ' + s + '/><rect x="48" y="56" width="24" height="32" rx="3" ' + s + '/><path d="M44 56 H76 L70 50 H50 Z" ' + s + '/><path d="M60 64 l3 8 -3 8 -3 -8z" ' + s + '/><path d="M40 146 L60 100 L80 146" ' + s + "/>" + star(88, 50, 5);
      case "world": return '<ellipse cx="60" cy="94" rx="26" ry="44" ' + s + "/>" + star(60, 94, 16) + '<path d="M34 70 C24 90 28 120 40 134 M86 70 C96 90 92 120 80 134" ' + s + '/><path d="M30 60 q6 -6 12 0 M78 60 q6 -6 12 0" ' + s + "/>";
      case "temperance": return '<path d="M34 70 h20 l-3 16 a7 7 0 0 1 -14 0 Z" ' + s + '/><path d="M66 112 h20 l-3 16 a7 7 0 0 1 -14 0 Z" ' + s + '/><path d="M54 80 C66 84 62 104 66 118" ' + s + ' stroke-dasharray="2 3"/>' + star(60, 48, 6) + '<path d="M40 146 H80" ' + s + "/>";
      case "fool": return '<circle cx="52" cy="70" r="8" ' + s + '/><path d="M52 78 L58 110 L74 124 M58 110 L44 126 M54 90 L72 84 M54 92 L40 100" ' + s + '/><path d="M30 146 L92 136" ' + s + "/>" + star(86, 56, 8) + '<circle cx="34" cy="60" r="1.5" ' + f + "/>";
    }
    return "";
  }

  function cardFaceSVG(card, num) {
    return '<svg viewBox="0 0 120 198" preserveAspectRatio="none" aria-hidden="true">' +
      '<defs><linearGradient id="faceBg' + num + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#10382b"/><stop offset="1" stop-color="#08211a"/></linearGradient></defs>' +
      '<rect width="120" height="198" rx="10" fill="url(#faceBg' + num + ')"/>' +
      '<rect x="6" y="6" width="108" height="186" rx="7" fill="none" stroke="#d9b96a" stroke-width="1.4"/>' +
      '<rect x="10" y="10" width="100" height="178" rx="5" fill="none" stroke="#d9b96a" stroke-width="0.6" opacity="0.7"/>' +
      '<text x="60" y="28" text-anchor="middle" font-family="Cormorant Garamond, serif" font-size="12" fill="#e9cd86" letter-spacing="2">' + num + '</text>' +
      '<g transform="translate(0 6)">' + tarotArt(card.art) + '</g>' +
      '<path d="M30 160 H52 M68 160 H90" stroke="#d9b96a" stroke-width="0.7"/><path d="M60 157 l3 3 -3 3 -3 -3z" fill="#d9b96a"/>' +
      '<text x="60" y="180" text-anchor="middle" font-family="Cormorant Garamond, serif" font-weight="700" font-size="' + (card.name.length > 9 ? 15 : 18) + '" fill="#f6e3ad">' + card.name + '</text>' +
      '</svg>';
  }
  function cardBackSVG(uid) {
    let stars = "";
    const pts = [[22, 30], [98, 30], [22, 168], [98, 168], [60, 24], [60, 174], [30, 99], [90, 99]];
    pts.forEach(([x, y]) => { stars += '<circle cx="' + x + '" cy="' + y + '" r="1.2" fill="#e9cd86" opacity="0.8"/>'; });
    return '<svg viewBox="0 0 120 198" preserveAspectRatio="none" aria-hidden="true">' +
      '<defs><radialGradient id="backBg' + uid + '" cx="50%" cy="50%" r="70%"><stop offset="0" stop-color="#143d30"/><stop offset="1" stop-color="#071d16"/></radialGradient></defs>' +
      '<rect width="120" height="198" rx="10" fill="url(#backBg' + uid + ')"/>' +
      '<rect x="6" y="6" width="108" height="186" rx="7" fill="none" stroke="#d9b96a" stroke-width="1.4"/>' +
      '<rect x="11" y="11" width="98" height="176" rx="5" fill="none" stroke="#d9b96a" stroke-width="0.6" opacity="0.6"/>' +
      stars +
      '<circle cx="60" cy="99" r="34" fill="none" stroke="#d9b96a" stroke-width="1"/>' +
      '<circle cx="60" cy="99" r="28" fill="none" stroke="#d9b96a" stroke-width="0.6" opacity="0.7"/>' +
      '<path d="M70 80 a20 20 0 1 0 8 36 a17 17 0 0 1 -8 -36z" fill="none" stroke="#f1d996" stroke-width="1.6"/>' +
      '<path d="M52 99 l2.4 5.4 5.8 .6 -4.3 4 1.2 5.8 -5.1 -3 -5.1 3 1.2 -5.8 -4.3 -4 5.8 -.6z" fill="#f1d996"/>' +
      '<path d="M60 50 l4 6 -4 6 -4 -6z M60 136 l4 6 -4 6 -4 -6z" fill="none" stroke="#d9b96a" stroke-width="1"/>' +
      '<path d="M20 20 q8 -2 12 6 M100 20 q-8 -2 -12 6 M20 178 q8 2 12 -6 M100 178 q-8 2 -12 -6" fill="none" stroke="#d9b96a" stroke-width="1"/>' +
      '</svg>';
  }
  const ROMAN = ["XVII", "XVIII", "XIX", "III", "I", "X", "VIII", "VI", "IX", "XXI", "XIV", "0"];

  const TarotGame = {
    mode: "one", deck: [], flipped: [],
    init() {
      $("#modeOne").addEventListener("click", () => this.setMode("one"));
      $("#modeThree").addEventListener("click", () => this.setMode("three"));
      $("#shuffleBtn").addEventListener("click", () => this.deal(true));
      this.deal(false);
    },
    setMode(m) {
      this.mode = m;
      $("#modeOne").classList.toggle("active", m === "one");
      $("#modeThree").classList.toggle("active", m === "three");
      $("#modeOne").setAttribute("aria-pressed", String(m === "one"));
      $("#modeThree").setAttribute("aria-pressed", String(m === "three"));
      Audio.note(m === "one" ? 8 : 10, 0.12);
      this.deal(false);
    },
    deal(sound) {
      const idx = TAROT.map((_, i) => i);
      for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
      const n = this.mode === "one" ? 1 : 3;
      // avoid repeating the same first card on reshuffle
      if (sound && this.deck.length && idx[0] === this.deck[0]) { [idx[0], idx[3]] = [idx[3], idx[0]]; }
      this.deck = idx.slice(0, n);
      this.flipped = new Array(n).fill(false);
      const labels = ["Šta nosiš", "Sadašnji trenutak", "Šta dolazi"];
      const spread = $("#spread");
      spread.classList.toggle("three", n === 3);
      spread.innerHTML = "";
      this.deck.forEach((ci, k) => {
        const slot = document.createElement("div"); slot.className = "slot";
        const lab = document.createElement("div"); lab.className = "slot-label"; lab.textContent = n === 3 ? labels[k] : "Karta večeri";
        const btn = document.createElement("button"); btn.type = "button"; btn.className = "tcard"; btn.dataset.k = String(k);
        btn.setAttribute("aria-label", (n === 3 ? labels[k] + ": " : "") + "okreni kartu");
        btn.innerHTML = '<span class="tcard-inner"><span class="tcard-back">' + cardBackSVG(k) + '</span><span class="tcard-face">' + cardFaceSVG(TAROT[ci], ROMAN[ci]) + '</span></span>';
        btn.addEventListener("click", () => this.flip(k));
        slot.appendChild(lab); slot.appendChild(btn); spread.appendChild(slot);
      });
      $("#tarotReadings").innerHTML = "";
      $("#tarotHint").textContent = n === 3 ? "Dodirni svaku kartu da je okreneš." : "Dodirni kartu da je okreneš.";
      if (sound) { Audio.init(); [0, 1, 2, 3, 4].forEach(i => { if (Audio.ctx) Audio.pluck(Audio.scale[5 + (i % 5)], Audio.ctx.currentTime + i * 0.05, 0.08, 1.2); }); }
    },
    flip(k) {
      if (this.flipped[k]) return;
      this.flipped[k] = true;
      Audio.init();
      Audio.chord([5 + k * 2, 8 + k * 2, 10 + k * 2, 12 + k * 2], 0.07, 0.13);
      const btn = $('.tcard[data-k="' + k + '"]');
      btn.classList.add("flipped");
      btn.classList.add("shimmer");
      const card = TAROT[this.deck[k]];
      btn.setAttribute("aria-label", card.name);
      const labels = ["Šta nosiš", "Sadašnji trenutak", "Šta dolazi"];
      setTimeout(() => {
        const r = document.createElement("article"); r.className = "reading";
        r.innerHTML = '<p class="r-pos">' + (this.mode === "three" ? labels[k] : "Karta večeri") + '</p><h3>' + card.name + '</h3><p class="r-keys">' + card.keys + '</p><p>' + card.text + '</p><p class="r-advice">' + card.advice + '</p>';
        const box = $("#tarotReadings");
        // keep readings ordered by position
        r.dataset.k = String(k);
        const after = Array.from(box.children).find(c => +c.dataset.k > k);
        if (after) box.insertBefore(r, after); else box.appendChild(r);
        if (this.flipped.every(Boolean)) $("#tarotHint").textContent = "Karte su progovorile. Promešaj ponovo kad poželiš novu poruku.";
      }, 450);
    }
  };

  /* ======================= FINALE REVEAL ======================= */
  $("#revealFab").addEventListener("click", () => {
    Audio.init(); Audio.chord([8, 10, 12, 15], 0.1, 0.13);
    const body = $("#finaleModalBody");
    if (!body.children.length) body.appendChild($("#studioCard").cloneNode(true));
    openModal("finaleModal");
  });
  $("#finaleScrollBtn").addEventListener("click", () => {
    closeModal("finaleModal");
    $("#finale").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  /* ======================= BOOT ======================= */
  Valley.init();
  MapGame.init();
  Cozy.init();
  TarotGame.init();
  showTab((location.hash || "#dolina").slice(1), false);
  window.addEventListener("hashchange", () => showTab((location.hash || "#dolina").slice(1), false));

  // debug/testing hooks
  window.__cik = { Valley, MapGame, Cozy, TarotGame, Audio, MAP_SPOTS };
})();
