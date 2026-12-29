// fireworks_v2: a New Year fireworks show. Shells climb, burst and fall in long
// trails of light; 2027 and HAPPY NEW YEAR ignite in the sky; a barrage of
// golden willows closes the show, and then it starts over.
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
  const pickFrom = list => list[Math.floor(random() * list.length)];

  const SHOW = 37;        // seconds in one show
  const YEAR_AT = 13.5;   // when the digits launch
  const RISE = 1.5;       // seconds a shell climbs

  // ---- Light sprites: a spark (hot core, colored halo), a soft glow, tiny glyphs.
  const COLORS = {
    white: "#f4f6ff", gold: "#ffb347", amber: "#ff8a2b", red: "#ff4038",
    green: "#46ff86", blue: "#5a86ff", violet: "#b765ff", cyan: "#5fe6ff", pink: "#ff6fb0"
  };
  const cell = 64;
  function sprite(size, paint) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    paint(c.getContext("2d"), size / 2);
    return c;
  }
  function radial(pen, r, stops) {
    const g = pen.createRadialGradient(r, r, 0, r, r, r);
    stops.forEach(([at, color]) => g.addColorStop(at, color));
    pen.fillStyle = g;
    pen.fillRect(0, 0, r * 2, r * 2);
  }
  const sparks = {}, glows = {}, glyphs = {};
  Object.entries(COLORS).forEach(([name, color]) => {
    sparks[name] = sprite(cell, (pen, r) => radial(pen, r,
      [[0, "#ffffff"], [0.12, "#ffffff"], [0.2, color + "e0"], [0.36, color + "48"], [1, color + "00"]]));
    glows[name] = sprite(256, (pen, r) => radial(pen, r,
      [[0, color + "a0"], [0.15, color + "58"], [0.4, color + "1c"], [0.7, color + "08"], [1, color + "00"]]));
    // Glitter is made of tiny stars and crosses.
    glyphs[name] = ["*", "+"].map(glyph => sprite(cell, (pen, r) => {
      radial(pen, r, [[0, color + "50"], [0.5, color + "12"], [1, color + "00"]]);
      pen.font = 'bold 34px Menlo, "Courier New", monospace';
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      pen.fillStyle = "#fff6e0";
      pen.fillText(glyph, r, r + (glyph === "*" ? 5 : 1));
    }));
  });
  const smoke = sprite(256, (pen, r) => {
    for (let i = 0; i < 26; i++) {
      const a = random() * tau, d = random() * r * 0.55, s = r * between(0.2, 0.44);
      const x = r + Math.cos(a) * d, y = r + Math.sin(a) * d;
      const g = pen.createRadialGradient(x, y, 0, x, y, s);
      g.addColorStop(0, "rgba(176,180,205,0.17)");
      g.addColorStop(1, "rgba(176,180,205,0)");
      pen.fillStyle = g;
      pen.fillRect(0, 0, r * 2, r * 2);
    }
  });

  let width = 1, height = 1, ratio = 1, reach = 100, quality = 1;
  function stamp(image, x, y, size, power) {
    if (power < 0.015) return;
    ctx.globalAlpha = Math.min(1, power);
    ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
  }

  // ---- Shell types. Distances are in units of the burst size.
  const TYPES = {
    peony:  { stars: 130, drag: 2.5, fall: 0.34, life: 2.1, trail: 0.22, line: 1.5 },
    mum:    { stars: 120, drag: 2.1, fall: 0.36, life: 2.6, trail: 0.6, line: 1.3 },
    willow: { stars: 78, drag: 1.45, fall: 0.5, life: 4.9, trail: 1.25, line: 1.2, glitter: 11 },
    palm:   { stars: 18, drag: 1.7, fall: 0.62, life: 3.1, trail: 0.85, line: 2.8, glitter: 15 },
    ring:   { stars: 60, drag: 2.4, fall: 0.32, life: 2.1, trail: 0.2, line: 1.7 },
    crackle: { stars: 90, drag: 2.3, fall: 0.36, life: 2.7, trail: 0.4, line: 1.2, pops: true }
  };

  function makeStars(count, type, scale) {
    const spinA = random() * tau, tilt = between(0.25, 0.8);
    return Array.from({ length: count }, (_, i) => {
      let x, y, z;
      if (type === "ring") {
        const a = i * tau / count;
        const u = Math.cos(a), v = Math.sin(a) * tilt;
        x = u * Math.cos(spinA) - v * Math.sin(spinA);
        y = u * Math.sin(spinA) + v * Math.cos(spinA);
        z = Math.sin(a);
      } else {
        // Evenly spread over a sphere, slightly loosened like a real shell.
        z = 1 - 2 * (i + 0.5) / count;
        const a = i * 2.39996 + random() * 0.35, r = Math.sqrt(1 - z * z);
        x = Math.cos(a) * r;
        y = Math.sin(a) * r;
      }
      const speed = scale * (type === "ring" ? 1 : between(0.9, 1.05));
      return { x: x * speed, y: y * speed, near: 0.72 + 0.28 * z, phase: random() * tau, life: between(0.8, 1) };
    });
  }

  function shell(type, x, y, size, color, core) {
    const spec = TYPES[type];
    const groups = [{ color, stars: makeStars(spec.stars, type, 1) }];
    if (core) groups.push({ color: core, stars: makeStars(42, "peony", 0.45) });
    return { spec, x, y, size, groups, color, start: 0, bend: between(-0.06, 0.06), puff: random() * tau };
  }

  // Air drag slows a star quickly; gravity then takes over.
  function travel(spec, t) {
    const out = 1 - Math.exp(-spec.drag * t);
    return [out, spec.fall / spec.drag * (t - out / spec.drag)];
  }

  function drawClimb(item, age, x, y) {
    const from = height + 12;
    const at = v => {
      const u = 1 - (1 - v) ** 1.9;
      return [x + item.bend * width * (1 - u) * (1 - u * 0.4), from + (y - from) * u];
    };
    const u = age / RISE, fade = 1 - smooth((u - 0.82) / 0.18) * 0.75;
    ctx.strokeStyle = COLORS.gold;
    ctx.lineCap = "round";
    for (let k = 0; k < 9; k++) {
      const a = u - k * 0.022, b = a - 0.022;
      if (b < 0) break;
      ctx.globalAlpha = (1 - k / 9) ** 1.6 * 0.75 * fade;
      ctx.lineWidth = 2.1 - k * 0.17;
      ctx.beginPath();
      ctx.moveTo(...at(a));
      ctx.lineTo(...at(b));
      ctx.stroke();
    }
    // Embers shed on the way up sink and wink out.
    for (let k = 0; k < 34; k++) {
      const born = k / 34, old = (u - born) * RISE;
      if (old < 0 || old > 0.75) continue;
      const [px, py] = at(born), wobble = Math.sin(k * 7.7 + item.puff);
      stamp(glyphs.gold[k % 2], px + wobble * 9 * old, py + old * old * 34, 9, (1 - old / 0.75) * (0.4 + 0.4 * Math.sin(old * 40 + k)) * fade);
    }
    const [hx, hy] = at(u);
    stamp(sparks.gold, hx, hy, 17, fade);
  }

  function drawShell(item, age, x, y) {
    const { spec } = item, size = sizeOf(item);
    // The flash lights up the sky for an instant.
    stamp(glows[item.color], x, y, size * 4.6, 0.75 * Math.exp(-age * 3.2));
    stamp(glows.white, x, y, size * 1.7, 1.2 * Math.exp(-age * 11));
    const steps = spec.trail > 0.5 ? 8 : 4;
    const path = [];
    for (let k = 0; k <= steps; k++) path.push(travel(spec, Math.max(0, age - spec.trail * k / steps)));

    for (const group of item.groups) {
      const fade = 1 - smooth((age / spec.life - 0.55) / 0.42);
      ctx.strokeStyle = age < 0.12 ? COLORS.white : COLORS[group.color];
      ctx.lineCap = "butt";
      for (let k = 0; k < steps; k++) {
        const [outA, dropA] = path[k], [outB, dropB] = path[k + 1];
        if (outA === outB) break;
        ctx.globalAlpha = (1 - k / steps) ** 1.4 * 0.8 * fade;
        ctx.lineWidth = spec.line * (1 - 0.55 * k / steps) * (size > 190 ? 1.35 : 1);
        ctx.beginPath();
        for (const s of group.stars) {
          ctx.moveTo(x + s.x * outA * size, y + (s.y * outA + dropA) * size);
          ctx.lineTo(x + s.x * outB * size, y + (s.y * outB + dropB) * size);
        }
        ctx.stroke();
      }
      const [out, drop] = path[0];
      const dot = (spec.line * 4.2 + 3.5) * (size > 190 ? 1.35 : 1);
      for (const s of group.stars) {
        const left = 1 - age / (spec.life * s.life);
        if (left <= 0 && !spec.pops) continue;
        const px = x + s.x * out * size, py = y + (s.y * out + drop) * size;
        // Dying stars flicker before they go out.
        const flicker = left < 0.45 ? 0.55 + 0.45 * Math.sin(age * 38 + s.phase * 9) : 1;
        stamp(sparks[group.color], px, py, dot * (0.7 + 0.4 * clamp(left * 2)), clamp(left * 2.6) * flicker * s.near);
        if (spec.pops) drawPop(s, age, px, py, size);
        if (spec.glitter) drawGlitter(s, age, spec, group.color, x, y, size);
      }
    }
  }

  // Gold dust left hanging along the trail, glinting at random.
  function drawGlitter(s, age, spec, color, x, y, size) {
    const gap = 0.1, count = Math.round(spec.glitter * quality);
    const newest = Math.floor(age / gap);
    for (let k = newest; k > newest - count && k > 2; k--) {
      const old = age - k * gap;
      const glint = Math.sin(k * 12.99 + s.phase * 78.2 + Math.floor(age * 14) * 2.4);
      if (glint < 0.25) continue;
      const [out, drop] = travel(spec, k * gap);
      const drift = Math.sin(k * 3.1 + s.phase * 5) * 0.022;
      stamp(glyphs[color][k % 2], x + (s.x * out + drift) * size, y + (s.y * out + drop + old * old * 0.05) * size,
        size > 190 ? 11 : 8, glint * (1 - old / (count * gap)) * (1 - smooth((age / spec.life - 0.75) / 0.25)) * 0.95);
    }
  }

  // Crackle: each star ends in a tiny white burst of its own.
  function drawPop(s, age, x, y, size) {
    const t = age - 1.35 - s.phase / tau * 1.05;
    if (t < 0 || t > 0.3) return;
    stamp(glows.white, x, y, size * 0.2, 0.8 * (1 - t / 0.1));
    for (let k = 0; k < 6; k++) {
      const a = k * tau / 6 + s.phase * 3, r = size * 0.085 * (1 - Math.exp(-t * 14));
      stamp(glyphs.gold[k % 2], x + Math.cos(a) * r, y + Math.sin(a) * r, 9, 1 - t / 0.3);
    }
  }

  function drawSmoke(item, age, light, x, y) {
    if (age < 0.15 || age > 6) return;
    const size = sizeOf(item);
    const thick = smooth((age - 0.15) / 0.9) * (1 - smooth((age - 2) / 4));
    for (let k = 0; k < 3; k++) {
      const a = item.puff + k * 2.1;
      stamp(smoke, x + Math.cos(a) * size * 0.32 + age * 7, y + Math.sin(a) * size * 0.28 + size * 0.12,
        size * (1.1 + age * 0.13), thick * (0.07 + 0.2 * light));
    }
  }

  // ---- Fans of comets fired from the ground.
  function fan(x, lean, color) {
    return { fan: true, x, start: 0, color, stars: Array.from({ length: 9 }, (_, i) => ({
      a: lean + (i - 4) * 0.13, power: between(0.86, 1.05), delay: i * 0.055, phase: random() * tau
    })) };
  }
  function drawFan(item, time) {
    const spec = { drag: 1.15, fall: 0.62 }, size = height * 0.62;
    stamp(glows[item.color], item.x * width, height, size * 0.9, 0.3 * Math.exp(-time * 2.4));
    for (const s of item.stars) {
      const age = time - s.delay;
      if (age < 0 || age > 2.2) continue;
      const fade = 1 - smooth((age - 1.1) / 1.1);
      const at = t => {
        const [out, drop] = travel(spec, Math.max(0, t));
        return [item.x * width + Math.sin(s.a) * out * size * s.power, height + 8 + (-Math.cos(s.a) * out * s.power + drop) * size];
      };
      ctx.strokeStyle = COLORS[item.color];
      ctx.lineCap = "round";
      for (let k = 0; k < 7; k++) {
        ctx.globalAlpha = (1 - k / 7) ** 1.5 * 0.8 * fade;
        ctx.lineWidth = 2.6 - k * 0.27;
        ctx.beginPath();
        ctx.moveTo(...at(age - k * 0.06));
        ctx.lineTo(...at(age - (k + 1) * 0.06));
        ctx.stroke();
      }
      const [x, y] = at(age);
      stamp(sparks[item.color], x, y, 19, fade);
      for (let k = 1; k < 9; k++) {
        const [gx, gy] = at(age - k * 0.11);
        const glint = Math.sin(k * 9.1 + s.phase + Math.floor(age * 14) * 2.4);
        if (age > k * 0.11) stamp(glyphs.gold[k % 2], gx + glint * 4, gy + k * 1.5, 9, glint * fade * (1 - k / 9));
      }
    }
  }

  // ---- The year: shells whose stars stop exactly in the shape of the digits.
  // Points are in units of the lettering's width, from its center.
  function letterPoints(text, spread, tall, gap, jitter) {
    const page = document.createElement("canvas");
    page.width = 1000;
    page.height = 340;
    const pen = page.getContext("2d");
    pen.font = "900 " + tall + "px Arial, Helvetica, sans-serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    const letters = [...text];
    const home = letters.map((_, i) => (i - (letters.length - 1) / 2) * spread);
    letters.forEach((letter, i) => pen.fillText(letter, 500 + home[i], 170));
    const data = pen.getImageData(0, 0, 1000, 340).data, points = [];
    for (let y = gap / 2; y < 340; y += gap) {
      for (let x = gap / 2; x < 1000; x += gap) {
        if (data[(Math.floor(y) * 1000 + Math.floor(x)) * 4 + 3] < 128) continue;
        const nearest = Math.max(0, Math.min(letters.length - 1, Math.round((x - 500) / spread + (letters.length - 1) / 2)));
        points.push({ x: (x - 500 + between(-1, 1) * gap * jitter) / 1000, y: (y - 170 + between(-1, 1) * gap * jitter) / 1000,
          home: home[nearest] / 1000, phase: random() * tau, slip: between(-1, 1), late: random() });
      }
    }
    return points;
  }
  const yearStars = letterPoints("2027", 238, 330, 12, 0.46);
  const wishStars = letterPoints("HAPPY NEW YEAR", 66, 78, 6.4, 0.2);
  const digitHomes = [-0.357, -0.119, 0.119, 0.357];
  const YEAR_HOLD = 3.7, YEAR_LIFE = 6;

  function drawYear(item, time) {
    const span = Math.min(width * 0.93, height * 1.35, 1100);
    const cx = width / 2, cy = height * 0.33;
    if (time < RISE) {
      digitHomes.forEach((home, i) => drawClimb({ bend: (1.5 - i) * 0.05, puff: i * 1.7 }, time, cx + home * span, cy));
      return;
    }
    const age = time - RISE;
    digitHomes.forEach(home => {
      stamp(glows.gold, cx + home * span, cy, span * 0.95, 0.55 * Math.exp(-age * 2.2));
      stamp(glows.white, cx + home * span, cy, span * 0.4, 1.2 * Math.exp(-age * 10));
    });
    const out = 1 - Math.exp(-6.5 * age);
    const dot = span / 1000 * 12 * 1.7;
    for (const s of yearStars) {
      const loose = Math.max(0, age - YEAR_HOLD - s.late * 0.5);
      const light = clamp((YEAR_LIFE - 0.3 - s.late * 0.7 - age) / 1.1);
      if (light <= 0) continue;
      const x = cx + (s.home + (s.x - s.home) * out + s.slip * loose * 0.02) * span;
      const y = cy + (s.y * out + 0.05 * loose * loose + 0.003 * age) * span;
      const shimmer = 0.78 + 0.22 * Math.sin(age * 13 + s.phase * 6);
      // While still flying, and again while falling, every star drags a streak.
      if (age < 0.5 || loose > 0) {
        const back = age < 0.5 ? 1 - Math.exp(-6.5 * Math.max(0, age - 0.09)) : 1;
        ctx.globalAlpha = 0.5 * light;
        ctx.strokeStyle = COLORS.gold;
        ctx.lineWidth = dot * 0.16;
        ctx.beginPath();
        ctx.moveTo(x, y);
        if (loose > 0) ctx.lineTo(x - s.slip * 0.004 * span, y - Math.min(0.05, loose * 0.035) * span);
        else ctx.lineTo(cx + (s.home + (s.x - s.home) * back) * span, cy + s.y * back * span);
        ctx.stroke();
      }
      const glint = Math.sin(Math.floor(age * 11) * 2.4 + s.phase * 31);
      stamp(sparks[glint > 0.86 ? "white" : "gold"], x, y, dot * (glint > 0.86 ? 1.5 : 0.8 + s.late * 0.45), light * shimmer);
      // Embers keep dripping from the burning digits.
      if (s.phase < 2.4 * quality && age > 0.6) {
        const u = (age * 0.7 + s.late) % 1;
        stamp(glyphs.gold[s.slip > 0 ? 1 : 0], x + s.slip * u * 0.012 * span, y + (0.02 + 0.1 * u) * u * span,
          Math.max(6, dot * 0.55), (1 - u) * light * (0.45 + 0.45 * glint));
      }
    }
    // The greeting catches fire from left to right beneath it.
    const small = Math.max(5, span / 1000 * 7 * 2);
    for (const s of wishStars) {
      const lit = age - 0.75 - (s.x + 0.5) * 1.1;
      if (lit < 0) continue;
      const light = clamp((YEAR_LIFE - 0.6 - s.late - age) / 0.9);
      const loose = Math.max(0, age - YEAR_HOLD - 0.2 - s.late * 0.6);
      const x = cx + s.x * span, y = cy + (0.235 + s.y + 0.045 * loose * loose) * span;
      if (lit < 0.22) stamp(sparks.white, x, y, small * 2.4, 0.7 * (1 - lit / 0.22));
      stamp(sparks.white, x, y, small, light * (0.72 + 0.28 * Math.sin(age * 15 + s.phase * 7)));
    }
  }

  // ---- The running order. Every show uses the same score with fresh details.
  let items = [], cues = [];
  function writeShow(begin) {
    seed = 2027 + begin;                        // the same show again when wound back
    const add = (at, item) => cues.push({ at: begin + at, item });
    const hues = ["red", "green", "blue", "violet", "cyan", "pink", "gold"];
    const other = color => pickFrom(hues.filter(h => h !== color));
    // Opening: big single shells with room to breathe.
    [["mum", "gold", "red", 1], ["peony", "blue", "white", 0.92], ["willow", "gold", null, 1],
      ["ring", "pink", "cyan", 0.9], ["crackle", "red", null, 0.95], ["palm", "gold", null, 1]
    ].forEach(([type, color, core, size], i) =>
      add(i * 1.55, shell(type, [0.45, 0.8, 0.2, 0.7, 0.25, 0.55][i], between(0.05, 0.5), size, color, core)));
    // Comet fans from both sides call for attention.
    [[0.12, 0.35, "gold"], [0.88, -0.35, "gold"], [0.3, 0.12, "red"], [0.7, -0.12, "red"], [0.5, 0, "white"]]
      .forEach(([x, lean, color], i) => add(10.4 + Math.floor(i / 2) * 0.75, fan(x, lean, color)));
    add(YEAR_AT, { year: true, start: 0 });
    [[0.1, 0.22, "red"], [0.9, -0.22, "red"], [0.3, 0.1, "gold"], [0.7, -0.1, "gold"], [0.1, 0.22, "cyan"], [0.9, -0.22, "cyan"]]
      .forEach(([x, lean, color], i) => add(YEAR_AT + RISE + 0.1 + Math.floor(i / 2) * 1.25, fan(x, lean, color)));
    // Finale: faster and faster, then the whole sky turns to gold.
    let at = 20.2;
    for (let i = 0; i < 15; i++) {
      const color = pickFrom(hues);
      add(at, shell(pickFrom(["peony", "mum", "peony", "crackle", "ring"]), (i * 0.382 + between(0, 0.16)) % 1, random(), between(0.58, 0.82), color, random() < 0.5 ? other(color) : null));
      if (i % 5 === 2) { add(at, fan(0.2, 0.2, "gold")); add(at, fan(0.8, -0.2, "gold")); }
      at += 0.68 - i * 0.026;
    }
    [[0.5, 0.35, 1.12], [0.05, 0.1, 0.92], [0.95, 0.1, 0.92], [0.25, 0.7, 0.85], [0.75, 0.7, 0.85]]
      .forEach(([x, y, size], i) => add(28.6 + Math.ceil(i / 2) * 0.35, Object.assign(shell("willow", x, y, size, "gold", null), { side: i > 0 })));
  }

  let planned = 0;
  function schedule(time) {
    if (time >= planned - 1) { writeShow(planned); planned += SHOW; }
    cues = cues.filter(cue => {
      if (cue.at > time) return true;
      cue.item.start = cue.at;
      items.push(cue.item);
      return false;
    });
    items = items.filter(item => time - item.start < (item.fan ? 2.8 : item.year ? RISE + YEAR_LIFE : RISE + 6));
  }

  // On a tall screen the side shells of the finale shrink and spread vertically,
  // so they frame the big one instead of piling up on it.
  function sizeOf(item) {
    return item.size * reach * (item.side && height > width ? 0.56 : 1);
  }
  function place(item) {
    const size = sizeOf(item);
    const margin = Math.min(0.5, size * 1.02 / width);
    const top = Math.max(height * 0.14, size * 1.03), low = Math.max(top, height * (height > width ? 0.56 : 0.46));
    return [(margin + (1 - 2 * margin) * item.x) * width, top + (low - top) * item.y];
  }

  // Bloom: a tiny copy of the picture is laid back over it, softly enlarged.
  const small = document.createElement("canvas"), tiny = document.createElement("canvas");
  const smallCtx = small.getContext("2d"), tinyCtx = tiny.getContext("2d");
  function bloom() {
    smallCtx.globalCompositeOperation = tinyCtx.globalCompositeOperation = "copy";
    smallCtx.drawImage(canvas, 0, 0, small.width, small.height);
    tinyCtx.drawImage(small, 0, 0, tiny.width, tiny.height);
    ctx.globalAlpha = 0.4;
    ctx.drawImage(small, 0, 0, width, height);
    ctx.globalAlpha = 0.42;
    ctx.drawImage(tiny, 0, 0, width, height);
  }

  function draw(time) {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#03040a";
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "lighter";

    let light = 0;
    for (const item of items) {
      const age = time - item.start - RISE;
      if (!item.fan && age > 0) light += Math.exp(-age * 1.8) * 0.55;
    }
    light = Math.min(1, light);
    for (const item of items) {
      if (item.spec) drawSmoke(item, time - item.start - RISE, light, ...place(item));
    }
    for (const item of items) {
      const age = time - item.start;
      if (item.fan) drawFan(item, age);
      else if (item.year) drawYear(item, age);
      else if (age < RISE) drawClimb(item, age, ...place(item));
      else if (age - RISE < item.spec.life) drawShell(item, age - RISE, ...place(item));
    }
    bloom();
  }

  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    width = w;
    height = h;
    reach = Math.min(w * 0.43, h * 0.33, 320);
    ratio = Math.min(devicePixelRatio || 1, 2, 2200 / Math.max(w, h));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    small.width = Math.ceil(w / 4);
    small.height = Math.ceil(h / 4);
    tiny.width = Math.ceil(w / 14);
    tiny.height = Math.ceil(h / 14);
  }

  // If a device cannot keep up, thin out the glitter.
  let slow = 0;
  function watchSpeed(gap) {
    if (gap > 250) return;                      // the tab was hidden, not slow
    slow = slow * 0.96 + gap * 0.04;
    if (slow > 36) { quality = Math.max(0.35, quality * 0.8); slow = 16; }
  }

  let last, time = 0;
  const player = window.addPlayer(SHOW, () => time, t => {
    // Start over one show early, so the last sparks of the finale are still falling.
    items = [];
    cues = [];
    planned = Math.max(0, Math.floor(t / SHOW) - 1) * SHOW;
    while (t >= planned - 1) { writeShow(planned); planned += SHOW; }
    time = t;
  });
  function frame(now) {
    if (last !== undefined) {
      watchSpeed(now - last);
      if (!player.paused) time += Math.min(100, Math.max(0, now - last)) / 1000;
    }
    last = now;
    schedule(time);
    draw(time);
    requestAnimationFrame(frame);
  }

  fit();
  new ResizeObserver(() => { fit(); draw(time); }).observe(canvas);
  requestAnimationFrame(frame);
})();
