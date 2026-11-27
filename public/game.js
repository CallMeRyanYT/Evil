// E.V.I.L. — 60fps HTML5 Canvas + WebGL GLSL + WebAssembly + XSLT + WebAudio Game Engine
(() => {
  const W = 960, H = 580;
  const $ = (id) => document.getElementById(id);
  const canvas = $("gameCanvas"), ctx = canvas.getContext("2d");
  const glCanvas = $("glslCanvas"), arenaFrame = $("arenaFrame"), popupLayer = $("popupLayer");

  const state = {
    boot: null, langs: [], mode: "gauntlet", running: false, paused: false,
    score: 0, wave: 1, time: 0, conquered: new Set(), activeCurse: null, secondaryCurse: null,
    curseLeft: 0, autoFire: true, muted: false, wasm: null, gl: null, glProg: null,
    selectedId: null, boss: null, shake: 0, keys: {}, mouse: { x: W / 2, y: H / 2, down: false },
    player: { x: W / 2, y: H / 2, vx: 0, vy: 0, hp: 100, maxHp: 100, inv: 0, dashCd: 0, dashT: 0, purgeCd: 0, fireCd: 0, trail: [] },
    bullets: [], eBullets: [], enemies: [], particles: [], mines: [], lasers: [], dropTiles: [], frozenWalls: [], pads: [], orbs: [],
  };

  let audioCtx = null;
  function beep(freqs, dur = 0.12, type = "sawtooth", vol = 0.05) {
    if (state.muted) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const now = audioCtx.currentTime;
      (Array.isArray(freqs) ? freqs : [freqs]).forEach((f, i) => {
        const osc = audioCtx.createOscillator(), g = audioCtx.createGain();
        osc.type = type; osc.frequency.setValueAtTime(f, now + i * 0.04);
        g.gain.setValueAtTime(vol, now + i * 0.04);
        g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.04 + dur);
        osc.connect(g).connect(audioCtx.destination);
        osc.start(now + i * 0.04); osc.stop(now + i * 0.04 + dur + 0.02);
      });
    } catch {}
  }

  function hexToRgb(hex) {
    const h = (hex || "#ff2a5f").replace("#", "");
    const n = parseInt(h.length === 3 ? h.replace(/(.)/g, "$1$1") : h, 16) || 0xff2a5f;
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  async function initGLSL() {
    try {
      const gl = glCanvas.getContext("webgl", { alpha: true, premultipliedAlpha: false });
      const raw = await (await fetch("/evil.glsl")).text();
      const [vSrc, fSrc] = raw.split("// === FRAGMENT ===");
      const compile = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); return sh; };
      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, vSrc));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fSrc));
      gl.linkProgram(prog); gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "aPos");
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      state.gl = gl; state.glProg = prog;
      $("glslTelemetry").textContent = "GLSL: WebGL Live (7 shader modes)";
    } catch { $("glslTelemetry").textContent = "GLSL: 2D fallback"; }
  }

  async function initWASM() {
    try {
      const bytes = await (await fetch("/api/wasm")).arrayBuffer();
      const mod = await WebAssembly.instantiate(bytes);
      state.wasm = mod.instance.exports;
      $("wasmTelemetry").textContent = `WASM: Live (chaos=${state.wasm.chaos(1337, 1)}, bossHp=${state.wasm.boss_hp(1)})`;
    } catch { $("wasmTelemetry").textContent = "WASM: JS fallback"; }
  }

  async function initXSLTCodex() {
    try {
      const [xmlTxt, xslTxt] = await Promise.all([fetch("/api/codex.xml").then((r) => r.text()), fetch("/codex.xslt").then((r) => r.text())]);
      const p = new DOMParser();
      const proc = new XSLTProcessor();
      proc.importStylesheet(p.parseFromString(xslTxt, "application/xml"));
      const frag = proc.transformToFragment(p.parseFromString(xmlTxt, "application/xml"), document);
      const target = $("xsltCodexTarget"); target.innerHTML = ""; target.appendChild(frag);
      target.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-action]");
        if (!btn) return;
        const id = btn.dataset.id;
        if (btn.dataset.action === "inspect") inspectLanguage(id);
        if (btn.dataset.action === "unleash") { $("codexModal").classList.add("hidden"); state.paused = false; if (!state.running) startGame("sandbox", id); else summonCurse(id); }
      });
      $("xsltTelemetry").textContent = "XSLT: XSLTProcessor Live (100 cards)";
    } catch { $("xsltTelemetry").textContent = "XSLT: fallback"; }
  }

  async function inspectLanguage(id) {
    state.selectedId = id;
    const data = await (await fetch(`/api/source/${encodeURIComponent(id)}`)).json();
    $("srcTitle").textContent = `${data.language} — ${data.curseName} (${data.bytes.toLocaleString()} B = 1.00%)`;
    $("srcPath").textContent = `${data.path} · Tier: ${data.tier.toUpperCase()} · Mechanic: ${data.mechanic}`;
    $("srcCode").textContent = data.source;
    $("btnUnleashSelected").classList.remove("hidden");
  }

  function buildRainbowBar() {
    const bar = $("ghRainbowBar"); bar.innerHTML = "";
    state.langs.forEach((l) => {
      const el = document.createElement("div");
      el.className = "gh-slice"; el.dataset.id = l.id; el.style.background = l.color;
      el.title = `${l.language} (${l.bytes} B · 1.00%) — ${l.curseName}`;
      el.addEventListener("mouseenter", () => { $("barHoverHint").textContent = `${l.language} · ${l.bytes.toLocaleString()} B (1.00%) · ${l.tier.toUpperCase()} · "${l.curseName}"`; });
      el.addEventListener("click", () => { openCodex(); inspectLanguage(l.id); });
      bar.appendChild(el);
    });
  }

  function syncRainbowBar() {
    const act = state.activeCurse?.id, sec = state.secondaryCurse?.id;
    document.querySelectorAll(".gh-slice").forEach((s) => {
      s.classList.toggle("conquered", state.conquered.has(s.dataset.id));
      s.classList.toggle("active-slice", s.dataset.id === act || s.dataset.id === sec);
    });
    $("conqueredLabel").textContent = `(${state.conquered.size} / ${state.langs.length} Conquered)`;
  }

  function clearArenaCss() {
    arenaFrame.className = "arena-frame";
    popupLayer.innerHTML = "";
    ["lblScore", "lblHp", "lblWave", "lblDash"].forEach((id, i) => ($(id).textContent = ["SCORE", "SOUL HP", "WAVE", "DASH [SPACE]"][i]));
  }

  async function summonCurse(id, asSecondary = false) {
    const seed = Math.floor(Math.random() * 90000) + 1000;
    const data = await (await fetch(`/api/curse/${encodeURIComponent(id)}?seed=${seed}&wave=${state.wave}`)).json();
    if (!asSecondary) {
      clearArenaCss();
      state.activeCurse = data; state.curseLeft = data.durationSec || 12;
      state.lasers = []; state.mines = []; state.dropTiles = []; state.pads = []; state.orbs = []; state.frozenWalls = [];
      if (data.cssClass) arenaFrame.classList.add(data.cssClass);
      $("activeDot").style.background = data.color; $("activeDot").style.boxShadow = `0 0 12px ${data.color}`;
      $("activeLangName").textContent = `${data.language} [${data.tier.toUpperCase()}]`;
      $("activeRuntime").textContent = `${data.runtime} (${data.elapsedMs ?? 0} ms)`;
      $("curseTierTag").textContent = `${data.language} · ${data.mechanic}`;
      $("curseTierTag").style.background = data.color;
      $("curseTitle").textContent = data.curseName;
      $("curseTaunt").textContent = data.taunt;
      $("lastExecTelemetry").textContent = `Executed ${data.language} via ${data.runtime} in ${data.elapsedMs ?? 0}ms`;
      beep(data.audioHz || [220, 277, 330], 0.16, "sawtooth", 0.05);
    } else {
      state.secondaryCurse = data;
      $("curseTaunt").textContent += `  +  [${data.language}: ${data.curseName}]`;
    }

    // Apply live computed hazards from the executed language!
    (data.geometry || []).forEach((g) => state.lasers.push({ ...g, color: data.color, warm: 1.05, life: 6.5 }));
    (data.mines || []).forEach((m) => state.mines.push({ x: m.x, y: m.y, r: m.r || 26, fuse: (m.delay || 900) / 1000, maxFuse: 1.6, sym: m.sym || "null", color: data.color }));
    if (data.mechanic === "null_mines" && !data.mines) {
      for (let i = 0; i < 7; i++) state.mines.push({ x: 110 + Math.random() * 740, y: 90 + Math.random() * 400, r: 28, fuse: 0.9 + i * 0.25, maxFuse: 1.8, sym: "NULL", color: data.color });
    }
    if (data.mechanic === "floor_drop") {
      const tiles = data.dropTiles || Array.from({ length: 8 }, (_, i) => ({ col: (state.wave + i * 2) % 12, row: (i * 3) % 7 }));
      tiles.forEach((t) => state.dropTiles.push({ x: t.col * 80, y: t.row * 82, w: 80, h: 82, warn: 1.3, life: 7 }));
    }
    if (data.mechanic === "ricochet_arrows") {
      const dirs = [[1, 0, ">"], [-1, 0, "<"], [0, -1, "^"], [0, 1, "v"]];
      for (let i = 0; i < 6; i++) { const d = dirs[i % 4]; state.pads.push({ x: 160 + (i % 3) * 300, y: 150 + Math.floor(i / 3) * 260, dx: d[0], dy: d[1], sym: d[2], color: data.color }); }
    }
    if (data.mechanic === "popup_spam") {
      const list = data.popups || [{ x: 180, y: 120, title: data.language, body: data.taunt }, { x: 520, y: 260, title: "CRITICAL CURSE", body: data.tagline }];
      list.slice(0, 4).forEach((p) => {
        const box = document.createElement("div"); box.className = "evil-popup";
        box.style.left = Math.min(680, Math.max(20, p.x)) + "px"; box.style.top = Math.min(430, Math.max(20, p.y)) + "px";
        box.innerHTML = `<div class="evil-popup-head"><span>${p.title}</span><button>✕</button></div><div class="evil-popup-body">${p.body}</div>`;
        box.querySelector("button").onclick = () => { box.remove(); state.score += 35; beep([520, 680], 0.06, "triangle", 0.04); };
        popupLayer.appendChild(box);
      });
    }
    if (data.mechanic === "regex_scramble") {
      const sc = data.hudScramble || { SCORE: "$@!", HP: "s/HP/0/", WAVE: "/w+/g", DASH: "%ENV" };
      $("lblScore").textContent = sc.SCORE || "$@"; $("lblHp").textContent = sc.HP || "$!"; $("lblWave").textContent = sc.WAVE || "@_";
    }
    if (data.mechanic === "tax_drain") {
      for (let i = 0; i < 5; i++) state.orbs.push({ x: 120 + Math.random() * 720, y: 90 + Math.random() * 400, r: 10, color: "#ffb703" });
    }

    const sp = data.enemySpawn || { count: 5, hp: 32, speed: 135, behavior: "orbit" };
    for (let i = 0; i < Math.min(sp.count, 10); i++) {
      const a = (Math.PI * 2 * i) / sp.count;
      state.enemies.push({
        x: Math.max(40, Math.min(W - 40, W / 2 + Math.cos(a) * 340)),
        y: Math.max(40, Math.min(H - 40, H / 2 + Math.sin(a) * 230)),
        r: 14, hp: sp.hp, maxHp: sp.hp, speed: sp.speed, behavior: sp.behavior,
        color: data.color, fireCd: 0.7 + Math.random() * 1.1, clone: data.mechanic === "clone_mitosis", gen: 0,
      });
    }

    if (data.mechanic === "boss_overlord" || (state.wave % 4 === 0 && !asSecondary)) {
      const bhp = state.wasm ? Math.max(data.bossHp || 420, state.wasm.boss_hp(state.wave)) : (data.bossHp || 450);
      state.boss = { x: W / 2, y: 110, r: 34, hp: bhp, maxHp: bhp, name: `${data.language.toUpperCase()} OVERLORD`, color: data.color, fireCd: 0.9, ang: 0 };
      $("bossBarWrap").classList.remove("hidden"); $("bossLabel").textContent = state.boss.name;
    } else if (!asSecondary) {
      state.boss = null; $("bossBarWrap").classList.add("hidden");
    }
    syncRainbowBar();
  }

  function pickNextLanguage() {
    const unconq = state.langs.filter((l) => !state.conquered.has(l.id));
    const pool = unconq.length ? unconq : state.langs;
    return pool[(state.wave * 7 + Math.floor(Math.random() * pool.length)) % pool.length];
  }

  function startGame(mode, initialId = null) {
    state.mode = mode; state.running = true; state.paused = false; state.score = 0; state.wave = 1;
    state.conquered.clear(); state.enemies = []; state.bullets = []; state.eBullets = []; state.particles = [];
    state.player = { x: W / 2, y: H / 2, vx: 0, vy: 0, hp: 100, maxHp: 100, inv: 1.0, dashCd: 0, dashT: 0, purgeCd: 0, fireCd: 0, trail: [] };
    $("titleOverlay").classList.add("hidden"); $("gameOverOverlay").classList.add("hidden");
    const starter = (initialId && state.langs.find((l) => l.id === initialId)) || state.langs.find((l) => l.id === "rust") || state.langs[0];
    summonCurse(starter.id);
    if (mode === "chaos") summonCurse(pickNextLanguage().id, true);
  }

  function burst(x, y, col, n = 10) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 50 + Math.random() * 190;
      state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.35 + Math.random() * 0.25, col, r: 2 + Math.random() * 3 });
    }
  }

  function hurtPlayer(dmg) {
    const p = state.player;
    if (p.inv > 0 || p.dashT > 0) return;
    p.hp = Math.max(0, p.hp - dmg); p.inv = 0.55; state.shake = 9;
    burst(p.x, p.y, "#ff2a5f", 16); beep([130, 95], 0.15, "sawtooth", 0.08);
    if (p.hp <= 0) {
      state.running = false; clearArenaCss();
      $("deathHeadline").textContent = `Terminated by ${state.activeCurse?.language || "Chaos"}`;
      $("deathDetail").textContent = state.activeCurse?.taunt || "The 100-language repository consumed your soul.";
      const fs = Math.floor(state.score);
      $("valScore").textContent = fs; $("valHp").textContent = 0; $("hpFill").style.width = "0%";
      $("finalScore").textContent = fs;
      $("finalWave").textContent = state.wave;
      $("finalConquered").textContent = `${state.conquered.size} / ${state.langs.length}`;
      $("gameOverOverlay").classList.remove("hidden");
    }
  }

  function doPurge() {
    const p = state.player;
    if (!state.running || p.purgeCd > 0) return;
    p.purgeCd = 5.0; state.shake = 7;
    state.eBullets = state.eBullets.filter((b) => Math.hypot(b.x - p.x, b.y - p.y) > 220);
    state.enemies.forEach((e) => { if (Math.hypot(e.x - p.x, e.y - p.y) < 220) e.hp -= 45; });
    if (state.boss && Math.hypot(state.boss.x - p.x, state.boss.y - p.y) < 240) state.boss.hp -= 55;
    burst(p.x, p.y, "#00f5d4", 26); beep([260, 440, 660], 0.14, "triangle", 0.07);
  }

  function update(dt) {
    state.time += dt;
    if (!state.running || state.paused) return;
    const p = state.player, c = state.activeCurse;
    p.inv = Math.max(0, p.inv - dt); p.dashCd = Math.max(0, p.dashCd - dt); p.dashT = Math.max(0, p.dashT - dt);
    p.purgeCd = Math.max(0, p.purgeCd - dt); p.fireCd = Math.max(0, p.fireCd - dt);
    state.shake = Math.max(0, state.shake - dt * 26);

    let mx = (state.keys.KeyD || state.keys.ArrowRight ? 1 : 0) - (state.keys.KeyA || state.keys.ArrowLeft ? 1 : 0);
    let my = (state.keys.KeyS || state.keys.ArrowDown ? 1 : 0) - (state.keys.KeyW || state.keys.ArrowUp ? 1 : 0);
    if (c?.invertControls) { mx = -mx; my = -my; }
    const mlen = Math.hypot(mx, my) || 1;
    const spd = (p.dashT > 0 ? 640 : 255) * (c?.speedMult || 1);
    p.x = Math.max(18, Math.min(W - 18, p.x + (mx / mlen) * spd * dt + (c?.gravityX || 0) * 650 * dt));
    p.y = Math.max(18, Math.min(H - 18, p.y + (my / mlen) * spd * dt + (c?.gravityY || 0) * 650 * dt));
    if (c?.mechanic === "gravity_well") {
      const dx = W / 2 - p.x, dy = H / 2 - p.y, d = Math.hypot(dx, dy) || 1;
      p.x += (dx / d) * 68 * dt; p.y += (dy / d) * 68 * dt;
    }
    if (c?.mechanic === "frozen_trail" && Math.hypot(mx, my) > 0 && Math.random() < dt * 7) {
      state.frozenWalls.push({ x: p.x, y: p.y, r: 9, arm: 0.7, life: 4.5, col: c.color });
    }
    if (c?.mechanic === "indent_lanes" && Math.abs((p.y % 96) - 48) < 9) hurtPlayer(5);
    if (c?.mechanic === "tax_drain") state.score = Math.max(0, state.score - 12 * dt);

    p.trail.push({ x: p.x, y: p.y, a: 0.6 }); if (p.trail.length > 10) p.trail.shift();

    if ((state.mouse.down || state.autoFire) && p.fireCd <= 0) {
      p.fireCd = 0.13;
      const a = Math.atan2(state.mouse.y - p.y, state.mouse.x - p.x);
      state.bullets.push({ x: p.x, y: p.y, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, r: 5, dmg: 18 });
      beep(620, 0.04, "square", 0.02);
    }

    state.bullets.forEach((b) => { b.x += b.vx * dt; b.y += b.vy * dt; });
    state.bullets = state.bullets.filter((b) => b.x > 0 && b.x < W && b.y > 0 && b.y < H && b.dmg > 0);

    state.eBullets.forEach((b) => {
      if (b.lazy > 0) { b.lazy -= dt; if (b.lazy <= 0) { const a = Math.atan2(p.y - b.y, p.x - b.x); b.vx = Math.cos(a) * 260; b.vy = Math.sin(a) * 260; } }
      else { b.x += b.vx * dt; b.y += b.vy * dt; }
      state.pads.forEach((pad) => { if (Math.hypot(b.x - pad.x, b.y - pad.y) < 22) { b.vx = pad.dx * 250; b.vy = pad.dy * 250; } });
      if (Math.hypot(b.x - p.x, b.y - p.y) < b.r + 11) { b.dead = true; hurtPlayer(10); }
    });
    state.eBullets = state.eBullets.filter((b) => !b.dead && b.x > -20 && b.x < W + 20 && b.y > -20 && b.y < H + 20);

    // Enemies
    state.enemies.forEach((e) => {
      const a = Math.atan2(p.y - e.y, p.x - e.x);
      const orbitA = e.behavior === "orbit" ? a + 1.05 : a;
      e.x = Math.max(20, Math.min(W - 20, e.x + Math.cos(orbitA) * e.speed * dt));
      e.y = Math.max(20, Math.min(H - 20, e.y + Math.sin(orbitA) * e.speed * dt));
      if (Math.hypot(e.x - p.x, e.y - p.y) < e.r + 12) hurtPlayer(12);
      e.fireCd -= dt;
      if (e.fireCd <= 0) {
        e.fireCd = 1.35 + Math.random() * 0.7;
        const lazy = c?.mechanic === "lazy_burst" ? 1.1 : 0;
        state.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210, r: 5, col: e.color, lazy });
      }
      state.bullets.forEach((b) => {
        if (b.dmg > 0 && Math.hypot(b.x - e.x, b.y - e.y) < e.r + b.r) { e.hp -= b.dmg; b.dmg = 0; burst(e.x, e.y, e.color, 4); }
      });
    });
    const spawns = [];
    state.enemies = state.enemies.filter((e) => {
      if (e.hp > 0) return true;
      state.score += 50; burst(e.x, e.y, e.color, 12); beep(320, 0.06, "triangle", 0.03);
      if (e.clone && e.gen < 1 && state.enemies.length < 14) {
        for (let k = -1; k <= 1; k += 2) spawns.push({ ...e, x: e.x + k * 18, hp: 18, maxHp: 18, r: 10, gen: 1, clone: false });
      }
      return false;
    });
    state.enemies.push(...spawns);

    // Boss
    if (state.boss) {
      const b = state.boss;
      b.ang += dt * 1.4; b.x = W / 2 + Math.cos(b.ang * 0.7) * 240; b.y = 120 + Math.sin(b.ang * 1.3) * 45;
      b.fireCd -= dt;
      if (b.fireCd <= 0) {
        b.fireCd = 0.55;
        const arms = 6 + (state.wave % 4);
        for (let i = 0; i < arms; i++) {
          const ang = b.ang * 1.6 + (Math.PI * 2 * i) / arms;
          state.eBullets.push({ x: b.x, y: b.y, vx: Math.cos(ang) * 195, vy: Math.sin(ang) * 195, r: 6, col: b.color, lazy: 0 });
        }
      }
      state.bullets.forEach((bl) => {
        if (bl.dmg > 0 && Math.hypot(bl.x - b.x, bl.y - b.y) < b.r + bl.r) { b.hp -= bl.dmg; bl.dmg = 0; state.score += 6; burst(bl.x, bl.y, b.color, 3); }
      });
      $("bossFill").style.width = `${Math.max(0, (b.hp / b.maxHp) * 100)}%`;
      if (b.hp <= 0) {
        state.score += 500; burst(b.x, b.y, b.color, 35); beep([261, 329, 392, 523], 0.22, "triangle", 0.08);
        state.boss = null; $("bossBarWrap").classList.add("hidden"); p.hp = Math.min(p.maxHp, p.hp + 18);
      }
    }

    // Lasers, Mines, Floor Drop, Frozen Walls, Orbs
    state.lasers.forEach((l) => {
      l.warm -= dt; l.life -= dt;
      if (l.warm <= 0) {
        const dx = l.x2 - l.x1, dy = l.y2 - l.y1, len2 = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((p.x - l.x1) * dx + (p.y - l.y1) * dy) / len2));
        if (Math.hypot(p.x - (l.x1 + t * dx), p.y - (l.y1 + t * dy)) < 12) hurtPlayer(9);
      }
    });
    state.lasers = state.lasers.filter((l) => l.life > 0);
    state.mines.forEach((m) => { m.fuse -= dt; if (m.fuse <= 0) { if (Math.hypot(m.x - p.x, m.y - p.y) < m.r + 18) hurtPlayer(14); burst(m.x, m.y, m.color, 12); } });
    state.mines = state.mines.filter((m) => m.fuse > 0);
    state.dropTiles.forEach((t) => { t.warn -= dt; t.life -= dt; if (t.warn <= 0 && p.x > t.x && p.x < t.x + t.w && p.y > t.y && p.y < t.y + t.h) hurtPlayer(8); });
    state.dropTiles = state.dropTiles.filter((t) => t.life > 0);
    state.frozenWalls.forEach((w) => { w.arm -= dt; w.life -= dt; if (w.arm <= 0 && Math.hypot(w.x - p.x, w.y - p.y) < w.r + 9) hurtPlayer(8); });
    state.frozenWalls = state.frozenWalls.filter((w) => w.life > 0);
    state.orbs = state.orbs.filter((o) => { if (Math.hypot(o.x - p.x, o.y - p.y) < 22) { state.score += 120; p.hp = Math.min(p.maxHp, p.hp + 6); beep(740, 0.08, "sine", 0.05); return false; } return true; });
    state.particles.forEach((pt) => { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; });
    state.particles = state.particles.filter((pt) => pt.life > 0);

    // Curse timer & wave progression
    state.score += dt * 15;
    state.curseLeft -= dt;
    if (state.curseLeft <= 0 && !state.boss) {
      if (state.activeCurse) state.conquered.add(state.activeCurse.id);
      if (state.secondaryCurse) state.conquered.add(state.secondaryCurse.id);
      state.wave += 1; state.score += 150; p.hp = Math.min(p.maxHp, p.hp + 8);
      if (state.mode !== "sandbox") {
        summonCurse(pickNextLanguage().id);
        if (state.mode === "chaos") summonCurse(pickNextLanguage().id, true);
      } else { state.curseLeft = 14; syncRainbowBar(); }
    }
    $("valScore").textContent = Math.floor(state.score);
    $("valWave").textContent = state.wave;
    $("valHp").textContent = Math.ceil(p.hp);
    $("hpFill").style.width = `${(p.hp / p.maxHp) * 100}%`;
    $("dashFill").style.width = `${Math.max(0, (1 - p.dashCd / 1.4) * 100)}%`;
    $("purgeFill").style.width = `${Math.max(0, (1 - p.purgeCd / 5.0) * 100)}%`;
    $("curseTimer").textContent = `${Math.max(0, state.curseLeft).toFixed(1)}s`;
  }

  function render() {
    ctx.save();
    ctx.fillStyle = "#070811"; ctx.fillRect(0, 0, W, H);
    if (state.shake > 0) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    ctx.strokeStyle = "rgba(95,110,180,0.09)"; ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    if (state.activeCurse?.mechanic === "indent_lanes") {
      ctx.fillStyle = "rgba(255,42,95,0.16)";
      for (let y = 40; y < H; y += 96) ctx.fillRect(0, y, W, 16);
    }
    state.dropTiles.forEach((t) => { ctx.fillStyle = t.warn > 0 ? "rgba(255,183,3,0.22)" : "rgba(255,0,55,0.45)"; ctx.fillRect(t.x + 2, t.y + 2, t.w - 4, t.h - 4); });
    state.lasers.forEach((l) => {
      ctx.strokeStyle = l.warm > 0 ? "rgba(255,255,255,0.32)" : l.color;
      ctx.lineWidth = l.warm > 0 ? 2 : 5; ctx.setLineDash(l.warm > 0 ? [8, 6] : []);
      ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke(); ctx.setLineDash([]);
    });
    state.mines.forEach((m) => {
      ctx.strokeStyle = m.color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "rgba(255,42,95,0.22)"; ctx.beginPath(); ctx.arc(m.x, m.y, m.r * (1 - m.fuse / m.maxFuse), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "10px monospace"; ctx.textAlign = "center"; ctx.fillText(m.sym, m.x, m.y + 3);
    });
    state.pads.forEach((pd) => { ctx.fillStyle = "rgba(0,245,212,0.18)"; ctx.fillRect(pd.x - 18, pd.y - 18, 36, 36); ctx.fillStyle = "#00f5d4"; ctx.font = "bold 18px monospace"; ctx.textAlign = "center"; ctx.fillText(pd.sym, pd.x, pd.y + 6); });
    state.frozenWalls.forEach((w) => { ctx.fillStyle = w.arm > 0 ? "rgba(255,255,255,0.2)" : w.col; ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.fill(); });
    state.orbs.forEach((o) => { ctx.fillStyle = o.color; ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); ctx.fill(); });

    state.enemies.forEach((e) => {
      ctx.fillStyle = e.color; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.stroke();
    });
    if (state.boss) {
      const b = state.boss;
      ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "bold 11px monospace"; ctx.textAlign = "center"; ctx.fillText(b.name, b.x, b.y - b.r - 8);
    }
    state.bullets.forEach((b) => { ctx.fillStyle = "#00f5d4"; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); });
    state.eBullets.forEach((b) => { ctx.fillStyle = b.lazy > 0 ? "#ffffff" : b.col; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); });
    state.particles.forEach((pt) => { ctx.globalAlpha = Math.max(0, pt.life * 2); ctx.fillStyle = pt.col; ctx.fillRect(pt.x, pt.y, pt.r, pt.r); });
    ctx.globalAlpha = 1;

    const p = state.player;
    p.trail.forEach((tr, i) => { ctx.fillStyle = `rgba(0,245,212,${i / 22})`; ctx.beginPath(); ctx.arc(tr.x, tr.y, 8, 0, Math.PI * 2); ctx.fill(); });
    ctx.fillStyle = p.inv > 0 && Math.floor(state.time * 20) % 2 ? "#ff2a5f" : "#ffffff";
    ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#00f5d4"; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();

    if (state.gl && state.glProg) {
      const gl = state.gl, pr = state.glProg, rgb = hexToRgb(state.activeCurse?.color);
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(gl.getUniformLocation(pr, "uTime"), state.time);
      gl.uniform1f(gl.getUniformLocation(pr, "uIntensity"), state.running ? 0.85 : 0.35);
      gl.uniform1i(gl.getUniformLocation(pr, "uMode"), state.activeCurse?.shaderMode || 0);
      gl.uniform3f(gl.getUniformLocation(pr, "uAccent"), rgb[0], rgb[1], rgb[2]);
      gl.uniform2f(gl.getUniformLocation(pr, "uCenter"), p.x / W, 1 - p.y / H);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  function openCodex() { state.paused = true; $("codexModal").classList.remove("hidden"); }
  function filterCodex() {
    const q = $("codexSearch").value.toLowerCase();
    const tier = document.querySelector(".filter-pill.active")?.dataset.filter || "all";
    document.querySelectorAll(".codex-card").forEach((c) => {
      const ok = (tier === "all" || c.dataset.tier === tier) && (!q || c.textContent.toLowerCase().includes(q));
      c.style.display = ok ? "" : "none";
    });
  }

  async function runBench() {
    $("benchModal").classList.remove("hidden"); $("benchBody").textContent = "Executing live compiled binaries, interpreters & VMs...";
    const data = await (await fetch("/api/bench")).json();
    $("benchBody").innerHTML = data.results.map((r) => `<div class="bench-row"><span class="bench-lang"><span class="lang-dot" style="background:${r.color}"></span>${r.language}</span><span>${r.runtime}</span><span>${r.elapsedMs} ms</span><span>${r.taunt.slice(0, 62)}</span></div>`).join("");
  }

  function closeModals() { $("codexModal").classList.add("hidden"); $("benchModal").classList.add("hidden"); state.paused = false; }

  window.addEventListener("keydown", (e) => {
    state.keys[e.code] = true;
    if (e.code === "Escape") { closeModals(); return; }
    if (e.code === "Space" && state.running && state.player.dashCd <= 0) { e.preventDefault(); state.player.dashCd = 1.4; state.player.dashT = 0.16; beep([480, 720], 0.08, "sine", 0.05); }
    if (e.code === "KeyE") doPurge();
    if (e.code === "KeyF") { state.autoFire = !state.autoFire; $("btnAutoFire").textContent = `🔫 Auto-Fire: ${state.autoFire ? "ON" : "OFF"}`; $("btnAutoFire").classList.toggle("active", state.autoFire); }
    if (e.code === "KeyM") { state.muted = !state.muted; $("btnMute").textContent = state.muted ? "🔇 Audio: OFF" : "🔊 Audio: ON"; }
    if (e.code === "Tab") { e.preventDefault(); $("codexModal").classList.contains("hidden") ? openCodex() : closeModals(); }
  });
  window.addEventListener("keyup", (e) => { state.keys[e.code] = false; });
  canvas.addEventListener("mousemove", (e) => { const r = canvas.getBoundingClientRect(); state.mouse.x = ((e.clientX - r.left) / r.width) * W; state.mouse.y = ((e.clientY - r.top) / r.height) * H; });
  canvas.addEventListener("mousedown", (e) => { if (e.button === 2) doPurge(); else state.mouse.down = true; });
  window.addEventListener("mouseup", () => { state.mouse.down = false; });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  $("btnStartGauntlet").onclick = () => startGame("gauntlet");
  $("btnStartChaos").onclick = () => startGame("chaos");
  $("btnStartSandbox").onclick = () => { startGame("sandbox"); openCodex(); };
  $("btnRetry").onclick = () => startGame(state.mode);
  $("btnOpenCodexFromDeath").onclick = openCodex;
  $("btnCodex").onclick = openCodex;
  $("btnCloseCodex").onclick = closeModals;
  $("btnBench").onclick = runBench;
  $("btnCloseBench").onclick = () => $("benchModal").classList.add("hidden");
  $("codexModal").addEventListener("click", (e) => { if (e.target === $("codexModal")) closeModals(); });
  $("benchModal").addEventListener("click", (e) => { if (e.target === $("benchModal")) $("benchModal").classList.add("hidden"); });
  $("btnAutoFire").onclick = () => { state.autoFire = !state.autoFire; $("btnAutoFire").textContent = `🔫 Auto-Fire: ${state.autoFire ? "ON" : "OFF"}`; $("btnAutoFire").classList.toggle("active", state.autoFire); };
  $("btnMute").onclick = () => { state.muted = !state.muted; $("btnMute").textContent = state.muted ? "🔇 Audio: OFF" : "🔊 Audio: ON"; };
  $("btnUnleashSelected").onclick = () => { if (!state.selectedId) return; $("codexModal").classList.add("hidden"); state.paused = false; if (!state.running) startGame("sandbox", state.selectedId); else summonCurse(state.selectedId); };
  $("codexSearch").addEventListener("input", filterCodex);
  document.querySelectorAll(".filter-pill").forEach((b) => b.addEventListener("click", () => { document.querySelectorAll(".filter-pill").forEach((x) => x.classList.remove("active")); b.classList.add("active"); filterCodex(); }));

  async function boot() {
    state.boot = await (await fetch("/api/bootstrap")).json();
    state.langs = state.boot.languages;
    const readyNative = state.boot.nativeRuntimes.filter((r) => r.available).length;
    $("parityPill").textContent = `${state.boot.totalLanguages} LANGUAGES · 1.00% EACH · ${state.boot.totalBytes.toLocaleString()} B`;
    $("runtimeSummary").textContent = `LIVE HOST CHECK: ${readyNative}/16 Native Host Compilers & Interpreters Online + 6 Browser + 24 VM + 54 Polyglot = 100 Active Languages!`;
    buildRainbowBar();
    await Promise.all([initGLSL(), initWASM(), initXSLTCodex()]);
    let last = performance.now();
    (function loop(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; update(dt); render(); requestAnimationFrame(loop); })(last);
  }
  boot();
})();
// EVIL_PARITY_GRIMOIRE_BEGIN lang=javascript target=32768
// MODULE 003/100 | LANGUAGE JavaScript | TIER BROWSER
// CURSE NaN !== NaN Paradox | MECHANIC bullet_spiral | SEVERITY 4/5
// GITHUB_COLOR #f1e05a | SHADER_MODE 3 | PATTERN spiral_chaos
// PARITY_GUARANTEE 32768 BYTES LF UTF8 | EXACT SHARE 1.00 PERCENT
// WAVE_001 BOSS_HP_0508 SPD_133 ANG_076 CURSE_JAVASCRIPT_ACTIVE
// WAVE_002 BOSS_HP_0536 SPD_138 ANG_113 CURSE_JAVASCRIPT_ACTIVE
// WAVE_003 BOSS_HP_0564 SPD_143 ANG_150 CURSE_JAVASCRIPT_ACTIVE
// WAVE_004 BOSS_HP_0592 SPD_148 ANG_187 CURSE_JAVASCRIPT_ACTIVE
// WAVE_005 BOSS_HP_0620 SPD_153 ANG_224 CURSE_JAVASCRIPT_ACTIVE
// WAVE_006 BOSS_HP_0648 SPD_158 ANG_261 CURSE_JAVASCRIPT_ACTIVE
// WAVE_007 BOSS_HP_0676 SPD_163 ANG_298 CURSE_JAVASCRIPT_ACTIVE
// WAVE_008 BOSS_HP_0704 SPD_168 ANG_335 CURSE_JAVASCRIPT_ACTIVE
// WAVE_009 BOSS_HP_0732 SPD_173 ANG_012 CURSE_JAVASCRIPT_ACTIVE
// WAVE_010 BOSS_HP_0760 SPD_178 ANG_049 CURSE_JAVASCRIPT_ACTIVE
// WAVE_011 BOSS_HP_0788 SPD_183 ANG_086 CURSE_JAVASCRIPT_ACTIVE
// WAVE_012 BOSS_HP_0816 SPD_128 ANG_123 CURSE_JAVASCRIPT_ACTIVE
// WAVE_013 BOSS_HP_0844 SPD_133 ANG_160 CURSE_JAVASCRIPT_ACTIVE
// WAVE_014 BOSS_HP_0872 SPD_138 ANG_197 CURSE_JAVASCRIPT_ACTIVE
// WAVE_015 BOSS_HP_0900 SPD_143 ANG_234 CURSE_JAVASCRIPT_ACTIVE
// WAVE_016 BOSS_HP_0928 SPD_148 ANG_271 CURSE_JAVASCRIPT_ACTIVE
// WAVE_017 BOSS_HP_0956 SPD_153 ANG_308 CURSE_JAVASCRIPT_ACTIVE
// WAVE_018 BOSS_HP_0984 SPD_158 ANG_345 CURSE_JAVASCRIPT_ACTIVE
// WAVE_019 BOSS_HP_1012 SPD_163 ANG_022 CURSE_JAVASCRIPT_ACTIVE
// WAVE_020 BOSS_HP_1040 SPD_168 ANG_059 CURSE_JAVASCRIPT_ACTIVE
// EVIL_PARITY_GRIMOIRE_END seal=00000000000000000000000000000000000
