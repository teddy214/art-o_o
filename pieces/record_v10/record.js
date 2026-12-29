// record_v10: missing friends who are far away is a long winter, and the only way through it is
// to keep going. A small train runs round the grooves in the snow with a single passenger. At
// last the snow turns to petals, and the friends are standing at the platform.
(function () {
  "use strict";

  const LOOP = 60, tau = Math.PI * 2, TRACK = 0.66;

  window.recordStage({
    length: LOOP,
    // Turns once, and is slow again when the platform is back in front.
    spin: t => { const x = Math.max(0, Math.min(1, (t - 1) / 45)); return -tau * (0.1 * t / LOOP + 0.9 * x * x * (3 - 2 * x)) - 0.12; },
    vinyl: { base: "#5d6675", line: "#717c8e", gap: "#49515f", ink: "#8d98aa", bright: "#a9b4c6", paper: "#e8c9cf" },
    // A round window with frost at its edge.
    label(ink, m) {
      ink.fillStyle = "#7f93b5";
      ink.beginPath(); ink.arc(0, 0, m * 0.86, 0, 7); ink.fill();
      ink.fillStyle = "#f3d3da";
      for (let k = 0; k < 6; k++) for (let i = 0; i < 5; i++) {
        const a = k / 6 * tau;
        ink.save(); ink.rotate(a); ink.translate(m * (0.2 + i * 0.14), 0); ink.rotate(0.8); ink.fillRect(-m * 0.05, -m * 0.012, m * 0.1, m * 0.024); ink.rotate(-1.6); ink.fillRect(-m * 0.05, -m * 0.012, m * 0.1, m * 0.024); ink.restore();
      }
      for (let k = 0; k < 6; k++) { ink.save(); ink.rotate(k / 6 * tau); ink.fillRect(0, -m * 0.014, m * 0.82, m * 0.028); ink.restore(); }
    },
    // Snow lying on the grooves, which melts away from the friends' platform. mine: 0 spring, 1 night.
    surface: `
      float place = length(q - vec2(0., .66)), melted = smoothstep(0., .25, mine[0] * 2.1 - place + .2 * noise(q * 9.));
      float drift = noise(q * 7.) * .6 + noise(q * 19.) * .4, sparkle = step(.975, hash(floor(q * 170.))) * (.5 + .5 * sin(uTime * 2. + q.x * 90.));
      vec3 snow = vec3(.5, .55, .66) * (.5 + .55 * drift + .12 * groove) + vec3(.6, .7, .9) * sparkle * .6;
      vec3 field = mix(vec3(.11, .18, .1), vec3(.25, .31, .15), drift) * (.7 + .4 * groove) + vec3(1., .6, .7) * step(.86, hash(floor(q * 95.))) * .5;
      vec3 ground = mix(snow * mix(.62, 1., lit), field * mix(.55, 1., lit) * 1.5, melted) * mix(.45, 1., mine[1]);
      seen = mix(seen, ground + seen * .25, smoothstep(.215, .235, d));
      // Two rails and the sleepers between them.
      float bed = line(d - .66, .062), rung = step(.55, fract(atan(q.y, q.x) * 26.738));
      seen = mix(seen, seen * .55 + vec3(.13, .1, .08) * rung * line(d - .66, .05), bed);
      seen += vec3(.55, .6, .7) * (line(d - .638, .005) + line(d - .682, .005)) * .6;`,
    build(kit) {
      const { node, person, tree, between, random, mix, ease, span, polar, tint, LIGHT, SOFT } = kit;
      // ---- The train, which stays in front while the record brings the country past it.
      const body = [0.2, 0.42, 0.62], stripe = [1, 0.86, 0.6], cars = [0, 1, 2].map(i => {
        const n = node(null, true), first = i === 0;
        const side = first ? [[-0.12, 0.028], [0.13, 0.028], [0.138, 0.05], [0.118, 0.1], [0.085, 0.128], [-0.12, 0.128]] : [[-0.12, 0.028], [0.12, 0.028], [0.12, 0.128], [-0.12, 0.128]];
        n.slab(side, 0.1, body).slab([[-0.122, 0.126], [first ? 0.088 : 0.122, 0.126], [first ? 0.07 : 0.115, 0.142], [-0.115, 0.142]], 0.09, [0.82, 0.86, 0.92]);
        n.box([0, 0.052, 0], [0.103, 0.008, 0.236], stripe);
        for (const z of [-0.075, 0.075]) for (const s of [-1, 1]) n.tube([[s * 0.022, 0.014, z], [s * 0.04, 0.014, z]], 0.014, [0.08, 0.08, 0.1], 0, 12).box([s * 0.03, 0.022, z], [0.02, 0.012, 0.05], [0.12, 0.12, 0.14]);
        const glass = node(n);
        for (const s of [-1, 1]) for (let k = 0; k < 4; k++) if (!(i === 1 && s < 0 && (k === 1 || k === 2))) glass.box([s * 0.0505, 0.094, -0.084 + k * 0.052], [0.002, 0.034, 0.038], [1, 0.76, 0.42], LIGHT);
        // The passenger's window is larger than the others.
        if (i === 1) glass.box([-0.0505, 0.09, -0.006], [0.002, 0.052, 0.1], [1, 0.82, 0.5], LIGHT);
        if (first) glass.slab([[0.126, 0.07], [0.138, 0.052], [0.139, 0.053], [0.119, 0.099], [0.117, 0.098]], 0.076, [0.75, 0.88, 1], LIGHT).ball([-0.03, 0.045, 0.137], 0.009, [1, 0.9, 0.7], LIGHT, 1, 6).ball([0.03, 0.045, 0.137], 0.009, [1, 0.9, 0.7], LIGHT, 1, 6);
        return { n, glass };
      });
      const rider = node(cars[1].n);
      rider.ball([-0.055, 0.094, -0.006], 0.016, [1, 0.78, 0.6], SOFT, 1, 9).ball([-0.0535, 0.1, -0.01], 0.0172, [0.12, 0.08, 0.08], SOFT, 0.95, 9).tube([[-0.0535, 0.068, -0.006], [-0.0535, 0.078, -0.006], [-0.0535, 0.082, -0.006]], [0.022, 0.017, 0.006], [0.9, 0.34, 0.3], SOFT, 10);
      // ---- The country: bare trees with snow, which are the same trees that bloom.
      const trees = [];
      for (let i = 0, k = 0; i < 17 && k < 400; k++) {
        const a = random() * tau, r = i % 5 < 2 ? between(0.3, 0.47) : between(0.84, 0.92), at = polar(a, r);
        if (trees.some(o => Math.hypot(o.at[0] - at[0], o.at[2] - at[2]) < 0.2) || Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.42) continue;
        const tall = between(0.3, 0.42) * (r > 0.6 ? 0.85 : 1.05), one = tree({ at, tall, wide: tall * 0.42, count: 300, size: 0.0165, bark: [0.2, 0.15, 0.15], leaves: [[1, 0.62, 0.74], [1, 0.78, 0.85], [1, 0.9, 0.93]] });
        const snow = node(one.root).set({ lit: 0.3 });
        for (const p of one.tips) for (let j = 0; j < 4; j++) snow.ball([p[0] * (1 - j * 0.16), p[1] - j * 0.016 + 0.012, p[2] * (1 - j * 0.16)], 0.019 - j * 0.002, [0.82, 0.9, 1], SOFT, 0.55, 5);
        snow.ball([0, 0, 0], 0.045, [0.75, 0.84, 1], SOFT, 0.3, 8);
        trees.push({ at, a, ...one, snow });
        i++;
      }
      // Two platforms: an empty one that goes by, and theirs.
      const platform = a => {
        const n = node().set({ at: polar(a, 0.86), turn: a });
        n.box([0, 0.022, 0], [0.62, 0.044, 0.12], [0.5, 0.5, 0.55]).box([0, 0.045, -0.05], [0.62, 0.003, 0.012], [1, 0.8, 0.3]);
        for (const x of [-0.26, 0.26]) n.tube([[x, 0.044, 0.03], [x, 0.25, 0.03], [x * 0.9, 0.262, 0.03]], 0.004, [0.25, 0.27, 0.32], 0, 6).ball([x * 0.88, 0.254, 0.03], 0.013, [1, 0.8, 0.5], LIGHT, 0.8, 7);
        return n.box([0, 0.075, 0.035], [0.13, 0.007, 0.036], [0.5, 0.32, 0.2]).box([-0.05, 0.058, 0.035], [0.006, 0.03, 0.03], [0.2, 0.2, 0.22]).box([0.05, 0.058, 0.035], [0.006, 0.03, 0.03], [0.2, 0.2, 0.22]);
      };
      const lonely = platform(2.2), theirs = platform(0);
      const friends = [[0.95, 0.75, 0.3], [0.35, 0.7, 0.55], [0.55, 0.5, 0.95], [0.95, 0.5, 0.45], [0.92, 0.92, 0.95]].map((coat, i) => person({ coat, long: i === 3 || i === 1, skirt: i === 3, hair: [[0.1, 0.07, 0.06], [0.36, 0.18, 0.09], [0.16, 0.12, 0.12], [0.08, 0.06, 0.07], [0.42, 0.28, 0.14]][i] }));
      const self = person({ coat: [0.9, 0.34, 0.3], hair: [0.12, 0.08, 0.08] });
      // One set of flakes: they fall as snow and later as petals.
      const flakes = Array.from({ length: 230 }, () => ({ n: node(null, true).leaf([0, 0, 0], [0, 0.6, 0.8], 0.0125, [1, 1, 1], LIGHT), a: random() * tau, r: Math.sqrt(random()) * 0.98, p: random(), v: between(0.8, 1.3), w: random() * 6 }));

      // The record turns once in the whole story. The train goes round it three times, ahead of it,
      // slows down with the thaw, and ends where the platform is.
      const way = t => tau * (3 * (t < 44 ? 0.86 * t / 44 + 0.14 * (1 - (1 - t / 44) ** 2) : 1));
      return (t, s, time) => {
        const night = ease(0, 1.6, t) * (1 - ease(58, 59.9, t)), spring = ease(35, 47, t) * (1 - ease(57.6, 59.8, t));
        s.sky = mix([1.5, 1.35, 1.25], [1.35, 1.2, 1.15], spring).map(x => x * mix(0.45, 0.95, night)); s.sun = mix(0.25, 1.15, spring) * night; s.cold = (1 - spring) * 0.9 * night;
        s.bloom = mix(1, spring, ease(0, 3, t) * (1 - ease(57.6, 59.8, t))); s.lamp = 1 - 0.4 * s.cold; s.mine = [spring, night]; s.groove = 0.4; s.wind = 0.7 + 0.5 * spring;
        // Where the train is, on the record itself. It never passes the platform: it arrives there.
        const angle = way(t) - tau * 3 - 0.08, place = k => angle - k * 0.375, stopped = ease(43.4, 44, t);
        const speed = Math.min(1, (44 - t) / 4) * (1 - stopped);
        cars.forEach(({ n, glass }, k) => {
          const a = place(k - 1), jolt = 0.0018 * Math.sin(time * 17 + k * 2) * Math.max(0, speed);
          n.still = false;
          n.set({ at: polar(a, TRACK, jolt), turn: a + Math.PI / 2, show: night }); glass.glow = 0.95 + 0.06 * Math.sin(time * 3 + k);
        });
        s.lamps = [0, 1, 2].map(k => ({ at: polar(place(k - 1), TRACK, 0.13), color: [1.3, 0.8, 0.4].map(x => x * night * 0.85), reach: 0.16 }));
        s.lamps.push({ at: polar(place(-1) + 0.32, TRACK, 0.05), color: [1.5, 1.2, 0.8].map(x => x * night), reach: 0.12 });
        for (const x of [-0.27, 0.27]) s.lamps.push({ at: [x, 0.24, 0.88], color: [1.2, 0.8, 0.42].map(c => c * night * 0.8), reach: 0.18 });
        const out = ease(45.6, 46.6, t);
        rider.set({ show: 1 - ease(45, 45.5, t) });

        trees.forEach(({ at, crown, snow }, i) => {
          const wait = Math.hypot(at[0], at[2] - 0.66) * 5.2, open = ease(36.5 + wait * 0.7, 40 + wait, t) * (1 - ease(57.8, 59.6, t));
          crown.set({ size: Math.max(0.001, 0.25 + 0.75 * open), at: [0, 0.2 * (1 - open), 0], show: open });
          snow.set({ show: 1 - ease(36 + wait * 0.6, 38.5 + wait, t) * (1 - ease(57.8, 59.6, t)) });
        });
        lonely.show = theirs.show = 0.999;
        const seen = ease(38, 40, t) * (1 - ease(57.6, 59.4, t)), cheer = ease(41, 42.5, t) * (1 - ease(47.5, 49, t)), close = ease(47, 49.4, t);
        friends.forEach((f, i) => {
          const x = [-0.2, -0.105, 0.105, 0.2, 0.02][i], z = [0.88, 0.9, 0.9, 0.88, 0.915][i], hop = 0.018 * Math.abs(Math.sin(time * 5 + i)) * cheer;
          f.pose({ at: [mix(x, x * 0.72, close), 0.044 + hop, mix(z, z - 0.005, close)], face: Math.PI - Math.atan2(x, 0.25) * (0.3 + 0.9 * close), size: 1.12, show: seen, left: (i % 2 ? 2.6 + 0.25 * Math.sin(time * 7 + i) : 0.3) * cheer + 1.05 * close, right: (i % 2 ? 0.3 : 2.6 + 0.25 * Math.sin(time * 7 + i)) * cheer + 1.05 * close, leftOut: 0.15 + 0.2 * close, rightOut: 0.15 + 0.2 * close, nod: 0.1 * close });
        });
        // Off the train and into the middle of them.
        const walk = ease(45.8, 47.8, t);
        self.pose({ at: [0, 0.044, mix(0.755, 0.845, walk)], face: 0, size: 1.12, show: out * (1 - ease(57.6, 59.4, t)), walk: t * 9, stride: span(45.8, 46, 47.4, 47.8, t) * 0.7, left: 1.3 * close, right: 1.3 * close, leftOut: 0.6 * close + 0.1, rightOut: 0.6 * close + 0.1, look: 0.25 * Math.sin(time * 1.2) * close });

        flakes.forEach(({ n, a, r, p, v, w }) => {
          const x = (time * 0.085 * v * mix(1.25, 0.8, spring) + p) % 1, sway = 0.05 * Math.sin(time * 1.3 * v + w), b = a - time * 0.03;
          n.set({ at: [Math.sin(b) * r + sway - 0.2 * (0.5 - x) * (1 - spring), 0.8 * (1 - x), Math.cos(b) * r + sway * 0.6], turn: time * v + w, tip: time * v * 1.3 * spring, roll: w,
            size: 1 + 0.35 * spring, show: night * ease(0, 0.1, x) * (1 - ease(0.94, 1, x)), tint: [1, 0.66, 0.77], mix: spring, glow: mix(0.95, 1.05, spring) });
        });
      };
    }
  });
})();
