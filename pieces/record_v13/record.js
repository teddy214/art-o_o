// record_v13: every person is a universe of their own, and the night is beautiful because of
// their lights rather than the stars. Windows come on one by one in a dark town on the record;
// the lights rise out of them and turn into a galaxy over someone who sits on a roof.
(function () {
  "use strict";

  const LOOP = 56, tau = Math.PI * 2;

  window.recordStage({
    length: LOOP,
    spin: t => -tau * 2 * t / LOOP + 0.3,
    vinyl: { base: "#080a16", line: "#141a30", gap: "#04050c", ink: "#37426c", bright: "#56669c", paper: "#1b1a3f" },
    // Rings of a planet system.
    label(ink, m) {
      for (const [r, c] of [[0.95, "#3b3a78"], [0.93, "#1b1a3f"], [0.7, "#4c4a8c"], [0.68, "#1b1a3f"], [0.45, "#5f5ba5"], [0.43, "#1b1a3f"], [0.2, "#ffd98c"]]) { ink.fillStyle = c; ink.beginPath(); ink.arc(0, 0, m * r, 0, 7); ink.fill(); }
      for (const [a, r, s, c] of [[0.6, 0.94, 0.07, "#8fd0ff"], [2.9, 0.69, 0.09, "#ff9fb4"], [4.6, 0.44, 0.05, "#b9ffcf"], [4.1, 0.94, 0.05, "#ffc46e"]]) { ink.fillStyle = c; ink.beginPath(); ink.arc(Math.cos(a) * r * m, Math.sin(a) * r * m, s * m, 0, 7); ink.fill(); }
    },
    // The streets become another sky. mine: 0 windows, 1 the galaxy.
    surface: `
      vec2 cell = floor(q * 34.), at = fract(q * 34.) - .5; float own = hash(cell);
      vec3 hue = .6 + .4 * cos(6.283 * (own * 7. + vec3(0., .33, .67)));
      float star = step(.72, own) * exp(-dot(at, at) * 45.) * (.6 + .4 * sin(uTime * 2. + own * 90.));
      float turn_ = 2.6 * log(d + .1) - uTime * .35; float arm = pow(.5 + .5 * cos(2. * (atan(q.y, q.x) - turn_)), 3.) * (.4 + .6 * noise(q * 13.));
      seen += hue * star * (.1 + .9 * mine[1]) * smoothstep(.2, .3, d) + mix(vec3(.5, .25, .75), vec3(.2, .4, 1.), smoothstep(.2, .9, d)) * arm * mine[1] * .34;
      seen += vec3(1., .6, .3) * mine[0] * .035 * (.4 + groove);`,
    build(kit) {
      const { node, person, between, random, mix, ease, span, polar, tint, LIGHT, SOFT } = kit;
      const COLORS = [[1, 0.76, 0.4], [1, 0.86, 0.6], [0.6, 0.84, 1], [1, 0.62, 0.66], [0.7, 1, 0.8], [0.82, 0.7, 1], [1, 0.7, 0.35]];
      const town = node(), GROUPS = 42, groups = Array.from({ length: GROUPS }, (_, i) => ({ n: node(), on: 2.5 + 17 * i / GROUPS }));
      const spots = [];
      // Blocks: the tallest in the middle, so that all of them can be seen.
      const block = (x, z, w, d, h, turn) => {
        const c = Math.cos(turn), s = Math.sin(turn), place = (a, y, b) => [x + c * a + s * b, y, z - s * a + c * b], wall = tint([0.3, 0.32, 0.46], between(0.75, 1.15));
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        const side = (a, b, ya, yb, n, color, grow = 1) => n.quad([place(a[0] * w * grow, ya, a[1] * d * grow), place(b[0] * w * grow, ya, b[1] * d * grow), place(b[0] * w * grow, yb, b[1] * d * grow), place(a[0] * w * grow, yb, a[1] * d * grow)], color);
        corners.forEach((a, i) => { side(a, corners[(i + 1) % 4], 0, h, town, wall); side(a, corners[(i + 1) % 4], h, h + 0.012, town, tint(wall, 1.5), 1.04); });
        town.quad(corners.map(([a, b]) => place(a * w, h, b * d)), tint(wall, 0.8));
        town.box(place(w * 0.3, h + 0.014, d * 0.1), [0.022, 0.028, 0.022], tint(wall, 1.2));
        const STEP = 0.031, rows = Math.floor((h - 0.012) / STEP);
        corners.forEach((a, i) => {
          const b = corners[(i + 1) % 4], long = 2 * (a[0] === b[0] ? d : w), count = Math.floor(long / 0.031), out = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          for (let r = 0; r < rows; r++) for (let k = 0; k < count; k++) {
            const u = ((k + 0.5) / count - 0.5) * 2, along = [(b[0] - a[0]) / 2, (b[1] - a[1]) / 2], y = 0.02 + r * STEP, e = 0.0085 / (long / 2);
            const at = q => [out[0] * (w + 0.0012) + along[0] * w * q, out[1] * (d + 0.0012) + along[1] * d * q];
            const [p, q] = [at(u - e), at(u + e)], corner = [place(p[0], y, p[1]), place(q[0], y, q[1]), place(q[0], y + 0.019, q[1]), place(p[0], y + 0.019, p[1])];
            town.quad(corner, [0.05, 0.055, 0.09]);
            if (random() > 0.62) continue;
            const g = Math.floor(random() * GROUPS), color = COLORS[Math.floor(random() * COLORS.length)], lift = out.map(v => v * 0.001);
            groups[g].n.quad(corner.map(v => [v[0] + lift[0], v[1], v[2] + lift[1]]), color, LIGHT);
            const mid = at(u); spots.push({ at: place(mid[0] + out[0] * 0.006, y + 0.01, mid[1] + out[1] * 0.006), color, on: groups[g].on });
          }
        });
      };
      const TOP = 0.44;
      block(0, 0, 0.115, 0.1, TOP, 0.35);
      for (const [count, r, low, high, off] of [[6, 0.42, 0.2, 0.31, 0.2], [12, 0.75, 0.085, 0.2, 0]]) for (let i = 0; i < count; i++) {
        const a = (i + off) / count * tau, p = polar(a, r + between(-0.03, 0.03)); block(p[0], p[2], between(0.062, 0.1), between(0.05, 0.065), between(low, high), a + between(-0.2, 0.2));
      }
      // Street lamps and small round trees.
      for (let i = 0; i < 26; i++) { const p = polar((i + 0.5) / 26 * tau, 0.93); town.tube([p, [p[0], 0.03, p[2]]], 0.003, [0.2, 0.16, 0.15], 0, 5).ball([p[0], 0.045, p[2]], 0.022, [0.14, 0.27, 0.25], SOFT, 1.1, 6); }

      const seat = node().set({ at: [0, TOP + 0.012, 0] });
      const one = person({ parent: seat, coat: [0.95, 0.75, 0.4], hair: [0.12, 0.08, 0.1] });
      const heart = node(seat).ball([0, 0, 0], 0.016, [1, 0.86, 0.5], LIGHT, 1, 8);
      // Each of these leaves a window and finds its place in the galaxy.
      const stars = Array.from({ length: 560 }, (_, i) => {
        const from = spots[Math.floor(random() * spots.length)], k = random(), r = 0.05 + 0.74 * k, loose = between(-1, 1), a = -3.4 * Math.log(r + 0.12) + (i % 2) * Math.PI + loose * Math.abs(loose) * (1.5 - k * 0.6);
        const n = node().ball([0, 0, 0], between(0.0045, 0.008) * (i % 13 ? 1 : 1.5), from.color, LIGHT, 1, 5);
        // A few have a ring, like planets.
        if (i % 13 === 0) n.tube(Array.from({ length: 19 }, (_, j) => [Math.cos(j / 18 * tau) * 0.022, Math.sin(j / 18 * tau) * 0.006, Math.sin(j / 18 * tau) * 0.021]), 0.0014, from.color, LIGHT, 5);
        return { n, from: from.at, r, a, h: between(-0.03, 0.03) * (1.3 - k), go: 23 + 9 * random(), w: random() * tau, back: random() };
      });

      return (t, s, time) => {
        const on = ease(0, 1.6, t) * (1 - ease(53.6, 55.8, t)), town_ = ease(3, 22, t), sky = ease(24, 36, t) * (1 - ease(50.5, 55.4, t));
        s.sky = mix([2, 1.8, 1.7], [1.9, 1.7, 1.9], sky).map(x => x * mix(0.55, 1, on)); s.sun = 0.25; s.cold = 0.8 * on * (1 - 0.9 * sky); s.lamp = 1 - 0.55 * s.cold; s.bloom = 1 - 0.9 * on * (1 - ease(26, 38, t));
        s.mine = [town_ * on, sky];
        groups.forEach(({ n, on: when }, i) => {
          const lit = ease(when, when + 0.5, t) * (1 - ease(51 + i * 0.06, 52 + i * 0.06, t)); n.set({ show: lit > 0.01 ? 1 : 0, glow: lit * (0.95 + 0.12 * Math.sin(time * 1.1 + i)) });
        });
        const glow = ease(33, 37, t) * (1 - ease(52, 55, t)), up = ease(20, 24, t);
        const swing = span(38, 39.5, 50, 52, t);
        one.pose({ at: [0.02, -0.05 * 1.35 + 0.004, 0.085], face: 0.12, size: 1.35, sit: 1, show: on, nod: 0.25 * (1 - up) - 0.62 * up, look: 0.35 * Math.sin(time * 0.5) * up, lean: -0.16 * up,
          left: mix(0.35, -0.55, up) + 0.4 * swing, right: mix(0.35, -0.55, up) + 2.7 * span(36, 37.4, 41, 42.6, t) + 0.4 * swing, leftBend: 0.2, rightBend: 0.15, leftOut: 0.2, rightOut: 0.2, lit: 0.1 * on + 0.08 * glow });
        // The record turns, but this one keeps looking at us and at the sky.
        seat.turn = tau * 2 * t / LOOP - 0.3;
        heart.set({ at: [0.02, 0.2, 0.115], show: glow, size: 1 + 0.18 * Math.sin(time * 2.4), glow: 1.3 });
        s.lamps = [{ at: [0, TOP + 0.24, 0.16], still: true, color: [1.3, 0.95, 0.55].map(x => x * (0.4 * on + 0.4 * glow)), reach: 0.17 }];
        for (let i = 0; i < 6; i++) { const p = polar((i + 0.7) / 6 * tau, 0.58, 0.1); s.lamps.push({ at: p, color: tint(COLORS[i], 0.75 * ease(4 + i * 2.6, 8 + i * 2.6, t) * on), reach: 0.17 }); }
        stars.forEach(({ n, from, r, a, h, go, w, back }) => {
          const x = ease(go, go + 6.5, t), whirl = a - Math.max(0, t - 23) * 0.075, fade = 1 - ease(50.6 + back * 2.4, 52 + back * 3, t);
          const to = [Math.sin(whirl) * r, 0.6 + h + 0.06 * (1 - r) ** 4 + 0.012 * Math.sin(time + w), Math.cos(whirl) * r * 0.96], p = mix(from, to, x);
          p[1] += 0.1 * Math.sin(x * Math.PI);
          n.set({ at: p, show: t > go - 0.5 ? ease(go - 0.5, go, t) * fade : 0, size: 1 + 0.35 * x, glow: 1 + 0.3 * Math.sin(time * 2.2 + w), turn: w });
        });
      };
    }
  });
})();
