// record_v7: a father who drives a taxi comes home over the bridge late at night and leaves
// sweets beside his sleeping child. Each time he crosses, the child is older. In the end it is
// the grown child who crosses the bridge, bringing something home to both of them.
(function () {
  "use strict";

  const LOOP = 60, HIGH = 0.1;
  const ease = (a, b, t) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };

  window.recordStage({
    length: LOOP,
    // Home is in front whenever someone arrives; every crossing takes the record once around.
    spin: t => -2 * Math.PI * (0.9 * (ease(1, 12, t) + ease(20, 32.5, t) + ease(39, 51.5, t)) / 3 + 0.1 * t / LOOP) * 3 - 0.25,
    vinyl: { base: "#080c14", line: "#141c2a", gap: "#04070c", ink: "#3c4a60", bright: "#5f7290", paper: "#d9a441" },
    // A taxi's checkered band.
    label(ink, m) {
      for (let ring = 0; ring < 2; ring++) for (let k = 0; k < 32; k++) {
        ink.fillStyle = (k + ring) % 2 ? "#1a1713" : "#f0dca8";
        ink.beginPath();
        for (const [r, i] of [[0.72, k], [0.84, k], [0.84, k + 1], [0.72, k + 1]]) ink.lineTo((r + ring * 0.12) * m * Math.cos(i / 16 * Math.PI), (r + ring * 0.12) * m * Math.sin(i / 16 * Math.PI));
        ink.fill();
      }
    },
    // The river: slow water, with the lamps of the bridge drawn out in it.
    surface: `
      float water = smoothstep(.22, .3, d) , swell = noise(vec2(d * 40. - uTime * .4, atan(q.y, q.x) * 9. + uTime * .15));
      seen += vec3(.03, .055, .1) * water * (.4 + 1.8 * swell * swell) * (.5 + .5 * groove);
      for (int i = 0; i < 7; i++) {
        float z = -.46 + .13 * float(i); vec2 p = vec2(abs(q.x) - .11, q.y - z);
        seen += vec3(1., .62, .25) * mine[0] * exp(-p.y * p.y * 900.) * exp(-abs(p.x) * 5.) * step(0., p.x + .05) * (.05 + .3 * swell * swell) * water;
      }`,
    build(kit) {
      const { node, person, car, route, tint, between, mix, span, LIGHT, SOFT } = kit;
      const still = node(), stone = [0.42, 0.44, 0.5], lampsAt = [];
      // The bridge.
      still.box([0, HIGH - 0.011, -0.06], [0.2, 0.022, 0.98], stone).box([0, HIGH + 0.0005, -0.06], [0.168, 0.002, 0.98], [0.13, 0.14, 0.17]);
      for (let z = -0.52; z < 0.4; z += 0.07) still.box([0, HIGH + 0.002, z], [0.005, 0.002, 0.035], [1, 0.85, 0.4], LIGHT);
      for (const s of [-1, 1]) {
        still.box([s * 0.097, HIGH + 0.034, -0.06], [0.004, 0.004, 0.98], tint(stone, 1.3));
        for (let z = -0.54; z < 0.42; z += 0.0325) still.box([s * 0.097, HIGH + 0.016, z], [0.003, 0.034, 0.003], stone);
        for (let i = 0; i < 7; i++) {
          const z = -0.46 + 0.13 * i;
          still.tube([[s * 0.097, HIGH, z], [s * 0.097, HIGH + 0.17, z], [s * 0.072, HIGH + 0.186, z]], 0.003, tint(stone, 1.2), 0, 6).ball([s * 0.068, HIGH + 0.18, z], 0.0095, [1, 0.76, 0.42], LIGHT, 0.7, 6);
        }
      }
      for (let i = 0; i < 4; i++) {
        const z = -0.42 + 0.24 * i;
        for (const s of [-1, 1]) still.tube([[s * 0.06, 0, z], [s * 0.06, HIGH - 0.02, z]], 0.017, tint(stone, 0.8), 0, 12);
        still.box([0, 0.006, z], [0.2, 0.012, 0.07], tint(stone, 0.7));
      }
      // The city at the far end.
      still.box([0, HIGH / 2, -0.72], [0.62, HIGH, 0.34], [0.12, 0.13, 0.18]);
      for (let i = 0; i < 15; i++) {
        const x = -0.26 + (i % 8) * 0.073, z = i < 8 ? -0.8 : -0.68, h = between(0.12, 0.36) * (i < 8 ? 1 : 0.6);
        if (i >= 8 && Math.abs(x + 0.0) < 0.09) continue;
        still.box([x, HIGH + h / 2, z], [0.058, h, 0.06], tint([0.16, 0.19, 0.28], between(0.8, 1.3)));
        for (let y = 0.025; y < h - 0.01; y += 0.024) for (const s of [-1, 1]) for (const u of [-0.016, 0.004, 0.02]) if (kit.random() < 0.5) still.box([x + u, HIGH + y, z + s * 0.0305], [0.011, 0.011, 0.001], tint([1, 0.8, 0.46], between(0.35, 1)), LIGHT);
      }
      // Home: a room without walls, under a roof drawn by its beams.
      const wood = [0.5, 0.32, 0.18], floor = HIGH;
      still.box([0, HIGH / 2, 0.665], [0.7, HIGH, 0.45], [0.2, 0.15, 0.13]).box([0, floor + 0.001, 0.665], [0.68, 0.004, 0.43], [0.42, 0.26, 0.15]);
      for (let i = 0; i < 12; i++) still.box([-0.31 + i * 0.0565, floor + 0.0035, 0.665], [0.054, 0.002, 0.425], tint([0.48, 0.3, 0.17], between(0.85, 1.12)));
      for (const z of [0.462, 0.868]) {
        for (const s of [-1, 1]) still.tube([[s * 0.32, floor, z], [s * 0.32, floor + 0.25, z], [0, floor + 0.4, z]], z < 0.5 ? 0.0085 : 0.005, wood, 0, 6);
        still.tube([[-0.32, floor + 0.25, z], [0.32, floor + 0.25, z]], z < 0.5 ? 0.006 : 0.0035, wood, 0, 6);
      }
      for (const [x, y] of [[-0.32, 0.25], [0, 0.4], [0.32, 0.25]]) still.tube([[x, floor + y, 0.45], [x, floor + y, 0.88]], 0.006, wood, 0, 6);
      still.tube([[0.2, floor + 0.39, 0.53], [0.2, floor + 0.31, 0.53]], 0.0015, [0.2, 0.2, 0.2], 0, 5);
      const bulb = node();
      bulb.tube([[0.2, floor + 0.325, 0.53], [0.2, floor + 0.3, 0.53]], [0.008, 0.036], [0.7, 0.35, 0.2], 0, 14).ball([0.2, floor + 0.297, 0.53], 0.016, [1, 0.8, 0.5], LIGHT);
      // The bed, a low table and shelves on which the sweets gather over the years.
      still.box([-0.21, floor + 0.022, 0.68], [0.16, 0.036, 0.3], tint(wood, 0.8)).box([-0.21, floor + 0.05, 0.68], [0.15, 0.024, 0.29], [0.82, 0.8, 0.76]).box([-0.21, floor + 0.075, 0.532], [0.16, 0.12, 0.012], tint(wood, 0.9));
      still.ball([-0.21, floor + 0.064, 0.572], 0.036, [0.95, 0.93, 0.88], 0, 0.4);
      still.box([-0.095, floor + 0.03, 0.585], [0.06, 0.056, 0.06], wood);
      still.box([0.235, floor + 0.05, 0.72], [0.15, 0.008, 0.13], wood);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) still.box([0.235 + a * 0.064, floor + 0.024, 0.72 + b * 0.054], [0.008, 0.048, 0.008], tint(wood, 0.7));
      const quilts = [[1, 0.66, 0.25], [0.28, 0.5, 0.85]].map(c => node().tube([[-0.21, floor + 0.062, 0.625], [-0.21, floor + 0.063, 0.63], [-0.21, floor + 0.062, 0.81], [-0.21, floor + 0.058, 0.825]], [0.02, 0.05, 0.058, 0.01], c, SOFT, 14));
      // Sweets: small sugar stars in a clear bag.
      const sweets = parent => {
        const bag = node(parent), colors = [[1, 0.5, 0.6], [1, 0.9, 0.4], [0.5, 0.9, 1], [0.7, 1, 0.6], [1, 1, 0.95]];
        for (let i = 0; i < 9; i++) {
          const at = [between(-0.013, 0.013), 0.008 + (i % 3) * 0.009, between(-0.013, 0.013)], c = colors[i % 5];
          bag.ball(at, 0.0045, c, LIGHT, 1, 5);
          for (const n of [[0, 0, 1], [1, 0, 0], [0, 1, 0]]) bag.leaf(at, n, 0.009, c, LIGHT);
        }
        bag.tube([[0, 0.034, 0], [0, 0.04, 0], [0, 0.048, 0]], [0.013, 0.004, 0.012], [1, 0.95, 0.85], SOFT, 8);
        return bag;
      };
      const gifts = [0, 1, 2].map(() => sweets());

      const taxi = car({ paint: [1, 0.56, 0.08], sign: [1, 0.86, 0.45] });
      const father = person({ coat: [0.25, 0.4, 0.62], legs: [0.16, 0.16, 0.2] });
      const old = person({ coat: [0.3, 0.42, 0.55], hair: [0.62, 0.62, 0.64], legs: [0.16, 0.16, 0.2] });
      const mother = person({ coat: [0.86, 0.42, 0.42], hair: [0.36, 0.32, 0.32], long: true, skirt: true });
      const child = person({ coat: [1, 0.82, 0.35], big: 1.4 }), teen = person({ coat: [0.9, 0.9, 0.95], big: 1.12 }), grown = person({ coat: [0.2, 0.62, 0.5] });

      const SIZE = 1.2;
      const visit = from => route([[from, 0.045, 0.4], [from + 0.3, 0.045, 0.4], [from + 2.3, -0.035, 0.6], [from + 5, -0.035, 0.6], [from + 5.2, -0.035, 0.6], [from + 7, 0.045, 0.4]], SIZE);
      const visits = [visit(12), visit(32.4)];
      const home = route([[39.5, 0.02, -0.52], [40, 0.02, -0.52], [51.4, 0.02, 0.46], [52.6, 0.0, 0.62], [60, 0, 0.62]], SIZE);
      // The taxi's place along the bridge.
      const drive = [[0.6, 11.8, -0.5, 0.29, 0], [19.2, 24.6, 0.29, -0.5, 1], [25.2, 32, -0.5, 0.29, 0], [39.6, 45.5, 0.29, -0.5, 1]];

      return (t, s, time) => {
        const night = ease(0, 1.4, t) * (1 - ease(58, 59.8, t)), warmth = ease(51, 53.5, t) * (1 - ease(57, 59.9, t));
        s.sky = [0.72, 0.8, 1.05].map(x => x * mix(0.9, 1.7, night)); s.sun = 0.3 + 0.35 * night; s.cold = 0.55 * (1 - warmth) * night;
        s.lamp = 0.8; s.bloom = 0.55 + 0.45 * warmth; s.mine = [night];
        still.glow = 0.3 + 0.7 * night;
        bulb.glow = night * (1.1 + 0.2 * warmth);
        s.lamps = [{ at: [0.12, floor + 0.27, 0.64], color: [1, 0.68, 0.36].map(x => x * night * (1.9 + 0.5 * warmth)), reach: 0.34 }];
        for (const z of [-0.36, -0.08, 0.2]) s.lamps.push({ at: [0, HIGH + 0.16, z], color: [0.9, 0.55, 0.25].map(x => x * night * 1.1), reach: 0.17 });

        // The taxi keeps to its side of the road; at each end it turns out of sight, among the houses.
        let z = -0.5, way = 0;
        drive.forEach(([a, b, from, to, back]) => { if (t >= a) { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); z = mix(from, to, mix(x, x * x * (3 - 2 * x), 0.5)); way = back; } });
        const turned = way ? ease(19.2, 20.4, t) * (t < 30 ? 1 : 0) + ease(39.6, 40.8, t) : 0;
        taxi.drive({ at: [0.045 * (1 - 2 * turned), HIGH + 0.002, z], turn: Math.PI * turned, size: 0.78, driven: way ? -z : z, show: ease(-0.5, -0.46, z) * night });
        taxi.lamps.glow = taxi.tail.glow = 1; taxi.top.glow = 1.1;
        if (z > -0.49) s.lamps.push({ at: [0.045 * (1 - 2 * turned), HIGH + 0.05, z + (way ? -0.15 : 0.15)], color: [1, 0.85, 0.6].map(x => x * 0.9 * night), reach: 0.09 });

        // He comes in, puts something down beside the bed, and looks for a while.
        const which = t < 26 ? 0 : 1, begin = [12, 32.4][which], w = visits[which](t), bow = span(begin + 2.3, begin + 3, begin + 3.4, begin + 4, t), look = span(begin + 2.6, begin + 3.4, begin + 5, begin + 5.4, t);
        const inside = t > begin - 0.1 && t < begin + 7.1;
        father.pose({ at: [w.x, floor + 0.004, w.z], face: w.face - 0.8 * look, size: SIZE, walk: w.walk, stride: w.stride, show: inside ? ease(begin - 0.1, begin + 0.3, t) * (1 - ease(begin + 6.7, begin + 7.1, t)) : 0,
          lean: 0.55 * bow, right: 0.9 * (1 - ease(begin + 3.2, begin + 4, t)) + 0.3 * bow, nod: 0.35 * look });
        gifts.forEach((g, i) => {
          const at = [12, 32.4, 52][i], put = [[-0.108, floor + 0.058, 0.575], [-0.085, floor + 0.058, 0.6], [0.2, floor + 0.054, 0.72]][i];
          let from, show;
          if (i < 2) { const v = visits[i](t); from = [v.x - 0.035, floor + 0.125, v.z + 0.05]; show = t > at + 0.4 ? 1 : 0; if (t > at + 2.3) from = [-0.07, floor + 0.09, 0.6]; }
          else { const v = home(t); from = [v.x + 0.035, floor + 0.11, v.z + 0.07]; show = t > 40.4 ? 1 : 0; }
          g.set({ at: mix(from, put, ease(at + (i < 2 ? 2.6 : 2.4), at + 3.5, t)), show: show * (1 - ease(58.4, 59.6, t)), size: i < 2 ? 1.7 : 2, glow: 0.9 + 0.2 * Math.sin(time * 2 + i) });
        });

        // The one who sleeps there, older each time it is seen.
        const lying = (who, size, show) => {
          who.pose({ at: [-0.21, floor + 0.075, 0.575 + 0.2 * size], size, show, leftOut: 0.05, rightOut: 0.05 });
          who.root.tip = -Math.PI / 2 + 0.1; who.root.size = size * (1 + 0.004 * Math.sin(time * 1.6));
        };
        lying(child, 0.62, t < 25 ? night : 0);
        lying(teen, 1.02, t > 25 && t < 45 ? 1 : 0);
        quilts.forEach((q, i) => q.set({ show: (t < 25) === (i === 0) ? night : 0, size: [1, 1 + 0.02 * Math.sin(time * 1.6), 1] }));
        const h = home(t), met = ease(52.4, 53.2, t);
        grown.pose({ at: [h.x, floor + 0.004, h.z], face: h.face + 0.55 * met, size: SIZE * 1.04, walk: h.walk, stride: h.stride, right: 0.9 - 0.2 * met, left: 0.5 * met, nod: 0.25 * met, show: t > 39.5 ? ease(39.6, 40.4, t) * (1 - ease(58.6, 59.7, t)) : 0 });
        const there = ease(45.6, 47, t) * (1 - ease(58.6, 59.7, t)), wave = span(48.5, 49.3, 51.4, 52.2, t);
        old.pose({ at: [0.12, floor + 0.004, 0.66], face: Math.PI + 0.5 + 0.5 * met, size: SIZE, show: there, left: 0.7 * met, right: (2.5 + 0.2 * Math.sin(time * 6)) * wave + 0.4 * met });
        mother.pose({ at: [-0.105, floor + 0.004, 0.7], face: Math.PI - 0.4 - 0.4 * met, size: SIZE * 0.95, show: there, left: 0.6 * met, right: 0.9 * met });
      };
    }
  });
})();
