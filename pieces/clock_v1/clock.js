// clock_v1: the current time (24-hour, hours and minutes) as glowing letters.
// When the minute changes, every letter scatters and gathers into the new time.
(function () {
  "use strict";

  const canvas = document.querySelector("canvas");
  const link = document.querySelector("a");
  const ctx = canvas.getContext("2d");
  const tau = Math.PI * 2;
  const clamp = x => Math.max(0, Math.min(1, x));
  // Reflects x back into 0..1 when it runs past either end.
  const fold = x => Math.max(0.02, Math.min(0.98, x < 0 ? -x : x > 1 ? 2 - x : x));
  const smooth = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
  let seed = 7207;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }

  // One change of the minute, in seconds.
  const SPREAD = 2.3;     // how briskly letters fly apart
  const HANG = 1.1;       // letters fly out before the first one turns back
  const STAGGER = 1.1;    // the last letter turns back this much later
  const GATHER = 2.1;     // time each letter takes to settle
  const LENGTH = HANG + STAGGER + GATHER;

  // Letter sprites with a soft halo. Rows go from resting gold to flying rose.
  const glyphs = "ticko·";
  const colors = ["#fff0cc", "#ffd48a", "#ffb277", "#ff8a8f", "#e58cff"];
  const cell = 64;
  const atlas = document.createElement("canvas");
  const ink = atlas.getContext("2d");
  atlas.width = cell * glyphs.length;
  atlas.height = cell * colors.length;
  ink.font = 'bold 28px Menlo, "Courier New", monospace';
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  colors.forEach((color, row) => {
    [...glyphs].forEach((glyph, column) => {
      const x = (column + 0.5) * cell, y = (row + 0.5) * cell;
      const halo = ink.createRadialGradient(x, y, 0, x, y, cell / 2);
      halo.addColorStop(0, color + "50");
      halo.addColorStop(0.4, color + "1c");
      halo.addColorStop(1, color + "00");
      ink.fillStyle = halo;
      ink.fillRect(x - cell / 2, y - cell / 2, cell, cell);
      ink.fillStyle = color;
      ink.fillText(glyph, x, y + 1);
    });
  });

  // Digits are center lines inside a w by h box, so they can be stretched to
  // fill any screen while the stroke keeps an even width.
  function arc(cx, cy, rx, ry, from, to) {
    const points = [];
    for (let i = 0; i <= 28; i++) {
      const a = (from + (to - from) * i / 28) * Math.PI / 180;
      points.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
    }
    return points;
  }
  function curve(a, b, c, d) {
    const points = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20, s = 1 - t;
      points.push([0, 1].map(k =>
        s * s * s * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t * t * t * d[k]));
    }
    return points;
  }
  function lines(digit, w, h) {
    const r = w / 2;
    switch (digit) {
      case "0": return [[...arc(r, r, r, r, 180, 360), ...arc(r, h - r, r, r, 0, 180), [0, r]]];
      case "1": return [[[w * 0.12, h * 0.17], [r, 0], [r, h]], [[w * 0.08, h], [w * 0.92, h]]];
      case "2": return [[...arc(r, r, r, r, 190, 360),
        ...curve([w, r], [w, h * 0.5], [w * 0.1, h * 0.66], [0, h]), [w, h]]];
      case "3": return [[...arc(r, h * 0.235, r * 0.94, h * 0.235, 200, 450),
        ...arc(r, h * 0.735, r, h * 0.265, -90, 160)]];
      case "4": return [[[w * 0.74, h], [w * 0.74, 0], [0, h * 0.69], [w, h * 0.69]]];
      case "5": return [[[w * 0.92, 0], [w * 0.1, 0], [w * 0.04, h * 0.46],
        ...arc(r, h * 0.68, r, h * 0.32, 222, 510)]];
      case "6": return [arc(r, h * 0.7, r, h * 0.3, 0, 360),
        curve([0, h * 0.7], [0, h * 0.34], [w * 0.3, h * 0.08], [w * 0.84, 0])];
      case "7": return [[[0, 0], ...curve([w, 0], [w * 0.62, h * 0.32], [w * 0.4, h * 0.62], [w * 0.34, h])]];
      case "8": return [arc(r, h * 0.235, r * 0.88, h * 0.235, 0, 360),
        arc(r, h * 0.735, r, h * 0.265, 0, 360)];
      default: return lines("6", w, h).map(line => line.map(([x, y]) => [w - x, h - y]));
    }
  }
  function distance(x, y, paths) {
    let best = Infinity;
    for (const path of paths) {
      for (let i = 1; i < path.length; i++) {
        const [ax, ay] = path[i - 1], dx = path[i][0] - ax, dy = path[i][1] - ay;
        const size = dx * dx + dy * dy;
        const u = size ? clamp(((x - ax) * dx + (y - ay) * dy) / size) : 0;
        best = Math.min(best, Math.hypot(x - ax - dx * u, y - ay - dy * u));
      }
    }
    return best;
  }

  // Choose one row (12:34) or two (12 over 34), whichever makes bigger digits.
  let width = 0, height = 0, spacing = 1;
  const TALL = 2.75;      // digits never get taller than this times their width
  function layout() {
    const box = link.getBoundingClientRect();     // sits inside the safe area
    const side = Math.max(box.left + 4, width * 0.045);
    const top = box.bottom + height * 0.025, bottom = Math.max(24, height * 0.045);
    const w = width - side * 2, h = height - top - bottom, middle = top + h / 2;
    const rowW = w / 4.86, rowH = Math.min(h, rowW * TALL);
    const pairW = Math.min(w / 2.2, h / 3.2), pairH = Math.min((h - pairW * 0.5) / 2, pairW * TALL);
    const slots = [];
    let digitW, digitH, dots;
    if (rowW * rowH >= pairW * pairH) {
      digitW = rowW; digitH = rowH;
      [0, 1.18, 2.68, 3.86].forEach(x => slots.push([side + x * rowW, middle - rowH / 2]));
      dots = [[width / 2, middle - rowH * 0.17], [width / 2, middle + rowH * 0.17]];
    } else {
      digitW = pairW; digitH = pairH;
      const left = width / 2 - pairW * 1.1, right = width / 2 + pairW * 0.1;
      const upper = middle - pairW * 0.25 - pairH, lower = middle + pairW * 0.25;
      slots.push([left, upper], [right, upper], [left, lower], [right, lower]);
      dots = [[width / 2 - pairW * 0.3, middle], [width / 2 + pairW * 0.3, middle]];
    }
    return { slots, dots, digitW, digitH, stroke: digitW * 0.21 };
  }

  // Places for letters, one list per digit and one for the colon.
  function places(text) {
    const { slots, dots, digitW, digitH, stroke } = layout();
    spacing = stroke / 4.7;
    const fill = (x0, y0, x1, y1, inside) => {
      const list = [];
      let odd = 0;
      for (let y = y0 + spacing / 2; y < y1; y += spacing * 0.9, odd ^= 1) {
        for (let x = x0 + spacing * (odd ? 1 : 0.5); x < x1; x += spacing) {
          if (inside(x, y)) {
            list.push([x + (random() - 0.5) * spacing * 0.35, y + (random() - 0.5) * spacing * 0.35]);
          }
        }
      }
      // Shuffled, so letters cross paths instead of moving in rows.
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      return list;
    };
    const groups = [...text].map((digit, i) => {
      const [x0, y0] = slots[i];
      const paths = lines(digit, digitW - stroke, digitH - stroke);
      return fill(x0, y0, x0 + digitW, y0 + digitH,
        (x, y) => distance(x - x0 - stroke / 2, y - y0 - stroke / 2, paths) < stroke / 2);
    });
    const r = stroke * 0.62;
    groups.push(dots.flatMap(([cx, cy]) =>
      fill(cx - r, cy - r, cx + r, cy + r, (x, y) => Math.hypot(x - cx, y - cy) < r)));
    return groups;
  }

  // Letters stay with their digit when they can. Digits need different numbers
  // of letters: spare ones move to a digit that is short, or fade until needed.
  const letters = [];
  function assign(groups) {
    const spare = [];
    const left = groups.map(() => 0);
    for (const p of letters) {
      if (p.group >= 0 && left[p.group] < groups[p.group].length) {
        [p.homeX, p.homeY] = groups[p.group][left[p.group]++];
        p.shown = 1;
      } else spare.push(p);
    }
    groups.forEach((group, g) => {
      while (left[g] < group.length) {
        let p = spare.pop();
        if (!p) {
          p = {
            x: random() * width, y: random() * height, light: 0,
            glyph: Math.floor(random() * glyphs.length),
            tint: random() < 0.55 ? 0 : 1,
            size: 0.9 + random() * 0.35,
            phase: random() * tau
          };
          letters.push(p);
        }
        p.group = g;
        p.shown = 1;
        [p.homeX, p.homeY] = group[left[g]++];
      }
    });
    for (const p of spare) { p.group = -1; p.shown = 0; }
  }

  let time = 0, since = 0, shown = "";
  function readTime() {
    const now = new Date();
    return String(now.getHours()).padStart(2, "0") + String(now.getMinutes()).padStart(2, "0");
  }
  function change(text) {
    const first = !shown;
    shown = text;
    assign(places(text));
    canvas.setAttribute("aria-label", "The time is " + text.slice(0, 2) + ":" + text.slice(2) +
      ", drawn with tiny glowing letters.");
    const reach = Math.min(width, height);
    for (const p of letters) {
      p.fromX = p.x;
      p.fromY = p.y;
      p.fromLight = p.light;
      const a = random() * tau, d = reach * (0.1 + 0.42 * random());
      // Never fly off the screen: the far point is folded back inside.
      p.farX = width * fold((p.x + Math.cos(a) * d) / width);
      p.farY = height * fold((p.y + Math.sin(a) * d) / height);
      p.delay = HANG + STAGGER * random();
      p.bend = (random() - 0.5) * reach * 0.3;    // letters swing out and curve home
    }
    since = first ? HANG * 0.6 : 0;
  }

  function move() {
    const out = (1 - Math.exp(-SPREAD * since)) / (1 - Math.exp(-SPREAD * LENGTH));
    for (const p of letters) {
      const back = smooth((since - p.delay) / GATHER);
      const loose = 1 - back;
      let x = p.fromX + (p.farX - p.fromX) * out, y = p.fromY + (p.farY - p.fromY) * out;
      // Loose letters hover on slow curls, like dust.
      const curl = spacing * 1.6 * out;
      x += curl * Math.sin(time * 1.1 + p.phase * 3);
      y += curl * Math.cos(time * 0.9 + p.phase * 5);
      const dx = p.homeX - x, dy = p.homeY - y, d = Math.hypot(dx, dy) || 1;
      const swing = p.bend * Math.sin(back * Math.PI) * clamp(d / (Math.abs(p.bend) * 2 + 1));
      p.x = x + dx * back - dy / d * swing;
      p.y = y + dy * back + dx / d * swing;
      p.heat = out * loose;
      p.light = p.fromLight + (p.shown - p.fromLight) * clamp(since / 2);
    }
  }

  function draw() {
    const scale = canvas.width / width;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.globalCompositeOperation = "lighter";
    const drift = spacing * 0.13;
    for (const p of letters) {
      if (p.light < 0.01) continue;
      const x = p.x + drift * Math.sin(time * 1.3 + p.phase);
      const y = p.y + drift * Math.cos(time * 1.1 + p.phase * 1.7);
      const row = Math.min(colors.length - 1, p.tint + Math.floor(p.heat * 3.99));
      const twinkle = 0.8 + 0.2 * Math.sin(time * 1.9 + p.phase * 3);
      ctx.globalAlpha = p.light * twinkle * (1 - 0.25 * p.heat);
      const d = p.size * spacing * 3;
      ctx.drawImage(atlas, p.glyph * cell, row * cell, cell, cell, x - d / 2, y - d / 2, d, d);
    }
  }

  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio || 1, 3, 2560 / Math.max(w, h));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    if (w === width && h === height) return;
    player.forget();
    // Keep whatever is happening, moved into the new shape of the screen.
    const sx = w / (width || w), sy = h / (height || h);
    width = w;
    height = h;
    if (!shown) return;
    for (const p of letters) {
      p.x *= sx; p.fromX *= sx; p.farX *= sx;
      p.y *= sy; p.fromY *= sy; p.farY *= sy;
    }
    const known = letters.length;
    assign(places(shown));
    for (const p of letters.slice(known)) {
      p.fromX = p.farX = p.x;
      p.fromY = p.farY = p.y;
      p.fromLight = 0;
      p.delay = HANG;
      p.bend = 0;
    }
    move();
  }

  const player = window.addReplay(
    () => [time].concat(...letters.map(p => [p.x, p.y, p.light, p.heat])),
    list => {
      time = list[0];
      letters.forEach((p, i) => {
        // Letters that joined later are not in an older picture.
        if (1 + i * 4 >= list.length) p.light = 0;
        else [p.x, p.y, p.light, p.heat] = list.subarray(1 + i * 4, 5 + i * 4);
      });
    });
  let last;
  function frame(now) {
    const dt = last === undefined ? 0 : Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (width) {
      if (player.step(dt)) {
        time += dt;
        since = Math.min(LENGTH, since + dt);
        const text = readTime();
        if (text !== shown) change(text);
        move();
      }
      draw();
    }
    requestAnimationFrame(frame);
  }

  fit();
  new ResizeObserver(() => { fit(); if (shown) draw(); }).observe(canvas);
  requestAnimationFrame(frame);
})();
