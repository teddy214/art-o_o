// record_v9: she is offered everything, and it was never everything she wanted. The record is a
// round table with a feast that grows as it turns past her. She shakes her head at each dish.
// When the table is empty again, one small chestnut jelly is enough for the two of them.
(function () {
  "use strict";

  const LOOP = 54, tau = Math.PI * 2;

  window.recordStage({
    length: LOOP,
    spin: t => -tau * 3 * t / LOOP,
    vinyl: { base: "#17070a", line: "#2c1015", gap: "#0c0305", ink: "#6d3a34", bright: "#a0683f", paper: "#efe2c8" },
    // A lace doily.
    label(ink, m) {
      ink.fillStyle = "#c9a26a";
      for (const [count, r, size] of [[24, 0.9, 0.045], [18, 0.68, 0.04], [12, 0.45, 0.035]]) for (let k = 0; k < count; k++) {
        ink.beginPath();
        ink.arc(Math.cos(k / count * tau) * r * m, Math.sin(k / count * tau) * r * m, size * m, 0, 7);
        ink.fill();
      }
    },
    // Lacquer and gold bands; at the end a glow spreads out from the small sweet. mine: 0 feast, 1 glow.
    surface: `
      float band = line(d - .3, .006) + line(d - .93, .008) + line(d - .9, .003);
      float wave = pow(.5 + .5 * cos(atan(q.y, q.x) * 36.), 6.) * line(d - .915, .008);
      seen += vec3(1., .66, .26) * (band * .35 + wave * .5) * (.25 + .75 * mine[0] + .5 * mine[1]);
      seen += vec3(1., .6, .25) * mine[1] * exp(-d * 2.6) * (.12 + .3 * groove);`,
    build(kit) {
      const { node, person, between, random, mix, ease, span, polar, tint, LIGHT, GLASS, SOFT } = kit;
      // ---- The feast
      const gold = [0.95, 0.68, 0.28], cream = [1, 0.93, 0.82], silver = [0.75, 0.78, 0.84];
      const plate = (n, r) => n.tube([[0, 0.012, 0], [0, 0.013, 0], [0, 0.02, 0], [0, 0.016, 0]], [0.001, r * 0.7, r, r * 0.6], silver, 0, 26);
      const flames = [];
      const dishes = [
        n => { // a cake of four floors
          plate(n, 0.17);
          [[0.14, 0.02, 0.08], [0.108, 0.1, 0.075], [0.076, 0.175, 0.07], [0.045, 0.245, 0.06]].forEach(([r, y, h], k) => {
            n.tube([[0, y, 0], [0, y, 0], [0, y + h, 0], [0, y + h, 0]], [0.001, r, r, 0.001], k % 2 ? [1, 0.62, 0.7] : cream, SOFT, 28);
            for (let i = 0; i < 14 - k * 2; i++) { const p = polar(i / (14 - k * 2) * tau, r * 0.98, y + h); n.ball(p, 0.0135, k % 2 ? cream : [1, 0.55, 0.65], SOFT, 0.9, 5); }
          });
          for (let i = 0; i < 5; i++) n.ball(polar(i / 5 * tau, 0.028, 0.318), 0.0125, [0.95, 0.1, 0.14], SOFT, 1, 6);
        },
        n => { // a roast bird
          plate(n, 0.18);
          const roast = [0.82, 0.4, 0.13];
          n.ball([0, 0.085, 0], 0.095, roast, SOFT, 0.75, 14).ball([0, 0.1, 0.055], 0.06, tint(roast, 1.1), SOFT, 0.8, 10);
          for (const s of [-1, 1]) n.tube([[s * 0.06, 0.06, -0.03], [s * 0.1, 0.085, -0.075], [s * 0.115, 0.13, -0.11], [s * 0.12, 0.15, -0.125]], [0.03, 0.04, 0.012, 0.009], tint(roast, 0.95), SOFT, 10).ball([s * 0.121, 0.156, -0.13], 0.014, cream, SOFT, 1, 6);
          for (let i = 0; i < 18; i++) n.ball(polar(i / 18 * tau, 0.145, 0.034), 0.017, [[0.95, 0.75, 0.2], [0.35, 0.6, 0.16], [0.9, 0.25, 0.15]][i % 3], SOFT, 1, 6);
        },
        n => { // glasses on glasses
          plate(n, 0.15);
          for (const [count, r, y] of [[9, 0.1, 0.02], [6, 0.066, 0.1], [3, 0.034, 0.18], [1, 0, 0.26]]) for (let i = 0; i < count; i++) {
            const p = polar(i / count * tau, r, y), at = h => [p[0], y + h, p[2]];
            n.tube([at(0), at(0.003), at(0.036), at(0.042), at(0.074)], [0.016, 0.003, 0.003, 0.02, 0.031], [0.9, 0.95, 1], GLASS, 12);
            n.tube([at(0.044), at(0.046), at(0.066), at(0.067)], [0.001, 0.02, 0.027, 0.001], [1, 0.72, 0.26], LIGHT, 10);
          }
        },
        n => { // a hill of fruit
          plate(n, 0.17);
          const kinds = [[0.92, 0.14, 0.12], [1, 0.55, 0.1], [0.6, 0.78, 0.2], [0.42, 0.14, 0.5], [1, 0.8, 0.25]];
          for (let k = 0; k < 46; k++) { const h = k / 46, p = polar(k * 2.4, 0.12 * (1 - h) + 0.008, 0.04 + 0.17 * h); n.ball(p, between(0.022, 0.034) * (1 - 0.3 * h), kinds[k % 5], SOFT, 1, 7); }
          for (let k = 0; k < 9; k++) n.leaf([between(-0.02, 0.02), 0.225 + between(0, 0.03), between(-0.02, 0.02)], [between(-1, 1), 0.5, 1], 0.035, [0.3, 0.7, 0.25], SOFT);
        },
        n => { // a tower of pastel macarons
          plate(n, 0.14);
          const pastel = [[1, 0.6, 0.7], [0.66, 0.9, 0.7], [0.75, 0.66, 1], [1, 0.86, 0.5], [0.6, 0.82, 1]];
          for (let row = 0; row < 7; row++) for (let i = 0; i < 9 - row; i++) {
            const r = 0.105 - row * 0.0145, p = polar((i + row * 0.5) / (9 - row) * tau, r, 0.035 + row * 0.037), c = pastel[(i + row) % 5];
            n.ball([p[0], p[1] + 0.008, p[2]], 0.026, c, SOFT, 0.48, 7).ball([p[0], p[1] - 0.008, p[2]], 0.026, c, SOFT, 0.48, 7);
          }
          n.tube([[0, 0.02, 0], [0, 0.27, 0]], [0.1, 0.012], [1, 0.9, 0.85], SOFT, 16);
        },
        n => { // a lobster
          plate(n, 0.18);
          const red = [0.95, 0.2, 0.1];
          n.tube([[0, 0.05, -0.15], [0, 0.055, -0.11], [0, 0.075, -0.05], [0, 0.085, 0.02], [0, 0.07, 0.08], [0, 0.06, 0.1]], [0.01, 0.026, 0.037, 0.045, 0.036, 0.005], red, SOFT, 12);
          for (let i = 0; i < 5; i++) n.tube([[0, 0.06 + i * 0.004, -0.115 + i * 0.024], [0, 0.063 + i * 0.004, -0.105 + i * 0.024]], [0.031 + i * 0.003, 0.034 + i * 0.003], tint(red, 0.7), SOFT, 12);
          for (const s of [-1, 1]) {
            n.tube([[s * 0.03, 0.07, 0.05], [s * 0.09, 0.07, 0.07], [s * 0.1, 0.075, 0.11], [s * 0.075, 0.085, 0.165], [s * 0.055, 0.085, 0.19]], [0.01, 0.011, 0.02, 0.034, 0.003], red, SOFT, 10);
            n.tube([[s * 0.012, 0.09, 0.09], [s * 0.05, 0.16, 0.13], [s * 0.11, 0.2, 0.09]], [0.003, 0.002, 0.001], red, SOFT, 5);
            for (let i = 0; i < 4; i++) n.tube([[s * 0.03, 0.06, 0.02 - i * 0.02], [s * 0.085, 0.075, 0.01 - i * 0.027], [s * 0.125, 0.025, -i * 0.032]], [0.005, 0.005, 0.002], red, SOFT, 5);
            n.leaf([s * 0.024, 0.06, -0.165], [0, 1, 0.1], 0.035, red, SOFT);
          }
          for (let i = 0; i < 6; i++) n.tube([[0, 0.02, 0], [0, 0.02, 0]].map((p, k) => { const q = polar(i / 6 * tau + 0.5, 0.14, 0.026 + k * 0.01); return q; }), [0.03, 0.03], [1, 0.86, 0.25], SOFT, 12);
        },
        n => { // an ice cream as tall as a person
          plate(n, 0.12);
          n.tube([[0, 0.02, 0], [0, 0.025, 0], [0, 0.07, 0], [0, 0.09, 0], [0, 0.19, 0]], [0.06, 0.012, 0.012, 0.05, 0.1], [0.8, 0.92, 1], GLASS, 20);
          n.tube([[0, 0.092, 0], [0, 0.093, 0], [0, 0.185, 0], [0, 0.186, 0]], [0.001, 0.045, 0.09, 0.001], [0.95, 0.5, 0.6], SOFT, 20);
          for (const [x, y, z, c] of [[-0.045, 0.215, 0.02, cream], [0.045, 0.215, 0.02, [0.45, 0.24, 0.13]], [0, 0.21, -0.045, [0.65, 0.88, 0.6]], [0, 0.28, 0.005, [1, 0.6, 0.72]]]) n.ball([x, y, z], 0.053, c, SOFT, 0.95, 10);
          n.ball([0, 0.343, 0.005], 0.018, [0.95, 0.08, 0.12], SOFT).tube([[0.05, 0.24, -0.02], [0.1, 0.37, -0.05]], 0.012, [0.85, 0.55, 0.25], SOFT, 8);
        },
        n => { // candles over a silver dome
          plate(n, 0.16);
          n.ball([0, 0.02, 0.02], 0.115, silver, 0, 0.95, 14).ball([0, 0.14, 0.02], 0.015, gold, 0, 1, 6);
          for (const x of [-0.12, 0, 0.12]) {
            n.tube([[x, 0.02, -0.11], [x, 0.025, -0.11], [x, 0.17 + (x ? 0 : 0.05), -0.11]], [0.03, 0.006, 0.006], gold, 0, 8).tube([[x, 0.17 + (x ? 0 : 0.05), -0.11], [x, 0.26 + (x ? 0 : 0.05), -0.11]], 0.011, cream, SOFT, 8);
            flames.push(node(n).ball([0, 0.012, 0], 0.0105, [1, 0.72, 0.3], LIGHT, 2, 7).set({ at: [x, 0.262 + (x ? 0 : 0.05), -0.11] }));
          }
        }
      ].map(make => { const n = node(); make(n); return n; });
      // Smaller things between the big ones.
      const small = Array.from({ length: 16 }, (_, i) => {
        const n = node(), c = [[1, 0.8, 0.4], [0.9, 0.3, 0.3], [0.6, 0.85, 0.45], cream][i % 4];
        n.tube([[0, 0, 0], [0, 0.004, 0], [0, 0.01, 0]], [0.03, 0.035, 0.05], silver, 0, 16);
        for (let k = 0; k < 5; k++) n.ball(polar(k / 5 * tau, 0.022, 0.018), 0.015, c, SOFT, 1, 6);
        return n.ball([0, 0.034, 0], 0.015, c, SOFT, 1, 6);
      });

      // ---- Their own small table in the middle
      const wood = [0.52, 0.32, 0.18], set = node(null, true).set({ at: [0, 0, 0.03] });
      set.tube([[0, 0.142, 0], [0, 0.143, 0], [0, 0.153, 0], [0, 0.154, 0]], [0.001, 0.1, 0.1, 0.001], wood, 0, 28).tube([[0, 0, 0], [0, 0.012, 0], [0, 0.02, 0], [0, 0.143, 0]], [0.055, 0.05, 0.011, 0.011], tint(wood, 0.7), 0, 14);
      for (const s of [-1, 1]) {
        set.box([s * 0.205, 0.083, 0], [0.085, 0.012, 0.085], wood).box([s * 0.245, 0.16, 0], [0.01, 0.15, 0.08], tint(wood, 0.9));
        for (const x of [-0.035, 0.035]) for (const z of [-0.035, 0.035]) set.box([s * 0.205 + x, 0.04, z], [0.009, 0.08, 0.009], tint(wood, 0.7));
      }
      // The jelly: a small dark block with chestnut in it, on its opened gold foil.
      const sweet = node(set), halves = [-1, 1].map(s => {
        const h = node(sweet).box([s * 0.0125, 0.0125, 0], [0.024, 0.021, 0.026], [0.42, 0.13, 0.08], SOFT);
        for (let i = 0; i < 6; i++) h.box([s * between(0.003, 0.022), between(0.006, 0.021), between(-0.011, 0.011)], [0.0065, 0.0065, 0.0065], [1, 0.8, 0.32], SOFT);
        return h.box([s * 0.0125, 0.0235, between(-0.005, 0.005)], [0.009, 0.003, 0.009], [1, 0.82, 0.36], SOFT);
      });
      sweet.quad([[-0.042, 0.0012, -0.028], [0.042, 0.0012, -0.028], [0.042, 0.0012, 0.028], [-0.042, 0.0012, 0.028]], [1, 0.75, 0.3]);
      for (const s of [-1, 1]) sweet.quad([[-0.042, 0.0012, s * 0.028], [0.042, 0.0012, s * 0.028], [0.046, 0.013, s * 0.036], [-0.046, 0.013, s * 0.036]], [1, 0.8, 0.4]);

      const she = person({ coat: [0.98, 0.42, 0.5], hair: [0.22, 0.09, 0.06], long: true, skirt: true, legs: [0.9, 0.72, 0.6], still: true });
      const he = person({ coat: [0.22, 0.38, 0.5], hair: [0.09, 0.07, 0.07], still: true });
      const sparks = Array.from({ length: 22 }, () => ({ n: node(null, true).leaf([0, 0, 0], [0, 0.6, 0.8], 0.008, [1, 0.8, 0.42], LIGHT), a: random() * tau, r: between(0.03, 0.17), v: between(0.6, 1.2), p: random() }));

      return (t, s, time) => {
        const on = ease(0, 1.4, t) * (1 - ease(52, 53.8, t)), feast = ease(1, 14, t) * (1 - ease(25, 32, t)), low = span(23, 27, 33.5, 36.5, t), small_ = ease(34, 37, t) * (1 - ease(51.6, 53.8, t));
        s.sky = mix([1.05, 0.95, 0.85], [0.62, 0.66, 0.85], low).map(x => x * mix(0.55, 1.15, on)); s.sun = mix(0.9, 0.25, low) * mix(0.4, 1, on);
        s.cold = 0.75 * low; s.lamp = 1 - 0.5 * low; s.bloom = 1 - 0.8 * low; s.mine = [feast, small_];
        s.lamps = [
          { at: [0, 0.27, 0.06], still: true, color: [1, 0.7, 0.36].map(x => x * (0.25 + 1.5 * small_) * on), reach: 0.2 },
          { at: polar(7 / 8 * tau, 0.56, 0.32), color: [1, 0.6, 0.25].map(x => 1.3 * x * feast), reach: 0.24 }
        ];
        dishes.forEach((n, i) => {
          const from = 1.4 + i * 2, big = ease(from, from + 0.9, t) * (1 + 0.16 * Math.sin(Math.PI * ease(from + 0.4, from + 1.4, t))), gone = ease(25 + i * 0.75, 26.4 + i * 0.75, t);
          n.set({ at: polar(i / 8 * tau, 0.62, 0), turn: i / 8 * tau, size: Math.max(0.001, big * (0.92 + i * 0.035) * (1 - 0.35 * gone)), show: big > 0.01 ? 1 - gone : 0 });
        });
        flames.forEach((f, i) => f.set({ size: 1 + 0.16 * Math.sin(time * 9 + i * 2) * Math.sin(time * 5.3 + i), glow: 1.4 }));
        small.forEach((n, i) => {
          const from = 3 + i * 0.95, a = i % 2 ? (i / 2 + 0.25) / 8 * tau : (i / 2 + 0.5) / 8 * tau;
          n.set({ at: polar(a, i % 2 ? 0.85 : 0.4, 0.001), size: Math.max(0.001, ease(from, from + 0.7, t) * 0.95), show: t > from ? 1 - ease(24.4 + i * 0.4, 25.6 + i * 0.4, t) : 0 });
        });

        // He keeps pointing at the next dish. She shakes her head, and in the end looks down.
        const no = span(5, 5.4, 7, 7.5, t) + span(11, 11.4, 13, 13.5, t) + span(17, 17.4, 19.4, 20, t) + span(21.6, 22, 23.6, 24.2, t), SIZE = 1.5;
        const show = span(3, 3.8, 5, 5.8, t) + span(8.4, 9.2, 10.6, 11.4, t) + span(14.4, 15.2, 16.6, 17.6, t), both = span(19.6, 20.4, 22, 23.4, t);
        const offer = span(33, 34, 35.6, 36.6, t), glad = ease(36, 37.4, t), cut = ease(38.4, 39.4, t), eat = [41, 45].reduce((v, from) => v + span(from, from + 0.7, from + 1.8, from + 2.6, t), 0);
        const breathe = 0.01 * Math.sin(time * 1.5);
        she.pose({ at: [0.2, 0.089 - 0.05 * SIZE - 0.005, 0.03], face: -tau / 4 + 0.75, sit: 1, size: SIZE, show: on, look: 0.5 * Math.sin(time * 6) * no + 0.35 * Math.sin(time * 0.5) * (1 - low) - 0.25 * glad, nod: 0.5 * low + 0.15 * glad - 0.2 * eat,
          left: 0.55 + 0.35 * glad + 1.2 * eat, right: 0.55 + 0.35 * glad + 0.25 * eat, leftBend: 0.6 + 1.25 * eat, rightBend: 0.7, lean: breathe + 0.12 * eat });
        const down = ease(23.5, 25, t);
        he.pose({ at: [-0.2, 0.089 - 0.05 * SIZE - 0.005, 0.03], face: tau / 4 - 0.75, sit: 1, size: SIZE, show: on, look: -0.7 * show + 0.3 * both, nod: 0.45 * down * (1 - offer) * (1 - glad) + 0.1 * glad - 0.2 * eat,
          right: 0.5 + 0.9 * show + 1.6 * both + 0.7 * offer + 1.2 * eat, rightOut: 0.12 + 0.95 * show + 0.8 * both, rightBend: 0.6 - 0.5 * show - 0.4 * both - 0.3 * offer + 1.25 * eat,
          left: 0.5 + 1.6 * both, leftOut: 0.12 + 0.8 * both, leftBend: 0.6 - 0.4 * both, lean: breathe + 0.15 * offer + 0.12 * eat });
        const put = ease(33.6, 35.6, t), left = 1 - ease(51.4, 52.8, t), bite = 0.5 * ease(42, 42.6, t) + 0.3 * ease(46, 46.6, t);
        sweet.set({ at: [mix(-0.09, 0, put), 0.155 + 0.05 * Math.sin(put * Math.PI), 0.01 + 0.03 * (1 - put)], size: 1.55, show: t > 33.6 ? ease(33.6, 34.2, t) * left : 0, turn: -0.35 });
        halves.forEach((h, i) => h.set({ at: [(i ? 1 : -1) * 0.012 * cut, 0, 0], lit: 0.35 + 0.25 * small_, size: [1 - bite, 1, 1] }));
        sparks.forEach(({ n, a, r, v, p }) => {
          const x = (time * v * 0.16 + p) % 1;
          n.set({ at: [Math.sin(a + x) * r, 0.17 + x * 0.34, 0.03 + Math.cos(a + x) * r], show: small_ * Math.sin(x * Math.PI), turn: time * v, glow: 1.2 });
        });
      };
    }
  });
})();
