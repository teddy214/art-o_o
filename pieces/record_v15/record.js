// record_v15: a parting without anger, by two people who find that they cannot love the parting
// itself. One stays on the pier and one sails. A thread of light joins them, longer and longer,
// until they open their hands at dawn, and what it was made of stays with both of them.
(function () {
  "use strict";

  const LOOP = 58, tau = Math.PI * 2;

  window.recordStage({
    length: LOOP,
    spin: t => -tau * 2 * t / LOOP,
    vinyl: { base: "#081216", line: "#12242a", gap: "#04090b", ink: "#2f5157", bright: "#4c7a80", paper: "#dfe6e2" },
    // A compass.
    label(ink, m) {
      ink.fillStyle = "#8fb0b3"; ink.beginPath(); ink.arc(0, 0, m * 0.9, 0, 7); ink.fill();
      ink.fillStyle = "#eef3ee"; ink.beginPath(); ink.arc(0, 0, m * 0.84, 0, 7); ink.fill();
      for (let k = 0; k < 16; k++) { const a = k / 16 * tau, r = k % 4 ? (k % 2 ? 0.35 : 0.52) : 0.78, w = 0.2; for (const s of [-1, 1]) { ink.fillStyle = s > 0 ? "#1d4650" : "#c65a4a"; ink.beginPath(); ink.moveTo(0, 0); ink.lineTo(Math.cos(a) * r * m, Math.sin(a) * r * m); ink.lineTo(Math.cos(a + s * w) * m * 0.16, Math.sin(a + s * w) * m * 0.16); ink.fill(); } }
    },
    // The sea before and at dawn. mine: 0 dawn, 1 light, 2-3 where the ship is, 4 its wake.
    surface: `
      vec2 e = vPos.xz;
      float swell = noise(e * vec2(8., 24.) + vec2(uTime * .2, uTime * .5)) * .6 + noise(e * vec2(19., 55.) - vec2(uTime * .25, -uTime * .8)) * .4;
      vec3 deep = mix(vec3(.02, .085, .11), vec3(.16, .13, .2), mine[0]), top = mix(vec3(.1, .34, .38), vec3(1., .66, .62), mine[0]);
      seen = seen * .3 + (deep * (.8 + .5 * groove) + top * swell * swell * mix(.5, .8, mine[0])) * mine[1];
      float path = exp(-e.x * e.x * mix(30., 9., smoothstep(-.9, .9, e.y))) * smoothstep(.45, .8, swell); seen += vec3(1., .75, .55) * path * mine[0] * .8;
      vec2 s = e - vec2(mine[2], mine[3]); float far = length(s);
      seen += vec3(.6, .8, .8) * mine[4] * exp(-far * 9.) * smoothstep(.45, .7, noise(e * 42. + uTime)) * .6;`,
    build(kit) {
      const { node, person, between, random, mix, ease, span, polar, tint, LIGHT, SOFT } = kit;
      // ---- The pier, from the left edge to the middle.
      const H = 0.075, pier = node(null, true), oak = [0.5, 0.42, 0.36];
      for (let i = 0; i < 27; i++) pier.box([-0.76 + i * 0.0305, H - 0.005 + 0.0015 * Math.sin(i * 5), 0.6], [0.0275, 0.009, 0.17], tint(oak, between(0.8, 1.15)));
      for (const z of [0.53, 0.67]) { pier.box([-0.37, H - 0.015, z], [0.82, 0.012, 0.012], tint(oak, 0.6)); for (let i = 0; i < 6; i++) pier.tube([[-0.74 + i * 0.155, 0, z], [-0.74 + i * 0.155, H + (i % 2 ? 0 : 0.03), z]], 0.01, tint(oak, 0.7), 0, 8); }
      for (const x of [-0.52, -0.02]) pier.tube([[x, H, 0.665], [x, H + 0.24, 0.665], [x + 0.03, H + 0.255, 0.665]], 0.0045, [0.25, 0.3, 0.32], 0, 6);
      const lamps = [-0.52, -0.02].map(x => node(pier).ball([x + 0.034, H + 0.243, 0.665], 0.014, [1, 0.82, 0.52], LIGHT, 1.1, 8));
      pier.box([-0.33, H + 0.02, 0.63], [0.07, 0.04, 0.05], [0.55, 0.3, 0.2]).box([-0.33, H + 0.042, 0.63], [0.072, 0.005, 0.052], [0.7, 0.42, 0.28]).box([-0.4, H + 0.014, 0.62], [0.045, 0.028, 0.045], [0.35, 0.42, 0.45]);
      // ---- The ship, pointing along +z.
      const ship = node(null, true), hull = [0.9, 0.93, 0.95], ribs = Array.from({ length: 17 }, (_, i) => { const z = i / 16 * 2 - 1, w = 0.066 * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, z), 2.2)), 0.7) * (z < 0 ? 1 - 0.25 * z * z : 1); return [z * 0.22, w, 0.078 + 0.03 * z * z * (z > 0 ? 1.3 : 0.8), 0]; });
      for (let i = 1; i < 17; i++) for (const s of [-1, 1]) {
        const [z0, w0, t0] = ribs[i - 1], [z1, w1, t1] = ribs[i], row = (y0, y1, k0, k1, c) => ship.quad([[s * w0 * k0, t0 * y0, z0], [s * w1 * k0, t1 * y0, z1], [s * w1 * k1, t1 * y1, z1], [s * w0 * k1, t0 * y1, z0]], c, SOFT);
        row(1, 0.72, 1, 0.98, [0.16, 0.36, 0.42]); row(0.72, 0.3, 0.98, 0.84, hull); row(0.3, 0, 0.84, 0.6, [0.65, 0.3, 0.26]);
        ship.quad([[0, t0 * 0.82, z0], [0, t1 * 0.82, z1], [s * w1, t1 * 0.82, z1], [s * w0, t0 * 0.82, z0]], tint([0.62, 0.45, 0.32], i % 2 ? 1 : 0.88));
        ship.tube([[s * w0, t0 + 0.016, z0], [s * w1, t1 + 0.016, z1]], 0.0022, hull, 0, 5).tube([[s * w1, t1, z1], [s * w1, t1 + 0.016, z1]], 0.0016, hull, 0, 4);
      }
      ship.box([0, 0.09, -0.15], [0.07, 0.05, 0.07], [0.85, 0.82, 0.76]).box([0, 0.118, -0.15], [0.08, 0.006, 0.08], [0.16, 0.36, 0.42]);
      const glow = node(ship);
      for (const x of [-0.018, 0.018]) glow.box([x, 0.094, -0.1142], [0.018, 0.02, 0.001], [1, 0.78, 0.42], LIGHT);
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const r = ribs[4 + i * 2]; glow.ball([s * r[1] * 0.93, 0.04, r[0]], 0.006, [1, 0.8, 0.45], LIGHT, 1, 6); }
      glow.ball([0, 0.155, -0.2], 0.012, [1, 0.8, 0.45], LIGHT, 1.2, 8); ship.tube([[0, 0.09, -0.2], [0, 0.146, -0.2]], 0.003, [0.3, 0.25, 0.2], 0, 5);
      const cloth = [];
      for (const [z, tall, wide] of [[-0.05, 0.46, 0.15], [0.075, 0.5, 0.16]]) {
        ship.tube([[0, 0.06, z], [0, tall, z]], [0.006, 0.003], [0.48, 0.34, 0.24], 0, 7);
        for (const [y0, y1, k] of [[0.17, 0.31, 1], [0.325, tall - 0.03, 0.72]]) {
          ship.tube([[-wide * k, y0, z + 0.004], [wide * k, y0, z + 0.004]], 0.0025, [0.48, 0.34, 0.24], 0, 5).tube([[-wide * k * 0.8, y1, z + 0.004], [wide * k * 0.8, y1, z + 0.004]], 0.0025, [0.48, 0.34, 0.24], 0, 5);
          const at = (u, v) => [(u - 0.5) * 2 * wide * k * mix(1, 0.8, v), mix(y0, y1, v), z + 0.006 + 0.036 * Math.sin(v * Math.PI) * Math.sin(u * Math.PI)], n = node(ship);
          for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) n.quad([at(i / 6, j / 5), at((i + 1) / 6, j / 5), at((i + 1) / 6, (j + 1) / 5), at(i / 6, (j + 1) / 5)], tint([1, 0.97, 0.9], i % 2 ? 1 : 0.94), SOFT);
          cloth.push(n);
        }
      }
      node(ship).quad([[0, 0.5, 0.075], [0, 0.52, 0.075], [0, 0.515, 0.035], [0, 0.5, 0.04]], [0.95, 0.42, 0.35], SOFT, 0.35);
      const stays = person({ coat: [0.95, 0.6, 0.5], hair: [0.2, 0.1, 0.07], long: true, skirt: true, legs: [0.9, 0.72, 0.6], still: true });
      const sails = person({ coat: [0.2, 0.44, 0.62], hair: [0.08, 0.07, 0.08], still: true });
      sails.body.box([0, 0.148, -0.034], [0.042, 0.056, 0.022], [0.55, 0.42, 0.25], SOFT);
      const PIECES = 70, thread = Array.from({ length: PIECES }, () => node(null, true).box([0, 0, 0], [0.0062, 0.0062, 1], [1, 0.84, 0.55], LIGHT)), beads = Array.from({ length: PIECES }, () => ({ n: node(null, true).ball([0, 0, 0], 0.0095, [1, 0.84, 0.55], LIGHT, 1, 5), w: random() * tau, v: random() }));
      const gulls = Array.from({ length: 6 }, (_, i) => { const n = node(null, true), wings = [-1, 1].map(s => node(n).quad([[0, 0, 0.008], [0, 0, -0.008], [s * 0.032, 0, -0.012], [s * 0.034, 0, -0.004]], [0.95, 0.97, 1], SOFT)); n.ball([0, 0, 0], 0.006, [0.95, 0.97, 1], SOFT, 0.8, 5); return { n, wings, w: i * 1.05 }; });
      const sun = node(null, true).ball([0, 0, 0], 0.15, [1, 0.76, 0.62], LIGHT, 1, 22);
      const stars = Array.from({ length: 44 }, () => ({ n: node(null, true).leaf([0, 0, 0], [0, 0.4, 0.9], between(0.005, 0.01), [0.8, 0.95, 1], LIGHT).set({ at: [between(-0.95, 0.95), between(0.42, 1), between(-0.95, -0.6)] }), w: random() * tau }));

      return (t, s, time) => {
        const on = ease(0, 1.5, t) * (1 - ease(56, 57.8, t)), dawn = ease(33, 44, t) * (1 - ease(55.5, 57.9, t)), OPEN = 37.5;
        s.sky = mix([1.35, 1.6, 1.7], [1.85, 1.6, 1.6], dawn).map(x => x * mix(0.55, 1, on)); s.sun = mix(0.3, 0.7, dawn); s.cold = 0.75 * on * (1 - dawn); s.lamp = 1 - 0.5 * s.cold; s.bloom = 1 - 0.85 * on * (1 - dawn); s.wind = 1.2;
        // The ship lies at the pier, then goes round the record to the far side.
        const go = Math.max(0, Math.min(1, (t - 12.5) / 34)), way = go * go * (1.9 - 0.9 * go), angle = mix(-0.02, 2.95, way), r = mix(0.4, 0.66, ease(0, 0.5, way)), at = polar(angle, r), back = ease(54.2, 56.4, t), size = mix(0.98, 0.72, way);
        const float = 0.004 * Math.sin(time * 1.2), turn = angle + tau / 4 - 0.25 * ease(0, 0.4, way) * (1 - way);
        ship.set({ at: [at[0], float - 0.004, at[2]], turn, size, roll: 0.035 * Math.sin(time * 0.9), tip: 0.02 * Math.sin(time * 0.7), show: on * (1 - back) });
        cloth.forEach((n, i) => { n.set({ size: [1, 1, mix(0.15, 1.1, ease(9 + i, 13 + i, t)) + 0.08 * Math.sin(time * 1.5 + i)], lit: 0.12 + 0.2 * dawn }); n.at = [0, 0, (i < 2 ? -0.05 : 0.075) * (1 - n.size[2])]; });
        glow.glow = 0.4 + 0.7 * on;
        const aboard = (x, y, z) => { const c = Math.cos(turn), q = Math.sin(turn); return [at[0] + (c * x + q * z) * size, float - 0.004 + y * size, at[2] + (c * z - q * x) * size]; };
        s.mine = [dawn, mix(0.45, 1, on), at[0], at[2], ease(12.5, 15, t) * (1 - ease(44, 47, t))];
        lamps.forEach(n => { n.glow = mix(0.35, 1.1, on) * (1 - 0.4 * dawn); });
        s.lamps = [{ at: [0.02, H + 0.22, 0.62], still: true, color: [1.5, 1.05, 0.6].map(x => x * on), reach: 0.24 }, { at: [-0.48, H + 0.22, 0.62], still: true, color: [1.1, 0.75, 0.42].map(x => x * on), reach: 0.2 }, { at: aboard(0, 0.17, 0.0), still: true, color: [1.1, 0.8, 0.5].map(x => x * on * (1 - back)), reach: 0.15 }, { at: [0, 0.35, -0.7], still: true, color: [1.8, 1.1, 0.85].map(x => x * dawn), reach: 0.42 }];
        sun.set({ at: [0, mix(-0.2, 0.05, dawn), -0.8], show: dawn > 0.02 ? 1 : 0, glow: 1.05 });
        stars.forEach(({ n, w }) => { n.show = on * (1 - dawn); n.glow = 0.7 + 0.35 * Math.sin(time * 1.8 + w); });

        // ---- The two. Holding hands first; one goes aboard over the side.
        const S = 1.28, board = ease(7.4, 10.4, t), wave = span(14, 15.2, 21, 22.6, t), deck = aboard(0.012, 0.066, -0.075), b = mix([-0.03, H, 0.57], deck, board);
        const facing = Math.atan2(at[0] + 0.17, at[2] - 0.57), hold = 1 - ease(7, 8, t), open = ease(OPEN - 0.8, OPEN + 1, t), leave = ease(46, 54, t);
        const ax = mix(-0.16, -0.62, leave), A = [ax, H, 0.57];
        const alone = t > 45.5;
        stays.pose({ at: A, size: S, show: on * (1 - ease(53.6, 55, t)), face: mix(mix(tau / 4, facing, ease(8, 12, t)), facing + (tau * 0.75 - facing), ease(45.4, 46.8, t)), lit: 0.08,
          right: mix(0.55, 1.15, ease(9, 13, t)) * (1 - 0.35 * open) * (1 - 0.6 * ease(44, 46, t)), rightBend: mix(0.25, 0.1, ease(9, 13, t)), left: 0.55 * hold, leftBend: 0.25, walk: (0.46 * leave) / (0.2 * S) * tau, stride: alone ? span(46, 47, 53, 54, t) : 0,
          nod: 0.14 + 0.2 * span(2, 3.5, 5.5, 7, t) - 0.12 * span(39, 41, 44, 45.5, t), look: 0.1 * Math.sin(time * 0.5) - 0.6 * span(48.4, 49.2, 50.4, 51.4, t) });
        sails.pose({ at: [b[0], b[1] + 0.045 * Math.sin(board * Math.PI), b[2]], size: S * mix(1, size, board), show: on * (1 - back), face: mix(-tau / 4, Math.atan2(A[0] - b[0], A[2] - b[2]), ease(8.6, 11, t)), walk: board * 14, stride: Math.sin(board * Math.PI) * 0.8, lit: 0.08,
          left: mix(0.55, 1.15, ease(9, 13, t)) * (1 - 0.35 * open) * (1 - 0.5 * ease(44, 46, t)), leftBend: mix(0.25, 0.1, ease(9, 13, t)), right: 0.55 * hold + 2.65 * wave, rightOut: 0.12 + 0.3 * Math.sin(time * 5) * wave, nod: 0.12 + 0.18 * span(2.6, 4, 5.5, 7, t) - 0.1 * span(39, 41, 44, 46, t), look: 0.1 * Math.sin(time * 0.5 + 1) });

        // The thread runs from hand to hand. Once it is let go, its pieces come loose and drift,
        // half of them back to the pier and half after the ship.
        const hand = (p, face, k) => [p[0] + Math.sin(face) * 0.05 * k, p[1] + 0.17 * k, p[2] + Math.cos(face) * 0.05 * k];
        const from = hand(A, facing, S), to = hand(b, Math.atan2(A[0] - b[0], A[2] - b[2]), S * size), long = Math.hypot(from[0] - to[0], from[2] - to[2]);
        const curve = x => { const p = mix(from, to, x), bow = Math.sin(x * Math.PI); return [p[0] + bow * 0.24 * way * Math.sin(way * 2.4), Math.max(0.03, p[1] - bow * 0.09 * Math.min(1, long * 1.4) + 0.012 * bow * Math.sin(x * 14 - time * 2.4)), p[2] + bow * 0.24 * way * (1 - way)]; };
        const tied = ease(3, 6.5, t), loose = Math.max(0, t - OPEN);
        thread.forEach((n, i) => {
          const p = curve(i / PIECES), q = curve((i + 1) / PIECES), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 0.001;
          n.set({ at: mix(p, q, 0.5), turn: Math.atan2(d[0], d[2]), tip: -Math.asin(d[1] / l), size: [1, 1, l * 1.05], show: tied * on * (1 - ease(OPEN, OPEN + 1.6, t)), glow: 1.1 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(i * 0.35 - time * 3), 3) });
        });
        beads.forEach(({ n, w, v }, i) => {
          const x = (i + 0.5) / PIECES, p = curve(x), k = ease(0.4 + v * 2, 9 + v * 3, loose), mine_ = i % 2 ? from : aboard(0, 0.17, 0), q = time * (0.5 + v * 0.5) + w, orbit = [mine_[0] + Math.sin(q) * 0.1, mine_[1] + 0.02 + 0.07 * Math.sin(w * 3 + time * 0.6), mine_[2] + Math.cos(q) * 0.09];
          const y = mix(p, orbit, k); y[1] += 0.2 * Math.sin(k * Math.PI) * (0.5 + v) + 0.02 * Math.sin(time * 1.3 + w) * Math.min(1, loose);
          n.set({ at: y, show: t > OPEN - 0.2 ? ease(OPEN - 0.2, OPEN + 1, t) * (1 - ease(53.4 + v, 55 + v, t)) * (0.55 + 0.45 * v) : 0, glow: 1.1 + 0.3 * Math.sin(time * 3 + w), size: 0.8 + 0.5 * v });
        });
        gulls.forEach(({ n, wings, w }, i) => { const q = -time * 0.42 + w * 1.3, c = mix([0.1, 0.4, 0.15], aboard(0, 0.5, 0), ease(12, 20, t)); n.set({ at: [c[0] + Math.sin(q) * (0.2 + 0.02 * i), c[1] + 0.05 * Math.sin(q * 2 + w) + 0.015 * i, c[2] + Math.cos(q) * 0.19], turn: q - tau / 4, roll: 0.35, show: on * (1 - back) * 0.95, lit: 0.25 }); wings.forEach((g, j) => { g.roll = (j ? 1 : -1) * (0.25 + 0.5 * Math.sin(time * 7 + w)); }); });
      };
    }
  });
})();
