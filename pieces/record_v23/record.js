// record_v23: two people who know from the start when it will be over. One candle is all the time
// they have. A moth knows what the flame is and still comes nearer. When the wax has run out it
// is morning, and all that is left is to wish the other one well.
(function () {
  "use strict";

  const LOOP = 58, tau = Math.PI * 2, OUT = 41.5;

  window.recordStage({
    length: LOOP,
    spin: t => -tau * t / LOOP,
    vinyl: { base: "#0b0c14", line: "#171927", gap: "#06070c", ink: "#33384f", bright: "#59617f", paper: "#17131b" },
    // mine: 0 light, 1 how far the candle reaches, 2 candle, 3 morning.
    surface: `
      vec2 e = vPos.xz; float far = length(e), soft = noise(q * 9.) * .5 + noise(q * 32.) * .5;
      vec3 night = vec3(.028, .034, .07) * (.7 + .7 * soft) + vec3(.05, .06, .11) * groove;
      float ring = smoothstep(mine[1] + .05, mine[1] - .22, far + .03 * soft);
      vec3 warm = vec3(.62, .3, .1) * ring * (.35 + .65 * exp(-far * 3.2)) * (.65 + .5 * groove + .3 * soft) * mine[2];
      warm += vec3(.7, .34, .1) * line(far - mine[1] + .03, .012) * .35 * mine[2];
      float path = exp(-pow(e.x / (.13 + .22 * (1. - e.y)), 2.)) * smoothstep(1., -1., e.y);
      vec3 dawn = mix(vec3(.36, .19, .22), vec3(.6, .36, .22), smoothstep(.5, -.9, e.y)) * (.5 + .4 * soft + .3 * groove) + vec3(1., .6, .28) * path * (.3 + .5 * groove);
      seen = mix(seen, (night * (1. - .7 * mine[3]) + warm + dawn * mine[3]) * mine[0] + seen * .22 * (1. - mine[3]), smoothstep(.2, .23, d));`,
    build(kit) {
      const { node, person, steam, between, random, mix, ease, span, polar, LIGHT, SOFT } = kit;
      // ---- The candle. It is one unit tall and only gets shorter.
      const R = 0.082, WAX = [0.93, 0.85, 0.72], TALL = 0.46, LOW = 0.026;
      node(null, true).tube([[0, 0, 0], [0, 0.004, 0], [0, 0.016, 0], [0, 0.017, 0]], [0.15, 0.165, 0.172, 0.001], [0.62, 0.47, 0.25], 0, 32);
      const candle = node(null, true).tube([[0, 0, 0], [0, 0.97, 0], [0, 1, 0], [0, 0.985, 0]], [R * 1.05, R, R * 0.93, 0.001], WAX, SOFT, 28);
      const drips = Array.from({ length: 13 }, (_, i) => { const a = i / 13 * tau + between(-0.15, 0.15), l = between(0.18, 0.75), x = Math.sin(a) * R, z = Math.cos(a) * R, r = between(0.008, 0.014); return node(candle).tube([[x * 0.93, 1, z * 0.93], [x * 1.02, 0.97, z * 1.02], [x * 1.05, 1 - l * 0.9, z * 1.05], [x * 1.06, 1 - l, z * 1.06]], [r * 0.7, r, r * 1.05, 0.002], [0.97, 0.9, 0.78], SOFT, 7); });
      const pool = node(null, true).tube([[0, 0.016, 0], [0, 0.021, 0], [0, 0.026, 0]], [0.13, 0.118, 0.001], [0.95, 0.87, 0.75], SOFT, 30);
      const top = node(null, true).tube([[0, -0.004, 0], [0.001, 0.014, 0], [0.005, 0.028, 0]], [0.0035, 0.0032, 0.0022], [0.13, 0.09, 0.08], 0, 6), fire = node(top).set({ at: [0.004, 0.02, 0] });
      const tongue = (h, w, c) => node(fire).tube([0, 0.08, 0.22, 0.42, 0.65, 0.86, 1].map(x => [0, x * h, 0]), [0.35, 0.8, 1, 0.86, 0.52, 0.2, 0.01].map(x => x * w), c, LIGHT, 12);
      const flames = [tongue(0.13, 0.027, [1, 0.5, 0.14]), tongue(0.095, 0.0285, [1, 0.78, 0.32]), tongue(0.055, 0.0292, [1, 0.95, 0.75])], smoke = steam(8, true);
      // The time that was set: small candles round the edge, one gone after another.
      const hours = Array.from({ length: 16 }, (_, i) => { const root = node().set({ at: polar(i / 16 * tau + 0.2, 0.84) }), h = 0.05 + 0.02 * (i % 3); root.tube([[0, 0, 0], [0, 0.004, 0], [0, 0.008, 0]], [0.03, 0.028, 0.001], [0.5, 0.38, 0.2], 0, 12).tube([[0, 0.005, 0], [0, h, 0], [0, h, 0]], [0.0165, 0.0155, 0.001], WAX, SOFT, 10); return { root, flame: node(root).set({ at: [0, h + 0.004, 0] }).tube([0, 0.2, 0.5, 0.8, 1].map(x => [0, x * 0.036, 0]), [0.003, 0.0085, 0.0068, 0.003, 0.0003], [1, 0.72, 0.3], LIGHT, 8), at: 5 + i * 2.25 }; });
      // ---- The moth.
      const moth = node(null, true), wing = side => { const n = node(moth), c = [0.78, 0.86, 1], p = (x, z) => [side * x, 0, z]; for (const [points, col] of [[[[0.003, 0.012], [0.05, 0.034], [0.062, 0.022], [0.052, -0.004], [0.004, -0.004]], c], [[[0.004, -0.003], [0.044, -0.008], [0.043, -0.03], [0.022, -0.042], [0.003, -0.018]], [0.62, 0.72, 0.95]]]) for (let i = 2; i < points.length; i++) n.quad([p(...points[0]), p(...points[i - 1]), p(...points[i]), p(...points[i])], col, SOFT, 0.25); for (const [x, z, r] of [[0.044, 0.016, 0.0065], [0.03, -0.02, 0.005]]) n.ball([side * x, 0.0015, z], [r, 0.0012, r], [1, 0.75, 0.4], LIGHT, 0.7, 8); return n; };
      const wings = [wing(1), wing(-1)]; moth.tube([[0, 0, 0.018], [0, 0, 0.008], [0, 0, -0.006], [0, 0, -0.03]], [0.003, 0.0062, 0.0055, 0.0015], [0.85, 0.82, 0.8], SOFT, 8); for (const x of [-1, 1]) moth.tube([[0, 0, 0.018], [x * 0.007, 0.004, 0.028], [x * 0.014, 0.004, 0.032]], 0.0008, [0.85, 0.82, 0.8], SOFT, 4);
      const dust = Array.from({ length: 90 }, () => ({ n: node(null, true).ball([0, 0, 0], 0.0048, [1, 0.78, 0.4], LIGHT, 1, 5), p: random(), a: random() * tau, r: between(0.2, 1), v: between(0.7, 1.3) }));
      const sun = node(null, true).ball([0, 0, 0], 0.24, [1, 0.62, 0.3], LIGHT, 1, 22), birds = [[-0.3, 0.5, 0], [-0.4, 0.55, 1], [-0.22, 0.57, 2]].map(([x, y, w]) => ({ x, y, w, sides: [1, -1].map(k => node(null, true).tube([[0, 0, 0], [k * 0.02, 0.008, 0], [k * 0.038, 0, 0]], [0.0025, 0.002, 0.0005], [0.35, 0.2, 0.25], SOFT, 4)) }));

      const he = person({ still: true, coat: [0.3, 0.44, 0.72], hair: [0.12, 0.09, 0.09], legs: [0.2, 0.2, 0.28] }), she = person({ still: true, coat: [0.96, 0.9, 0.82], hair: [0.3, 0.16, 0.1], long: true, skirt: true, legs: [0.95, 0.76, 0.62] });

      return (t, s, time) => {
        const on = ease(0, 1.5, t) * (1 - ease(56, 57.8, t)), anew = ease(55.4, 57.6, t), burn = Math.min(1, Math.max(0, (t - 2) / (OUT - 2))), tall = mix(mix(TALL, LOW, Math.pow(burn, 0.9)), TALL, anew), last = span(37, 38, OUT - 0.6, OUT, t), flick = 1 + 0.06 * Math.sin(time * 11) + 0.05 * Math.sin(time * 17.3) - last * (0.25 + 0.25 * Math.sin(time * 14)), lit = ease(0.6, 2, t) * (1 - ease(OUT - 0.5, OUT, t)), dawn = ease(OUT + 0.2, OUT + 6, t) * (1 - ease(55.6, 57.8, t));
        s.sky = mix([0.8, 0.76, 0.95], [1.35, 1, 0.95], dawn).map(x => x * mix(0.7, 1, on)); s.sun = 0.1 + 0.6 * dawn; s.cold = 0.8 * on * (1 - dawn); s.lamp = 1 - 0.65 * s.cold; s.bloom = 1 - 0.85 * on * (1 - 0.8 * dawn); s.mirror = 0.3;
        const reach = mix(0.86, 0.34, burn); s.mine = [mix(0.6, 1, on), reach * (1 + 0.012 * Math.sin(time * 9)), lit * flick, dawn];
        candle.set({ at: [0, 0.012, 0], size: [1, tall, 1], lit: 0.05 + 0.1 * lit }); drips.forEach((n, i) => { n.lit = 0.05 + 0.1 * lit; }); pool.set({ size: [0.8 + 0.42 * burn * (1 - anew), 1, 0.8 + 0.42 * burn * (1 - anew)], lit: 0.04 + 0.06 * lit });
        top.at = [0, tall + 0.01, 0]; fire.set({ size: [1, 1, 1].map(x => x * 1.25 * lit * mix(1, 0.72, last)), roll: 0.07 * Math.sin(time * 3.1) + 0.05 * Math.sin(time * 7.7), show: lit > 0.02 ? 1 : 0 }); flames.forEach((n, i) => n.set({ size: [1, flick + 0.05 * Math.sin(time * 13 + i), 1], glow: 0.95 + 0.1 * i })); smoke([0, tall + 0.04, 0], 1.5 * span(OUT, OUT + 0.5, OUT + 4, OUT + 7, t), time, 0.35, 0.02);
        hours.forEach(({ flame, at }, i) => { const k = ease(0.3 + i * 0.05, 1.2 + i * 0.05, t) * (1 - ease(at, at + 0.8, t)); flame.set({ size: Math.max(0.001, k * (1 + 0.1 * Math.sin(time * 9 + i))), show: k > 0.02 ? 1 : 0, glow: 1 }); });

        // ---- The moth comes nearer, startles, and comes nearer again.
        const near = ease(3, 38, t), shyly = 0.13 * (span(14, 15, 17, 19, t) + span(25, 25.8, 27, 29, t)), end = ease(38.4, OUT, t), way = time * 0.95 + 1.2 * near, r = mix(mix(0.62, 0.14, near) + shyly, 0.012, end), fy = tall + 0.1 + 0.05 * Math.sin(time * 1.7) * (1 - end)  - 0.2 * (1 - near), M = [Math.sin(way) * r, fy, Math.cos(way) * r * 0.85], alive = ease(2, 3.4, t) * (1 - ease(OUT - 0.3, OUT + 0.1, t)), flap = 0.35 + 0.75 * Math.sin(time * 15);
        moth.set({ at: M, turn: way + tau / 4 + 0.9 * near, tip: -0.35, size: 2.1, show: alive, lit: 0.3 + 0.2 * near, tint: [1, 0.72, 0.36], mix: 0.55 * near }); wings.forEach((n, i) => { n.roll = (i ? -1 : 1) * flap; });
        s.lamps = [{ at: [0, tall + 0.09, 0.02], still: true, color: [2.1, 1.12, 0.45].map(x => x * lit * flick), reach: mix(0.42, 0.24, burn) }, { at: [0, 0.3, 0.75], still: true, color: mix([0.72, 0.55, 0.5], [0.85, 0.6, 0.5], dawn).map(x => x * on), reach: 0.4 }, { at: [0, 0.3, -0.62], still: true, color: [1.5, 0.75, 0.35].map(x => x * dawn), reach: 0.36 }];

        // ---- The two in its light: closer as it gets smaller, then up, and apart.
        const S = 1.5, close = ease(15, 18, t), up = ease(34, 35.6, t), hug = span(36, 37.4, 41.4, 43, t), leave = ease(45.6, 54.6, t), going = span(45.6, 46.2, 53.8, 54.6, t), wave = span(47, 48, 52.6, 53.8, t), turnBack = span(49, 49.6, 50.8, 51.4, t), talk = span(6, 7, 13, 14, t), shuffle = Math.sin(close * Math.PI);
        const X = mix(mix(0.27, 0.075, close), 0.062, hug), Z = mix(0.3, 0.33, close), showing = ease(0.6, 2, t) * on;
        he.pose({ at: [-X, 0.002, Z], size: S, show: showing, fold: 1 - up, face: mix(mix(0.9, 0.2, close), mix(tau / 4, 2.35, ease(45.8, 47.5, t)), up), look: 0.25 * talk * Math.sin(time * 0.9) + 0.5 * close * (1 - up), nod: 0.08 + 0.12 * hug + 0.25 * span(53, 54, 57, 58, t) + 0.05 * Math.sin(time * 3) * talk, tilt: -0.14 * close * (1 - up), lean: 0.05 + 0.1 * hug,
          right: mix(0.75, 0.6, close) * (1 - up) + 1.3 * hug, left: (0.75 + 0.35 * talk * Math.sin(time * 2.2)) * (1 - up) + 1.15 * hug + 2.7 * wave, leftBend: 0.35 * (1 - up) + 0.55 * hug, rightBend: 0.35 * (1 - up) + 0.55 * hug, rightOut: 0.12 + 0.25 * close * (1 - up), leftOut: 0.12 + (0.25 + 0.28 * Math.sin(time * 6)) * wave, walk: close * 9, stride: 0, lit: 0.03 });
        const P = [mix(X, 0.16, leave) + 0.24 * Math.sin(leave * Math.PI), mix(Z, -0.74, leave)], heading = Math.PI - 0.5 * Math.cos(leave * Math.PI);
        she.pose({ at: [P[0], 0.002, P[1]], size: S * 0.95, show: showing * (1 - ease(53.6, 55.2, t)), fold: 1 - up, face: mix(mix(-0.9, -0.2, close), mix(-tau / 4 + tau, heading, ease(45, 46.4, t)) - tau * (1 - up), up), look: -0.25 * talk * Math.sin(time * 1.1) - 0.45 * close * (1 - up) + 1.3 * turnBack, nod: 0.08 + 0.1 * hug + 0.05 * Math.sin(time * 3 + 2) * talk, tilt: 0.24 * close * (1 - up), lean: 0.05 + 0.08 * hug,
          left: mix(0.75, 0.6, close) * (1 - up) + 1.15 * hug, right: 0.75 * (1 - up) + 1.3 * hug + 2.5 * turnBack, leftBend: 0.35 * (1 - up) + 0.55 * hug, rightBend: 0.35 * (1 - up) + 0.55 * hug, leftOut: 0.12 + 0.25 * close * (1 - up), rightOut: 0.12 + 0.25 * turnBack * Math.sin(time * 6), walk: leave * 26, stride: going * 0.65, lit: 0.03 });

        // What the moth was goes along with the one who leaves.
        const free = ease(OUT - 0.1, OUT + 0.4, t) * (1 - ease(54, 56, t)), follow = ease(OUT + 1, 47.5, t);
        dust.forEach(({ n, p, a, r: q, v }) => { const x = (time * 0.16 * v + p) % 1, burst = ease(OUT, OUT + 1.6, t), c = mix([0, 0.13, 0], [P[0], 0.2, P[1]], follow * q); n.set({ at: [c[0] + Math.sin(a + x * 2) * 0.17 * burst * (0.3 + x), c[1] + (0.32 * x - 0.06) * burst, c[2] + Math.cos(a + x * 2) * 0.17 * burst * (0.3 + x)], show: free * Math.sin(x * Math.PI), glow: 1.15 }); });
        sun.set({ at: [0.12, mix(-0.26, 0.13, dawn), -0.9], show: dawn > 0.01 ? 1 : 0, glow: 0.95 * mix(0.6, 1, dawn) });
        birds.forEach(({ x, y, w, sides }) => sides.forEach((n, k) => n.set({ at: [x + (t - 47) * 0.05, y + 0.02 * Math.sin(time + w), -0.55], roll: (k ? 1 : -1) * 0.45 * Math.sin(time * 6 + w), show: dawn * ease(46, 48, t), size: 1.2 })));
      };
    }
  });
})();
