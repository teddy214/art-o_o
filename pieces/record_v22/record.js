// record_v22: he stays a friend, because a friend is close enough to be there when a chance
// comes. The two sit on a giant old pager with a cracked screen while the seasons go round.
// The screen shows only what he does not say: half a heart, on his side of the crack.
(function () {
  "use strict";

  const LOOP = 56, tau = Math.PI * 2;

  window.recordStage({
    length: LOOP,
    spin: t => -tau * t / LOOP,
    vinyl: { base: "#10141a", line: "#1c232b", gap: "#090c10", ink: "#41505c", bright: "#6d8494", paper: "#202b33" },
    // A meadow that goes through the year. mine: 0 light, 1-4 spring, summer, autumn, winter.
    surface: `
      float soft = noise(q * 7.) * .6 + noise(q * 26.) * .4, fine = noise(q * 90.);
      vec3 grass = vec3(.13, .23, .12) * mine[1] + vec3(.08, .25, .1) * mine[2] + vec3(.27, .16, .07) * mine[3] + vec3(.24, .27, .34) * mine[4];
      grass *= .6 + .5 * soft + .35 * fine;
      vec2 g = q * 38.; float dot1 = smoothstep(.34, .22, length(fract(g) - .5 - .25 * (vec2(hash(floor(g)), hash(floor(g) + 9.)) - .5))) * step(.86, hash(floor(g) + 3.));
      grass = mix(grass, vec3(.9, .5, .62) * mine[1] + vec3(.85, .85, .5) * mine[2] + vec3(.85, .4, .1) * mine[3] + vec3(.6, .65, .75) * mine[4], dot1 * .8);
      seen = mix(seen, grass * mix(.55, 1., lit) * mine[0] + lamps(vPos, vec3(0., 1., 0.)) * grass * 1.4 + seen * .1, smoothstep(.215, .235, d));`,
    build(kit) {
      const { node, person, tree, between, random, mix, ease, span, polar, tint, LIGHT, SOFT } = kit;
      // ---- The pager, propped up at the back.
      const TIP = 0.42, pager = node(null, true).set({ at: [0, 0.17, 0.21], tip: TIP }), BODY = [0.2, 0.3, 0.4], EDGE = [0.34, 0.46, 0.58], Y = 0.052;
      node(null, true).box([0, 0.1, -0.04], [0.6, 0.2, 0.07], [0.12, 0.15, 0.19]);
      pager.box([0, 0, 0], [0.9, 0.1, 0.6], BODY).box([0, -0.012, 0], [0.925, 0.03, 0.625], EDGE).box([0, 0.075, -0.268], [0.84, 0.05, 0.064], EDGE);
      for (const x of [-0.45, 0.45]) pager.tube([[x, 0, -0.3], [x, 0, 0.3]], 0.05, BODY, 0, 14);
      pager.box([0, Y, -0.055], [0.79, 0.008, 0.335], [0.07, 0.09, 0.11]);
      for (const [x, w] of [[-0.31, 0.1], [-0.17, 0.1], [0.17, 0.1], [0.31, 0.1]]) pager.box([x, Y + 0.004, 0.21], [w, 0.022, 0.05], [0.55, 0.62, 0.68], SOFT);
      pager.tube([[0, Y, 0.21], [0, Y + 0.018, 0.21], [0, Y + 0.019, 0.21]], [0.036, 0.032, 0.001], [0.9, 0.42, 0.36], SOFT, 20);
      const beep = node(pager).ball([0.4, Y + 0.004, 0.155], 0.012, [1, 0.25, 0.2], LIGHT, 1, 9);
      // A chain on its corner.
      for (let i = 0; i < 7; i++) { const a = i * 0.32; node(null, true).set({ at: [-0.49 - 0.022 * i, 0.012, 0.45 - 0.02 * i - 0.05 * Math.sin(a)], turn: 0.7 + a, tip: i % 2 ? 0.5 : 1.3 }).tube(Array.from({ length: 11 }, (_, k) => [Math.cos(k / 10 * tau) * 0.013, Math.sin(k / 10 * tau) * 0.02, 0]), 0.0034, [0.75, 0.78, 0.82], 0, 6); }
      // The screen is a grid of small lights.
      const W = 27, H = 11, CELL = 0.0282, cells = [];
      for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
        const x = (i - (W - 1) / 2), z = (j - (H - 1) / 2), u = x / 5.4, v = -(z + 0.6) / 4.6, w = u * u + v * v * 1.05 - 0.62, heart = w * w * w - u * u * v * v * v * 1.5 < 0;
        cells.push({ n: node(pager).box([0, 0, 0], [CELL * 0.8, 0.003, CELL * 0.8], [0.74, 1, 0.5], LIGHT).set({ at: [x * CELL, Y + 0.0055, z * CELL - 0.055] }), x, z, heart, own: random() });
      }
      // The crack runs down between them.
      const CRACK = [[0.004, -0.222], [-0.012, -0.16], [0.016, -0.115], [-0.01, -0.06], [0.02, -0.02], [0.0, 0.04], [0.018, 0.112]];
      const break_ = (points, r) => pager.tube(points.map(([x, z]) => [x, Y + 0.0085, z]), r, [0.02, 0.03, 0.03], 0, 5).tube(points.map(([x, z]) => [x + 0.0045, Y + 0.0095, z]), r * 0.42, [0.85, 0.97, 1], LIGHT, 5);
      break_(CRACK, 0.0052);
      for (const [k, points] of [[1, [[-0.09, -0.135], [-0.17, -0.16], [-0.26, -0.15]]], [2, [[0.1, -0.13], [0.2, -0.09], [0.3, -0.11]]], [3, [[-0.08, -0.035], [-0.14, 0.02], [-0.25, 0.04]]], [4, [[0.1, 0.02], [0.16, 0.075], [0.29, 0.09]]], [5, [[-0.06, 0.07], [-0.09, 0.112]]]]) break_([CRACK[k], ...points], 0.0032);

      // ---- The year.
      const LEAF = [[[1, 0.68, 0.78], [1, 0.82, 0.88]], [[0.3, 0.68, 0.28], [0.45, 0.78, 0.32]], [[0.95, 0.45, 0.12], [0.9, 0.65, 0.2]]];
      const spots = [0.3, 1.5, 2.75, 3.9, 5.2].map(a => polar(a, 0.84)), groves = LEAF.map(leaves => spots.map(at => tree({ at, tall: 0.23, wide: 0.13, count: 110, size: 0.013, bark: [0.3, 0.2, 0.16], leaves })));
      const falling = Array.from({ length: 200 }, (_, i) => { const k = i % 4; return { k, n: node(null, true).leaf([0, 0, 0], [0, 0.6, 0.8], k === 3 ? 0.0085 : k === 1 ? 0.006 : 0.011, k === 3 ? [0.92, 0.95, 1] : k === 1 ? [0.85, 1, 0.45] : LEAF[k][i % 8 < 4 ? 0 : 1], k === 0 || k === 2 ? SOFT : LIGHT), a: random() * tau, r: Math.sqrt(random()) * 0.94, p: random(), v: between(0.7, 1.3), w: random() * tau }; });

      const he = person({ still: true, coat: [0.3, 0.52, 0.85], hair: [0.11, 0.08, 0.08], legs: [0.24, 0.24, 0.34] });
      const she = person({ still: true, coat: [1, 0.76, 0.34], hair: [0.32, 0.17, 0.1], long: true, skirt: true, legs: [0.95, 0.76, 0.62] });
      const flower = node(he.foreL).tube([[0, 0, 0], [0, -0.052, 0.006]], 0.0016, [0.35, 0.65, 0.3], SOFT, 5);
      for (let k = 0; k < 5; k++) flower.ball([Math.sin(k * 1.257) * 0.009, -0.057, 0.006 + Math.cos(k * 1.257) * 0.009], 0.0075, [1, 0.42, 0.52], SOFT, 0.25, 7); flower.ball([0, -0.061, 0.006], 0.0062, [1, 0.88, 0.4], SOFT, 0.25, 7);

      const TURN = [14, 26, 38];
      return (t, s, time) => {
        const on = ease(0, 1.4, t) * (1 - ease(54, 55.8, t)), [a, b, c] = TURN.map(x => ease(x - 1.2, x + 1.2, t)), back = ease(54.4, 55.9, t), year = [1 - a + back, a - b, b - c, c - back];
        const buzz = TURN.concat(2).reduce((sum, x) => sum + span(x - 0.5, x - 0.3, x + 0.7, x + 1, t), 0), shake = buzz * Math.sin(time * 46) * 0.0035;
        s.sky = [0, 1, 2].map(i => (1.3 * year[0] + [1.25, 1.35, 1.2][i] * year[1] + [1.35, 1.12, 0.95][i] * year[2] + [1, 1.1, 1.35][i] * year[3]) * mix(0.55, 1, on));
        s.sun = 0.75 * year[0] + year[1] + 0.6 * year[2] + 0.15 * year[3]; s.cold = 0.75 * year[3] * on; s.lamp = 1 - 0.4 * s.cold; s.bloom = 1 - 0.75 * year[3]; s.mirror = 0.05; s.groove = 0.15; s.mine = [mix(0.5, 1, on), ...year];
        pager.at = [shake, 0.17, 0.21]; beep.glow = 0.12 + 1.3 * buzz * (0.5 + 0.5 * Math.sin(time * 12));
        groves.forEach((grove, k) => grove.forEach(({ root, crown }) => { const w = k === 2 ? year[2] + year[3] : year[k]; root.show = w; crown.show = k === 2 ? year[2] : w; }));

        // ---- Four small scenes: a joke, a flower, a bad day, a cold evening.
        const S = 1.7, seat = 0.17 + 0.1 * Math.cos(TIP) + 0.268 * Math.sin(TIP), y = seat - 0.05 * S + 0.006, z = 0.21 + 0.1 * Math.sin(TIP) - 0.268 * Math.cos(TIP) + 0.012;
        const gap = 0.162 - 0.028 * a - 0.024 * b - 0.034 * c, joke = span(4, 4.7, 6.4, 7, t), five = span(8, 8.7, 9.3, 10, t), clap = span(8.6, 8.8, 8.95, 9.2, t);
        const offer = span(10.6, 11.4, 12.2, 12.7, t) + span(17, 18.2, 20.4, 20.9, t) + span(30.2, 31, 31.8, 32.3, t) * 0.6, sheSees = span(12.4, 12.9, 13.6, 14.2, t) + span(20.6, 21.1, 23, 23.8, t), shy = span(12.6, 13, 13.8, 14.4, t) + span(20.9, 21.4, 23, 23.8, t);
        const sad = span(27.4, 28.6, 34.6, 35.8, t), pat = span(32.6, 33.4, 35.4, 36.2, t), rest = ease(42.6, 44.6, t) * (1 - ease(53.6, 55, t)), sees = ease(45, 46, t) * (1 - ease(53, 54.4, t)), swing = time * 1.7;
        const laugh = Math.max(joke, 0.7 * span(21.4, 22, 23.4, 24, t)), bounce = 0.05 * Math.sin(time * 9) * laugh;
        he.pose({ at: [-gap + shake, y, z], size: S, sit: 1, show: on, face: 0.12 + 0.25 * joke, look: 0.75 * (joke + offer + sad * 0.8 + 0.55 * sees) - 0.7 * shy - 0.1, nod: 0.05 + 0.2 * offer - 0.25 * shy + 0.12 * sees, lean: 0.06, tilt: 0.02 * Math.sin(swing) - 0.06 * pat,
          left: 0.35 + 1.05 * offer - 0.95 * shy + 0.9 * joke * (0.7 + 0.3 * Math.sin(time * 7)), leftBend: 0.35 + 0.25 * offer + 0.6 * shy, leftOut: 0.15 - 0.05 * offer, right: 0.35 + 2 * five + 0.55 * pat, rightBend: 0.35 - 0.2 * five, rightOut: 0.12 + 0.35 * five * (0.4 + clap) + 1.15 * pat });
        she.pose({ at: [gap + shake, y, z], size: S * 0.96, sit: 1, show: on, face: -0.12 - 0.25 * joke, look: -0.75 * (joke + sheSees) + 0.45 * (span(10.4, 11, 12.2, 12.6, t) + span(16.6, 17.4, 20.3, 20.8, t)) + 0.1 * Math.sin(time * 0.7), nod: 0.05 + 0.5 * sad + bounce + 0.1 * rest, lean: 0.06 + 0.12 * sad + bounce, tilt: 0.3 * rest - 0.02 * Math.sin(swing),
          right: 0.35 + 0.2 * sad, rightBend: 0.35 + 0.5 * sad + 0.5 * laugh, left: 0.35 + 2 * five + 0.2 * sad, leftBend: 0.35 - 0.2 * five + 0.5 * sad, leftOut: 0.12 + 0.35 * five * (0.4 + clap) });
        flower.show = ease(10, 10.8, t) * (1 - ease(52.6, 54, t)); flower.lit = 0.2;

        // ---- What he does not say.
        const fill = Math.min(1, 0.16 + 0.55 * offer + 0.3 * pat + 0.12 * b + 0.72 * rest) * ease(3, 5, t), chance = ease(46.4, 51, t) * (1 - ease(53, 54.6, t)), beat = 1 + 0.16 * Math.pow(Math.max(0, Math.sin(time * 3.4)), 4) * fill;
        cells.forEach(({ n, x, z: row, heart, own }) => {
          const up = (4.6 - row) / 9.6, mineToo = heart && x < 0.5, hers = heart && x >= 0.5, wave = 0.05 + 0.03 * Math.sin(time * 1.4 + x * 0.5 + row * 0.7) + 0.35 * buzz * (own > 0.6 ? 1 : 0);
          n.glow = on * (wave + (mineToo ? 0.9 * beat * ease(up - 0.08, up + 0.04, fill * 1.08) + 0.06 : 0) + (hers ? 0.07 + 0.42 * beat * ease(own, own + 0.25, chance * 0.75) : 0)) + 0.02;
        });
        s.lamps = [{ at: [-0.09, 0.27, 0.25], still: true, color: [0.5, 0.75, 0.32].map(x => x * on * fill), reach: 0.17 }, { at: [0.1, 0.27, 0.25], still: true, color: [0.5, 0.75, 0.32].map(x => x * on * chance), reach: 0.17 }, { at: [0, 0.62, 0.35], still: true, color: mix([1, 0.9, 0.75], [1.05, 0.8, 0.6], year[3]).map(x => x * on * (0.5 + 0.35 * year[3])), reach: 0.34 }];
        falling.forEach(({ n, k, a: q, r, p, v, w }) => { const rise = k === 1, x = (time * (rise ? 0.05 : 0.08) * v + p) % 1; n.set({ at: [Math.sin(q) * r + 0.05 * Math.sin(time * v + w), rise ? 0.05 + 0.4 * x : 0.9 * (1 - x), Math.cos(q) * r + 0.04 * Math.cos(time * v + w)], turn: time * v + w, tip: k === 3 ? 0 : time * v * 1.7, show: on * year[k] * ease(0, 0.08, x) * (1 - ease(0.94, 1, x)), glow: 0.9 }); });
      };
    }
  });
})();
