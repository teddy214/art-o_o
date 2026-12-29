// scatter_v1: "o_o" floats in the dark as about a thousand tiny glowing letters.
// Letters near a finger or the mouse are pushed away, then drift slowly home.
(function () {
  "use strict";

  const canvas = document.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const tau = Math.PI * 2;
  const clamp = x => Math.max(0, Math.min(1, x));
  let seed = 4021;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }

  // Scene units: the whole "o_o" is about 110 wide, centered on (0, 0).
  const VIEW = { width: 126, height: 74 };
  const REACH = 11;       // how far a touch is felt
  const PUSH = 1500;      // strength of the push at its center
  const DRAG = 4.6;       // how quickly a flying letter slows down
  const PULL = 3.1;       // how strongly home calls it back; low = slow return
  const WANDER = 62;      // how much scattered letters drift apart
  const STEP = 1 / 120;   // fixed physics step in seconds

  // Letter sprites with a soft halo. Rows go from resting white to excited blue.
  const glyphs = "o_·*+";
  const colors = ["#fff6e6", "#dfeaff", "#a9caff", "#7ba4ff"];
  const cell = 64;
  const atlas = document.createElement("canvas");
  const ink = atlas.getContext("2d");
  atlas.width = cell * glyphs.length;
  atlas.height = cell * colors.length;
  ink.font = 'bold 26px Menlo, "Courier New", monospace';
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  colors.forEach((color, row) => {
    [...glyphs].forEach((glyph, column) => {
      const x = (column + 0.5) * cell, y = (row + 0.5) * cell;
      const halo = ink.createRadialGradient(x, y, 0, x, y, cell / 2);
      halo.addColorStop(0, color + "30");
      halo.addColorStop(0.4, color + "0b");
      halo.addColorStop(1, color + "00");
      ink.fillStyle = halo;
      ink.fillRect(x - cell / 2, y - cell / 2, cell, cell);
      ink.fillStyle = color;
      // The underscore sits low in its box; lift it to the middle of the sprite.
      ink.fillText(glyph, x, glyph === "_" ? y - 9 : y + 1);
    });
  });

  // Fill two rings and a bar with letters on a slightly loosened grid.
  const letters = [];
  const RING = { x: 36, outer: 20, inner: 12.6 };
  const BAR = { half: 11.5, top: 18.5, bottom: 24 };
  const GAP = 1.42;
  for (let y = -22; y <= 26; y += GAP) {
    for (let x = -58; x <= 58; x += GAP) {
      const hx = x + (random() - 0.5) * 0.7, hy = y + (random() - 0.5) * 0.7;
      const r = Math.hypot(Math.abs(hx) - RING.x, hy);
      const inRing = r < RING.outer && r > RING.inner;
      const inBar = Math.abs(hx) < BAR.half && hy > BAR.top && hy < BAR.bottom;
      if (!inRing && !inBar) continue;
      const pick = random();
      letters.push({
        homeX: hx, homeY: hy - 1, x: hx, y: hy - 1, vx: 0, vy: 0, kick: 0,
        glyph: pick < 0.46 ? 0 : pick < 0.62 ? 1 : pick < 0.82 ? 2 : pick < 0.92 ? 3 : 4,
        size: 1.5 + random() * 0.75,
        weight: 0.35 + random() ** 0.7 * 1.1,   // light letters fly farther
        eager: 0.6 + random() * 0.8,            // and some come home sooner
        twist: (random() - 0.5) * 2.7,          // so they scatter instead of parting neatly
        phase: random() * tau
      });
    }
  }

  // Fingers and the mouse, by pointer id. Each frame covers the path moved since
  // the last one, so quick swipes and short taps are never missed.
  const touches = new Map();
  let unit = 1, originX = 0, originY = 0;
  function locate(event) {
    return { x: (event.clientX - originX) / unit, y: (event.clientY - originY) / unit };
  }
  function touch(event) {
    const at = locate(event);
    const known = touches.get(event.pointerId);
    if (known && !known.done) { known.x = at.x; known.y = at.y; }
    else touches.set(event.pointerId, { x: at.x, y: at.y, fromX: at.x, fromY: at.y, done: false });
  }
  function release(event) {
    const known = touches.get(event.pointerId);
    if (known) known.done = true;                // removed after one last frame
  }
  canvas.addEventListener("pointerdown", () => player.present());   // touching ends a replay
  canvas.addEventListener("pointerdown", touch);
  canvas.addEventListener("pointermove", touch);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("pointerleave", release);
  canvas.addEventListener("pointerup", event => {
    if (event.pointerType !== "mouse") release(event);  // a mouse still hovers after a click
  });
  window.addEventListener("blur", () => touches.forEach(t => { t.done = true; }));

  function move(dt) {
    const slow = Math.exp(-DRAG * dt), calm = Math.exp(-1.1 * dt);
    for (const p of letters) {
      let ax = (p.homeX - p.x) * PULL * p.eager, ay = (p.homeY - p.y) * PULL * p.eager;
      // Once disturbed, a letter wanders on its own curl for a while, like dust.
      if (p.kick > 0.01) {
        const a = p.phase + 2.2 * Math.sin(time * 0.9 + p.phase * 5);
        ax += Math.cos(a) * WANDER * p.kick / p.weight;
        ay += Math.sin(a) * WANDER * p.kick / p.weight;
        p.kick *= calm;
      }
      for (const t of touches.values()) {
        // Nearest point on the path this pointer moved along.
        const sx = t.x - t.fromX, sy = t.y - t.fromY;
        const length = sx * sx + sy * sy;
        const u = length ? clamp(((p.x - t.fromX) * sx + (p.y - t.fromY) * sy) / length) : 1;
        const dx = p.x - t.fromX - sx * u, dy = p.y - t.fromY - sy * u;
        const d = Math.hypot(dx, dy);
        if (d > REACH) continue;
        p.kick = 1;
        const a = (d > 0.01 ? Math.atan2(dy, dx) : p.phase) + p.twist;
        const force = PUSH * (1 - d / REACH) / p.weight;
        ax += Math.cos(a) * force;
        ay += Math.sin(a) * force;
      }
      p.vx = (p.vx + ax * dt) * slow;
      p.vy = (p.vy + ay * dt) * slow;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function draw(time) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const scale = canvas.width / canvas.clientWidth;
    ctx.setTransform(unit * scale, 0, 0, unit * scale, originX * scale, originY * scale);
    ctx.globalCompositeOperation = "lighter";
    const float = 0.9 * Math.sin(time * 0.8);
    for (const p of letters) {
      const away = Math.hypot(p.x - p.homeX, p.y - p.homeY);
      const row = Math.min(colors.length - 1, Math.floor(away / 3.2));
      // Every letter hovers a little on its own; the whole face floats together.
      const x = p.x + 0.22 * Math.sin(time * 1.3 + p.phase);
      const y = p.y + 0.22 * Math.cos(time * 1.1 + p.phase * 1.7) + float;
      const twinkle = 0.72 + 0.28 * Math.sin(time * 1.9 + p.phase * 3);
      ctx.globalAlpha = twinkle * (1 - 0.3 * clamp(away / 30));
      const d = p.size * 2.7;
      ctx.drawImage(atlas, p.glyph * cell, row * cell, cell, cell, x - d / 2, y - d / 2, d, d);
    }
  }

  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio || 1, 3, 2560 / Math.max(w, h));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    unit = Math.min(w / VIEW.width, h / VIEW.height, 8.5);
    originX = w / 2;
    originY = h / 2;
  }

  let last, time = 0, owed = 0;
  const player = window.addReplay(
    () => [time].concat(...letters.map(p => [p.x, p.y])),
    list => {
      time = list[0];
      letters.forEach((p, i) => { p.x = list[1 + i * 2]; p.y = list[2 + i * 2]; });
    });
  function frame(now) {
    if (last !== undefined) {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      if (player.step(dt)) { time += dt; owed += dt; }
      else touches.forEach(t => { t.fromX = t.x; t.fromY = t.y; });
      const steps = Math.floor(owed / STEP);
      for (let i = 0; i < steps; i++) move(STEP);
      owed -= steps * STEP;
      if (steps) touches.forEach((t, id) => {
        t.fromX = t.x;
        t.fromY = t.y;
        if (t.done) touches.delete(id);
      });
    }
    last = now;
    draw(time);
    requestAnimationFrame(frame);
  }

  fit();
  new ResizeObserver(() => { fit(); draw(time); }).observe(canvas);
  requestAnimationFrame(frame);
})();
