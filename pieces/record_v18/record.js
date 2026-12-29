// record_v18: the first day of spring is still cold. A sprout, unsteady and afraid, comes up
// anyway and asks for a hand. The record is frozen; it cracks, the sprout is bent down by the
// wind, and two hands close around it until it can open, and the ice around them is gone.
(function () {
  "use strict";

  const LOOP = 54, tau = Math.PI * 2;

  window.recordStage({
    length: LOOP,
    spin: t => -tau * t / LOOP,
    vinyl: { base: "#0d1a22", line: "#16303c", gap: "#070f14", ink: "#38606c", bright: "#5f8f98", paper: "#cfe3e6" },
    label(ink, m) { ink.fillStyle = "#a9cbd2"; for (let k = 0; k < 12; k++) { ink.save(); ink.rotate(k / 12 * tau); ink.fillRect(-m * 0.012, -m * 0.95, m * 0.024, m * 0.7); ink.restore(); } },
    // Ice with cracks that run outwards, and earth under it. mine: 0 how far the cracks have run,
    // 1 how far the ice is gone, 2 light.
    surface: `
      vec2 c = q * 6.5, cell = floor(c), f = fract(c); float near = 9., next = 9.;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(x, y), o = vec2(hash(cell + g), hash(cell + g + 31.)) * .85; float far = length(g + o - f);
        if (far < near) { next = near; near = far; } else if (far < next) next = far;
      }
      float crack = 1. - smoothstep(.02, .075, next - near), ran = smoothstep(0., .12, mine[0] - d + .1 * noise(q * 8.));
      float frost = noise(q * 13.) * .5 + noise(q * 41.) * .5;
      vec3 ice = mix(vec3(.07, .14, .2), vec3(.3, .42, .5), frost * frost * 1.3) * (.8 + .3 * noise(q * 5.)) + vec3(.7, .85, .95) * step(.985, hash(floor(q * 150.))) * .4;
      ice = mix(ice, vec3(.02, .06, .09), crack * ran * .9) + vec3(.65, 1., .5) * crack * ran * exp(-d * 2.6) * .9;
      float soil = noise(q * 24.) * .6 + noise(q * 63.) * .4;
      vec3 earth = mix(vec3(.13, .085, .05), vec3(.23, .17, .09), soil), moss = mix(vec3(.1, .22, .07), vec3(.3, .46, .15), soil);
      float melt = mine[1] - d + .09 * (noise(q * 7.) - .5);
      vec3 ground = mix(ice, mix(earth, moss, smoothstep(.06, .4, melt)), smoothstep(0., .03, melt));
      ground += vec3(.6, .85, 1.) * exp(-pow((melt - .01) * 38., 2.)) * .5;
      seen = ground * mix(.55, 1., lit) * mine[2] + seen * .2;`,
    build(kit) {
      const { node, between, random, mix, ease, span, polar, tint, unit, LIGHT, GLASS, SOFT } = kit;
      // ---- Pieces of ice that the sprout pushes up.
      const shards = Array.from({ length: 11 }, (_, i) => {
        const a = i / 11 * tau + between(-0.15, 0.15), n = node(), w = between(0.04, 0.065), l = between(0.07, 0.11), c = tint([0.6, 0.74, 0.8], between(0.8, 1.1));
        const top = [[-w, 0.012, 0], [w, 0.012, 0], [w * 0.7, 0.012, l], [-w * 0.5, 0.012, l * 0.92]], low = top.map(p => [p[0], -0.004, p[2]]);
        n.quad(top, c, SOFT); top.forEach((p, k) => n.quad([p, top[(k + 1) % 4], low[(k + 1) % 4], low[k]], tint(c, 0.7), SOFT));
        return { n, a };
      });
      // ---- The sprout: six short pieces of stem, each standing on the one below.
      const green = [0.5, 0.85, 0.3], foot = node(), stem = [];
      for (let i = 0; i < 6; i++) { const n = node(stem[i - 1] || foot); n.tube([[0, -0.003, 0], [0, 0.03, 0], [0, 0.061, 0]], [0.0095 - i * 0.0008, 0.0089 - i * 0.0008, 0.0085 - i * 0.0008], green, SOFT, 9); stem.push(n); }
      const blade = (n, long, wide, c, curl) => {
        const row = x => { const w = wide * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + x * 0.94)), 0.75), y = curl * Math.sin(x * 2.2) * long, z = long * x; return [[-w, y + w * 0.35, z], [0, y, z], [w, y + w * 0.35, z]]; };
        for (let k = 0; k < 8; k++) { const [a, b] = [row(k / 8), row((k + 1) / 8)]; for (const j of [0, 1]) n.quad([a[j], a[j + 1], b[j + 1], b[j]], tint(c, (j ? 1 : 0.88) * (0.85 + 0.03 * k)), SOFT); }
        return n;
      };
      const leaves = [[4, 0, 0.11, 0.036], [4, Math.PI, 0.11, 0.036], [2, 1.2, 0.15, 0.04], [1, 4.0, 0.16, 0.042], [3, 5.3, 0.12, 0.034]].map(([at, turn, long, wide], i) => ({ n: blade(node(stem[at]), long, wide, i < 2 ? [0.62, 0.92, 0.36] : [0.4, 0.74, 0.28], 0.3), turn, first: i < 2 }));
      const head = node(stem[5]), petals = [];
      head.ball([0, 0.004, 0], 0.017, [0.45, 0.72, 0.28], SOFT, 0.9, 8);
      const eye = node(head).ball([0, 0.022, 0], 0.024, [1, 0.72, 0.16], SOFT, 0.6, 10);
      for (let i = 0; i < 26; i++) { const p = polar(i * 2.4, 0.021 * Math.sqrt(i / 26), 0.034 - 0.00035 * i); eye.ball(p, 0.0036, [1, 0.88, 0.4], SOFT, 1, 5); }
      for (let i = 0; i < 16; i++) petals.push({ n: blade(node(head), i < 8 ? 0.1 : 0.082, 0.027, i < 8 ? [1, 0.52, 0.62] : [1, 0.7, 0.76], 0.18), turn: (i + (i < 8 ? 0 : 0.5)) / 8 * tau, inner: i >= 8 });
      // ---- Hands: fingers along +y, the palm toward +z.
      const skin = [0.95, 0.66, 0.48], hand = side => {
        const root = node(null, true), fingers = [];
        for (let i = 0; i < 4; i++) root.tube([[(i - 1.5) * 0.021, -0.012, 0], [(i - 1.5) * 0.031, 0.05, 0.004], [(i - 1.5) * 0.034, 0.108, 0]], [0.028, 0.029, 0.0215], skin, SOFT, 10);
        root.tube([[0, -0.03, -0.002], [0, 0.0, 0]], [0.034, 0.042], skin, SOFT, 14).tube([[0, -0.4, -0.004], [0, -0.05, -0.002], [0, -0.03, -0.002], [0, -0.028, -0.002]], [0.07, 0.056, 0.053, 0.036], [0.95, 0.66, 0.32], SOFT, 18);
        for (let k = 0; k < 8; k++) root.tube([[0, -0.06 - k * 0.022, -0.002], [0, -0.052 - k * 0.022, -0.002]], [0.0585 + k * 0.0009, 0.0585 + k * 0.0009], [1, 0.76, 0.42], SOFT, 18);
        const finger = (at, long, r, lean) => { const parts = []; long.forEach((l, k) => { const n = node(parts[k - 1] || root); n.tube([[0, -0.004, 0], [0, l * 0.5, 0], [0, l, 0], [0, l + (k === long.length - 1 ? r * 0.8 : 0.002), 0]], [r * (1 - k * 0.09), r * (0.96 - k * 0.09), r * (0.9 - k * 0.09), k === long.length - 1 ? r * 0.25 : r * 0.7], skin, SOFT, 9); n.ball([0, 0, 0], r * (1 - k * 0.09), skin, SOFT, 1, 7); parts.push(n.set({ at: k ? [0, long[k - 1], 0] : at })); }); parts[0].roll = lean; fingers.push(parts); return parts; };
        [[0.052, 0.036, 0.026], [0.06, 0.042, 0.029], [0.056, 0.039, 0.028], [0.042, 0.029, 0.023]].forEach((long, i) => finger([(i - 1.5) * 0.0375 * side, 0.108, 0], long, i === 3 ? 0.0155 : 0.0185, -(i - 1.5) * 0.13 * side));
        const thumb = finger([-0.05 * side, 0.03, 0.012], [0.055, 0.042], 0.021, 0.75 * side);
        return { root, fingers, thumb };
      };
      const left = hand(1), right = hand(-1);
      // ---- What comes up everywhere afterwards.
      const spots = Array.from({ length: 46 }, (_, i) => {
        const r = Math.sqrt(between(0.09, 0.88)), n = node().set({ at: polar(random() * tau, r) }), h = between(0.05, 0.12), c = [[1, 0.86, 0.35], [1, 0.62, 0.72], [0.95, 0.95, 1], [0.75, 0.65, 1]][i % 4];
        n.blade([0, 0, 0], h, [0.006, 0.004], 0.004, [0.4, 0.75, 0.3], 0, 0.3);
        for (let k = 0; k < 4; k++) n.blade([0, 0, 0], h * 0.7, [Math.sin(k * 1.6) * 0.035, Math.cos(k * 1.6) * 0.035], 0.006, [0.38, 0.7, 0.26], SOFT, 0.4);
        const top = node(n).set({ at: [0.006, h, 0.004] });
        for (let k = 0; k < 6; k++) top.leaf([Math.sin(k * 1.047) * 0.013, 0.003, Math.cos(k * 1.047) * 0.013], [Math.sin(k * 1.047) * 0.4, 1, Math.cos(k * 1.047) * 0.4], 0.0135, c, SOFT, 0.2);
        top.ball([0, 0.005, 0], 0.0065, [1, 0.75, 0.2], SOFT, 1, 5);
        return { n, r };
      });
      const snow = Array.from({ length: 260 }, () => ({ n: node(null, true).leaf([0, 0, 0], [0, 0.6, 0.8], between(0.006, 0.011), [0.85, 0.94, 1], LIGHT), x: random(), y: Math.pow(random(), 1.4), z: between(-0.95, 0.95), v: between(0.7, 1.4), w: random() * tau }));

      return (t, s, time) => {
        const on = ease(0, 1.4, t) * (1 - ease(52, 53.8, t)), crack = ease(3.5, 12, t), up = ease(8, 15, t), hit = span(16, 18.5, 26, 30, t), safe = ease(25, 29.5, t), melt = ease(28, 47, t) * (1 - ease(51, 53.7, t)), grow = ease(29, 38, t), open = ease(37, 42.5, t), spring = ease(32, 44, t) * (1 - ease(51.5, 53.8, t)), end = ease(51.2, 53.4, t);
        const wind = (0.45 + 0.55 * ease(13, 17, t)) * (1 - ease(27, 36, t)) + 0.1, gust = wind * (1 + 0.35 * Math.sin(time * 1.9) + 0.2 * Math.sin(time * 4.3));
        s.sky = mix([1.45, 1.45, 1.45], [1.75, 1.6, 1.5], spring).map(x => x * mix(0.5, 1, on)); s.sun = mix(0.25, 1, spring) * mix(0.5, 1, on); s.cold = 0.9 * on * (1 - spring); s.lamp = 1 - 0.45 * s.cold; s.bloom = 1 - on * (1 - ease(38, 46, t)); s.wind = 0.4 + 1.6 * wind; s.mirror = 0.2; s.groove = 0.7;
        s.mine = [crack * 1.15 * (1 - end), melt * 1.12, mix(0.5, 1, on)];
        const warmth = Math.max(0.5 * up * (1 - 0.6 * hit), safe) * on;
        s.lamps = [{ at: [0.02, 0.16, 0.09], still: true, color: mix([0.8, 1.2, 0.5], [1.7, 1.15, 0.7], safe).map(x => x * warmth * (0.85 - 0.45 * open)), reach: 0.24 }, { at: [0, 0.5, 0.95], still: true, color: mix([0.75, 0.95, 1.2], [1.1, 0.95, 0.8], spring).map(x => x * on), reach: 0.36 }];
        shards.forEach(({ n, a }, i) => { const k = ease(8 + (i % 4) * 0.4, 11 + (i % 3), t), gone = ease(29 + (i % 5) * 0.5, 34, t); n.set({ at: polar(a, 0.02 + 0.045 * k, -0.002 - 0.05 * gone), turn: a, tip: -(0.25 + 0.5 * ((i * 7) % 5) / 5) * k, show: k * (1 - gone), size: 1.1 }); });

        // The sprout keeps its foot where it is while the record turns below.
        const small = 0.95 + 0.2 * up + 0.1 * grow, tremble = Math.sin(time * 7) * 0.03 * (1 - grow) + Math.sin(time * 1.3) * 0.03;
        const reach_ = span(20, 22.5, 25, 28, t);
        foot.set({ still: true, at: [0, -0.32 * (1 - up) * small - 0.72 * end, 0.02], size: small, turn: 0.15 });
        stem.forEach((n, i) => { const bow = -(0.05 * gust * up * (1 - safe) + 0.2 * hit * (i > 0 ? 1 : 0.5)) + 0.12 * reach_ * (i > 2 ? -1 : 0); n.set({ at: i ? [0, 0.06, 0] : [0, 0, 0], roll: bow + tremble * 0.6 + (i % 2 ? 0.05 : -0.05), tip: 0.05 * Math.sin(time * 1.1 + i) + (i === 5 ? 0.42 * open : 0.02), tint: [0.62, 0.72, 0.6], mix: 0.5 * hit, lit: 0.1 + 0.15 * safe }); });
        leaves.forEach(({ n, turn, first }, i) => { const k = first ? ease(11, 15, t) : ease(30 + i * 0.8, 35 + i * 0.8, t); n.set({ at: [0, 0.045, 0], turn, size: Math.max(0.001, k * (first ? 1.15 : 1)), show: k > 0.01 ? 1 : 0, tip: (first ? -0.95 + 0.4 * ease(12, 16, t) : -0.45) + 0.75 * hit * (1 - reach_ * (i === 0 ? 1.4 : 0)) + 0.12 * Math.sin(time * 5 + i * 2) * gust, tint: [0.62, 0.72, 0.6], mix: 0.45 * hit, lit: 0.08 + 0.15 * safe }); });
        const bud = ease(33, 36.5, t);
        head.set({ at: [0, 0.066, 0], size: Math.max(0.001, 0.5 + 0.75 * bud), show: bud > 0 ? ease(32.5, 33.5, t) : 0, lit: 0.12 }); eye.size = 0.5 + 0.5 * open; eye.lit = 0.25 * open;
        petals.forEach(({ n, turn, inner }, i) => n.set({ at: [Math.sin(turn) * 0.012, 0.012 + (inner ? 0.004 : 0), Math.cos(turn) * 0.012], turn, tip: mix(-1.52, inner ? -0.5 : -0.16, ease(37 + (inner ? 1 : 0) + (i % 8) * 0.12, 41.5 + (inner ? 1 : 0), t)) + 0.03 * Math.sin(time * 1.6 + i), size: 0.62 + 0.5 * open, lit: 0.06 }));

        // One hand comes, waits, and then the other.
        const a = ease(20.5, 23.2, t) * 0.45 + ease(24, 27, t) * 0.55, b = ease(23.5, 28, t), offer = ease(38, 42.5, t), leave = ease(50.4, 53, t);
        [[left, a, 1], [right, b, -1]].forEach(([h, k, side]) => {
          const dist = mix(0.98, 0.27, k) + 0.05 * offer + 0.6 * leave, y = mix(-0.12, 0.11, k) - 0.03 * offer - 0.25 * leave + 0.004 * Math.sin(time * 1.2 + side);
          // Turned toward the middle, and leaning over it like a roof; later open, palms up.
          h.root.set({ at: [-side * dist, y, mix(0.045, -0.05, k) + 0.03 * offer], turn: side * (tau / 4 - mix(0.2, 0.78, k) - 0.12 * offer), tip: mix(0.7, 0.4, k) - 0.95 * offer, size: 1.3, show: k > 0.005 ? (1 - ease(52.4, 53.4, t)) : 0, lit: 0.06 });
          const curl = mix(0.15, 0.4, k) * (1 - 0.35 * offer) + 0.03 * Math.sin(time * 1.5 + side);
          h.fingers.forEach((parts, i) => parts.forEach((n, j) => { n.tip = i === 4 ? 0.25 * curl : curl * (1 + 0.1 * i) * (j ? 1.05 : 0.6); n.lit = 0.06; }));
        });
        spots.forEach(({ n, r }, i) => { const k = ease(33 + r * 12 + (i % 5) * 0.3, 36 + r * 12, t) * (1 - ease(51, 53.4, t)); n.set({ size: Math.max(0.001, k * 1.15), show: k > 0.01 ? 1 : 0, turn: i }); });
        snow.forEach(({ n, x, y, z, v, w }, i) => {
          // It blows from the left, and streams over and around the hands once they are there.
          const u = (x + time * v * (0.09 + 0.2 * wind)) % 1, px = mix(-1.05, 1.05, u); let py = 0.03 + 0.62 * y + 0.03 * Math.sin(time * 2 + w) - 0.12 * (u - 0.5), pz = z + 0.05 * Math.sin(time * 1.4 + w);
          const near = Math.exp(-(px * px + pz * pz) / 0.11) * safe; py += near * Math.max(0, 0.5 - py);
          const edge = px * px + pz * pz < 1 ? 1 : 0.5;
          n.set({ at: [px, py, pz], roll: w + time * v, turn: time * v, size: [1 + 1.6 * wind, 1, 1], show: on * edge * (i / 260 < 0.35 + 0.65 * wind ? 1 : 0) * ease(0, 0.06, u) * (1 - ease(0.94, 1, u)) * (1 - ease(33, 40, t)) });
        });
      };
    }
  });
})();
