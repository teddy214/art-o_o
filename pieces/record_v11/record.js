// record_v11: someone who was sure of being a star finds out it is an insect in the grass, and
// that this is fine, because it shines. A star falls into the meadow on the record and turns out
// to be a firefly. Its own light comes on, and then the rest of the meadow answers.
(function () {
  "use strict";

  const LOOP = 54, tau = Math.PI * 2;
  const ease = (a, b, t) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };

  window.recordStage({
    length: LOOP,
    // Nearly still while it sits in front; then the whole meadow comes past.
    spin: t => -tau * (0.12 * t / LOOP + 0.88 * ease(31, 53.5, t)) + 0.16,
    vinyl: { base: "#07100f", line: "#10201c", gap: "#030807", ink: "#2c4a42", bright: "#47705f", paper: "#14243f" },
    // A small night sky.
    label(ink, m) {
      for (let k = 0; k < 70; k++) {
        const a = k * 2.4, r = Math.sqrt(k / 70) * 0.94 * m;
        ink.fillStyle = k % 9 ? "#8fa6d8" : "#ffe7a0";
        ink.beginPath(); ink.arc(Math.cos(a) * r, Math.sin(a) * r, m * (k % 9 ? 0.012 : 0.03), 0, 7); ink.fill();
      }
    },
    // Mossy ground. mine: 0 how much of the meadow shines.
    surface: `
      float moss = noise(q * 14.) * .6 + noise(q * 37.) * .4;
      seen += mix(vec3(.012, .035, .035), vec3(.03, .075, .05), moss) * smoothstep(.2, .3, d) * (1. + 1.2 * mine[0]) * (.6 + .4 * lit);
      vec2 cell = floor(q * 13.), at = fract(q * 13.) - .5; float own = hash(cell);
      float pulse = .55 + .45 * sin(uTime * (1. + own) + own * 40.);
      seen += vec3(.75, 1., .3) * exp(-dot(at, at) * 9.) * step(.5, own) * pulse * smoothstep(own * .8, own * .8 + .2, mine[0]) * .3 * smoothstep(.2, .3, d);`,
    build(kit) {
      const { node, between, random, mix, span, polar, tint, LIGHT, GLASS, SOFT } = kit;
      const meadow = node(), greens = [[0.16, 0.42, 0.24], [0.22, 0.5, 0.26], [0.14, 0.36, 0.3], [0.3, 0.52, 0.22]];
      for (let i = 0; i < 1500; i++) {
        const a = random() * tau, r = Math.sqrt(between(0.055, 0.93)), at = polar(a, r);
        // A clearing in front, so that the small one can be seen.
        const clear = Math.hypot(at[0] / 0.2, (at[2] - 0.62) / 0.2) < 1, tall = between(0.07, 0.19) * (clear ? 0.35 : 1) * (r > 0.8 && at[2] > 0 ? 0.6 : 1);
        meadow.blade(at, tall, [between(-0.05, 0.05), between(-0.05, 0.05)], between(0.004, 0.0075), tint(greens[i % 4], between(0.8, 1.7)));
      }
      for (let i = 0; i < 90; i++) {
        const p = polar(random() * tau, Math.sqrt(between(0.08, 0.9)), 0);
        if (Math.hypot(p[0] / 0.24, (p[2] - 0.62) / 0.24) < 1) continue;
        const h = between(0.05, 0.12), c = [[0.85, 0.88, 1], [0.7, 0.6, 1], [1, 0.9, 0.7]][i % 3];
        meadow.blade(p, h, [0.005, 0.005], 0.0025, greens[0], 0, 0.3);
        for (let k = 0; k < 5; k++) meadow.leaf([p[0] + 0.005 + Math.sin(k * 1.26) * 0.009, h, p[2] + 0.005 + Math.cos(k * 1.26) * 0.009], [0, 0.8, 0.5], 0.008, c, SOFT, 0.3);
      }
      // A few tall stems bow over the place where it lands; one broad leaf holds it.
      const perch = node();
      for (const [x, z, h, lx, lz] of [[-0.2, 0.5, 0.42, 0.1, 0.05], [-0.27, 0.6, 0.33, -0.06, 0.03], [0.24, 0.47, 0.46, -0.09, 0.04], [0.31, 0.58, 0.35, 0.06, 0.04], [0.17, 0.4, 0.38, 0.04, 0], [-0.14, 0.41, 0.36, -0.03, 0.02]]) perch.blade([x, 0, z], h, [lx, lz], 0.013, [0.2, 0.5, 0.28], 0, 0.5);
      const leafy = Array.from({ length: 13 }, (_, i) => { const x = i / 12; return [[mix(-0.12, 0.19, x), 0.085 + 0.055 * Math.sin(x * Math.PI * 0.85), 0.62 - 0.02 * x], 0.06 * Math.sin(Math.PI * Math.min(1, x * 0.93 + 0.05)) ** 0.8]; });
      for (let i = 1; i < 13; i++) for (const s of [-1, 1]) {
        const [[a, ra], [b, rb]] = [leafy[i - 1], leafy[i]];
        perch.quad([a, b, [b[0], b[1] + rb * 0.22, b[2] + s * rb], [a[0], a[1] + ra * 0.22, a[2] + s * ra]], tint([0.22, 0.55, 0.3], s > 0 ? 1.05 : 0.9), SOFT);
      }
      perch.tube([[-0.13, 0, 0.6], [-0.14, 0.05, 0.61], [-0.115, 0.087, 0.62]], [0.006, 0.005, 0.004], [0.2, 0.45, 0.25], 0, 6);

      // ---- A firefly, facing +z, about 0.15 long. Its lantern is a node of its own.
      const firefly = still => {
        const root = node(null, still), brown = [0.3, 0.2, 0.17];
        root.tube([[0, 0.012, -0.03], [0, 0.015, -0.026], [0, 0.017, 0.012], [0, 0.017, 0.032], [0, 0.017, 0.036]], [0.004, 0.02, 0.022, 0.018, 0.004], brown, SOFT, 14);
        const head = node(root).set({ at: [0, 0.02, 0.036] });
        head.ball([0, 0.004, 0.012], 0.0185, [0.85, 0.36, 0.22], SOFT, 0.95, 10);
        for (const s of [-1, 1]) head.ball([s * 0.0105, 0.009, 0.023], 0.0078, [0.98, 0.98, 1], SOFT, 1, 7).ball([s * 0.0112, 0.01, 0.0292], 0.0038, [0.02, 0.02, 0.04], 0, 1, 5).tube([[s * 0.006, 0.02, 0.014], [s * 0.014, 0.04, 0.024], [s * 0.024, 0.045, 0.036]], [0.0016, 0.0013, 0.001], brown, SOFT, 5).ball([s * 0.024, 0.045, 0.036], 0.0032, brown, SOFT, 1, 5);
        for (const s of [-1, 1]) for (const z of [-0.014, 0.004, 0.022]) root.tube([[s * 0.015, 0.012, z], [s * 0.029, 0.014, z + 0.003], [s * 0.034, -0.007, z + 0.004]], 0.002, brown, SOFT, 5);
        const lantern = node(root).tube([[0, 0.013, -0.028], [0, 0.013, -0.031], [0, 0.011, -0.05], [0, 0.009, -0.07], [0, 0.009, -0.08]], [0.006, 0.0195, 0.0205, 0.0145, 0.002], [0.85, 1, 0.38], LIGHT, 14);
        const wings = [-1, 1].map(s => { const w = node(root).set({ at: [s * 0.006, 0.034, 0.018] }); w.ball([s * 0.012, 0, -0.045], 0.016, [0.7, 0.9, 1], GLASS, 0.2, 8); w.quad([[0, 0, 0], [s * 0.02, 0.001, -0.02], [s * 0.021, 0.001, -0.07], [0.0, 0.0, -0.066]], [0.4, 0.27, 0.22], SOFT); return w; });
        return { root, head, lantern, wings };
      };
      const hero = firefly(true);
      const others = Array.from({ length: 46 }, (_, i) => {
        const near = i < 7, r = near ? between(0.35, 0.8) : Math.sqrt(between(0.06, 0.92)), a = near ? (i + 0.5) / 7 * tau : random() * tau, n = near ? firefly(false) : null;
        const dot = near ? null : node().ball([0, 0, 0], 0.0095, [0.85, 1, 0.38], LIGHT, 1, 6);
        return { n, dot, a, r, h: between(0.09, 0.4) * (1.15 - r * 0.6), w: random() * tau, v: between(0.5, 1), on: near ? 31 + i * 1.6 : 33 + 14 * Math.pow(random(), 0.8) };
      });
      const stars = Array.from({ length: 70 }, () => ({ n: node(null, true).leaf([0, 0, 0], [0, 0.4, 0.9], between(0.006, 0.0125), [0.85, 0.92, 1], LIGHT).set({ at: [between(-1, 1), between(0.42, 1.05), between(-0.95, -0.55)] }), w: random() * tau }));
      const star = node(null, true), core = node(star).ball([0, 0, 0], 0.012, [1, 0.97, 0.8], LIGHT, 1, 8);
      for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI, d = [Math.cos(a), Math.sin(a)], l = k % 2 ? 0.026 : 0.05; core.tube([[-d[0] * l, -d[1] * l, 0], [0, 0, 0], [d[0] * l, d[1] * l, 0]], [0.0004, 0.0042, 0.0004], [1, 0.95, 0.75], LIGHT, 6); }
      const tail = Array.from({ length: 34 }, () => node(null, true).ball([0, 0, 0], 0.0085, [1, 0.93, 0.7], LIGHT, 1, 5));
      const FROM = [-0.34, 0.98, -0.62], LAND = [0.04, 0.145, 0.635];
      const fall = x => { const k = x * x * (1.6 - 0.6 * x); return [mix(FROM[0], LAND[0], x), mix(FROM[1], LAND[1], k), mix(FROM[2], LAND[2], x)]; };

      return (t, s, time) => {
        const night = ease(0, 1.6, t) * (1 - ease(52, 53.8, t)), own = ease(25.5, 28.5, t) * (1 - ease(52, 53.8, t)), all = ease(31, 47, t) * (1 - ease(51.5, 53.8, t)), dark = span(11, 14, 25.5, 29, t);
        s.sky = [1.5, 1.75, 1.75].map(x => x * mix(0.8, 1.2, night) * (1 - 0.3 * dark)); s.sun = 0.55; s.cold = 0.7 * night * (1 - 0.85 * all); s.lamp = 1 - 0.6 * s.cold; s.bloom = mix(1, all, ease(0, 3, t) * (1 - ease(51.5, 53.8, t)));
        s.mine = [all]; s.mirror = 0.12; s.wind = 0.8;
        stars.forEach(({ n, w }) => { n.show = night * (1 - 0.25 * all); n.glow = 0.75 + 0.35 * Math.sin(time * 1.9 + w); });
        // It hangs above all the others, proud, and then it falls.
        const f = Math.max(0, Math.min(1, (t - 7.4) / 2.6)), p = fall(f), proud = span(2, 4, 7, 7.5, t), hit = Math.exp(-Math.max(0, t - 10) * 1.6) * (t > 10 ? 1 : 0);
        star.set({ at: p, show: night * (1 - ease(10, 10.5, t)), size: (0.9 + 0.55 * proud + 0.08 * Math.sin(time * 4)) * (1 - 0.4 * f), glow: 1.1 + 0.4 * proud, roll: f * 3 });
        tail.forEach((n, i) => { const x = (t - 7.4) / 2.6 - 0.016 * (i + 1); n.set({ at: fall(Math.min(1, Math.max(0, x))), show: x > 0 && x < 1 ? 1 - i / 34 : 0, size: 1 - i / 40, glow: 1.2 - i / 40 }); });

        // The small one on the leaf: it gets up, looks at the sky, hangs its head, looks at itself.
        const awake = ease(12.5, 14, t), up = span(14.5, 15.8, 19.5, 21, t), sad = span(20.2, 21.6, 25.4, 27, t), back = span(26.6, 27.6, 29.6, 30.6, t), fly = ease(32.5, 36, t);
        const x = Math.max(0, t - 32.5), orbit = x * 0.42;
        const air = [0.42 * Math.sin(orbit) * Math.min(1, x / 5), 0.3 + 0.1 * Math.sin(x * 0.9), 0.63 - 0.45 * (1 - Math.cos(orbit)) * Math.min(1, x / 4)];
        const at = mix([0.03, 0.155 + 0.004 * Math.sin(time * 1.7), 0.635], air, fly);
        hero.root.set({ at, size: 2.3 * (0.75 + 0.25 * awake), show: ease(10.1, 11.4, t) * (1 - ease(52, 53.8, t)), turn: mix(-0.45, orbit + 1.75, fly) + 0.06 * Math.sin(time * 0.9), tip: mix(-0.12, -0.3, fly) + 0.4 * (1 - awake), roll: 0.12 * Math.sin(time * 1.4) * fly });
        hero.head.set({ tip: -0.6 * up + 0.55 * sad + 0.35 * (1 - awake), turn: 0.3 * Math.sin(time * 1.1) * up + 1.15 * back });
        hero.wings.forEach((w, i) => { const k = i ? 1 : -1; w.set({ turn: -k * (0.12 + 0.55 * fly + 0.25 * back), roll: k * (0.1 + fly * (0.75 + 0.6 * Math.sin(time * 38))) }); });
        for (const n of [hero.root, hero.head]) n.lit = 0.35 * night;
        const beat = own * (0.9 + 0.25 * Math.sin(time * 2.1)) + 0.35 * span(23.6, 24, 24.2, 24.8, t);
        hero.lantern.set({ glow: 0.22 + 1.25 * beat });
        const behind = [at[0] - Math.sin(hero.root.turn) * 0.12, at[1] + 0.05, at[2] - Math.cos(hero.root.turn) * 0.12];
        s.lamps = [{ at: behind, still: true, color: [1.35, 1.7, 0.55].map(c => c * beat), reach: 0.2 + 0.06 * own }, { at: p, still: true, color: [1.4, 1.3, 1].map(c => c * (night * (f > 0 ? 1 - ease(10, 11, t) : 0.2) + hit)), reach: 0.22 }];
        if (t < 25 && t > 10) s.lamps.push({ at: [0.15, 0.5, 1], still: true, color: [0.75, 0.9, 1.3].map(c => c * dark), reach: 0.3 });

        others.forEach(({ n, dot, a, r, h, w, v, on }, i) => {
          const lit = ease(on, on + 1.2, t) * (1 - ease(51.6, 53.6, t)), k = time * v * 0.6 + w, q = a + 0.1 * Math.sin(k), rr = r + 0.05 * Math.cos(k * 1.3), place = polar(q, Math.min(0.94, rr), 0.05 + h * ease(on, on + 4, t) + 0.02 * Math.sin(k * 2.2)), pulse = 0.75 + 0.45 * Math.sin(time * (1.2 + v) + w);
          if (!n) { dot.set({ at: place, show: lit, glow: 0.4 + pulse }); return; }
          n.root.set({ at: place, turn: q + tau / 4 * (i % 2 ? 1 : -1) + 0.4 * Math.sin(k), tip: -0.2, size: 1.25, show: lit });
          n.lantern.glow = 0.4 + pulse;
          n.wings.forEach((wing, j) => { const m = j ? 1 : -1; wing.set({ turn: -m * 0.6, roll: m * (0.8 + 0.6 * Math.sin(time * 36 + i)) }); });
          if (s.lamps.length < 8) s.lamps.push({ at: [place[0], place[1] + 0.02, place[2]], color: [0.85, 1.15, 0.35].map(c => c * lit * pulse), reach: 0.15 });
        });
      };
    }
  });
})();
