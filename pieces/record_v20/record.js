// record_v20: if a life is a book, let this moment be a beautiful page in it. A pop-up book lies
// on the record. Its pages turn through a seaside, a hill and a night by a fire, and end on one
// that is still empty, where the two of them stand and everything gathers around them.
(function () {
  "use strict";

  const LOOP = 60, tau = Math.PI * 2;

  window.recordStage({
    length: LOOP,
    spin: t => -tau * 2 * t / LOOP,
    vinyl: { base: "#0d0f1a", line: "#1a1e30", gap: "#06070d", ink: "#3d4668", bright: "#66729c", paper: "#e9dfc8" },
    surface: `
      vec2 e = vPos.xz; float glow = exp(-dot(e, e) * 2.4);
      seen += vec3(1., .8, .5) * glow * mine[0] * (.06 + .1 * groove);
      seen *= 1. - .55 * exp(-pow(max(max(abs(e.x) - mine[1], abs(e.y - .1) - .36), 0.) * 16., 2.));`,
    build(kit) {
      const { node, person, between, random, mix, ease, span, tint, LIGHT, SOFT } = kit;
      const WIDE = 0.6, DEEP = 0.76, CUT = 10, STEP = WIDE / CUT, book = node(null, true).set({ at: [0, 0, 0.1] });
      // ---- Leaves. Each has a picture on both sides and bends while it turns.
      const PAPER = [0.93, 0.88, 0.77];
      const GROUND = [
        (x, z) => z > 0.13 + 0.03 * Math.sin(x * 9) ? [0.96, 0.82, 0.55] : z > 0.09 + 0.03 * Math.sin(x * 9) ? [0.85, 0.95, 0.95] : mix([0.12, 0.46, 0.72], [0.3, 0.74, 0.82], (z + 0.38) / 0.5),
        (x, z) => mix([0.42, 0.7, 0.32], [0.62, 0.82, 0.36], 0.5 + 0.5 * Math.sin(x * 14 + z * 6)),
        (x, z) => mix([0.1, 0.13, 0.32], [0.16, 0.3, 0.3], Math.max(0, Math.min(1, z * 3 + 0.5))),
        () => [0.97, 0.94, 0.87]
      ];
      const picture = (n, k, x0, side, y, from = 0) => { for (let j = 0; j < 14; j++) { const z = (j / 14 - 0.5) * DEEP, z1 = ((j + 1) / 14 - 0.5) * DEEP, edge = j === 0 || j === 13; n.quad([[0, y, z], [STEP, y, z], [STEP, y, z1], [0, y, z1]].map(([a, b, c]) => [a + from, b, c]), edge ? PAPER : k < 0 ? [0.55, 0.16, 0.2] : GROUND[k](side * (x0 + STEP / 2), (z + z1) / 2), SOFT); } };
      const leaf = (front, back, cover) => {
        const parts = [];
        for (let i = 0; i < CUT; i++) { const n = node(parts[i - 1] || book); picture(n, front, i * STEP, 1, cover ? 0.004 : 0.0009); picture(n, back, i * STEP, -1, cover ? -0.004 : -0.0009); parts.push(n); }
        if (cover) { for (const i of [2, 7]) parts[i].box([STEP / 2, 0.006, 0], [0.008, 0.004, DEEP * 0.86], [0.95, 0.75, 0.35]); for (const n of parts.slice(2, 8)) for (const s of [-1, 1]) n.box([STEP / 2, 0.006, s * DEEP * 0.43], [STEP, 0.004, 0.008], [0.95, 0.75, 0.35]); parts[4].tube([[STEP, 0.004, 0], [STEP, 0.008, 0], [STEP, 0.0085, 0]], [0.07, 0.066, 0.001], [0.95, 0.75, 0.35], 0, 24); }
        return parts;
      };
      const leaves = [leaf(-1, 0, true), leaf(0, 1), leaf(1, 2), leaf(2, 3)];
      const stack = node(book).box([WIDE / 2, 0.026, 0], [WIDE * 0.985, 0.04, DEEP * 0.985], [0.85, 0.78, 0.64]).box([WIDE / 2 - 0.005, 0.003, 0], [WIDE + 0.02, 0.006, DEEP + 0.02], [0.5, 0.14, 0.18]);
      for (let i = 0; i < 7; i++) stack.box([WIDE / 2, 0.01 + i * 0.0055, 0], [WIDE * 0.992, 0.0012, DEEP * 0.992], [0.62, 0.54, 0.42]);
      for (let i = 0; i < CUT; i++) picture(stack, 3, i * STEP, 1, 0.0465, i * STEP);

      // ---- Paper that stands up: every piece folds along the line it stands on.
      const TOP = 0.05, cuts = [[], [], [], []];
      const cut = (scene, x, z, make, order = 0) => { const n = node(book).set({ at: [x, TOP, z] }); make(n); cuts[scene].push({ n, order, x, z }); return n; };
      const disc = (n, x, y, r, c, look = SOFT, sides = 20, z = 0) => n.tube([[x, y, z - 0.003], [x, y, z - 0.003], [x, y, z + 0.003], [x, y, z + 0.003]], [0.001, r, r, 0.001], c, look, sides);
      const card = (n, points, c, look = SOFT) => { for (let i = 2; i < points.length; i++) { const [a, b, d] = [points[0], points[i - 1], points[i]]; for (const z of [-0.003, 0.003]) n.quad([[...a, z], [...b, z], [...d, z], [...d, z]], c, look); } return points.forEach((p, i) => { const q = points[(i + 1) % points.length]; n.quad([[...p, -0.003], [...q, -0.003], [...q, 0.003], [...p, 0.003]], tint(c, 0.8), look); }), n; };
      const star = (n, x, y, r, c, look = LIGHT) => { for (let i = 0; i < 5; i++) { const p = (k, q) => [x + Math.sin(k / 10 * tau) * q, y + Math.cos(k / 10 * tau) * q]; card(n, [[x, y], p(i * 2 - 1, r * 0.45), p(i * 2, r), p(i * 2 + 1, r * 0.45)], c, look); } };
      const cloud = (n, x, y, k, c = [0.98, 0.98, 1]) => { [[-0.035, 0, 0.022], [0, 0.012, 0.032], [0.036, 0, 0.024]].forEach(([a, b, r]) => disc(n, x + a * k, y + b * k, r * k, c)); n.box([x, y - 0.013 * k, 0], [0.085 * k, 0.018 * k, 0.006], c); };
      // The sea.
      cut(0, 0.2, -0.33, n => disc(n, 0, 0.2, 0.105, [1, 0.66, 0.26]), 0);
      const waves = [-0.27, -0.17, -0.07].map((z, k) => cut(0, 0, z, n => { for (let i = 0; i < 15; i++) disc(n, -0.525 + i * 0.075, 0.022 - k * 0.004, 0.041, tint([0.2, 0.55, 0.82], 0.85 + k * 0.17), SOFT, 14); }, 0.15 * k));
      const sail = cut(0, -0.24, -0.22, n => { card(n, [[-0.07, 0.05], [0.07, 0.05], [0.048, 0.02], [-0.045, 0.02]], [0.88, 0.32, 0.28]); n.box([0, 0.13, 0], [0.005, 0.17, 0.005], [0.5, 0.33, 0.2]); card(n, [[0.006, 0.21], [0.006, 0.062], [0.075, 0.062]], [1, 0.97, 0.9]); card(n, [[-0.006, 0.19], [-0.006, 0.062], [-0.055, 0.062]], [1, 0.8, 0.4]); }, 0.3);
      cut(0, -0.42, -0.33, n => { n.box([0.02, 0.12, 0], [0.003, 0.24, 0.003], [0.8, 0.8, 0.8]); cloud(n, 0.02, 0.25, 1.4); }, 0.3); cut(0, 0.45, -0.31, n => { n.box([0, 0.09, 0], [0.003, 0.18, 0.003], [0.8, 0.8, 0.8]); cloud(n, 0, 0.19, 1.1); }, 0.4);
      cut(0, 0.43, 0.16, n => { n.tube([[0, 0, 0], [0.02, 0.19, 0]], 0.004, [0.9, 0.9, 0.88], SOFT, 6); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI, b = (i + 1) / 6 * Math.PI; card(n, [[0.02, 0.17], [0.02 + Math.cos(a) * 0.1, 0.17 + Math.sin(a) * 0.055], [0.02 + Math.cos(b) * 0.1, 0.17 + Math.sin(b) * 0.055]], i % 2 ? [1, 0.98, 0.92] : [1, 0.42, 0.4]); } }, 0.5);
      // The hill.
      cut(1, 0, -0.33, n => { for (const [x, r, c] of [[-0.36, 0.21, [0.4, 0.66, 0.5]], [0.33, 0.25, [0.46, 0.72, 0.5]], [0, 0.19, [0.55, 0.8, 0.48]]]) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI, b = (i + 1) / 12 * Math.PI; card(n, [[x, 0], [x + Math.cos(a) * r, Math.sin(a) * r * 0.72], [x + Math.cos(b) * r, Math.sin(b) * r * 0.72]], c); } }, 0);
      cut(1, -0.4, -0.1, n => { n.box([0, 0.07, 0], [0.026, 0.14, 0.006], [0.5, 0.33, 0.22]); for (const [x, y, r] of [[0, 0.22, 0.085], [-0.06, 0.17, 0.06], [0.062, 0.175, 0.062]]) disc(n, x, y, r, [0.3, 0.62, 0.3]); for (let i = 0; i < 7; i++) disc(n, between(-0.08, 0.08), between(0.15, 0.27), 0.011, [1, 0.42, 0.3], SOFT, 10, 0.003); }, 0.2);
      const balloon = cut(1, 0.36, -0.2, n => { n.box([0, 0.06, 0], [0.002, 0.13, 0.002], [0.8, 0.8, 0.8]); for (let i = 0; i < 18; i++) { const p = k => { const a = k / 18 * tau; return [Math.sin(a) * 0.088, 0.26 + Math.cos(a) * (Math.cos(a) < 0 ? 0.11 : 0.09)]; }; card(n, [[0, 0.255], p(i), p(i + 1)], [[1, 0.45, 0.35], [1, 0.82, 0.38], [0.98, 0.95, 0.88]][Math.floor(i / 2) % 3]); } n.box([0, 0.125, 0], [0.034, 0.024, 0.01], [0.6, 0.4, 0.24]); for (const s of [-1, 1]) n.tube([[s * 0.015, 0.135, 0], [s * 0.028, 0.165, 0]], 0.0013, [0.5, 0.4, 0.3], 0, 4); }, 0.35);
      for (let i = 0; i < 9; i++) cut(1, -0.52 + i * 0.13, 0.31 - 0.03 * (i % 2), n => { n.box([0, 0.02, 0], [0.003, 0.04, 0.003], [0.35, 0.6, 0.28]); for (let k = 0; k < 5; k++) disc(n, Math.sin(k * 1.257) * 0.0115, 0.045 + Math.cos(k * 1.257) * 0.0115, 0.0085, [[1, 0.6, 0.7], [1, 1, 0.95], [0.75, 0.7, 1]][i % 3], SOFT, 9); disc(n, 0, 0.045, 0.007, [1, 0.8, 0.25], SOFT, 9, 0.002); }, 0.4 + i * 0.04);
      const kite = node(book); card(kite, [[0, 0.048], [0.033, 0], [0, -0.05], [-0.033, 0]], [1, 0.36, 0.42]); card(node(kite).set({ at: [0, 0, 0.004] }), [[0, 0.048], [0.033, 0], [0, 0]], [1, 0.85, 0.4]);
      const string = Array.from({ length: 22 }, () => node(book).box([0, 0, 0], [0.0022, 0.0022, 1], [1, 1, 1], LIGHT)), ribbon = Array.from({ length: 6 }, (_, i) => card(node(book), [[-0.009, 0.006], [0.009, 0.006], [0.009, -0.006], [-0.009, -0.006]], i % 2 ? [1, 0.85, 0.4] : [0.5, 0.8, 1]));
      // The night.
      cut(2, 0, -0.34, n => { for (let i = 0; i < 9; i++) { const x = -0.5 + i * 0.125, h = 0.17 + 0.05 * Math.sin(i * 2.3); for (const k of [0, 1, 2]) card(n, [[x - 0.062 + k * 0.012, h * k * 0.27], [x + 0.062 - k * 0.012, h * k * 0.27], [x, h * (0.52 + k * 0.25)]], tint([0.14, 0.32, 0.34], 0.8 + k * 0.16)); } }, 0);
      const moon = cut(2, 0.33, -0.31, n => { disc(n, 0, 0.32, 0.062, [1, 0.94, 0.7], LIGHT, 28); disc(n, 0.02, 0.335, 0.012, [0.9, 0.8, 0.55], LIGHT, 12, 0.003); disc(n, -0.02, 0.305, 0.016, [0.9, 0.8, 0.55], LIGHT, 12, 0.003); }, 0.2);
      const nightStars = Array.from({ length: 13 }, (_, i) => cut(2, -0.52 + i * 0.08, -0.32, n => star(n, 0, 0.24 + 0.1 * Math.abs(Math.sin(i * 1.9)), 0.013 + 0.006 * (i % 3), [1, 0.92, 0.6]), 0.3 + 0.05 * i));
      cut(2, -0.36, -0.08, n => { card(n, [[-0.115, 0], [0.115, 0], [0, 0.17]], [0.95, 0.56, 0.26]); card(node(n).set({ at: [0, 0, 0.004] }), [[-0.034, 0], [0.034, 0], [0, 0.11]], [1, 0.85, 0.5], LIGHT); }, 0.3);
      const fire = cut(2, 0.02, 0.12, n => { for (const a of [0.5, -0.5]) n.tube([[-0.05 * Math.cos(a), 0.008, 0.03 * Math.sin(a) * 2], [0.05 * Math.cos(a), 0.008, -0.03 * Math.sin(a) * 2]], 0.0075, [0.45, 0.28, 0.17], SOFT, 7); }, 0.4), flames = [0, 1, 2].map(i => card(node(fire), [[0, 0], [0.026 - i * 0.006, 0.026], [0.004, 0.085 - i * 0.021], [-0.024 + i * 0.006, 0.03]], [[1, 0.35, 0.12], [1, 0.62, 0.15], [1, 0.92, 0.55]][i], LIGHT).set({ at: [0, 0.006, i * 0.006 - 0.004] }));
      // The empty page: things from all the others come and stand around the two.
      const last = (x, z, make, order) => cut(3, x, z, make, order);
      last(0, -0.33, n => { disc(n, 0, 0.17, 0.2, [1, 0.72, 0.36], LIGHT, 40); for (let i = 0; i < 17; i++) { const a = (i / 16 - 0.5) * Math.PI * 1.15; card(n, [[Math.sin(a - 0.045) * 0.23, 0.17 + Math.cos(a - 0.045) * 0.23], [Math.sin(a) * (i % 2 ? 0.3 : 0.34), 0.17 + Math.cos(a) * (i % 2 ? 0.3 : 0.34)], [Math.sin(a + 0.045) * 0.23, 0.17 + Math.cos(a + 0.045) * 0.23]], [1, 0.84, 0.5], LIGHT); } }, 0);
      last(0, -0.25, n => { for (let i = 0; i < 15; i++) disc(n, -0.525 + i * 0.075, 0.018, 0.04, [0.3, 0.68, 0.9], SOFT, 14); }, 0.5);
      last(-0.34, -0.19, n => { card(n, [[-0.06, 0.045], [0.06, 0.045], [0.04, 0.018], [-0.04, 0.018]], [0.88, 0.32, 0.28]); n.box([0, 0.12, 0], [0.005, 0.15, 0.005], [0.5, 0.33, 0.2]); card(n, [[0.006, 0.19], [0.006, 0.056], [0.066, 0.056]], [1, 0.97, 0.9]); card(n, [[-0.006, 0.17], [-0.006, 0.056], [-0.048, 0.056]], [1, 0.8, 0.4]); }, 0.8);
      for (const [x, z, o] of [[-0.47, 0.02, 1.1], [0.48, 0.0, 1.3], [0.36, -0.16, 0.9]]) last(x, z, n => { n.box([0, 0.055, 0], [0.02, 0.11, 0.006], [0.5, 0.33, 0.22]); for (const [a, b, r] of [[0, 0.17, 0.064], [-0.045, 0.135, 0.046], [0.047, 0.137, 0.047]]) disc(n, a, b, r, x > 0.4 ? [1, 0.68, 0.78] : [0.42, 0.74, 0.4]); }, o);
      for (let i = 0; i < 11; i++) last(-0.52 + i * 0.104, 0.32 - 0.025 * (i % 2), n => { n.box([0, 0.022, 0], [0.003, 0.044, 0.003], [0.35, 0.6, 0.28]); for (let k = 0; k < 5; k++) disc(n, Math.sin(k * 1.257) * 0.013, 0.05 + Math.cos(k * 1.257) * 0.013, 0.0095, [[1, 0.5, 0.6], [1, 0.75, 0.3], [0.6, 0.6, 1], [0.4, 0.8, 0.8]][i % 4], SOFT, 9); disc(n, 0, 0.05, 0.0075, [1, 0.9, 0.5], SOFT, 9, 0.002); }, 1.2 + i * 0.08);
      const garland = Array.from({ length: 15 }, (_, i) => { const n = node(book); star(n, 0, 0, i % 3 ? 0.019 : 0.028, [[1, 0.9, 0.5], [1, 0.6, 0.66], [0.6, 0.86, 1]][i % 3]); return n; });
      const bits = Array.from({ length: 110 }, (_, i) => ({ n: node(null, true).leaf([0, 0, 0], [0, 0.6, 0.8], 0.0085, [[1, 0.55, 0.6], [1, 0.85, 0.4], [0.55, 0.85, 1], [0.7, 1, 0.7]][i % 4], LIGHT), a: random() * tau, r: Math.sqrt(random()) * 0.8, p: random(), v: between(0.7, 1.3) }));

      const a = person({ parent: book, coat: [1, 0.83, 0.32], hair: [0.3, 0.15, 0.08], long: true, skirt: true, legs: [0.95, 0.76, 0.62] }), b = person({ parent: book, coat: [0.25, 0.5, 0.8], hair: [0.1, 0.07, 0.07] });

      const TURNS = [[0.8, 3.6], [14, 17], [27, 30], [39.6, 42.8]], OPEN = [[3, 13], [16.4, 26], [29.4, 38.6], [44.4, 54]];
      const spring = (from, t) => { const x = Math.max(0, t - from); return x > 3 ? 1 : 1 - Math.exp(-x * 4.2) * Math.cos(x * 8); };
      return (t, s, time) => {
        const on = ease(0, 1.4, t) * (1 - ease(58.6, 59.9, t)), shut = i => ease(55.4 + (3 - i) * 0.22, 57.9 + (3 - i) * 0.22, t), night = span(28.4, 30.4, 39.2, 41.6, t), fine = ease(44.4, 48, t) * (1 - ease(54, 56.5, t)), wide = ease(0.8, 3.4, t) * (1 - shut(0));
        s.sky = mix([1.2, 1.15, 1.1], [0.85, 0.95, 1.3], night).map(x => x * mix(0.55, 1, on)); s.sun = mix(0.8, 0.12, night) * mix(0.5, 1, on); s.cold = 0.8 * night; s.lamp = 1 - 0.45 * night; s.bloom = 1 - 0.6 * night; s.mirror = 0.3; s.mine = [on * (0.5 + 0.9 * fine), 0.3 + 0.3 * wide];
        book.at = [-0.3 * (1 - wide), 0, 0.1];
        leaves.forEach((parts, i) => {
          const [from, to] = TURNS[i], x = ease(from, to, t) * (1 - shut(i)), angle = x * Math.PI, bend = Math.sin(angle) * (i ? 0.13 : 0.02) * (t > 55 ? -1 : 1);
          parts.forEach((n, k) => n.set({ at: k ? [STEP, 0, 0] : [0, mix(0.0545 - i * 0.0018, i ? 0.047 + (i - 3) * 0.0016 : 0.038, x), 0], roll: k ? -bend * (1 - k / 14) : angle + bend * 3.4 }));
        });

        const pops = OPEN.map(([from, to]) => ({ from, to })), up = (k, order) => { const { from, to } = pops[k]; return t < to - 1 ? spring(from + order * 0.9, t) * (t > from + order * 0.9 ? 1 : 0) : 1 - ease(to - 0.3, to + 0.9, t); };
        cuts.forEach((list, k) => list.forEach(({ n, order, x }, i) => { const p = up(k, order); n.set({ tip: -(1 - p) * tau / 4 + 0.03 * Math.sin(time * 1.6 + i) * p, show: p > 0.02 ? 1 : 0, lit: k === 2 ? 0.05 : 0.12 }); n.at[0] = x; }));
        waves.forEach((n, i) => { n.at = [0.022 * Math.sin(time * 1.5 + i * 2), TOP, n.at[2]]; }); sail.at = [-0.24 + 0.05 * Math.sin(time * 0.35), TOP + 0.006 * Math.sin(time * 1.5), -0.22]; sail.roll = 0.07 * Math.sin(time * 1.3); balloon.at = [0.36 + 0.02 * Math.sin(time * 0.6), TOP, -0.2]; moon.glow = 1; nightStars.forEach((n, i) => { n.glow = 0.8 + 0.35 * Math.sin(time * 2.2 + i * 1.7); });
        flames.forEach((n, i) => { n.set({ size: [1 + 0.14 * Math.sin(time * 8 + i), 1 + 0.2 * Math.sin(time * 10 + i * 2), 1], roll: 0.09 * Math.sin(time * 7 + i * 1.5), glow: 1.15 }); });
        const burn = up(2, 0.4) * (t > 28 && t < 41 ? 1 : 0);
        s.lamps = [{ at: [0, 0.5, 0.85], still: true, color: mix([1, 0.92, 0.8], [0.45, 0.55, 0.9], night).map(x => x * on * 0.6), reach: 0.34 }, { at: [0.02, 0.15, 0.27], still: true, color: [1.8, 0.85, 0.3].map(x => x * burn * (1 + 0.1 * Math.sin(time * 9))), reach: 0.24 }, { at: [0, 0.27, 0.0], still: true, color: [0.9, 0.6, 0.32].map(x => x * fine), reach: 0.25 }];

        // ---- The two. On every page they lie flat until it opens, like everything else.
        const S = 1.24, scene = t < 15.5 ? 0 : t < 28.5 ? 1 : t < 41 ? 2 : 3, flat = scene === 3 ? spring(42.6, t) * (t > 42.6 ? 1 : 0) * (1 - ease(53.6, 54.8, t)) : up(scene, 0.55), thin = who => { who.root.size = [S, Math.max(0.001, S * flat), S]; }, show = flat > 0.02 ? 1 : 0;
        if (scene === 0) {
          const run = time * 9, x = 0.27 * Math.sin((t - 4) * 0.62), way = Math.cos((t - 4) * 0.62) > 0 ? 1 : -1, turn = way * tau / 4 * Math.min(1, Math.abs(Math.cos((t - 4) * 0.62)) * 3);
          a.pose({ at: [x + way * 0.07, TOP + 0.014 * Math.abs(Math.sin(run)), 0.23], face: turn, size: S, show, walk: run, stride: 0.95, left: 0.4, right: 0.4, leftOut: 0.7, rightOut: 0.7, look: -way * 0.6 * Math.max(0, Math.sin(time * 0.9)) });
          b.pose({ at: [x - way * 0.09, TOP + 0.014 * Math.abs(Math.sin(run + 1)), 0.25], face: turn, size: S * 1.05, show, walk: run + 1, stride: 0.95, left: 0.9, right: 0.9 });
        } else if (scene === 1) {
          const jump = 0.03 * Math.abs(Math.sin(time * 4)), point = 0.5 + 0.5 * Math.sin(time * 0.9);
          a.pose({ at: [-0.01, TOP, 0.17], face: 0.5, size: S, show, right: 2.35 + 0.12 * Math.sin(time * 1.7), left: 1.9 + 0.12 * Math.sin(time * 1.7), leftBend: 0.5, nod: -0.4, lean: -0.12 });
          b.pose({ at: [-0.17, TOP + jump * point, 0.2], face: 0.7, size: S * 1.05, show, right: 2.5 * point, rightOut: 0.2, left: 0.3 + 1.6 * point * (1 - point), nod: -0.38 });
        } else if (scene === 2) {
          for (const [who, x, turn, k] of [[a, -0.115, 0.95, 1], [b, 0.155, -0.95, 1.05]]) who.pose({ at: [x, TOP, 0.13], face: turn, size: S * k, show, fold: 1, left: 0.95 + 0.06 * Math.sin(time * 1.5 + x * 9), right: 0.95 + 0.06 * Math.sin(time * 1.3), leftBend: 0.25, rightBend: 0.25, nod: -0.5 * span(33.5, 34.6, 37, 38, t), look: 0.2 * Math.sin(time * 0.8 + x * 7), lean: 0.08 });
        } else {
          // Nothing is on this page yet. They look at it, and at each other, and take hands.
          const wonder = span(43, 43.5, 44, 44.8, t), hand = ease(43.6, 44.6, t), joy = span(46.6, 47.4, 52.6, 53.6, t), beat = Math.abs(Math.sin(time * 4.4)) * 0.03 * joy;
          a.pose({ at: [-0.072, TOP + beat, 0.14], face: 0.25 * (1 - joy), size: S * 1.12, show, look: 0.9 * wonder * Math.sin(time * 4) + 0.6 * hand * (1 - 0.6 * joy), right: 0.15 + 0.1 * Math.sin(time * 4), rightOut: mix(0.12, 0.42, hand), left: 2.6 * joy + 0.2, leftOut: 0.15 + 0.35 * joy, walk: time * 4.4, stride: 0.3 * joy });
          b.pose({ at: [0.075, TOP + beat, 0.14], face: -0.25 * (1 - joy), size: S * 1.18, show, look: -0.9 * wonder * Math.sin(time * 4 + 1) - 0.6 * hand * (1 - 0.6 * joy), left: 0.15 + 0.1 * Math.sin(time * 4), leftOut: mix(0.12, 0.42, hand), right: 2.6 * joy + 0.2, rightOut: 0.15 + 0.35 * joy, walk: time * 4.4 + 2, stride: 0.3 * joy });
        }
        thin(a); thin(b);
        // The kite and its string.
        const fly = scene === 1 ? up(1, 0.8) : 0, K = [0.12 + 0.09 * Math.sin(time * 0.8), TOP + 0.12 + 0.36 * fly + 0.03 * Math.sin(time * 1.3), 0.04], H = [0.03, TOP + 0.27, 0.23], along = x => { const p = mix(H, K, x); p[1] -= 0.05 * Math.sin(x * Math.PI); return p; };
        kite.set({ at: K, roll: -0.35 + 0.2 * Math.sin(time * 1.1), show: fly > 0.05 ? 1 : 0, lit: 0.25 });
        string.forEach((n, i) => { const p = along(i / 22), q = along((i + 1) / 22), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d); n.set({ at: mix(p, q, 0.5), turn: Math.atan2(d[0], d[2]), tip: -Math.asin(d[1] / l), size: [1, 1, l], show: fly > 0.6 ? 0.85 : 0, glow: 0.8 }); });
        ribbon.forEach((n, i) => { const x = i + 1; n.set({ at: [K[0] - 0.012 * x + 0.012 * Math.sin(time * 3 - x), K[1] - 0.045 - 0.021 * x, K[2]], roll: 0.5 * Math.sin(time * 3 - x), show: fly > 0.05 ? 1 : 0, lit: 0.2 }); });
        garland.forEach((n, i) => { const x = i / 14, p = ease(45.4 + i * 0.13, 46.3 + i * 0.13, t) * (1 - ease(53.3, 54.4, t)); n.set({ at: [mix(-0.52, 0.52, x), TOP + 0.36 + 0.14 * Math.sin(x * Math.PI) + 0.012 * Math.sin(time * 2 + i), -0.18], show: p > 0.01 ? p : 0, size: Math.max(0.001, p), roll: 0.3 * Math.sin(time * 1.5 + i), glow: 1.05 }); });
        bits.forEach(({ n, a: q, r, p, v }) => { const x = (time * 0.1 * v + p) % 1; n.set({ at: [Math.sin(q + x) * r, 0.72 * (1 - x), 0.08 + Math.cos(q + x) * r * 0.8], turn: time * v * 2, tip: time * v * 2.4, show: fine * ease(0, 0.1, x) * (1 - ease(0.92, 1, x)), glow: 1 }); });
      };
    }
  });
})();
