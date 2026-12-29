// record_v21: he says it is not love and not regret, only the fondness that is left over. His
// friends, who have heard it before, tell him to stop. The one who cannot pretend is his shadow:
// it stretches out across the street toward her, and when he goes the other way it does not.
(function () {
  "use strict";

  const LOOP = 58, tau = Math.PI * 2;
  const ease = (a, b, t) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };

  window.recordStage({
    length: LOOP,
    // One evening, a full turn, and another evening in the same place.
    spin: t => -tau * (0.05 * t / LOOP + 0.95 * ease(23, 32, t)) + 0.08,
    vinyl: { base: "#17141a", line: "#262129", gap: "#0e0c10", ink: "#54485a", bright: "#7d6c80", paper: "#4a1f1c" },
    // The stripes of a tent.
    label(ink, m) { ink.fillStyle = "#6b5a48"; for (let k = -4; k < 5; k++) ink.fillRect((k - 0.25) * m * 0.42, -m, m * 0.21, m * 2); },
    // Paving stones, with snow on them the second time. mine: 0 light, 1 snow, 2 leaves.
    surface: `
      vec2 c = q * 15.; c.x += .5 * mod(floor(c.y), 2.); vec2 f = fract(c); float own = hash(floor(c));
      float joint = smoothstep(.0, .07, f.x) * smoothstep(1., .93, f.x) * smoothstep(.0, .09, f.y) * smoothstep(1., .91, f.y);
      vec3 stone = mix(vec3(.1, .095, .11), mix(vec3(.2, .18, .19), vec3(.29, .26, .26), own), joint) * (.8 + .3 * noise(q * 70.));
      float cover = smoothstep(.75, .3, noise(q * 5.) * .6 + noise(q * 17.) * .4 - .55 * mine[1] + .3) * mine[1];
      stone = mix(stone, vec3(.3, .33, .41) * (.8 + .3 * noise(q * 40.)), cover * .85);
      vec2 l = floor(q * 44.); float leaf = step(.965, hash(l)) * smoothstep(.45, .3, length(fract(q * 44.) - .5)) * mine[2];
      stone = mix(stone, mix(vec3(.75, .3, .08), vec3(.85, .6, .15), hash(l + 5.)), leaf);
      seen = mix(seen, stone * mix(.55, 1., lit) * mine[0] + lamps(vPos, vec3(0., 1., 0.)) * stone * 1.5 + seen * .1, smoothstep(.215, .235, d));`,
    build(kit) {
      const { node, person, steam, tree, between, random, mix, span, tint, LIGHT, SOFT } = kit;
      // ---- The tent: striped cloth over the kitchen, open toward the tables.
      const tent = node().set({ at: [-0.36, 0, -0.14] }), RED = [0.95, 0.26, 0.16], CREAM = [1, 0.88, 0.68];
      for (let i = 0; i < 14; i++) {
        const x0 = -0.35 + i * 0.05, c = i % 2 ? CREAM : RED, rows = [[0.31, -0.19], [0.36, -0.1], [0.385, 0], [0.35, 0.12], [0.31, 0.17]];
        for (let k = 1; k < rows.length; k++) tent.quad([[x0, ...rows[k - 1]], [x0 + 0.05, ...rows[k - 1]], [x0 + 0.05, ...rows[k]], [x0, ...rows[k]]], c, SOFT);
        tent.quad([[x0, 0.31, 0.17], [x0 + 0.05, 0.31, 0.17], [x0 + 0.043, 0.275, 0.174], [x0 + 0.007, 0.275, 0.174]], c, SOFT, 0.15).quad([[x0, 0.31, -0.19], [x0 + 0.05, 0.31, -0.19], [x0 + 0.05, 0, -0.2], [x0, 0, -0.2]], tint(c, 0.8), SOFT);
      }
      for (const x of [-0.345, 0.345]) for (const z of [-0.185, 0.165]) tent.tube([[x, 0, z], [x, 0.315, z]], 0.006, [0.7, 0.7, 0.72], 0, 7);
      tent.box([0, 0.055, 0.03], [0.6, 0.11, 0.1], [0.58, 0.6, 0.64]).box([0, 0.113, 0.03], [0.62, 0.008, 0.12], [0.8, 0.82, 0.85]);
      for (let i = 0; i < 12; i++) tent.box([-0.275 + i * 0.05, 0.055, 0.081], [0.044, 0.09, 0.002], i % 2 ? [0.9, 0.35, 0.22] : [0.98, 0.84, 0.55], SOFT);
      for (const x of [-0.2, -0.06]) tent.tube([[x, 0.117, 0.03], [x, 0.118, 0.03], [x, 0.15, 0.03], [x, 0.151, 0.03]], [0.001, 0.05, 0.053, 0.001], [0.7, 0.72, 0.76], 0, 18).tube([[x, 0.148, 0.03], [x, 0.1525, 0.03], [x, 0.153, 0.03]], [0.047, 0.047, 0.001], [0.9, 0.55, 0.25], SOFT, 18);
      for (let i = 0; i < 6; i++) tent.tube([[-0.225 + i * 0.012, 0.15, 0.03], [-0.23 + i * 0.013, 0.195, 0.04]], 0.0018, [0.85, 0.7, 0.45], 0, 5);
      for (let i = 0; i < 5; i++) tent.tube([[0.09 + i * 0.03, 0.117, 0.02], [0.09 + i * 0.03, 0.15, 0.02], [0.09 + i * 0.03, 0.163, 0.02], [0.09 + i * 0.03, 0.18, 0.02]], [0.0095, 0.0095, 0.004, 0.0038], [0.25, 0.75, 0.42], SOFT, 9);
      const cook = person({ parent: tent, coat: [0.95, 0.92, 0.86], hair: [0.35, 0.3, 0.3], legs: [0.3, 0.3, 0.35] });
      const bulbs = node(tent); for (let i = 0; i < 7; i++) { const x = -0.3 + i * 0.1; tent.tube([[x, 0.31, 0.165], [x, 0.285, 0.17]], 0.0012, [0.2, 0.2, 0.2], 0, 4); bulbs.ball([x, 0.272, 0.182], 0.0125, [1, 0.8, 0.45], LIGHT, 1.1, 8); }
      const pots = steam(9), soup = steam(5);
      // ---- A round table and plastic stools.
      const table = node().set({ at: [-0.31, 0, 0.27] });
      table.tube([[0, 0.112, 0], [0, 0.113, 0], [0, 0.122, 0], [0, 0.123, 0]], [0.001, 0.105, 0.108, 0.001], [0.75, 0.78, 0.82], 0, 26).tube([[0, 0, 0], [0, 0.008, 0], [0, 0.016, 0], [0, 0.112, 0]], [0.05, 0.046, 0.01, 0.01], [0.4, 0.42, 0.46], 0, 12);
      table.tube([[0, 0.123, -0.01], [0, 0.124, -0.01], [0, 0.142, -0.01], [0, 0.143, -0.01]], [0.001, 0.028, 0.036, 0.001], [0.3, 0.3, 0.34], 0, 16).tube([[0, 0.14, -0.01], [0, 0.1445, -0.01], [0, 0.145, -0.01]], [0.031, 0.031, 0.001], [0.95, 0.4, 0.15], SOFT, 16);
      for (const [x, z] of [[0.05, -0.05], [-0.055, -0.04]]) table.tube([[x, 0.123, z], [x, 0.158, z], [x, 0.17, z], [x, 0.188, z]], [0.0105, 0.0105, 0.0042, 0.004], [0.2, 0.72, 0.38], SOFT, 10);
      for (const [x, z] of [[0.062, 0.02], [-0.066, 0.016], [-0.012, 0.068]]) table.tube([[x, 0.123, z], [x, 0.139, z]], [0.0062, 0.0085], [0.85, 0.95, 1], SOFT, 9);
      const seats = [[-0.115, 0.275, [0.95, 0.3, 0.26]], [-0.49, 0.225, [0.25, 0.5, 0.9]], [-0.37, 0.445, [0.95, 0.3, 0.26]]];
      for (const [x, z, c] of seats) node().set({ at: [x, 0, z] }).tube([[0, 0, 0], [0, 0.066, 0], [0, 0.074, 0], [0, 0.075, 0]], [0.044, 0.035, 0.034, 0.001], c, SOFT, 14);
      // ---- Her side: a street lamp, a bench, a bare tree.
      const post = node().set({ at: [0.68, 0, 0.1] }); post.tube([[0, 0, 0], [0, 0.44, 0], [-0.03, 0.475, 0.01], [-0.075, 0.48, 0.02]], 0.0065, [0.28, 0.3, 0.34], 0, 8); const shine = node(post).ball([-0.085, 0.467, 0.022], 0.019, [1, 0.86, 0.6], LIGHT, 0.7, 9);
      node().set({ at: [0.62, 0, -0.08], turn: -0.5 }).box([0, 0.045, 0], [0.18, 0.008, 0.055], [0.5, 0.33, 0.22]).box([0, 0.09, -0.026], [0.18, 0.04, 0.006], [0.5, 0.33, 0.22]).box([-0.07, 0.022, 0], [0.008, 0.044, 0.05], [0.2, 0.2, 0.22]).box([0.07, 0.022, 0], [0.008, 0.044, 0.05], [0.2, 0.2, 0.22]);
      const trees = [[0.36, -0.52, 0.42], [0.72, -0.38, 0.36], [0.1, -0.7, 0.4]].map(([x, z, tall]) => tree({ at: [x, 0, z], tall, wide: tall * 0.42, count: 170, size: 0.0145, bark: [0.24, 0.17, 0.15], leaves: [[0.9, 0.42, 0.12], [0.95, 0.65, 0.2], [0.75, 0.28, 0.12]] }));

      const he = person({ coat: [0.86, 0.72, 0.5], hair: [0.12, 0.08, 0.07], legs: [0.2, 0.22, 0.32] });
      const friends = [person({ coat: [0.25, 0.42, 0.72], hair: [0.1, 0.08, 0.08] }), person({ coat: [0.32, 0.55, 0.36], hair: [0.28, 0.15, 0.09] })];
      const she = person({ coat: [0.95, 0.36, 0.42], hair: [0.14, 0.08, 0.07], long: true, skirt: true, legs: [0.24, 0.2, 0.26] });
      const umbrella = node(she.root); for (let k = 0; k < 8; k++) { const a = k / 8 * tau, b = (k + 1) / 8 * tau, at = (q, r, y) => [Math.sin(q) * r, y, Math.cos(q) * r]; umbrella.quad([[0, 0.292, 0], at(a, 0.045, 0.283), at(b, 0.045, 0.283), [0, 0.292, 0]], k % 2 ? [1, 0.95, 0.88] : [0.98, 0.8, 0.76], SOFT).quad([at(a, 0.045, 0.283), at(b, 0.045, 0.283), at(b, 0.082, 0.254), at(a, 0.082, 0.254)], k % 2 ? [1, 0.95, 0.88] : [0.98, 0.8, 0.76], SOFT); }
      umbrella.tube([[0, 0.29, 0], [0, 0.13, 0]], 0.0018, [0.5, 0.4, 0.35], 0, 5).set({ at: [0.02, 0, 0.026] });
      // Two shadows. They are people too, but flat, and lie on the ground.
      const shadows = [person({ coat: [0, 0, 0], legs: [0, 0, 0], hair: [0, 0, 0], skin: [0, 0, 0] }), person({ coat: [0, 0, 0], legs: [0, 0, 0], hair: [0, 0, 0], skin: [0, 0, 0], long: true, skirt: true })];
      const lay = (who, at, direction, size, long, pose, show) => { who.pose({ at: [at[0], 0.0045, at[1]], size, show, ...pose }); who.root.set({ at: [at[0], 0.0045, at[1]], turn: direction, tip: tau / 4, size: [size, size * long, size * 0.03] }); };
      const falling = Array.from({ length: 170 }, (_, i) => ({ n: node(null, true).leaf([0, 0, 0], [0, 0.6, 0.8], i < 26 ? 0.013 : 0.0085, i < 26 ? [[0.95, 0.5, 0.15], [0.9, 0.35, 0.12]][i % 2] : [0.92, 0.95, 1], i < 26 ? SOFT : LIGHT), a: random() * tau, r: Math.sqrt(random()) * 0.96, p: random(), v: between(0.7, 1.3), w: random() * tau }));

      return (t, s, time) => {
        const on = ease(0, 1.5, t) * (1 - ease(56, 57.8, t)), second = t > 27.5, snow = ease(26, 30, t) * (1 - ease(56.2, 57.9, t)), between_ = span(23, 25, 30, 32, t);
        s.sky = mix([1.15, 1, 0.98], [1.05, 1.1, 1.3], snow).map(x => x * mix(0.55, 1, on)); s.sun = 0.12; s.cold = (0.25 + 0.5 * snow) * on; s.lamp = 1 - 0.4 * s.cold; s.bloom = 1 - 0.7 * on * (0.4 + 0.6 * snow); s.mirror = 0.07; s.groove = 0.2; s.mine = [mix(0.5, 1, on), snow, 1 - snow];
        bulbs.glow = on * 1.15 + 0.1; shine.glow = on * 1.2 + 0.1;
        s.lamps = [{ at: [-0.36, 0.24, 0.1], color: [1.7, 0.98, 0.5].map(x => x * on), reach: 0.3 }, { at: [-0.12, 0.27, 0.16], color: [1.1, 0.65, 0.34].map(x => x * on), reach: 0.24 }, { at: [0.57, 0.44, 0.17], color: [1.75, 1.35, 0.9].map(x => x * on), reach: 0.31 }, { at: [0.1, 0.5, 0.8], color: [0.7, 0.66, 0.75].map(x => x * on * (1 - between_)), reach: 0.36 }];
        trees.forEach(({ crown }) => { crown.show = 1 - snow; });
        pots([-0.49, 0.155, -0.11], on * 1.4, time, 0.2, 0.03); soup([-0.31, 0.15, 0.26], on, time, 0.12, 0.014);
        cook.pose({ at: [-0.1, 0, -0.07], size: 1.28, face: 0.1 * Math.sin(time * 0.5), show: on, right: 0.95 + 0.2 * Math.sin(time * 4), left: 0.8, nod: 0.3, rightBend: 0.4 });

        // ---- The same talk on two evenings: d is the time within the evening.
        const d = second ? t - 30.5 : t - 1.5, S = 1.36, sit = 0.075 - 0.05 * S + 0.005;
        // She comes along the street and waits under the lamp for a while.
        const come = second ? ease(0.4, 3.6, d) : ease(1.2, 5, d), go = second ? 0 : ease(16.6, 20.6, d), her = second ? [mix(0.62, 0.5, come), mix(-0.34, 0.27, come)] : [mix(mix(0.6, 0.5, come), 0.62, go), mix(mix(-0.4, 0.27, come), -0.36, go)];
        const walkHer = second ? span(0.4, 0.8, 3.2, 3.6, d) : span(1.2, 1.6, 4.6, 5, d) + span(16.6, 17, 20.2, 20.6, d), showHer = second ? ease(0.2, 0.9, d) * on : ease(0.9, 1.6, d) * (1 - ease(19.8, 20.6, d));
        she.pose({ at: [her[0], 0.002, her[1]], size: S * 0.98, show: showHer, face: mix(0.15, second ? -0.25 : Math.PI - 0.2, second ? come : ease(16, 17, d)), walk: time * 6.5, stride: walkHer * 0.75, right: 0.75, rightBend: 1.35, look: 0.3 * Math.sin(time * 0.6) * (1 - walkHer), nod: 0.12, left: 0.1 });
        umbrella.show = second ? 1 : 0;

        // He looks over; they shake their heads; he shrugs, waves it away and drinks.
        const gaze = span(4.6, 5.6, 8, 8.6, d) + span(12.2, 13, 14.4, 15, d) + (second ? 0 : span(16.4, 17.2, 20, 21, d)), shrug = span(9, 9.5, 11.4, 12, d), drink = second ? 0 : span(14.9, 15.5, 16, 16.6, d), rise = second ? ease(13.6, 14.8, d) : 0, off = second ? ease(15, 22.5, d) : 0, back = second ? span(19.6, 20.6, 24.4, 25.6, d) : 0;
        const H = [seats[0][0] + 0.02 * rise, seats[0][1] + 0.1 * rise], away = [H[0] - 0.36 * off, H[1] + 0.26 * off], toHer = Math.atan2(her[0] - H[0], her[1] - H[1]), base = -tau / 4 + 0.35;
        he.pose({ at: [away[0], mix(sit, 0.002, rise), away[1]], size: S, sit: 1 - rise, show: on, face: mix(base, -tau / 4 + 0.62, rise), look: Math.min(1.35, 1.5 * gaze) + 1.25 * back + 0.35 * Math.sin(time * 7) * shrug * 0.6, walk: off * 14, stride: second ? span(15, 15.4, 22, 22.5, d) * 0.55 : 0, nod: 0.12 - 0.5 * drink + 0.3 * rise * (1 - back), lean: 0.1 + 0.05 * Math.sin(time * 0.9),
          left: 0.75 * (1 - rise) + 0.5 * shrug + 1.1 * drink, right: 0.75 * (1 - rise) + (1.3 + 0.4 * Math.sin(time * 9)) * shrug, leftBend: 0.75 * (1 - rise) + 0.6 * shrug + 1.2 * drink + 0.1, rightBend: 0.75 * (1 - rise) + 0.6 * shrug + 0.1, leftOut: 0.12 + 0.35 * shrug, rightOut: 0.12 + 0.45 * shrug });
        const no = span(6.4, 7, 9, 9.6, d) + span(13, 13.5, 15, 15.6, d) * (second ? 0 : 1), pour = span(2, 2.8, 4, 4.8, d), pat = second ? span(12, 12.8, 13.6, 14.2, d) : 0;
        friends.forEach((f, i) => { const [x, z] = seats[i + 1], face = Math.atan2(-0.31 - x + 0.1, 0.27 - z); f.pose({ at: [x, sit, z], size: S * (i ? 1.02 : 1.05), sit: 1, show: on, face, look: 0.55 * Math.sin(time * 5.4 + i) * no + (i ? -0.2 : 0.15), nod: 0.1 + 0.3 * pat, lean: 0.12 * no + 0.1,
          left: 0.75 + (i ? 1 : 0.2) * no * (1 + 0.25 * Math.sin(time * 6)) + (i ? 0.45 : 0) * pour, right: 0.75 + (i ? 0.2 : 1.1) * no * (1 + 0.25 * Math.sin(time * 6 + 1)) + 0.5 * pat, leftBend: 0.75 - 0.3 * no, rightBend: 0.75 - 0.3 * no }); });

        // The shadow does what he does only while somebody is looking.
        const honest = second ? ease(4.4, 7, d) * (1 - 0.35 * span(8.6, 9, 11.6, 12.2, d)) : span(5, 7.2, 8.4, 8.8, d) + span(12.6, 14.4, 20, 21.4, d), free = second ? ease(15, 21, d) : 0;
        const from = mix(H, [her[0] - 0.2, her[1] + 0.045], free), way = mix(-0.75, toHer, honest * (1 - free)) * (1 - free) + free * 0.55, reach = Math.min(1, honest);
        lay(shadows[0], from, way, S, mix(0.75, mix(1.55, 1.12, free), reach), { sit: 0, walk: second ? d * 5.5 : 0, stride: second ? span(15, 15.6, 20.4, 21, d) * 0.9 : 0, left: 0, right: 0, leftOut: mix(0.15, 1.9 + 0.12 * Math.sin(time * 1.6), reach * (1 - free)) + 0.1 * free, rightOut: 0.15 + (second ? 1.45 * ease(20.6, 22.4, d) : 0), look: 0, leftBend: 0, rightBend: 0 }, on * 0.93);
        lay(shadows[1], her, 0.55, S * 0.98, 1.1, { walk: time * 6.5, stride: walkHer * 0.6, leftOut: 0.15, rightOut: 0.15 }, showHer * 0.9);

        falling.forEach(({ n, a, r, p, v, w }, i) => { const leaf = i < 26, x = (time * (leaf ? 0.07 : 0.085) * v + p) % 1; n.set({ at: [Math.sin(a) * r + 0.05 * Math.sin(time * v + w), 0.8 * (1 - x), Math.cos(a) * r + 0.04 * Math.cos(time * v + w)], turn: time * v + w, tip: leaf ? time * v * 1.7 : 0, show: on * (leaf ? 1 - snow : snow) * ease(0, 0.08, x) * (1 - ease(0.95, 1, x)), glow: 0.9 }); });
      };
    }
  });
})();
