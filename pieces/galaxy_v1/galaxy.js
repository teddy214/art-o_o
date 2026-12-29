// galaxy_v1: thousands of tiny letters swirl slowly as a spiral galaxy.
// Letters drift inward along the arms while the whole disc turns, so the arms
// keep their shape forever instead of winding up.
(function () {
  "use strict";

  const canvas = document.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const tau = Math.PI * 2;
  const clamp = x => Math.max(0, Math.min(1, x));
  let seed = 7319;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  const bell = () => (random() + random() + random() + random() - 2) / 0.58;  // about -3..3

  const RADIUS = 100;     // scene units from the center to the rim
  const MOST = 5200;      // letters on a large screen
  const TURN = tau / 110; // the disc turns once in 110 seconds
  const DRIFT = 1 / 150;  // a letter takes 150 seconds from rim to center
  const WIND = 3.1;       // how tightly the arms curl
  const FRAME = 1000 / 30;

  // Colors run from the warm core to the cold rim, plus rose for young stars.
  const colors = ["#fff3d2", "#ffd59a", "#e9ecff", "#a9c4ff", "#7d95f0", "#ff9fc4"];
  const glyphs = "o_*+·.";
  const sizes = [5.5, 7.5, 11];   // CSS pixels on a phone
  const SHADES = 16;

  const letters = [];
  for (let i = 0; i < MOST; i++) {
    const kind = random();
    const bulge = kind < 0.17, field = !bulge && kind < 0.36;
    const bright = random();
    const size = bright < 0.7 ? 0 : bright < 0.95 ? 1 : 2;
    const pick = random();
    letters.push({
      bulge,
      // Bulge letters keep their orbit; the others travel from s = 1 to s = 0.
      s: bulge ? Math.abs(bell()) * 0.1 + 0.006 : random(),
      angle: field || bulge ? random() * tau
        : (random() < 0.5 ? 0 : Math.PI) + (random() < 0.24 ? 0.95 : 0),
      spread: field || bulge ? 0 : bell(),
      lift: bell(),
      hue: random(),
      glyph: pick < 0.32 ? 0 : pick < 0.42 ? 1 : pick < 0.6 ? 2 : pick < 0.74 ? 3 : pick < 0.88 ? 4 : 5,
      size,
      light: (bulge ? 0.42 : field ? 0.5 : 0.8) + random() * 0.35,
      phase: random() * tau,
      pace: 0.7 + random() * 1.8
    });
  }

  // Sprites are drawn at the exact size they appear, so letters stay crisp and
  // no scaling is needed while animating.
  const atlas = document.createElement("canvas");
  const ink = atlas.getContext("2d");
  let cells = [], rowHeight = 0;
  function makeSprites(scale) {
    cells = sizes.map(size => Math.ceil(size * scale * 2.4));
    rowHeight = cells.reduce((sum, c) => sum + c, 0);
    atlas.width = cells[2] * glyphs.length;
    atlas.height = rowHeight * colors.length;
    ink.textAlign = "center";
    ink.textBaseline = "middle";
    colors.forEach((color, row) => {
      let top = row * rowHeight;
      sizes.forEach((size, k) => {
        const c = cells[k];
        ink.font = "bold " + size * scale + 'px Menlo, "Courier New", monospace';
        [...glyphs].forEach((glyph, column) => {
          const x = (column + 0.5) * c, y = top + c / 2;
          const halo = ink.createRadialGradient(x, y, 0, x, y, c / 2);
          halo.addColorStop(0, color + ["1c", "30", "66"][k]);
          halo.addColorStop(0.45, color + ["08", "0e", "1c"][k]);
          halo.addColorStop(1, color + "00");
          ink.fillStyle = halo;
          ink.fillRect(x - c / 2, y - c / 2, c, c);
          ink.fillStyle = color;
          const low = glyph === "_" || glyph === "." ? 0.3 : 0;
          ink.fillText(glyph, x, y - low * size * scale);
        });
        top += c;
      });
    });
  }

  let unit = 1, middleX = 0, middleY = 0, squash = 0.5, rollX = 1, rollY = 0, shown = MOST, quality = 1;
  let glow;
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio || 1, 2, 2200 / Math.max(w, h));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);

    // A tall screen sees the disc steeper and more face-on, so it fills the space.
    const tall = clamp((h / w - 0.7) / 1.1);
    const roll = -(0.3 + 0.72 * tall);
    squash = 0.46 + 0.16 * tall;
    rollX = Math.cos(roll);
    rollY = Math.sin(roll);
    const halfW = RADIUS * Math.hypot(rollX, rollY * squash);
    const halfH = RADIUS * Math.hypot(rollY, rollX * squash);
    unit = Math.min(w / 2 / halfW, h / 2 / halfH) * 0.97 * ratio;
    middleX = canvas.width / 2;
    middleY = canvas.height / 2;

    // Letters grow a little with the galaxy; small screens need fewer of them.
    const reach = unit / ratio * RADIUS;
    const growth = Math.max(0.85, Math.min(1.45, reach / 330));
    makeSprites(ratio * growth);
    shown = Math.round(Math.min(MOST, 2300 + reach * reach * squash / 25));

    const span = unit * RADIUS;
    glow = ctx.createRadialGradient(0, 0, 0, 0, 0, span);
    glow.addColorStop(0, "rgba(255,220,160,0.55)");
    glow.addColorStop(0.07, "rgba(255,196,128,0.34)");
    glow.addColorStop(0.2, "rgba(190,130,150,0.13)");
    glow.addColorStop(0.5, "rgba(70,85,180,0.06)");
    glow.addColorStop(1, "rgba(30,40,110,0)");
  }

  function draw(time) {
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#020309";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = "lighter";
    ctx.setTransform(rollX, rollY, -rollY * squash, rollX * squash, middleX, middleY);
    ctx.fillStyle = glow;
    const span = unit * RADIUS;
    ctx.fillRect(-span, -span, span * 2, span * 2);
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    const count = Math.round(shown * quality);
    let shade = -1;
    for (let i = 0; i < count; i++) {
      const p = letters[i];
      let r, angle, fade = 1;
      if (p.bulge) {
        r = p.s;
        angle = p.angle + time * TURN * 2.2;
      } else {
        const s = (p.s + 1 - time * DRIFT % 1) % 1;
        r = 0.05 + 0.95 * Math.pow(s, 0.8);
        // Born faint at the rim, absorbed into the glow at the center.
        fade = Math.min(1, (1 - s) * 9, s * 6);
        angle = p.angle + p.spread * (0.17 + 0.05 / (r + 0.12)) - WIND * Math.log(r + 0.06) + time * TURN;
      }
      const x = Math.cos(angle) * r * RADIUS;
      const y = Math.sin(angle) * r * RADIUS;
      const lift = p.lift * (p.bulge ? 3.2 * (1 - r * 2) : 0.9);
      const sx = middleX + (x * rollX - y * squash * rollY) * unit;
      const sy = middleY + (x * rollY + y * squash * rollX - lift) * unit;

      // Bright and steady inside, faint and twinkling toward the rim.
      const wave = 0.5 + 0.5 * Math.sin(time * p.pace + p.phase);
      const twinkle = 1 - (0.25 + 0.6 * r) * wave * wave;
      const level = Math.round(clamp(p.light * fade * (1.12 - 0.72 * r) * twinkle) * SHADES);
      if (!level) continue;
      if (level !== shade) ctx.globalAlpha = (shade = level) / SHADES;

      const tone = r + (p.hue - 0.5) * 0.3;
      const row = p.hue > 0.955 && r > 0.25 ? 5 : tone < 0.12 ? 0 : tone < 0.26 ? 1 : tone < 0.48 ? 2 : tone < 0.76 ? 3 : 4;
      const c = cells[p.size];
      const top = row * rowHeight + (p.size > 0 ? cells[0] : 0) + (p.size > 1 ? cells[1] : 0);
      ctx.drawImage(atlas, p.glyph * c, top, c, c, sx - c / 2, sy - c / 2, c, c);
    }
  }

  // If a device cannot keep up, show fewer letters until it can.
  let pending = 0, frames = 0;
  function watchSpeed(gap) {
    if (gap > 250) { pending = frames = 0; return; }   // tab was hidden, not slow
    pending += gap;
    if (++frames < 40) return;
    if (pending / frames > 42 && quality > 0.45) quality = Math.max(0.45, quality * 0.82);
    pending = frames = 0;
  }

  let last, time = 0;
  const player = window.addPlayer(60, () => time, t => { time = t; });
  function frame(now) {
    requestAnimationFrame(frame);
    if (last !== undefined && now - last < FRAME - 4) return;
    if (last !== undefined) {
      watchSpeed(now - last);
      if (!player.paused) time += Math.min(100, Math.max(0, now - last)) / 1000;
    }
    last = now;
    draw(time);
  }

  fit();
  new ResizeObserver(() => { fit(); draw(time); }).observe(canvas);
  requestAnimationFrame(frame);
})();
