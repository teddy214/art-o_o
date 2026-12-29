// record_v12: there is money for one bowl of noodles, so the mother says she does not like them
// and pushes the bowl to her child. The record goes round once and the years pass. The child,
// grown up, sets the same table with two bowls, and she sits there again as light, and eats.
(function () {
  "use strict";

  const LOOP = 56, tau = Math.PI * 2;
  const ease = (a, b, t) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };

  window.recordStage({
    length: LOOP,
    spin: t => -tau * (0.1 * t / LOOP + 0.9 * ease(21.5, 31, t)) + 0.14,
    vinyl: { base: "#0b0a0c", line: "#1c181a", gap: "#050405", ink: "#4b403c", bright: "#7a6858", paper: "#a8875a" },
    label(ink, m) { ink.fillStyle = "#8a6a42"; for (let k = -9; k < 10; k++) ink.fillRect(-m, k * m * 0.11, m * 2, m * 0.018); },
    // Alleys between the houses, and warm light on them when the windows come on. mine: 0 windows.
    surface: `
      float dirt = noise(q * 11.) * .6 + noise(q * 31.) * .4;
      seen += vec3(.06, .05, .055) * dirt * smoothstep(.25, .4, d) * (.5 + .5 * lit);
      seen += vec3(1., .55, .2) * mine[0] * exp(-pow((d - .78) * 7., 2.)) * (.05 + .22 * dirt * groove);`,
    build(kit) {
      const { node, person, steam, between, random, mix, span, polar, tint, LIGHT, SOFT } = kit;
      // ---- A village of small houses up the rim, with one window each.
      const village = node(), windows = [];
      for (let i = 0; i < 46; i++) {
        const outer = i < 27, a = (outer ? i / 27 : (i - 27) / 19) * tau + between(-0.04, 0.04), r = outer ? between(0.86, 0.9) : between(0.66, 0.7);
        const n = node(village).set({ at: polar(a, r), turn: a + Math.PI + between(-0.35, 0.35) }), w = between(0.1, 0.135), h = between(0.05, 0.085), d = between(0.075, 0.095);
        n.box([0, h / 2, 0], [w, h, d], tint([0.4, 0.37, 0.36], between(0.6, 1.1)));
        const roof = [[0.2, 0.3, 0.42], [0.42, 0.22, 0.17], [0.27, 0.29, 0.32], [0.24, 0.36, 0.3]][i % 4];
        n.slab([[-d * 0.68, h - 0.004], [0, h + 0.042], [d * 0.68, h - 0.004], [0, h + 0.03]], w * 1.16, roof);
        for (let k = 0; k < 6; k++) for (const s of [-1, 1]) n.tube([[(k / 5 - 0.5) * w * 1.1, h + 0.0435, 0], [(k / 5 - 0.5) * w * 1.1, h - 0.001, s * d * 0.68]], 0.0025, tint(roof, 1.25), 0, 5);
        for (const s of [-1, 1]) windows.push({ n: node(n).box([w * 0.18 * s, h * 0.55, s * (d / 2 + 0.001)], [0.026, 0.024, 0.002], [1, 0.72, 0.35], LIGHT), on: random() });
        if (i % 6 === 0) n.tube([[w * 0.7, 0, 0], [w * 0.7, 0.2, 0]], 0.003, [0.25, 0.22, 0.2], 0, 5).box([w * 0.7, 0.18, 0], [0.05, 0.004, 0.004], [0.25, 0.22, 0.2]);
      }
      // ---- Their room: yellow floor paper, a low wall, folded bedding, a clock, a bare bulb.
      const room = node(), F = 0.03;
      room.box([0, F / 2, 0.02], [0.92, F, 0.68], [0.24, 0.18, 0.15]).box([0, F + 0.001, 0.02], [0.9, 0.003, 0.66], [0.78, 0.55, 0.25]);
      for (const x of [-0.225, 0, 0.225]) room.box([x, F + 0.0028, 0.02], [0.0025, 0.001, 0.66], [0.55, 0.36, 0.15]);
      for (const z of [-0.14, 0.18]) room.box([0, F + 0.0028, z], [0.9, 0.001, 0.0025], [0.55, 0.36, 0.15]);
      room.box([0, F + 0.13, -0.315], [0.92, 0.26, 0.012], [0.62, 0.56, 0.45]).box([0, F + 0.012, -0.307], [0.9, 0.024, 0.006], [0.4, 0.27, 0.16]);
      for (let i = 0; i < 60; i++) room.leaf([-0.43 + (i % 15) * 0.0615, F + 0.055 + Math.floor(i / 15) * 0.055 + (i % 2) * 0.02, -0.3085], [0.01, 0.01, 1], 0.009, [0.72, 0.5, 0.42]);
      room.box([-0.27, F + 0.055, -0.25], [0.24, 0.11, 0.09], [0.4, 0.2, 0.12]);
      for (const x of [-0.33, -0.21]) room.box([x, F + 0.055, -0.204], [0.105, 0.088, 0.003], [0.5, 0.27, 0.15]).box([x, F + 0.055, -0.202], [0.018, 0.012, 0.004], [0.85, 0.65, 0.3]);
      [[0.85, 0.3, 0.34], [0.95, 0.82, 0.5], [0.35, 0.5, 0.75], [0.9, 0.88, 0.84]].forEach((c, k) => room.box([-0.27, F + 0.126 + k * 0.03, -0.25], [0.21 - k * 0.006, 0.027, 0.08], c, SOFT));
      room.tube([[0.12, F + 0.19, -0.309], [0.12, F + 0.19, -0.296], [0.12, F + 0.19, -0.2955]], [0.032, 0.032, 0.001], [0.92, 0.9, 0.84], 0, 20).box([0.12, F + 0.199, -0.2945], [0.003, 0.02, 0.001], [0.1, 0.1, 0.1]).box([0.127, F + 0.19, -0.2945], [0.016, 0.003, 0.001], [0.1, 0.1, 0.1]);
      const pane = node(room).box([0.3, F + 0.16, -0.308], [0.15, 0.12, 0.003], [0.35, 0.5, 0.85], LIGHT);
      room.box([0.3, F + 0.16, -0.305], [0.006, 0.12, 0.004], [0.4, 0.27, 0.16]).box([0.3, F + 0.16, -0.305], [0.15, 0.006, 0.004], [0.4, 0.27, 0.16]);
      for (const [x, y, w, h] of [[0.3, F + 0.223, 0.164, 0.009], [0.3, F + 0.097, 0.164, 0.009], [0.222, F + 0.16, 0.009, 0.13], [0.378, F + 0.16, 0.009, 0.13]]) room.box([x, y, -0.305], [w, h, 0.01], [0.42, 0.28, 0.16]);
      const bulb = node();
      bulb.tube([[0, 0.72, -0.05], [0, 0.44, -0.05]], 0.0015, [0.3, 0.27, 0.25], 0, 5).tube([[0, 0.442, -0.05], [0, 0.42, -0.05]], 0.008, [0.12, 0.11, 0.1], 0, 8);
      const light = node(bulb).ball([0, 0.404, -0.05], 0.018, [1, 0.8, 0.46], LIGHT, 1.15, 10);
      // The low round table.
      const table = node().set({ at: [0, F, 0.06] }), wood = [0.55, 0.28, 0.14];
      table.tube([[0, 0.068, 0], [0, 0.069, 0], [0, 0.079, 0], [0, 0.08, 0]], [0.001, 0.15, 0.153, 0.001], wood, 0, 32);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) table.tube([[a * 0.085, 0.07, b * 0.085], [a * 0.1, 0.035, b * 0.1], [a * 0.092, 0, b * 0.092]], [0.009, 0.007, 0.008], tint(wood, 0.7), 0, 7);
      table.tube([[0.02, 0.08, -0.095], [0.02, 0.081, -0.095], [0.02, 0.086, -0.095]], [0.013, 0.02, 0.024], [0.9, 0.9, 0.86], SOFT, 14).ball([0.02, 0.086, -0.095], 0.017, [1, 0.8, 0.2], SOFT, 0.3, 7);
      // A bowl of noodles under black sauce.
      const bowl = () => {
        const n = node(table), sauce = node(n), white = [0.93, 0.94, 0.96];
        n.tube([[0, 0, 0], [0, 0.004, 0], [0, 0.012, 0], [0, 0.034, 0], [0, 0.036, 0], [0, 0.03, 0]], [0.02, 0.021, 0.034, 0.05, 0.047, 0.04], white, SOFT, 24).tube([[0, 0.0285, 0], [0, 0.0325, 0]], [0.0487, 0.0503], [0.2, 0.35, 0.8], 0, 24);
        sauce.ball([0, 0.026, 0], 0.041, [0.16, 0.075, 0.04], SOFT, 0.34, 12);
        for (let i = 0; i < 16; i++) { const a = random() * tau, r = between(0.008, 0.03); sauce.tube([-1, -0.4, 0.4, 1].map(k => [Math.sin(a + k * 0.7) * r, 0.0385 - r * 0.12 + 0.002 * Math.cos(k * 2), Math.cos(a + k * 0.7) * r]), 0.0028, i % 3 ? [0.3, 0.14, 0.06] : [0.85, 0.62, 0.32], SOFT, 5); }
        for (let i = 0; i < 9; i++) sauce.box([between(-0.012, 0.012), 0.043, between(-0.012, 0.012)], [0.018, 0.0025, 0.0025], [0.45, 0.85, 0.35], SOFT);
        return { n, sauce };
      };
      const first = bowl(), second = bowl(), smoke = [steam(7), steam(7)];
      const mother = person({ coat: [0.62, 0.36, 0.5], legs: [0.36, 0.33, 0.4], hair: [0.1, 0.08, 0.08] });
      mother.head.ball([0, 0.035, -0.024], 0.0125, [0.1, 0.08, 0.08], SOFT);
      const child = person({ coat: [0.9, 0.68, 0.25], legs: [0.2, 0.3, 0.45], big: 1.35 });
      const grown = person({ coat: [0.16, 0.2, 0.3], legs: [0.13, 0.15, 0.2] });
      grown.body.box([0, 0.15, 0.0255], [0.007, 0.04, 0.004], [0.85, 0.25, 0.22], SOFT);
      for (const who of [mother, child, grown]) who.foreR.tube([[0.003, -0.036, 0], [0.002, -0.044, 0.045]], 0.0015, [0.85, 0.8, 0.75], 0, 5).tube([[-0.003, -0.036, 0], [-0.002, -0.044, 0.045]], 0.0015, [0.85, 0.8, 0.75], 0, 5);
      const motes = Array.from({ length: 34 }, () => ({ n: node().leaf([0, 0, 0], [0, 0.6, 0.8], 0.008, [1, 0.82, 0.5], LIGHT), x: between(-0.06, 0.06), y: random(), z: between(-0.06, 0.06), v: between(0.5, 1.1) }));

      // Lifting noodles to the mouth, several times between two moments.
      const eating = (from, to, t) => t > from && t < to ? Math.pow(0.5 - 0.5 * Math.cos((t - from) / (to - from) * tau * Math.round((to - from) / 1.9)), 1.3) : 0;
      return (t, s, time) => {
        const on = ease(0, 1.5, t) * (1 - ease(53.8, 55.8, t)), years = span(21, 24, 28.5, 31, t), later = t > 26, she = ease(38, 41.5, t), full = ease(41, 50, t) * (1 - ease(53.8, 55.8, t));
        const lamp = on * (1 - 0.8 * years) * (1 + 0.02 * Math.sin(time * 13) * (later ? 0 : 1));
        s.sky = [1.3, 1.2, 1.2].map(x => x * mix(0.55, 0.95, on) * (1 - 0.35 * years)); s.sun = 0.3; s.mine = [0.25 * on + 0.75 * full];
        const alone = later ? 1 - she : 0; s.cold = Math.max(0.35 * on * (1 - full), 0.8 * Math.max(years, alone * 0.8)) * on; s.bloom = 1 - on * (0.6 * (1 - full)); s.lamp = 1 - 0.4 * s.cold;
        light.glow = 0.3 + 1.1 * lamp; pane.glow = 0.4 + 0.25 * on;
        s.lamps = [{ at: [0, 0.39, -0.02], color: [1.7, 1.1, 0.58].map(x => x * lamp), reach: 0.33 }];
        windows.forEach(({ n, on: when }) => { n.glow = (when < 0.22 ? 0.9 * on : 0) + (when >= 0.22 ? ease(41 + when * 8, 42 + when * 8, t) * (1 - ease(53.8, 55.8, t)) : 0) + 0.08; });

        // Then. The bowl starts in the middle, goes to her, and she sends it back across.
        const to = ease(4.4, 5.6, t), back = ease(8.2, 9.6, t), again = span(14.6, 15.4, 16.2, 17, t);
        const bx = later ? 0.072 : mix(mix(0, -0.075, to), 0.078, back) - 0.05 * again;
        const now = later ? ease(31.4, 32.2, t) : ease(1.2, 2, t), old = later ? 1 - ease(53.6, 55, t) : 1 - ease(23.6, 25, t);
        const kid = eating(10.4, 14.4, t) + eating(17.6, 21.2, t), son = eating(43, 50.6, t), hers = eating(42.2, 51.8, t);
        first.n.set({ at: [bx, 0.08, 0.015], show: now * old }); first.sauce.set({ size: [1, later ? 1 - 0.55 * ease(43, 50, t) : 1 - 0.5 * ease(10, 21, t), 1], at: [0, -0.003 * ease(10, 21, t), 0] });
        const slide = ease(39.6, 41.2, t);
        second.n.set({ at: [mix(-0.02, -0.078, ease(33.4, 34.6, t)) - 0.008 * slide, 0.08, 0.015], show: later ? ease(32.4, 33.2, t) * old : 0 }); second.sauce.set({ size: [1, 1 - 0.55 * ease(43, 51, t), 1] });
        smoke[0]([bx, F + 0.118, 0.075], now * old, time); smoke[1]([-0.08, F + 0.118, 0.075], later ? ease(33, 34, t) * old : 0, time);

        const S = 1.78, y = F + 0.004, breathe = 0.012 * Math.sin(time * 1.4);
        const refuse = span(6.2, 6.7, 9.8, 10.6, t) + span(15.2, 15.6, 17, 17.6, t), away = span(11.4, 12.4, 14, 14.8, t) + span(18.4, 19.2, 20.6, 21.4, t);
        mother.pose({ at: [-0.27, y, 0.06], face: tau / 4 - 0.45, size: S, fold: 1, show: later ? she * (1 - ease(52.6, 55, t)) : on * (1 - ease(23, 25, t)), lit: later ? 0.5 : 0,
          look: later ? 0.15 * Math.sin(time * 0.7) : 0.42 * Math.sin(time * 5.2) * refuse - 0.75 * away, nod: 0.12 + 0.2 * away - 0.25 * hers + (later ? 0.35 * span(41.2, 41.7, 42, 42.6, t) : 0), lean: breathe + 0.22 * span(7.8, 8.6, 9.3, 10, t) + 0.12 * hers,
          right: 0.45 + 0.75 * span(6.2, 6.8, 9.4, 10, t) + 0.5 * span(15.2, 15.6, 16.8, 17.4, t) + (later ? 0.35 + 0.75 * hers : 0), rightBend: 0.7 - 0.45 * span(7.8, 8.4, 9.4, 10, t) + 0.95 * hers, left: 0.4 + (later ? 0.3 : 0), leftBend: 0.8 });
        for (const n of mother.parts) n.set({ tint: [1, 0.78, 0.45], mix: later ? 0.42 : 0 });
        const joy = span(1.6, 2.2, 3.6, 4.4, t) + span(9.4, 9.9, 10.3, 10.8, t);
        child.pose({ at: [0.26, y + 0.012 * Math.abs(Math.sin(time * 6)) * joy, 0.06], face: -tau / 4 + 0.45, size: S * 0.76, fold: 1, show: later ? 0 : on * (1 - ease(23, 25, t)),
          look: -0.1, nod: 0.28 - 0.35 * kid - 0.25 * span(5.6, 6.2, 8.6, 9.2, t) - 0.3 * span(14.4, 15, 17, 17.6, t), lean: breathe + 0.2 * (to * (1 - ease(5.8, 6.6, t)) + again) + 0.16 * kid,
          left: 0.5 + 1.5 * joy + 0.5 * span(4, 4.6, 5.6, 6.4, t), right: 0.5 + 1.5 * joy + 0.7 * span(4, 4.6, 5.6, 6.4, t) + 0.45 * again + 0.85 * kid, leftBend: 0.7, rightBend: 0.7 + 0.95 * kid - 0.4 * again });
        const low = span(35, 36.6, 38.6, 40, t);
        grown.pose({ at: [0.27, y, 0.06], face: -tau / 4 + 0.45, size: S, fold: 1, show: later ? ease(29, 31, t) * old : 0,
          nod: 0.15 + 0.5 * low - 0.3 * son, lean: breathe + 0.12 * low + 0.25 * span(33, 33.8, 34.4, 35.2, t) + 0.25 * span(39.4, 40, 41, 41.8, t) + 0.12 * son, look: 0.05,
          left: 0.45 + 0.75 * span(31, 31.6, 32.4, 33, t) + 0.8 * span(33, 33.8, 34.4, 35.2, t) + 0.8 * span(39.4, 40, 41, 41.8, t), right: 0.45 + 0.75 * span(31, 31.6, 34.4, 35.2, t) + 0.8 * son, leftBend: 0.7 - 0.4 * span(39.4, 40, 41, 41.8, t), rightBend: 0.7 + 0.95 * son });
        // Light gathers in the empty place, and rises from it again at the end.
        const glow = span(36.6, 39, 53, 55.4, t), gather = 1 - ease(37, 41, t), leave = ease(51.6, 55, t);
        motes.forEach(({ n, x, y: h, z, v }) => {
          const up = (h + time * v * 0.12) % 1, wide = 1 + 3.2 * gather + 0.6 * leave;
          n.set({ at: [-0.27 + x * wide, y + 0.02 + up * (0.24 + 0.3 * leave), 0.06 + z * wide], show: glow * Math.sin(up * Math.PI) * (0.45 + 0.55 * Math.max(gather, leave)), turn: time * v, glow: 1.2 });
        });
        if (glow > 0) s.lamps.push({ at: [-0.24, 0.17, 0.12], color: [1.2, 0.8, 0.38].map(x => x * glow * 0.8), reach: 0.17 });
      };
    }
  });
})();
