// record_v17: being in your early twenties is like having just got a driving licence: everybody
// else seems to know the way, and red, yellow and green all come at once. A small car on a ring
// road starts late, stops too often and freezes, and in the end goes on at its own pace.
(function () {
  "use strict";

  const LOOP = 54, tau = Math.PI * 2, ROAD = 0.66;
  const ease = (a, b, t) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
  // How far the small car has come. The record turns by just as much under it.
  const LEGS = [[1.6, 3, 0.012], [3.3, 9, 0.17], [15.2, 16, 0.008], [16.4, 20, 0.12], [21.2, 21.9, 0.012], [23, 23.6, 0.01], [24.8, 25.3, 0.008], [37.5, 53.4, 0.63]];
  const turned = t => LEGS.reduce((sum, [a, b, far]) => sum + far * ease(a, b, t), 0.03 * t / LOOP);

  window.recordStage({
    length: LOOP,
    spin: t => -tau * turned(t),
    vinyl: { base: "#26352b", line: "#33463a", gap: "#1b261f", ink: "#4f6a57", bright: "#79987f", paper: "#2a2c33" },
    // Red, yellow and green.
    label(ink, m) {
      ["#f0483e", "#ffc62e", "#35c46a"].forEach((c, k) => { ink.fillStyle = c; ink.beginPath(); ink.arc(Math.sin(k / 3 * tau) * m * 0.48, -Math.cos(k / 3 * tau) * m * 0.48, m * 0.32, 0, 7); ink.fill(); });
    },
    // mine: 0 light, 1-3 how strongly red, yellow and green fall on the town, 4 the muddle,
    // 5 white, 6 where the first crossing is.
    surface: `
      float angle = atan(q.x, q.y), turf = noise(q * 30.), road = smoothstep(.172, .164, abs(d - .66));
      vec3 green = mix(vec3(.13, .3, .13), vec3(.25, .45, .18), turf), grey = mix(vec3(.2, .21, .25), vec3(.27, .28, .32), noise(q * 80.));
      grey = mix(grey, vec3(.95), line(abs(d - .66) - .152, .006) * .85);
      grey = mix(grey, vec3(1., .8, .25), (line(d - .714, .007) + line(d - .606, .007)) * step(.45, fract(angle * 7.64)) * .9);
      // Four crossings.
      float at = abs(fract((angle - mine[6]) / 1.5708 + .5) - .5) * 1.5708 * d;
      grey = mix(grey, vec3(.92), smoothstep(.05, .047, at) * step(.5, fract(d * 20.)) * step(abs(d - .66), .15));
      vec3 ground = mix(green, grey, road); ground = mix(ground, vec3(.5, .5, .52), mine[5]);
      vec2 e = vPos.xz; float spin_ = atan(e.y, e.x) * 3. + d * 9. - uTime * 1.9;
      vec3 mud = vec3(1., .16, .1) * smoothstep(.1, 1., sin(spin_)) + vec3(1., .72, .05) * smoothstep(.1, 1., sin(spin_ + 2.09)) + vec3(.1, .9, .35) * smoothstep(.1, 1., sin(spin_ + 4.19));
      vec3 flood = vec3(1., .16, .1) * mine[1] + vec3(1., .72, .1) * mine[2] + vec3(.12, .95, .4) * mine[3];
      seen = mix(seen, ground * mix(.5, 1., lit) * mine[0] + seen * .15, smoothstep(.215, .235, d));
      seen += (flood * .3 * exp(-d * 1.4) + mud * mine[4] * .55 * smoothstep(1.1, .3, d)) * (.45 + .55 * groove);`,
    build(kit) {
      const { node, person, car, between, random, mix, span, polar, tint, LIGHT, SOFT } = kit;
      const FIRST = tau * turned(9) + 0.5;
      // ---- A town of toy blocks inside the ring, and low trees outside it.
      const town = node(), PAINT = [[1, 0.42, 0.36], [1, 0.76, 0.3], [0.36, 0.68, 0.95], [0.5, 0.82, 0.6], [0.95, 0.6, 0.78], [0.96, 0.92, 0.84]];
      for (let i = 0; i < 13; i++) {
        const a = (i + 0.5) / 13 * tau, r = 0.38 + 0.03 * (i % 2), n = node(town).set({ at: polar(a, r), turn: a }), w = between(0.1, 0.14), h = between(0.08, 0.2), d = between(0.08, 0.1), c = PAINT[i % 6];
        n.box([0, h / 2, 0], [w, h, d], c, SOFT);
        if (i % 3 === 0) n.slab([[-d * 0.6, h], [d * 0.6, h], [0, h + 0.06]], w * 1.08, PAINT[(i + 1) % 6], SOFT);
        else if (i % 3 === 1) n.box([0, h + 0.006, 0], [w * 1.06, 0.012, d * 1.08], [0.95, 0.95, 0.95], SOFT).box([w * 0.2, h + 0.03, 0], [0.03, 0.04, 0.03], PAINT[(i + 2) % 6], SOFT);
        else n.tube([[0, h, 0], [0, h + 0.001, 0], [0, h + 0.05, 0]], [0.001, w * 0.42, 0.002], PAINT[(i + 3) % 6], SOFT, 18);
        for (const s of [-1, 1]) { for (let y = 0.045; y < h - 0.02; y += 0.042) for (const x of [-0.3, 0, 0.3]) n.box([x * w, y, s * (d / 2 + 0.001)], [w * 0.17, 0.022, 0.002], [0.25, 0.36, 0.48], SOFT); n.box([0, 0.016, s * (d / 2 + 0.0015)], [0.022, 0.032, 0.002], [0.35, 0.2, 0.14], SOFT); }
      }
      for (let i = 0; i < 24; i++) { const p = polar((i + 0.5) / 24 * tau, i % 2 ? 0.9 : 0.93), h = between(0.03, 0.045); town.tube([p, [p[0], h, p[2]]], 0.005, [0.5, 0.33, 0.2], 0, 6).ball([p[0], h + 0.022, p[2]], between(0.024, 0.032), tint([0.36, 0.75, 0.35], between(0.8, 1.15)), SOFT, 1.1, 8); }
      // ---- Traffic lights: a huge one in the middle that faces us, and one at each crossing.
      const RYG = [[1, 0.16, 0.12], [1, 0.74, 0.1], [0.16, 0.95, 0.42]];
      const signal = (n, size, y) => {
        n.tube([[0, 0, 0], [0, y, 0]], 0.012 * size, [0.3, 0.32, 0.36], 0, 10).box([0, y + 0.16 * size, 0], [0.12 * size, 0.33 * size, 0.07 * size], [0.12, 0.13, 0.15]).box([0, y + 0.16 * size, 0], [0.13 * size, 0.34 * size, 0.045 * size], [0.95, 0.78, 0.2], SOFT);
        return RYG.map((c, k) => { const at = [0, y + (0.265 - k * 0.105) * size, 0.036 * size]; n.tube([[at[0], at[1] + 0.004 * size, at[2]], [at[0], at[1] + 0.004 * size, at[2] + 0.03 * size]], 0.05 * size, [0.08, 0.08, 0.1], 0, 20); return node(n).tube([[0, 0, 0], [0, 0, 0.014 * size], [0, 0, 0.02 * size]], [0.043 * size, 0.038 * size, 0.001], c, LIGHT, 22).set({ at }); });
      };
      const giant = node(null, true), big = signal(giant, 1.35, 0.13);
      const posts = [0, 1, 2, 3].map(i => { const a = FIRST + i * tau / 4 + 0.1, n = node().set({ at: polar(a, 0.86), turn: a - tau / 4 }); return { a, lights: signal(n, 0.42, 0.09) }; });
      // ---- The small car, and all the others.
      const mine_ = car({ paint: [0.55, 0.9, 0.86], open: true, still: true });
      mine_.root.box([0, 0.056, -0.132], [0.034, 0.024, 0.003], [1, 0.86, 0.1], SOFT).box([0, 0.056, 0.1305], [0.026, 0.018, 0.003], [1, 0.86, 0.1], SOFT);
      const driver = person({ parent: mine_.root, coat: [1, 0.55, 0.3], hair: [0.18, 0.1, 0.07], big: 1.25 });
      const puffs = kit.steam(6, true);
      const others = Array.from({ length: 9 }, (_, i) => {
        const one = car({ paint: PAINT[(i * 2 + (i > 2 ? 1 : 0)) % 6], roof: i % 3 ? undefined : [0.95, 0.95, 0.95], still: true });
        return { one, back: i % 3 === 2, from: i / 9 * tau, lane: i % 3 === 2 ? 0.778 : 0.545 };
      });
      const ducks = Array.from({ length: 5 }, (_, i) => {
        const n = node(), k = i ? 0.62 : 1, c = i ? [1, 0.86, 0.25] : [0.98, 0.97, 0.94];
        n.ball([0, 0.024 * k, 0], 0.021 * k, c, SOFT, 0.85, 8).ball([0, 0.026 * k, -0.016 * k], 0.012 * k, c, SOFT, 0.8, 6).ball([0, 0.052 * k, 0.014 * k], 0.0135 * k, c, SOFT, 1, 8).tube([[0, 0.05 * k, 0.024 * k], [0, 0.048 * k, 0.04 * k]], [0.0055 * k, 0.002 * k], [1, 0.5, 0.1], SOFT, 6);
        for (const s of [-1, 1]) n.ball([s * 0.0085 * k, 0.056 * k, 0.0225 * k], 0.0024 * k, [0.03, 0.03, 0.03], 0, 1, 5);
        return n;
      });
      const bits = Array.from({ length: 90 }, (_, i) => ({ n: node(null, true).leaf([0, 0, 0], [0, 0.6, 0.8], 0.0085, PAINT[i % 5], LIGHT), a: random() * tau, r: Math.sqrt(random()) * 0.9, p: random(), v: between(0.7, 1.3) }));

      return (t, s, time) => {
        const on = ease(0, 1.4, t) * (1 - ease(52.3, 53.8, t)), muddle = ease(19.5, 25, t) * (1 - ease(29.6, 32.4, t)), white = ease(29.5, 32.5, t) * (1 - ease(34.6, 38, t)), own = ease(38, 41, t) * (1 - ease(52, 53.8, t));
        // What the big light shows.
        const red = span(8, 8.5, 13.8, 14.2, t), yellow = Math.max(span(7, 7.4, 8, 8.4, t), span(19, 19.4, 21, 23, t)), green = Math.max(ease(1, 1.6, t) * (1 - ease(7, 7.3, t)), span(13.8, 14.2, 19, 19.4, t), ease(37.6, 38.6, t)) * (1 - ease(52, 53.8, t));
        const wild = k => muddle * Math.pow(0.5 + 0.5 * Math.sin(time * 3.1 + k * tau / 3), 2), calm = span(33, 35, 37, 38.4, t) * 0.45, show = [red + wild(0) + calm, yellow + wild(1) + calm, green + wild(2) + calm];
        big.forEach((n, k) => { n.glow = 0.14 + 1.15 * Math.min(1, show[k]); n.size = 1 + 0.06 * wild(k); });
        s.sky = mix([1.75, 1.75, 1.8], [1.7, 1.7, 1.8], white).map(x => x * mix(0.45, 1, on) * (1 - 0.45 * muddle)); s.sun = 0.95 * mix(0.35, 1, on) * (1 - 0.6 * muddle) * (1 - 0.4 * white); s.cold = 0.25 + 0.4 * muddle; s.lamp = 1 - 0.4 * muddle; s.bloom = 1 - 0.85 * Math.max(muddle, white) * (1 - own); s.groove = 0.3; s.mirror = 0.1;
        s.mine = [mix(0.42, 0.95, on) * (1 - 0.35 * muddle), red, yellow, green * 0.7, muddle, white, FIRST];
        town.set({ tint: [1, 1, 1], mix: white * 0.92 });
        kit.nodes.forEach(n => { if (n.parent === town) n.set({ tint: [1, 1, 1], mix: white * 0.92 }); });
        s.lamps = RYG.map((c, k) => ({ at: [0, 0.13 + (0.265 - k * 0.105) * 1.35, 0.14], still: true, color: tint(c, 1.5 * Math.min(1, show[k]) * on), reach: 0.24 }));
        s.lamps.push({ at: [0, 0.5, 1], still: true, color: [0.9, 0.85, 0.8].map(x => x * on), reach: 0.3 });
        posts.forEach(({ a, lights }) => {
          // Each of these turns green just before the small car gets there on its own way.
          const ahead = a - tau * turned(t), near = Math.atan2(Math.sin(ahead), Math.cos(ahead)), mine = own * (1 - ease(0.7, 1.5, Math.abs(near)));
          lights.forEach((n, k) => { n.glow = 0.14 + 1.1 * Math.min(1, k === 2 ? Math.max(green * (1 - own), mine) : show[k] + (k === 0 ? own * (1 - mine) * 0.8 : 0)); });
        });

        // ---- The small car: it jerks when it starts, and nods when it stops.
        const jerk = LEGS.slice(0, 7).reduce((sum, [a, b]) => sum + Math.exp(-Math.max(0, t - b) * 3) * Math.sin(Math.max(0, t - b) * 11) * (t > b ? 1 : 0) - 0.6 * span(a, a + 0.2, a + 0.3, a + 0.7, t), 0), moving = Math.min(1, (turned(t + 0.05) - turned(t - 0.05)) * 90);
        const shiver = 0.0012 * Math.sin(time * 30) * on * (1 - white);
        mine_.drive({ at: [0.004 * jerk, 0.002 + shiver, 0.655 + 0.012 * Math.sin(t * 1.7) * moving * (1 - own)], turn: tau / 4 + 0.05 * Math.sin(t * 1.7 + 1) * moving * (1 - own), tip: 0.05 * jerk, size: 1.12, driven: tau * turned(t) * ROAD, show: on, lit: 0.08 });
        mine_.tail.glow = moving > 0.3 ? 0.35 : 1.3; mine_.lamps.glow = 0.9;
        const panic = span(21.5, 23, 28.6, 30, t), blank = span(29.6, 31, 34, 35.2, t), glad = ease(39, 41, t) * on;
        driver.pose({ at: [0.022, -0.026, -0.032], size: 0.84, sit: 1, show: 1, look: (0.95 * Math.sin(time * 3.6) * panic + 0.5 * Math.sin(time * 1.5) * (1 - blank) * (1 - own) + 0.3 * Math.sin(time * 0.7) * own) * (1 - blank), nod: 0.12 - 0.3 * jerk - 0.4 * blank - 0.1 * glad, lean: 0.22 * (1 - own) * (1 - blank) - 0.05,
          left: mix(1.15, 2.55, panic), right: mix(1.15, 2.55, panic), leftBend: mix(0.3, 1.2, panic), rightBend: mix(0.3, 1.2, panic), leftOut: 0.05 + 0.2 * panic, rightOut: 0.05 + 0.2 * panic });
        puffs([-0.17, 0.05, 0.665], on * (0.5 + 0.8 * Math.abs(jerk)) * (1 - white), time, 0.09, 0.012);

        // The others: they pass on the inside, or come the other way. Red stops them too.
        const flow = 0.62 * (t < 8.4 ? t : t < 14 ? 8.4 + (1 - Math.exp(-(t - 8.4) * 2)) * 0.5 : t - 5.1) + 6.2 * ease(20, 32, t) - 0.38 * 0.62 * Math.max(0, t - 36);
        others.forEach(({ one, back, from, lane }, i) => {
          const a = back ? from - flow * 0.9 - tau * turned(t) : from + flow * 0.8, calm_ = 1 - ease(29.2, 31, t) * (1 - ease(38, 41, t));
          one.drive({ at: polar(a, lane, 0.001), turn: a + (back ? -tau / 4 : tau / 4), size: 0.92, driven: flow, show: on * calm_, lit: 0.05 }); one.lamps.glow = 0.9; one.tail.glow = red > 0.5 ? 1.3 : 0.4;
        });
        // Ducks use the crossing while it is red.
        ducks.forEach((n, i) => { const x = ease(8.9, 14.4, t - i * 0.42 + 0.4), r = mix(0.93, 0.47, x), w = Math.sin(time * 11 + i); n.set({ at: polar(FIRST + 0.012 * Math.sin(i * 3), r, 0.004 + 0.003 * Math.abs(w)), turn: FIRST + Math.PI, roll: 0.13 * w, size: 1.35, show: ease(8, 8.8, t) * (1 - ease(14.6 + i * 0.3, 15.4 + i * 0.3, t)) }); });
        bits.forEach(({ n, a, r, p, v }) => { const x = (time * 0.09 * v + p) % 1; n.set({ at: [Math.sin(a + x) * r, 0.62 * (1 - x), Math.cos(a + x) * r], turn: time * v * 2, tip: time * v * 2.3, show: own * ease(0, 0.1, x) * (1 - ease(0.94, 1, x)) * 0.95, glow: 1 }); });
      };
    }
  });
})();
