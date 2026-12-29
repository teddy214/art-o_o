// record_v16: the singer thought of this on a road of cherry trees, on the way to put her child
// on the kindergarten bus. The road is a groove of the record. When the bus has driven off, she
// stays a little longer among the petals, and who she was back then runs past her.
(function () {
  "use strict";

  const LOOP = 58, tau = Math.PI * 2, ROAD = 0.66;
  const ease = (a, b, t) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
  // Walking pace: quick to start, quick to stop, even in between.
  const pace = (a, b, t) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))), e = 0.12; return x < e ? x * x / (2 * e * (1 - e)) : x > 1 - e ? 1 - (1 - x) ** 2 / (2 * e * (1 - e)) : (x - e / 2) / (1 - e); };
  const turned = t => 0.05 * t / LOOP + 0.55 * pace(0.6, 15, t) + 0.4 * pace(46.5, 57.6, t);

  window.recordStage({
    length: LOOP,
    spin: t => -tau * turned(t),
    vinyl: { base: "#2b3324", line: "#3b4631", gap: "#1f261a", ink: "#5c6b4a", bright: "#8a9a6c", paper: "#ffd3de" },
    // Five petals.
    label(ink, m) {
      for (let k = 0; k < 5; k++) {
        const a = k / 5 * tau; ink.fillStyle = k % 2 ? "#ff9fb8" : "#ffb2c6"; ink.save(); ink.rotate(a); ink.beginPath(); ink.moveTo(0, -m * 0.08);
        ink.bezierCurveTo(m * 0.5, -m * 0.3, m * 0.42, -m * 0.8, m * 0.09, -m * 0.88); ink.lineTo(0, -m * 0.78); ink.lineTo(-m * 0.09, -m * 0.88); ink.bezierCurveTo(-m * 0.42, -m * 0.8, -m * 0.5, -m * 0.3, 0, -m * 0.08); ink.fill(); ink.restore();
      }
      ink.fillStyle = "#e0486c"; ink.beginPath(); ink.arc(0, 0, m * 0.12, 0, 7); ink.fill();
    },
    // mine: 0 light, 1 the dream, when more and more petals lie on the road.
    surface: `
      float turf = noise(q * 26.) * .6 + noise(q * 61.) * .4, road = smoothstep(.115, .108, abs(d - .66));
      vec3 green = mix(vec3(.1, .17, .07), vec3(.3, .4, .15), turf), grey = mix(vec3(.3, .29, .31), vec3(.4, .38, .4), noise(q * 90.));
      grey = mix(grey, vec3(.85, .82, .74), line(abs(d - .66) - .1, .006) * .8);
      grey = mix(grey, vec3(.9, .85, .7), line(d - .66, .008) * step(.5, fract(atan(q.y, q.x) * 9.549)) * .8);
      vec3 ground = mix(green, grey, road);
      vec2 cell = floor(q * 78.), at = fract(q * 78.) - .5; float own = hash(cell);
      ground = mix(ground, mix(vec3(1., .62, .74), vec3(1., .85, .9), hash(cell + 9.)), step(1. - .2 - .3 * mine[1], own) * smoothstep(.42, .3, length(at * vec2(1., 1.5))));
      seen = mix(seen, ground * mix(.5, 1., lit) * mine[0] + seen * .15, smoothstep(.215, .235, d));`,
    build(kit) {
      const { node, person, tree, between, random, mix, span, polar, tint, LIGHT, SOFT } = kit;
      const BUS = tau * turned(17), pink = [[1, 0.62, 0.74], [1, 0.76, 0.84], [1, 0.88, 0.92]];
      // ---- Trees along the inside of the road, leaning over it, and low ones outside.
      const crowns = [];
      for (let i = 0; i < 13; i++) { const at = polar((i + 0.25) / 13 * tau, 0.43 + 0.02 * (i % 2)); crowns.push(tree({ at, tall: between(0.42, 0.5), wide: 0.17, count: 400, size: 0.018, bark: [0.2, 0.13, 0.12], leaves: pink }).crown); }
      const verge = node();
      for (let i = 0; i < 34; i++) {
        const p = polar((i + 0.5) / 34 * tau, 0.88);
        for (let k = 0; k < 26; k++) verge.leaf([p[0] + between(-0.045, 0.045), between(0.004, 0.05), p[2] + between(-0.045, 0.045)], [between(-1, 1), 0.7, between(-0.4, 1)], between(0.009, 0.015), i % 3 ? tint([0.3, 0.5, 0.2], between(0.7, 1.3)) : [1, 0.92, 0.55], SOFT, 0.2);
      }
      for (let i = 0; i < 260; i++) { const a = random() * tau, r = between(0.25, 0.53); verge.blade(polar(a, r), between(0.02, 0.05), [between(-0.01, 0.01), between(-0.01, 0.01)], 0.003, tint([0.35, 0.5, 0.2], between(0.7, 1.3)), 0, 0.4); }
      // A bench, a lamp post here and there, and the sign of the bus stop.
      for (let i = 0; i < 5; i++) { const a = (i + 0.62) / 5 * tau, n = node().set({ at: polar(a, 0.535), turn: a }); n.box([0, 0.035, 0], [0.13, 0.006, 0.036], [0.6, 0.4, 0.25]).box([0, 0.066, -0.018], [0.13, 0.026, 0.005], [0.6, 0.4, 0.25]); for (const x of [-0.05, 0.05]) n.box([x, 0.02, 0], [0.006, 0.036, 0.034], [0.2, 0.2, 0.22]); }
      const post = polar(BUS + 0.36, 0.545); node().set({ at: post, turn: BUS + 0.36 }).tube([[0, 0, 0], [0, 0.2, 0]], 0.0045, [0.55, 0.58, 0.62], 0, 7).tube([[0, 0.2, -0.004], [0, 0.2, 0.004]].map(([x, y, z]) => [x, y, z]), 0.032, [1, 0.8, 0.2], SOFT, 20).box([0, 0.2, 0.0052], [0.03, 0.02, 0.002], [0.25, 0.3, 0.4]);
      // ---- The bus.
      const bus = node(), yellow = [1, 0.74, 0.12];
      bus.slab([[-0.16, 0.026], [0.16, 0.026], [0.168, 0.05], [0.164, 0.09], [0.146, 0.155], [0.13, 0.166], [-0.15, 0.166], [-0.162, 0.15]], 0.125, yellow, SOFT).box([0, 0.06, 0], [0.128, 0.007, 0.31], [0.2, 0.2, 0.22]).box([0, 0.168, -0.01], [0.1, 0.008, 0.24], [1, 0.9, 0.6]);
      for (const z of [-0.095, 0.095]) for (const s of [-1, 1]) bus.tube([[s * 0.04, 0.024, z], [s * 0.041, 0.024, z], [s * 0.066, 0.024, z], [s * 0.0662, 0.024, z]], [0.001, 0.024, 0.024, 0.001], [0.07, 0.07, 0.08], 0, 16).tube([[s * 0.066, 0.024, z], [s * 0.0675, 0.024, z], [s * 0.0676, 0.024, z]], [0.011, 0.011, 0.001], [0.75, 0.75, 0.78], 0, 12);
      const glass = [0.36, 0.5, 0.6];
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) bus.box([s * 0.0632, 0.115, -0.118 + i * 0.06], [0.002, 0.05, 0.048], glass, SOFT);
      bus.box([-0.0632, 0.088, 0.122], [0.002, 0.105, 0.04], tint(glass, 0.7), SOFT);
      bus.quad([[-0.054, 0.095, 0.1655], [0.054, 0.095, 0.1655], [0.054, 0.15, 0.1495], [-0.054, 0.15, 0.1495]], glass, SOFT);
      for (const x of [-0.042, 0.042]) bus.ball([x, 0.056, 0.164], 0.011, [1, 0.95, 0.75], LIGHT, 1, 6).ball([x, 0.166, 0.12], 0.008, [1, 0.4, 0.25], LIGHT, 1, 6);
      // Two children are already in it; the third window is for hers.
      const heads = [0, 1, 2].map(i => node(bus).ball([-0.0635, 0.113, 0], 0.0165, [1, 0.8, 0.62], SOFT, 1, 9).ball([-0.062, 0.12, 0.001], 0.0178, [[0.12, 0.08, 0.07], [0.3, 0.17, 0.09], [0.16, 0.09, 0.07]][i], SOFT, 0.85, 9).ball([-0.0632, 0.092, 0], 0.018, [[0.5, 0.75, 1], [0.6, 0.9, 0.6], [1, 0.86, 0.3]][i], SOFT, 0.7, 8).set({ at: [0, 0, -0.058 + i * 0.06] }));
      const palm = node(heads[2]).ball([0, 0, 0], 0.0062, [1, 0.8, 0.62], SOFT, 1.2, 6);

      const mother = person({ coat: [0.4, 0.56, 0.72], hair: [0.17, 0.09, 0.06], long: true, skirt: true, legs: [0.9, 0.72, 0.6], still: true });
      const child = person({ coat: [1, 0.86, 0.3], legs: [0.35, 0.45, 0.7], hair: [0.16, 0.09, 0.07], big: 1.42, still: true });
      child.body.box([0, 0.146, -0.036], [0.044, 0.052, 0.026], [0.95, 0.35, 0.35], SOFT); child.head.tube([[0, 0.034, -0.002], [0, 0.036, -0.002], [0, 0.05, -0.002], [0, 0.054, -0.002]], [0.03, 0.0245, 0.018, 0.002], [1, 0.75, 0.15], SOFT, 14);
      const young = person({ coat: [1, 0.95, 0.9], hair: [0.22, 0.11, 0.07], long: true, skirt: true, legs: [1, 0.82, 0.7], still: true });
      const petals = Array.from({ length: 330 }, (_, i) => ({ n: node(null, true).leaf([0, 0, 0], [0, 0.6, 0.8], between(0.009, 0.0145), pink[i % 3], LIGHT), a: random() * tau, r: Math.sqrt(random()) * 0.97, p: random(), v: between(0.7, 1.3), w: random() * tau }));
      // Petals that she becomes again when she has run past.
      const gust = Array.from({ length: 130 }, (_, i) => ({ n: node(null, true).leaf([0, 0, 0], [0, 0.6, 0.8], between(0.009, 0.015), pink[i % 3], LIGHT), x: between(-0.035, 0.035), y: between(0.02, 0.28), z: between(-0.035, 0.035), v: between(0.6, 1.3), w: random() * tau }));

      return (t, s, time) => {
        const on = ease(0, 1.5, t) * (1 - ease(56, 57.8, t)), dream = ease(28, 33, t) * (1 - ease(45, 50, t)), S = 1.34;
        s.sky = mix([1.7, 1.6, 1.6], [1.7, 1.3, 1.45], dream).map(x => x * mix(0.5, 1, on)); s.sun = mix(0.95, 0.7, dream) * mix(0.45, 1, on); s.bloom = 1; s.cold = 0.12; s.mine = [mix(0.42, 0.92, on) * (1 - 0.22 * dream), dream]; s.groove = 0.3; s.wind = 1 + 0.8 * dream; s.mirror = 0.12;
        crowns.forEach((c, i) => { c.lit = 0.1 + 0.18 * dream; });
        s.lamps = [{ at: [-0.05, 0.42, 0.85], still: true, color: mix([0.55, 0.48, 0.4], [1.5, 0.95, 0.75], dream).map(x => x * on), reach: 0.34 }];

        // ---- To the bus, hand in hand.
        const gone = turned(t) * tau * ROAD, step = gone / (0.2 * S) * tau, walking = (t < 30 ? span(0.7, 1.2, 14, 15, t) : span(46.6, 47.4, 56.4, 57.4, t));
        const kneel = span(15.6, 16.4, 18.6, 19.4, t), hug = span(16.2, 17, 18.2, 19, t), bye = span(22, 22.8, 27.4, 28.6, t), see = ease(30.4, 32, t) * (1 - ease(43, 45.4, t)), catch_ = span(34.8, 36.4, 40.6, 42, t);
        const run = Math.max(0, t - 30.6);
        // The young one comes from the left, goes once around her, stops face to face, and runs on.
        const circle = -tau * 0.62 + tau * 1.02 * ease(32.2, 36.4, t), M = [-0.06, 0, 0.64], ring = [M[0] + Math.sin(circle + 1.2) * 0.17, 0, M[2] + 0.01 + Math.cos(circle + 1.2) * 0.13];
        const come = ease(30.6, 32.8, t), off = Math.max(0, t - 41.8), away = off * off * 0.045 + off * 0.06;
        const Y = [mix(-0.62, ring[0], come) + away, Math.abs(Math.sin(run * 6.4)) * 0.022 * (span(30.6, 31, 35.8, 36.6, t) + ease(42, 42.6, t)), mix(0.72, ring[2], come)];
        const bearing = Math.atan2(Y[0] - M[0], Y[2] - M[2]), softly = tau / 4 + Math.atan2(Math.sin(bearing - tau / 4), Math.cos(bearing - tau / 4)) * see * 0.95;
        mother.pose({ at: [M[0], 0.002, mix(0.6, M[2], ease(20, 22, t) * (1 - ease(50, 56, t)))], size: S, show: on, walk: step, stride: walking * 0.85, kneel: 0.9 * kneel, lean: 0.25 * kneel,
          face: softly - 0.95 * kneel, left: 0.1 + 1.08 * hug, right: 1.1 * hug + 2.55 * bye + 1.25 * catch_, rightOut: 0.12 + 0.35 * Math.sin(time * 5.5) * bye, leftOut: 0.12 + 0.42 * (1 - ease(15, 15.8, t)), rightBend: 0.15 + 0.25 * catch_, leftBend: 0.1,
          nod: 0.25 * kneel + 0.12 * Math.sin(time * 0.6) * (1 - see) + 0.12 * catch_ - 0.3 * span(47.5, 49, 53, 55, t), look: (0.3 * Math.sin(time * 0.7) + 0.35) * walking * (t < 20 ? 1 : 0.3) });
        const K = [[0.02, 0.76], [0.02, 0.73], [0.205, 0.785]], aboard = ease(19, 20.4, t), skip = Math.abs(Math.sin(time * 5)) * 0.016 * walking;
        const kid = mix(K[0], K[2], aboard);
        child.pose({ at: [kid[0] - 0.05 * (1 - ease(14, 16, t)), 0.002 + skip, kid[1] - 0.03 * hug], size: S * 0.62, show: on * (1 - ease(20.3, 20.9, t)), walk: step * 1.55 + aboard * 9, stride: Math.max(walking * 0.9, Math.sin(aboard * Math.PI)), face: tau / 4 - 2 * ease(15.2, 16, t) * (1 - ease(18.6, 19.2, t)) - 0.9 * ease(19.6, 20.3, t),
          right: 0.1 + 1.3 * hug, rightOut: 0.12 + 1.9 * (1 - ease(15, 15.8, t)), left: 0.3 * Math.sin(time * 5) * walking + 1.3 * hug, look: -0.3 * Math.sin(time * 0.9) * walking, nod: -0.25 * walking });
        // The bus stands at the stop before they get there, and drives off round the record.
        const drive = Math.max(0, t - 23.4), far = Math.min(3.3, 0.028 * drive * drive * (drive < 6 ? 1 : 0) + (drive < 6 ? 0 : 1.008 + (drive - 6) * 0.336)), q = BUS + 0.33 + far;
        bus.set({ at: polar(q, 0.7, 0.0015 * Math.sin(time * 16)), turn: q + tau / 4, show: on * (1 - ease(2.6, 3.2, far)), size: 1.02, lit: 0.05 });
        // Seen from the front the road runs behind it, so its windows on this side carry the faces.
        bus.size = [-1.02, 1.02, 1.02];
        heads[2].show = ease(21, 21.6, t); heads.forEach((h, i) => { h.at = [0, 0.003 * Math.sin(time * 4 + i * 2), -0.058 + i * 0.06]; });
        palm.at = [-0.066, 0.118 + 0.003 * Math.sin(time * 9), 0.022 + 0.008 * Math.sin(time * 8)];

        young.pose({ at: Y, size: S * 0.98, show: ease(30.6, 31.8, t) * (1 - ease(43.2, 45, t)), face: t < 32.4 ? tau / 4 : t > 41.8 ? tau / 4 : mix(bearing + tau / 4, bearing + Math.PI, ease(35.4, 36.8, t)), walk: run * 9.5, stride: 1.1 * (span(30.6, 31, 35.6, 36.6, t) + ease(41.8, 42.4, t)), lit: 0.35,
          left: 0.6 + 0.3 * Math.sin(run * 6), right: 0.3 + 1.0 * catch_, leftOut: 0.15 + 0.9 * span(31, 32, 35.4, 36.4, t) + 0.9 * ease(42, 43, t), rightOut: 0.15 + 0.9 * span(31, 32, 35.4, 36.4, t) + 0.9 * ease(42, 43, t), rightBend: 0.2, nod: -0.05, lean: 0.12 * ease(41.8, 42.6, t), tilt: 0.06 * Math.sin(run * 3) });
        gust.forEach(({ n, x, y, z, v, w }) => { const k = Math.max(0, t - 43.2 - y * 2), up = k * 0.09 * v; n.set({ at: [Y[0] - off * 0.03 + x * (1 + k) + k * k * 0.02 * v, 0.03 + y + up + 0.03 * Math.sin(k * 2 + w), Y[2] + z * (1 + k * 1.6) - k * 0.045 * v], turn: time * v + w, tip: k * v, show: k > 0 ? ease(0, 0.5, k) * (1 - ease(4, 7, k)) : 0, glow: 1.05 }); });
        petals.forEach(({ n, a, r, p, v, w }, i) => {
          const x = (time * 0.075 * v + p) % 1, sway = 0.055 * Math.sin(time * 1.2 * v + w), b = a - time * 0.05;
          n.set({ at: [Math.sin(b) * r + sway - 0.12 * x, 0.62 * (1 - x) * (1 - 0.3 * r), Math.cos(b) * r + 0.6 * sway], turn: time * v + w, tip: time * v * 1.4, roll: w, show: on * ease(0, 0.1, x) * (1 - ease(0.95, 1, x)) * (i < 150 ? 1 : dream), glow: 0.95 + 0.15 * dream });
        });
      };
    }
  });
})();
