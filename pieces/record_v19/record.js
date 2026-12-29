// record_v19: a dream left somewhere by mistake, like something forgotten in a taxi. The empty
// car goes round and round the wet record with the dream still shining on its back seat, and
// passes the one who lost it. It is never quite caught, but it has not gone out either.
(function () {
  "use strict";

  const LOOP = 56, tau = Math.PI * 2, WALK = 0.475, LANE = 0.7;
  const ease = (a, b, t) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
  // The record turns only as fast as the one who lost the dream walks.
  const turned = t => 0.04 * t / LOOP + 0.09 * ease(7.6, 10.6, t) + 0.52 * (0.5 * ease(20, 37, t) + 0.5 * Math.max(0, Math.min(1, (t - 20) / 17))) + 0.35 * ease(47, 56, t);
  // The taxi on its own way round: [time, laps, laps per second].
  const WAY = [[0, 0, 0], [6, 0, 0], [12, 0.45, 0.095], [18.6, 1, 0.085], [27, 1.58, 0.06], [35, 2, 0.06], [42, 3 - 0.012, 0], [47.4, 3 - 0.012, 0], [56, 3.5, 0.09]];
  const drive = t => {
    let i = 1; while (i < WAY.length - 1 && t > WAY[i][0]) i++;
    const [a, p, u] = WAY[i - 1], [b, q, v] = WAY[i], d = b - a, x = Math.max(0, Math.min(1, (t - a) / d)), y = x * x, z = y * x;
    return tau * ((2 * z - 3 * y + 1) * p + (z - 2 * y + x) * d * u + (3 * y - 2 * z) * q + (z - y) * d * v);
  };

  window.recordStage({
    length: LOOP,
    spin: t => -tau * turned(t),
    vinyl: { base: "#08090e", line: "#13151f", gap: "#040508", ink: "#343a50", bright: "#525b7c", paper: "#1c1f2c" },
    label(ink, m) { ink.fillStyle = "#c93f3f"; ink.beginPath(); ink.arc(0, 0, m * 0.93, 0, 7); ink.fill(); ink.fillStyle = "#1c1f2c"; ink.beginPath(); ink.arc(0, 0, m * 0.85, 0, 7); ink.fill(); },
    // A wet road. mine: 0 light, 1 rain, 2-3 where the dream is.
    surface: `
      vec2 e = vPos.xz; float road = smoothstep(.142, .136, abs(d - .665)), walk = smoothstep(.053, .048, abs(d - .475)), rough = noise(q * 60.) * .5 + noise(q * 17.) * .5;
      vec3 ground = mix(vec3(.03, .035, .05), vec3(.045, .05, .068), rough);
      ground = mix(ground, vec3(.13, .135, .16) * (.7 + .5 * rough) * (1. - .5 * step(.93, fract(atan(q.y, q.x) * 12.73))), walk);
      ground = mix(ground, vec3(.5, .5, .46), (line(d - .795, .005) + line(d - .65, .005) * step(.5, fract(atan(q.y, q.x) * 6.366))) * .75);
      // Puddles take the colors of the signs.
      float pool = smoothstep(.5, .68, noise(q * 6.5 + 3.)), shiver = noise(vec2(e.x * 34., e.y * 9. - uTime * .6));
      vec3 neon = vec3(1., .16, .5) * exp(-pow((e.x + .34) * 4.5, 2.)) + vec3(.1, .7, 1.) * exp(-pow((e.x - .36) * 4.5, 2.)) + vec3(1., .55, .15) * exp(-pow(e.x * 6., 2.)) * .5;
      ground += neon * smoothstep(-.2, .5, e.y) * exp(-max(e.y - .4, 0.) * 2.2) * (.06 + .3 * pool) * smoothstep(.3, .75, shiver);
      // Rings where the drops fall.
      for (int k = 0; k < 2; k++) {
        vec2 c = q * (15. + 7. * float(k)), cell = floor(c); float own = hash(cell + float(k) * 17.), age = fract(uTime * 1.1 + own * 7.);
        vec2 at = fract(c) - .5 - (vec2(hash(cell + 3.), hash(cell + 8.)) - .5) * .4;
        ground += vec3(.4, .5, .65) * line(length(at) - age * .34, .05) * (1. - age) * mine[1] * .4 * step(.25, own);
      }
      vec2 s = e - vec2(mine[2], mine[3]); ground += vec3(1., .74, .36) * smoothstep(.65, 1.2, mine[0]) * exp(-dot(s, s) * 14.) * (.1 + .35 * pool + .15 * shiver);
      seen = mix(seen, ground * mine[0] + seen * .4, smoothstep(.215, .235, d));`,
    build(kit) {
      const { node, person, car, between, random, mix, span, polar, tint, LIGHT, GLASS, SOFT } = kit;
      const NEON = [[1, 0.2, 0.55], [0.15, 0.8, 1], [1, 0.62, 0.18], [0.65, 0.35, 1], [0.3, 1, 0.65]];
      // ---- Dark buildings with signs that are only shapes.
      const signs = [];
      for (let i = 0; i < 10; i++) {
        const a = (i + 0.5) / 10 * tau, n = node().set({ at: polar(a, 0.315), turn: a }), w = 0.165, d = 0.12, h = between(0.13, 0.36), c = tint([0.24, 0.23, 0.28], between(0.7, 1.2));
        n.box([0, h / 2, 0], [w, h, d], c).box([0, h + 0.006, 0], [w * 1.04, 0.012, d * 1.04], tint(c, 1.4)).box([w * 0.2, h + 0.025, 0], [0.03, 0.03, 0.03], tint(c, 0.8));
        for (let y = 0.075; y < h - 0.03; y += 0.036) for (const x of [-0.055, -0.02, 0.015, 0.05]) n.box([x, y, d / 2 + 0.001], [0.018, 0.019, 0.002], random() < 0.3 ? [0.75, 0.6, 0.35] : [0.07, 0.08, 0.12], 0);
        n.box([0, 0.026, d / 2 + 0.002], [w * 0.8, 0.044, 0.003], tint(NEON[(i + 2) % 5], 0.35), LIGHT).box([0, 0.054, d / 2 + 0.012], [w * 0.9, 0.006, 0.026], tint(c, 1.6));
        const sign = node(n).set({ at: [i % 2 ? 0.045 : -0.045, Math.max(0.13, h * 0.68), d / 2 + 0.016] }), col = NEON[i % 5], tube = (points, k = col) => sign.tube(points.map(([x, y]) => [x, y, 0]), 0.0034, k, LIGHT, 6), round = (r, from = 0, to = tau, x = 0, y = 0) => Array.from({ length: 19 }, (_, j) => { const b = mix(from, to, j / 18); return [x + Math.cos(b) * r, y + Math.sin(b) * r]; });
        sign.box([0, 0, -0.008], [0.078, 0.086, 0.006], [0.05, 0.05, 0.07]);
        [() => { tube(round(0.026)); tube([[0, 0], [0, 0.017]], NEON[1]); tube([[0, 0], [0.012, -0.006]], NEON[1]); },
          () => { tube([[-0.026, 0.024], [0.026, 0.024], [0, -0.004], [-0.026, 0.024]]); tube([[0, -0.004], [0, -0.028]]); tube([[-0.013, -0.029], [0.013, -0.029]]); },
          () => { tube([[-0.02, 0.014], [-0.017, -0.024], [0.015, -0.024], [0.018, 0.014], [-0.02, 0.014]]); tube(round(0.009, -1.4, 1.4, 0.018, -0.004)); tube([[-0.006, 0.02], [-0.002, 0.03]], NEON[0]); },
          () => { tube([[-0.028, -0.012], [-0.01, 0.014], [0.006, -0.012], [0.028, 0.018]]); tube([[-0.028, -0.026], [0.028, -0.026]], NEON[2]); },
          () => { tube(round(0.028, 1.1, 5.2)); tube(round(0.02, 1.3, 5, 0.012, 0)); }][i % 5]();
        signs.push({ sign, w: i * 1.7 });
      }
      for (let i = 0; i < 9; i++) { const a = (i + 0.2) / 9 * tau, p = polar(a, 0.86), q = polar(a, 0.79); node().tube([p, [p[0], 0.25, p[2]], [q[0], 0.265, q[2]]], 0.0045, [0.22, 0.23, 0.28], 0, 6).ball([q[0], 0.258, q[2]], 0.012, [1, 0.85, 0.6], LIGHT, 0.7, 7); }
      // ---- The taxi and what is on its back seat.
      const taxi = car({ paint: [0.36, 0.42, 0.5], roof: [0.5, 0.56, 0.64], sign: [1, 0.12, 0.1], clear: true, still: true });
      taxi.root.box([0, 0.066, -0.054], [0.086, 0.012, 0.03], [0.2, 0.14, 0.13]).box([0, 0.074, -0.074], [0.086, 0.028, 0.01], [0.2, 0.14, 0.13]).box([0, 0.052, 0], [0.1145, 0.006, 0.2], [0.85, 0.25, 0.2]);
      const dream = node(taxi.root), core = node(dream).ball([0, 0, 0], 0.0125, [1, 0.86, 0.5], LIGHT, 1, 10), rays = node(dream);
      for (let i = 0; i < 9; i++) { const u = kit.unit([between(-1, 1), between(-0.3, 1), between(-1, 1)]); rays.tube([u.map(v => v * 0.015), u.map(v => v * 0.024), u.map(v => v * 0.031)], [0.0006, 0.0016, 0.0003], [1, 0.8, 0.4], LIGHT, 5); }
      const motes = Array.from({ length: 26 }, () => ({ n: node(null, true).ball([0, 0, 0], 0.0062, [1, 0.8, 0.42], LIGHT, 1, 5), p: random(), w: random() * tau, v: between(0.6, 1.2) }));
      const others = Array.from({ length: 5 }, (_, i) => ({ one: car({ paint: [[0.16, 0.18, 0.25], [0.25, 0.14, 0.16], [0.13, 0.2, 0.22]][i % 3], still: true }), from: (i + 0.35 * (i % 2)) / 5 * tau }));
      const lost = person({ coat: [0.86, 0.76, 0.5], legs: [0.13, 0.14, 0.2], hair: [0.12, 0.09, 0.1], still: true });
      lost.body.tube([[0, 0.172, -0.022], [0, 0.186, -0.026], [0, 0.196, -0.02]], [0.018, 0.022, 0.008], [0.8, 0.7, 0.45], SOFT, 10).tube([[0, 0.178, 0], [0, 0.187, 0]], [0.0205, 0.0155], [0.95, 0.45, 0.3], SOFT, 12);
      const rain = Array.from({ length: 250 }, () => ({ n: node(null, true).box([0, 0, 0], [0.0016, 0.046, 0.0016], [0.6, 0.72, 0.95], LIGHT), at: polar(random() * tau, Math.sqrt(random()) * 1.02), p: random(), v: between(0.9, 1.25) }));

      return (t, s, time) => {
        const on = ease(0, 1.4, t) * (1 - ease(54, 55.8, t)), wet = 1 - 0.72 * span(38.5, 42, 47.5, 51, t), a = drive(t), near = Math.exp(-Math.pow(Math.atan2(Math.sin(a), Math.cos(a)) * 2.2, 2)), stop = span(40.6, 42.4, 47.2, 48.6, t);
        s.sky = [1.35, 1.35, 1.6].map(x => x * mix(0.55, 1, on)); s.sun = 0.14; s.cold = 0.6 * on * (1 - 0.75 * stop); s.lamp = 1 - 0.55 * s.cold; s.bloom = 1 - on * (0.9 - 0.75 * stop); s.mirror = 0.55; s.groove = 0.6;
        signs.forEach(({ sign, w }) => { sign.glow = on * (0.95 + 0.12 * Math.sin(time * 1.4 + w)) + 0.12; });
        const p = polar(a, LANE), size = 1.08, bump = 0.001 * Math.sin(time * 19) * (stop > 0.9 || t < 6 ? 0.3 : 1);
        taxi.drive({ at: [p[0], 0.001 + bump, p[2]], turn: a + tau / 4, size, driven: a * LANE, show: on });
        const vacant = ease(4.6, 5.2, t); taxi.top.glow = 0.12 + 1.15 * vacant; taxi.lamps.glow = 1; taxi.tail.glow = t < 6 || stop > 0.3 && t < 47.4 ? 1.35 : 0.5;
        const pulse = 1 + 0.12 * Math.sin(time * 2.2) + 0.5 * stop, shine = on * (0.85 + 0.35 * stop);
        dream.set({ at: [0, 0.094, -0.034], size: 1.7 + 0.4 * stop }); core.set({ size: pulse, glow: 1.25 }); rays.set({ turn: time * 0.6, tip: 0.3 * Math.sin(time * 0.7), size: pulse, glow: 1.2 });
        const back = [p[0] - Math.cos(a) * 0.047, 0.1, p[2] + Math.sin(a) * 0.047];
        s.mine = [mix(0.6, 1.25, on), wet * on, back[0], back[2]];
        s.lamps = [
          { at: back, still: true, color: [1.25, 0.85, 0.4].map(x => x * shine), reach: 0.13 + 0.05 * stop },
          { at: [p[0] + Math.cos(a) * 0.2, 0.05, p[2] - Math.sin(a) * 0.2], still: true, color: [0.8, 0.72, 0.6].map(x => x * on), reach: 0.08 },
          { at: [-0.36, 0.24, 0.42], still: true, color: [1.3, 0.25, 0.7].map(x => x * on), reach: 0.2 }, { at: [0.38, 0.24, 0.4], still: true, color: [0.2, 0.85, 1.3].map(x => x * on), reach: 0.2 },
          { at: [0, 0.42, 0.95], still: true, color: [0.8, 0.8, 0.95].map(x => x * on), reach: 0.3 }, { at: [0, 0.3, -0.6], still: true, color: [0.7, 0.45, 0.9].map(x => x * on), reach: 0.25 }];

        // ---- The one who gets out, and notices too late.
        const S = 1.36, out = ease(2, 4, t), feel = span(7, 7.5, 8.3, 8.8, t), call = span(8.4, 9, 10.8, 11.6, t) + span(16.6, 17.4, 19.2, 20.2, t), low = span(20, 22, 33, 34.6, t), stare = span(33.4, 34.2, 36, 37, t), lean = span(42, 43.2, 46.4, 47.4, t);
        const step = turned(t) * tau * WALK / (0.2 * S) * tau, walking = Math.max(span(7.6, 7.9, 10.2, 10.8, t) * 1.15, span(20, 21, 36, 37, t) * 0.75, ease(47.4, 48.4, t) * 0.9);
        // Eyes follow the taxi whenever it is close.
        const to = Math.atan2(p[0], p[2] - WALK), follow = Math.atan2(Math.sin(to - tau / 4), Math.cos(to - tau / 4)), see = Math.max(near * (1 - low), stare, lean);
        const face = mix(mix(0.15, tau / 4, ease(6.4, 7.8, t)), 0.12, Math.max(span(10.6, 12, 19.6, 21, t), span(37, 39, 46.6, 48, t)));
        lost.pose({ at: [mix(-0.05, 0, out), 0.002, mix(0.575, WALK, out) + 0.075 * lean], size: S, show: ease(1.9, 2.5, t) * (1 - ease(54, 55.6, t)), face, walk: step + out * 9, stride: Math.max(walking, Math.sin(out * Math.PI) * 0.7), lean: 0.12 * low + 0.42 * lean + 0.14 * walking * (t < 12 ? 1 : 0),
          nod: 0.42 * low + 0.3 * feel + 0.28 * lean - 0.08 * call, look: Math.max(-1.1, Math.min(1.1, follow - (face - tau / 4))) * see * (1 - lean) + 0.7 * Math.sin(time * 3) * feel,
          right: 0.5 * feel + 0.25 * low, left: 0.5 * feel + 2.6 * call + 0.25 * low + 1.05 * lean, leftOut: 0.12 + 0.3 * Math.sin(time * 6) * call, leftBend: 0.2 + 1.2 * feel + 0.3 * low, rightBend: 0.2 + 1.2 * feel + 0.3 * low, lit: 0.05 + 0.08 * lean });
        others.forEach(({ one, from }, i) => { const b = from - t * tau * 3 / LOOP; one.drive({ at: polar(b, 0.595, 0.001), turn: b - tau / 4, size: 0.9, driven: t * 0.2, show: on * (1 - span(38 + i * 0.3, 40, 48, 50, t)) }); one.lamps.glow = 0.75; one.tail.glow = 0.55; });
        motes.forEach(({ n, p: q, w, v }) => { const x = (time * 0.13 * v + q) % 1, k = 0.35 + 0.65 * stop; n.set({ at: [back[0] + Math.sin(w + x * 3) * (0.02 + 0.13 * x * k), 0.115 + x * 0.36 * k, back[2] + Math.cos(w + x * 3) * (0.02 + 0.1 * x * k)], show: on * Math.sin(x * Math.PI) * (0.35 + 0.65 * stop), glow: 1.2 }); });
        rain.forEach(({ n, at, p: q, v }, i) => { const x = (time * 1.25 * v + q) % 1; n.set({ at: [at[0] - 0.05 * x, 0.92 * (1 - x) + 0.012, at[2]], roll: -0.055, show: on * (i / 250 < wet * 1.05 ? 0.62 : 0), glow: 0.72 }); });
      };
    }
  });
})();
