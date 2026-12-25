// fireworks_v2: a letter shoots up, bursts, and its fragments are tiny copies of
// itself that glitter and fade. The letters launch in the order of a greeting,
// and after each round four digits rise together and burst into a giant 2027.
(function () {
  "use strict";

  const canvas = document.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const tau = Math.PI * 2;
  const clamp = x => Math.max(0, Math.min(1, x));
  const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
  let seed = 2027;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  const between = (a, b) => a + (b - a) * random();

  const MESSAGE = "HAPPYNEWYEAR";
  const YEAR = "2027";
  const SHARDS = 150;       // fragments in one burst
  const RISE = 1.35;        // seconds from launch to burst
  const YEAR_HOLD = 2.9;    // seconds 2027 stays readable
  const YEAR_LIFE = 5.2;
  const FONT = 'Menlo, "Courier New", monospace';

  // Sprites: every letter in every color with a soft halo. Row 0 is white-hot.
  const colors = ["#fffaf0", "#ffc95c", "#ff6b7d", "#6fe3ff", "#c08bff", "#7dffb0", "#ff9be0"];
  const glyphs = [...new Set(MESSAGE + YEAR)].join("");
  const cell = 72;
  const atlas = document.createElement("canvas");
  const ink = atlas.getContext("2d");
  atlas.width = cell * (glyphs.length + 1);   // the last column is a plain glow
  atlas.height = cell * colors.length;
  ink.font = "bold 30px " + FONT;
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  colors.forEach((color, row) => {
    for (let column = 0; column <= glyphs.length; column++) {
      const x = (column + 0.5) * cell, y = (row + 0.5) * cell;
      const only = column === glyphs.length;
      const halo = ink.createRadialGradient(x, y, 0, x, y, cell / 2);
      halo.addColorStop(0, color + (only ? "b0" : "40"));
      halo.addColorStop(0.4, color + (only ? "30" : "12"));
      halo.addColorStop(1, color + "00");
      ink.fillStyle = halo;
      ink.fillRect(x - cell / 2, y - cell / 2, cell, cell);
      if (only) continue;
      ink.fillStyle = color;
      ink.fillText(glyphs[column], x, y + 1);
    }
  });
  const GLOW = glyphs.length;

  let width = 1, height = 1, ratio = 1;
  function stamp(column, row, x, y, size, power, turn) {
    if (power < 0.02) return;
    ctx.globalAlpha = Math.min(1, power);
    const d = size * cell / 30 * ratio;
    x *= ratio;
    y *= ratio;
    if (turn) {
      const c = Math.cos(turn), s = Math.sin(turn);
      ctx.setTransform(c, s, -s, c, x, y);
      ctx.drawImage(atlas, column * cell, row * cell, cell, cell, -d / 2, -d / 2, d, d);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    } else {
      ctx.drawImage(atlas, column * cell, row * cell, cell, cell, x - d / 2, y - d / 2, d, d);
    }
  }

  // Points inside the "2027" lettering: x and y in units of its width.
  const yearPoints = [], digitX = [];
  (function sampleYear() {
    const page = document.createElement("canvas");
    page.width = 640;
    page.height = 260;
    const pen = page.getContext("2d");
    pen.font = "900 200px Arial, Helvetica, sans-serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    [...YEAR].forEach((digit, i) => {
      digitX.push((i - 1.5) * 0.255);
      pen.fillText(digit, 320 + digitX[i] * 560, 130);
    });
    const data = pen.getImageData(0, 0, 640, 260).data;
    const gap = 9;
    for (let y = gap / 2 | 0; y < 260; y += gap) {
      for (let x = gap / 2 | 0; x < 640; x += gap) {
        if (data[(y * 640 + x) * 4 + 3] < 128) continue;
        const u = (x - 320) / 560;
        yearPoints.push({ x: u, y: (y - 130) / 560, digit: Math.max(0, Math.min(3, Math.floor(u / 0.255 + 2))) });
      }
    }
  })();

  // A show item is a rising letter that turns into its burst.
  let items = [];
  function launch(letter, x, y, color, start) {
    const fragments = Array.from({ length: SHARDS }, (_, i) => {
      // Directions on a sphere, flattened to the screen: a full, round burst.
      const z = random() * 0.96, a = (i + random()) * tau * 7 / SHARDS;
      const reach = Math.sqrt(1 - z * z) * between(0.82, 1.04);
      return {
        x: Math.cos(a) * reach, y: Math.sin(a) * reach,
        size: between(8, 14), life: between(2, 3.3), phase: random() * tau,
        spin: between(-2.2, 2.2), row: random() < 0.2 ? 0 : color
      };
    });
    items.push({ glyph: glyphs.indexOf(letter), letter, x, y, color, start, fragments,
      sway: between(-0.05, 0.05), power: between(0.85, 1.12) });
  }
  function launchYear(start) {
    const color = 1;
    const fragments = yearPoints.map(p => ({
      ...p, glyph: glyphs.indexOf(YEAR[p.digit]), phase: random() * tau, spin: between(-1.5, 1.5),
      fallX: between(-0.12, 0.12), fallY: between(0.02, 0.16), life: between(3.9, YEAR_LIFE), white: random() < 0.3
    }));
    // Extra sparks fly past the numbers so the burst feels big.
    const sparks = Array.from({ length: 130 }, (_, i) => {
      const digit = i % 4, a = random() * tau, reach = between(0.4, 1);
      return { digit, glyph: glyphs.indexOf(YEAR[digit]), x: Math.cos(a) * reach, y: Math.sin(a) * reach,
        life: between(1.3, 2.4), phase: random() * tau, row: 1 + i % (colors.length - 1) };
    });
    items.push({ year: true, start, color, fragments, sparks });
  }

  // The running order: one letter after another, then a breath, then the year.
  let next = 0, nextAt = 0.2, lastX = 0.5;
  function schedule(time) {
    while (time >= nextAt) {
      if (next === MESSAGE.length) {
        launchYear(nextAt);
        next = 0;
        nextAt += RISE + YEAR_LIFE - 0.9;
        continue;
      }
      // Stay clear of the previous burst.
      let x = random();
      if (Math.abs(x - lastX) < 0.3) x = (x + 0.45) % 1;
      lastX = x;
      launch(MESSAGE[next], x, between(0.2, 0.46), 1 + (next * 2 + (random() * 2 | 0)) % (colors.length - 1), nextAt);
      next++;
      nextAt += next === MESSAGE.length ? 2.6 : between(0.75, 1.35);
    }
  }

  function drawRising(glyph, letter, color, x, y, age, sway, size) {
    const u = clamp(age / RISE);
    const climb = v => height + 30 + (y - height - 30) * (1 - (1 - v) ** 2.1);
    const side = v => x + sway * width * (1 - v) * Math.cos(v * 5);
    // Sparks of the same letter fall behind it.
    for (let k = 16; k > 0; k--) {
      const v = u - k * 0.02;
      if (v < 0) continue;
      const old = k / 16;
      const jitter = Math.sin(k * 12.9 + Math.floor(age * 24 - k) * 4.1);
      stamp(glyph, k < 4 ? 0 : color, side(v) + jitter * 5 * old, climb(v) + old * old * 16,
        size * (0.42 - 0.2 * old), (1 - old) * 0.8, jitter);
    }
    const px = side(u), py = climb(u);
    stamp(GLOW, color, px, py, size * 1.6, 0.75);
    ctx.globalAlpha = 1;
    ctx.font = "bold " + size * ratio + "px " + FONT;
    ctx.fillStyle = colors[0];
    ctx.fillText(letter, px * ratio, py * ratio);
  }

  function drawBurst(item, age, x, y, reach) {
    stamp(GLOW, item.color, x, y, reach * (0.7 + age * 1.6), 0.85 * (1 - age / 0.45));
    stamp(GLOW, 0, x, y, reach * 0.55, 1 - age / 0.16);
    const grow = Math.max(1, Math.min(1.5, reach / 165));   // bigger bursts, bigger letters
    for (const f of item.fragments) {
      if (age > f.life) continue;
      const left = 1 - age / f.life;
      const at = back => {
        const t = Math.max(0, age - back), out = 1 - Math.exp(-2.7 * t);
        return [x + f.x * reach * out, y + f.y * reach * out + reach * 0.075 * t * t];
      };
      // Steady at first, then glitter harder and harder as it dies.
      const flicker = 0.5 + 0.5 * Math.sin(age * 17 + f.phase * 7);
      const light = Math.min(1, left * 1.9) * (1 - smooth((age - 0.7) / 0.8) * 0.8 * flicker);
      const row = age < 0.16 ? 0 : flicker > 0.93 && age > 1 ? 0 : f.row;
      const [px, py] = at(0);
      if (age < 1.3) {
        for (let k = 2; k > 0; k--) {
          const [tx, ty] = at(k * 0.055);
          stamp(item.glyph, f.row, tx, ty, f.size * grow * (0.8 - k * 0.17), light * (0.5 - k * 0.15) * (1 - age / 1.3), 0);
        }
      }
      stamp(item.glyph, row, px, py, f.size * grow * (0.72 + 0.28 * left), light, f.spin * age);
    }
  }

  function drawYear(item, age, span, cy) {
    const cx = width / 2;
    digitX.forEach((d, i) => {
      stamp(GLOW, 0, cx + d * span, cy, span * 0.2, 1 - age / 0.2);
      stamp(GLOW, i % 2 ? 2 : 1, cx + d * span, cy, span * (0.3 + age * 0.2), 0.8 * (1 - age / 0.7));
    });
    stamp(GLOW, 1, cx, cy, span * 0.6, 0.17 * smooth(age / 0.4) * (1 - smooth((age - YEAR_HOLD) / 1.2)));
    const reach = span * 0.42;
    for (const s of item.sparks) {
      if (age > s.life) continue;
      const out = 1 - Math.exp(-2.8 * age), left = 1 - age / s.life;
      stamp(s.glyph, age < 0.15 ? 0 : s.row, cx + digitX[s.digit] * span + s.x * reach * out,
        cy + s.y * reach * out + reach * 0.09 * age * age, span / 50 + 2,
        Math.min(1, left * 1.6) * (0.6 + 0.4 * Math.sin(age * 15 + s.phase)), 0);
    }
    const size = span / 62 * 1.75;
    for (const f of item.fragments) {
      if (age > f.life) continue;
      // Each digit explodes from its own center, overshoots slightly and settles.
      const out = 1 - Math.exp(-5.5 * age) * Math.cos(age * 5.5);
      const fall = Math.max(0, age - YEAR_HOLD - f.phase * 0.05);
      const home = digitX[f.digit];
      const px = cx + (home + (f.x - home) * out + f.fallX * fall) * span;
      const py = cy + (f.y * out + f.fallY * fall * fall) * span;
      const flicker = 0.5 + 0.5 * Math.sin(age * (fall ? 15 : 6) + f.phase * 5);
      const light = clamp((f.life - age) / 1.1) * (1 - (fall ? 0.65 : 0.32) * flicker);
      stamp(f.glyph, age < 0.25 || f.white ? 0 : 1, px, py, size, light, fall ? f.spin * fall : 0);
    }
  }

  function draw(time) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#04050d";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = "lighter";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const reach = Math.min(width * 0.36, height * 0.31, 300);
    const letterSize = Math.max(26, Math.min(46, reach * 0.24));
    for (const item of items) {
      const age = time - item.start;
      if (item.year) {
        const span = Math.min(width * 0.92, height * 1.45, 1150), cy = height * 0.38;
        if (age < RISE) {
          digitX.forEach((d, i) => drawRising(glyphs.indexOf(YEAR[i]), YEAR[i], 1, width / 2 + d * span, cy, age, 0, letterSize * 1.25));
        } else drawYear(item, age - RISE, span, cy);
        continue;
      }
      const margin = Math.min(0.5, reach * 1.04 / width);
      const x = (margin + (1 - 2 * margin) * item.x) * width;
      const y = Math.max(item.y * height, reach * 1.02);
      if (age < RISE) drawRising(item.glyph, item.letter, item.color, x, y, age, item.sway, letterSize);
      else drawBurst(item, age - RISE, x, y, reach * item.power * 0.9);
    }
  }

  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    width = w;
    height = h;
    ratio = Math.min(devicePixelRatio || 1, 2, 2200 / Math.max(w, h));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }

  let last, time = 0;
  function frame(now) {
    if (last !== undefined) time += Math.min(100, Math.max(0, now - last)) / 1000;
    last = now;
    schedule(time);
    items = items.filter(item => time - item.start < RISE + (item.year ? YEAR_LIFE : 3.4));
    draw(time);
    requestAnimationFrame(frame);
  }

  fit();
  new ResizeObserver(() => { fit(); draw(time); }).observe(canvas);
  requestAnimationFrame(frame);
})();
