// record_v14: worn out and sleepless at twenty-eight, someone longs for an orange island where
// nobody is sad. The sea is the record. The island and its sun go under; a small boat is left on
// dark water. The island is not gone: it comes up again as a memory, and they dance there.
(function () {
  "use strict";

  const LOOP = 56, tau = Math.PI * 2;

  window.recordStage({
    length: LOOP,
    spin: t => -tau * 2 * t / LOOP,
    vinyl: { base: "#0a0d18", line: "#141b2c", gap: "#05070d", ink: "#33405c", bright: "#52648a", paper: "#f08a24" },
    // A slice of orange.
    label(ink, m) {
      ink.fillStyle = "#ffe2a8"; ink.beginPath(); ink.arc(0, 0, m * 0.88, 0, 7); ink.fill();
      for (let k = 0; k < 9; k++) {
        const a = k / 9 * tau; ink.fillStyle = k % 2 ? "#ff9a2e" : "#ffa640"; ink.beginPath(); ink.moveTo(Math.cos(a + 0.35) * m * 0.1, Math.sin(a + 0.35) * m * 0.1);
        for (let i = 0; i <= 8; i++) { const b = a + 0.04 + i / 8 * 0.61; ink.lineTo(Math.cos(b) * m * 0.8, Math.sin(b) * m * 0.8); }
        ink.fill();
      }
    },
    // mine: 0 orange evening, 1 where the water meets the island, 2 the island seen through the
    // water, 3 the sun's height, 4 night light.
    surface: `
      vec2 e = vPos.xz;
      float swell = noise(e * vec2(9., 26.) + vec2(uTime * .25, uTime * .7)) * .6 + noise(e * vec2(21., 60.) - vec2(uTime * .3, -uTime * 1.1)) * .4;
      vec3 deep = mix(vec3(.02, .05, .13), vec3(.2, .06, .05), mine[0]), top = mix(vec3(.12, .24, .5), vec3(1., .42, .12), mine[0]);
      seen = seen * .35 + (deep * (.8 + groove * .5) + top * swell * swell * mix(.55, .75, mine[0])) * mine[4];
      // The path of light that the sun lays on the water.
      float path = exp(-e.x * e.x * mix(70., 22., smoothstep(-.8, .9, e.y))) * smoothstep(-.8, -.6, e.y);
      seen += vec3(1., .55, .18) * path * smoothstep(.42, .75, swell) * 1.5 * mine[3];
      // Foam, twice, breathing with the waves.
      float edge = d + .012 * sin(atan(e.y, e.x) * 9. + uTime * .6) + .01 * noise(e * 30.), beat = .012 * sin(uTime * 1.3);
      if (mine[1] > .01) seen += mix(vec3(.6, .7, .8), vec3(1., .8, .6), mine[0]) * (exp(-pow((edge - mine[1] - .018 - beat) * 90., 2.)) * .8 + exp(-pow((edge - mine[1] - .06 - beat * 1.8) * 70., 2.)) * .3);
      float below = exp(-pow(length(e - vec2(0., .0)) * 2.6, 2.));
      seen += vec3(1., .42, .08) * below * mine[2] * (.35 + .75 * swell);`,
    build(kit) {
      const { node, person, tree, between, random, mix, ease, span, tint, LIGHT, SOFT } = kit;
      // ---- The island, whole, down to what is under water.
      const isle = node(null, true), sand = [1, 0.72, 0.42], grass = [0.62, 0.6, 0.2];
      const SHAPE = [[-0.02, 0.45], [0, 0.42], [0.03, 0.36], [0.06, 0.28], [0.085, 0.19], [0.098, 0.1], [0.1, 0.001]];
      isle.tube(SHAPE.slice(0, 4).map(([y]) => [0, y, 0]), SHAPE.slice(0, 4).map(([, r]) => r), sand, SOFT, 48);
      isle.tube(SHAPE.slice(2).map(([y]) => [0, y + 0.004, 0]), SHAPE.slice(2).map(([, r]) => r * 0.86), grass, SOFT, 40);
      const height = r => { for (let i = 1; i < SHAPE.length; i++) if (r >= SHAPE[i][1]) return mix(SHAPE[i][0], SHAPE[i - 1][0], (r - SHAPE[i][1]) / (SHAPE[i - 1][1] - SHAPE[i][1])); return 0.1; };
      const shore = y => { for (let i = 1; i < SHAPE.length; i++) if (y <= SHAPE[i][0]) return mix(SHAPE[i - 1][1], SHAPE[i][1], (y - SHAPE[i - 1][0]) / (SHAPE[i][0] - SHAPE[i - 1][0])); return 0; };
      for (let i = 0; i < 190; i++) { const a = random() * tau, r = Math.sqrt(random()) * 0.27; isle.blade([Math.sin(a) * r, height(r), Math.cos(a) * r], between(0.02, 0.045), [between(-0.015, 0.015), between(-0.015, 0.015)], 0.0035, tint([0.75, 0.68, 0.24], between(0.7, 1.2)), SOFT, 0.5); }
      for (let i = 0; i < 12; i++) { const a = random() * tau, r = between(0.33, 0.42); isle.ball([Math.sin(a) * r, height(r) + 0.004, Math.cos(a) * r], between(0.01, 0.024), [0.55, 0.36, 0.3], SOFT, 0.7, 6); }
      const orange = tree({ parent: isle, at: [-0.02, 0.09, -0.09], tall: 0.46, wide: 0.2, count: 520, size: 0.019, bark: [0.4, 0.22, 0.13], leaves: [[0.3, 0.5, 0.16], [0.42, 0.56, 0.16], [0.24, 0.42, 0.17]] });
      for (let i = 0; i < 30; i++) { const tip = orange.tips[i % 6], a = random() * tau, b = between(-0.6, 1); orange.crown.ball([tip[0] + Math.sin(a) * 0.085, tip[1] - 0.02 + b * 0.05, tip[2] + Math.cos(a) * 0.085 + 0.02], 0.0195, [1, 0.5, 0.06], SOFT, 0.95, 7); }
      // A few flags on a line, from the tree to a pole.
      const rope = Array.from({ length: 11 }, (_, i) => { const x = i / 10; return [mix(0.05, 0.27, x), mix(0.42, 0.27, x) - 0.05 * Math.sin(x * Math.PI), mix(-0.05, 0.02, x)]; });
      isle.tube(rope, 0.0012, [0.9, 0.8, 0.7], 0, 4).tube([[0.27, 0.05, 0.02], [0.27, 0.28, 0.02]], 0.004, [0.5, 0.3, 0.2], 0, 6);
      rope.slice(1, 10).forEach((p, i) => isle.quad([p, [p[0] + 0.017, p[1] - 0.004, p[2]], [p[0] + 0.011, p[1] - 0.024, p[2]], [p[0] + 0.005, p[1] - 0.022, p[2]]], [[1, 0.35, 0.3], [1, 0.85, 0.4], [1, 0.95, 0.85]][i % 3], SOFT, 0.3));
      const sun = node(null, true).ball([0, 0, 0], 0.19, [1, 0.52, 0.12], LIGHT, 1, 26);
      const clouds = [0, 1, 2, 3].map(k => { const n = node(null, true); for (let i = 0; i < 6; i++) n.ball([(i - 2.5) * 0.045, 0.012 * Math.sin(i * 2), 0], 0.03 + 0.012 * Math.sin(i * 1.3 + k), [1, 0.62, 0.45], SOFT, 0.6, 7); return n; });
      // ---- A rowing boat, drawn as ribs from bow to stern, pointing along +z.
      const boat = node(null, true), wood = [0.62, 0.38, 0.22], ribs = Array.from({ length: 13 }, (_, i) => { const z = i / 12 * 2 - 1, w = 0.058 * Math.sqrt(Math.max(0, 1 - Math.abs(z) ** 2.6)), lift = 0.02 * z * z; return [z * 0.15, w, 0.05 + lift, 0.004 + lift * 0.6]; });
      for (let i = 1; i < 13; i++) for (const s of [-1, 1]) {
        const [z0, w0, t0, b0] = ribs[i - 1], [z1, w1, t1, b1] = ribs[i];
        boat.quad([[s * w0, t0, z0], [s * w1, t1, z1], [s * w1 * 0.62, b1, z1], [s * w0 * 0.62, b0, z0]], tint(wood, i % 2 ? 1 : 0.92), SOFT).quad([[0, b0, z0], [0, b1, z1], [s * w1 * 0.62, b1, z1], [s * w0 * 0.62, b0, z0]], tint(wood, 0.6), SOFT);
        boat.tube([[s * w0, t0, z0], [s * w1, t1, z1]], 0.0035, tint(wood, 1.4), 0, 5);
      }
      for (const z of [-0.07, 0.03]) boat.box([0, 0.036, z], [0.1, 0.006, 0.03], tint(wood, 1.2));
      const self = person({ coat: [0.98, 0.93, 0.86], hair: [0.16, 0.09, 0.07], long: true, skirt: true, legs: [0.95, 0.76, 0.62], still: true });
      const friend = person({ coat: [0.98, 0.42, 0.2], hair: [0.13, 0.08, 0.07], legs: [0.3, 0.24, 0.3], still: true });
      const sparks = Array.from({ length: 60 }, () => ({ n: node(null, true).leaf([0, 0, 0], [0, 0.6, 0.8], 0.0085, [1, 0.62, 0.22], LIGHT), a: random() * tau, r: between(0.05, 0.42), p: random(), v: between(0.6, 1.2) }));
      const stars = Array.from({ length: 40 }, () => ({ n: node(null, true).leaf([0, 0, 0], [0, 0.4, 0.9], between(0.005, 0.01), [0.8, 0.88, 1], LIGHT).set({ at: [between(-0.95, 0.95), between(0.45, 1), between(-0.95, -0.6)] }), w: random() * tau }));

      const DEEP = 0.66;
      return (t, s, time) => {
        const on = ease(0, 1.5, t) * (1 - ease(54, 55.8, t)), gone = ease(12, 20, t) * (1 - ease(33.5, 41, t)), warm = 1 - ease(13, 19, t) * (1 - ease(35, 41, t)), again = t > 28;
        const dream = ease(26, 32, t) * (1 - ease(36, 41, t)), blue = 1 - warm, y = -DEEP * gone * gone * (3 - 2 * gone);
        s.sky = mix([1.25, 1.35, 1.75], [2.1, 1.25, 0.95], warm).map(x => x * mix(0.55, 1, on)); s.sun = mix(0.25, 0.9, warm) * mix(0.4, 1, on); s.cold = blue * 0.95; s.lamp = 1 - 0.5 * blue; s.bloom = 1 - 0.95 * blue; s.wind = 0.9; s.mirror = 0.3;
        s.mine = [warm, y > -0.1 ? shore(-y) : 0, dream, warm * on, mix(0.45, 1, on)];
        isle.set({ at: [0, y + 0.004 * Math.sin(time * 1.1) * gone, 0], show: gone > 0.995 ? 0 : 1, lit: 0.05 });
        orange.crown.lit = isle.lit; orange.root.lit = isle.lit;
        const set_ = mix(0.05, -0.24, ease(11, 18.5, t) * (1 - ease(36, 42, t)));
        sun.set({ at: [0, set_ + 0.03, -0.76], glow: mix(0.5, 1.15, on), show: set_ < -0.22 ? 0 : 1 });
        clouds.forEach((n, k) => n.set({ at: [[-0.55, 0.36, -0.2, 0.62][k] + 0.03 * Math.sin(time * 0.13 + k), [0.33, 0.45, 0.55, 0.3][k], -0.84], size: [1, 1.2, 0.7, 0.8][k], show: 0.75 * warm * on, lit: 0.55 }));
        stars.forEach(({ n, w }) => { n.show = blue * on; n.glow = 0.7 + 0.35 * Math.sin(time * 2 + w); });
        s.lamps = [{ at: [0, 0.2, -0.5], still: true, color: [1.5, 0.7, 0.26].map(x => x * warm * on), reach: 0.45 }, { at: [0, 0.45, 0.9], still: true, color: mix([0.9, 1.05, 1.5], [1.5, 1, 0.7], warm).map(x => x * on), reach: 0.4 }];
        if (dream > 0) s.lamps.push({ at: [0, 0.03, 0.2], still: true, color: [1.5, 0.65, 0.15].map(x => x * dream), reach: 0.22 });

        // Two dances with the same steps: once then, once remembered.
        const first = span(1, 2.4, 10, 11.6, t), second = span(43.4, 44.6, 52.4, 54, t), dance = Math.max(first, second), S = 1.32, beat = time * 4.4, round = again ? Math.max(0, t - 43.4) * 0.9 : t * 0.9;
        const hop = Math.abs(Math.sin(beat)) * 0.02 * dance, R = 0.085, C = [0, 0.2], circle = k => { const a = round * dance + k * Math.PI + tau / 4, x = C[0] + Math.sin(a) * R, z = C[1] + Math.cos(a) * R * 0.75; return { x, z, a }; };
        const float = 0.004 + 0.008 * Math.sin(time * 0.9), out = ease(10.8, 13.6, t), home = ease(37, 41.6, t);
        // The boat waits by the shore, drifts off with her, and brings her back.
        const lost = ease(12.5, 20, t) * (1 - ease(33, 41, t)), bx = mix(0.34, 0.02, lost) + 0.05 * Math.sin(time * 0.31) * lost, bz = mix(0.45, 0.42, lost), turn_ = mix(0.9, 0.15 + 0.35 * Math.sin(time * 0.23), lost);
        boat.set({ at: [bx, float - 0.006, bz], turn: turn_, roll: 0.05 * Math.sin(time * 0.8), tip: 0.03 * Math.sin(time * 0.6), size: 1.25, show: 1 });
        const ground = (x, z) => height(Math.hypot(x, z)) + y;
        const a = circle(0), b = circle(1);
        const step = t < 25 ? ease(11, 12.8, t) : 1 - ease(41.4, 43.4, t), place = mix([a.x, ground(a.x, a.z), a.z], [bx, 0.047 * 1.25 - 0.06 * S + float, bz], step), arc = 0.05 * Math.sin(step * Math.PI);
        const tired = span(18, 20.5, 31, 34, t), look = span(28.5, 30, 33, 35, t);
        self.pose({ at: [place[0], place[1] + arc + hop, place[2]], size: S, show: on, sit: step, face: mix(mix(a.a + Math.PI, 0.1, 1 - dance), turn_ + 0.05, step), lit: 0.1,
          left: 1.35 * dance + 1.1 * dance * Math.sin(beat * 0.5) + 0.45 * step, right: 1.35 * dance - 1.1 * dance * Math.sin(beat * 0.5) + 0.45 * step, leftOut: 0.15 + 0.7 * dance, rightOut: 0.15 + 0.7 * dance, leftBend: 0.2 + 0.4 * step, rightBend: 0.2 + 0.4 * step,
          walk: beat, stride: 0.55 * dance + 0.5 * Math.sin(step * Math.PI), nod: 0.6 * tired - 0.2 * tired * look + 0.15 * step - 0.3 * span(35, 37, 41, 43, t), lean: 0.3 * tired + 0.1 * step, look: 0.3 * Math.sin(time * 0.4) * step * (1 - tired) });
        // The other goes under with the island, waving, and is there again when it comes back.
        const wave = Math.max(span(11.6, 12.4, 15.6, 16.4, t), span(38.4, 39.6, 42.4, 43.4, t));
        const still_ = [mix(0.06, b.x, dance), mix(0.27, b.z, dance)];
        friend.pose({ at: [still_[0], ground(still_[0], still_[1]) + hop, still_[1]], size: S * 1.05, show: on * (gone > 0.985 ? 0 : 1) * (1 - ease(15.2, 17.4, t) * (1 - ease(36, 38, t))), face: mix(0.35, b.a + Math.PI, dance), lit: 0.1 + (again ? 0.12 : 0),
          left: 1.35 * dance - 1.1 * dance * Math.sin(beat * 0.5), right: 1.35 * dance + 1.1 * dance * Math.sin(beat * 0.5) + 2.6 * wave, rightOut: 0.15 + 0.7 * dance + 0.3 * Math.sin(time * 6) * wave, leftOut: 0.15 + 0.7 * dance, walk: beat + 1.5, stride: 0.55 * dance });
        const rise = Math.max(dream, span(36, 41, 52, 54.6, t) * 0.9);
        sparks.forEach(({ n, a: q, r, p, v }) => { const x = (time * v * 0.09 + p) % 1; n.set({ at: [Math.sin(q + x) * r, x * (dream > 0.1 ? 0.4 : 0.62), 0.05 + Math.cos(q + x) * r], show: rise * Math.sin(x * Math.PI), turn: time * v, glow: 1.15 }); });
      };
    }
  });
})();
