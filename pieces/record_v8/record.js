// record_v8: a parting at the edge of a black hole, the line from behind which nothing can be
// seen or sent back. The two thank each other with small lights before one of them crosses it,
// and past the edge there is not an end but a new light.
(function () {
  "use strict";

  const LOOP = 56, tau = Math.PI * 2;

  window.recordStage({
    length: LOOP,
    spin: t => -tau * 4 * t / LOOP,
    vinyl: { base: "#07060c", line: "#15121f", gap: "#030206", ink: "#4a3f62", bright: "#6d5a8c", paper: "#000" },
    // The disk of fire around the hole. mine: 0 its heat, 1 the light beyond, 2 a wave going out.
    surface: `
      float turn_ = 1.1 / (d + .12) - uTime * .9; vec2 w = vec2(cos(turn_) * q.x - sin(turn_) * q.y, sin(turn_) * q.x + cos(turn_) * q.y);
      float dust = noise(vec2(d * 60., 3.) + w * 5.) * .6 + noise(vec2(d * 23., 9.) + w * 9.) * .4;
      float near = exp(-max(d - .24, 0.) * 4.2), fire = pow(dust, 2.2) * near * smoothstep(.2, .27, d);
      vec3 hot = mix(vec3(.5, .13, .5), vec3(1., .5, .16), smoothstep(.2, .75, near)); hot = mix(hot, vec3(1., .88, .66), smoothstep(.72, 1., near));
      vec3 dawn = mix(vec3(.2, .45, 1.), vec3(1., .83, .6), smoothstep(.1, .8, near));
      seen = seen * smoothstep(.2, .34, d) + hot * fire * 2.6 * mine[0] + dawn * (pow(dust, 1.6) * (near * 1.7 + .16)) * mine[1];
      seen += vec3(1., .75, .5) * exp(-pow((d - .235) * 85., 2.)) * (mine[0] + mine[1]) * .8;
      seen += mix(vec3(1.), dawn, .4) * exp(-pow((d - mine[2]) * 16., 2.)) * .8 * mine[3];
      vec2 cell = floor(q * 60.); float star = step(.985, hash(cell)) * smoothstep(.45, .1, length(fract(q * 60.) - .5)) * smoothstep(.3, .6, d);
      seen += vec3(.7, .8, 1.) * star * (.35 + .3 * sin(uTime * 2. + hash(cell + 4.) * 40.));`,
    build(kit) {
      const { node, person, between, random, mix, ease, span, polar, tint, LIGHT, GLASS, SOFT } = kit;
      const hole = node(null, true), halo = node(null, true), glow = node(null, true);
      hole.ball([0, 0, 0], 0.2, [0, 0, 0], LIGHT, 1, 28);
      // The light behind the hole, bent up and over it. It always faces the camera.
      const ring = (n, radius, thick, c) => n.tube(Array.from({ length: 73 }, (_, i) => [Math.cos(i / 72 * tau) * radius, Math.sin(i / 72 * tau) * radius, 0]), thick, c, LIGHT, 8);
      ring(halo, 0.214, 0.0045, [1, 0.86, 0.62]);
      for (let k = 0; k < 9; k++) ring(glow, 0.236 + k * 0.0105, 0.0022, mix([1, 0.62, 0.25], [0.5, 0.15, 0.42], k / 8));
      halo.set({ at: [0, 0, 0], tip: -0.62 }); glow.set({ at: [0, 0, 0], tip: -0.62 });
      // Loose stones and stars going round, each belt at its own pace.
      const belts = [0, 1, 2, 3].map(k => {
        const belt = node(null, true);
        for (let i = 0; i < 26; i++) {
          const r = between(0.42, 0.95), p = polar(random() * tau, r, between(0.03, 0.34) * (1.1 - r * 0.6));
          if (i % 4) belt.leaf(p, [0, 0.6, 0.8], between(0.004, 0.009), tint([0.8, 0.88, 1], between(0.5, 1.2)), LIGHT);
          else belt.ball([p[0], p[1] * 0.5, p[2]], between(0.008, 0.02), [0.34, 0.27, 0.33], 0, between(0.6, 1), 5);
        }
        return belt;
      });
      const suit = (c, trim) => {
        const who = person({ coat: c, legs: c, skin: [0.95, 0.8, 0.66], hair: [0.14, 0.09, 0.08], still: true });
        who.head.ball([0, 0.026, 0], 0.036, [0.7, 0.85, 1], GLASS, 1, 14).tube([[0, -0.004, 0], [0, 0.002, 0]], [0.027, 0.03], c, SOFT, 14);
        who.body.box([0, 0.152, -0.033], [0.044, 0.056, 0.024], tint(c, 0.8)).box([0, 0.15, 0.027], [0.022, 0.014, 0.008], trim, LIGHT);
        who.body.tube([[0, 0.118, 0], [0, 0.124, 0]], [0.0265, 0.0265], trim, SOFT, 12);
        return who;
      };
      const stays = suit([0.9, 0.92, 1], [0.3, 0.75, 1]), goes = suit([1, 0.86, 0.8], [1, 0.45, 0.4]);
      // What they give each other: small lights, one for everything there is to be thankful for.
      const thanks = Array.from({ length: 10 }, (_, i) => node(null, true).ball([0, 0, 0], 0.013, i % 2 ? [1, 0.6, 0.45] : [0.5, 0.82, 1], LIGHT, 1, 8));
      const trail = Array.from({ length: 26 }, () => node(null, true).ball([0, 0, 0], 0.007, [1, 0.85, 0.6], LIGHT, 1, 5));

      return (t, s, time) => {
        const night = ease(0, 1.6, t) * (1 - ease(53.6, 55.8, t));
        const cross = ease(24.5, 34, t), beyond = ease(34.5, 38.5, t) * (1 - ease(52.5, 55.6, t)), apart = ease(17, 21, t);
        s.sky = mix([0.7, 0.75, 1], [1.5, 1.4, 1.35], beyond).map(x => x * (0.35 + 0.65 * night)); s.sun = 0.35; s.mirror = 0.3;
        s.cold = ease(1, 5, t) * (1 - beyond) * night; s.bloom = mix(1, 0.2 + 0.8 * beyond, ease(2, 8, t) * (1 - ease(52.5, 55.6, t))); s.lamp = 1 - 0.45 * s.cold;
        const heat = (0.35 + 0.65 * night) * (1 - 0.9 * beyond);
        s.mine = [heat, beyond, 0.2 + Math.max(0, t - 34.5) * 0.19, t > 34.5 ? 1 - ease(36, 39, t) : 0];
        s.lamps = [{ at: [0, 0.16, 0], still: true, color: mix([1.7, 0.75, 0.35].map(x => x * heat), [2.3, 1.9, 1.5], beyond), reach: 0.42 },
          { at: [0, 0.4, 1.05], still: true, color: [3.4, 3.3, 3.5].map(x => x * night), reach: 0.3 }];
        hole.set({ size: 1 + 0.05 * beyond * Math.sin(time * 1.4), tint: [1.25, 1.02, 0.74], mix: beyond });
        halo.set({ glow: 0.35 + 0.65 * night, size: 1 + 0.28 * beyond }); glow.set({ glow: heat * 0.9, show: 1 - beyond, size: 1 + 0.012 * Math.sin(time * 2) });
        belts.forEach((b, i) => b.set({ turn: tau * (i + 2) * t / LOOP, show: 0.35 + 0.65 * night, glow: 0.7 + 0.3 * Math.sin(time * 1.3 + i * 2) }));

        const bob = k => 0.045 + 0.014 * Math.sin(time * 1.1 + k), SIZE = 1.42;
        const hold = 1 - apart, talk = span(8, 9, 15, 16.5, t), wave = span(19, 20, 23.4, 24.4, t);
        // The one who stays, on the left; at the end this one too turns to the light and goes on.
        const on = ease(43, 52, t);
        const a = [mix(-0.085, -0.24, apart) - 0.18 * on, bob(0) + 0.05 * on, mix(0.6, 0.63, apart) + 0.03 * on];
        const sent = span(35.5, 36.5, 41, 42.5, t);
        stays.pose({ at: a, size: SIZE, face: mix(mix(0.35, 1.25, ease(5, 8, t)), Math.PI - 0.35, ease(23, 26, t)) + (-0.75 - Math.PI + 0.35 + 0.35) * ease(42, 44.5, t), show: night,
          left: 0.15 + 0.1 * Math.sin(time) + 1.2 * talk * (0.8 + 0.2 * Math.sin(time * 2)), right: mix(0.1, 1.15, talk) + 2.45 * Math.max(wave, sent), rightOut: 0.55 * hold * (1 - talk) + 0.35 * Math.sin(time * 5) * Math.max(wave, sent) + 0.1,
          look: -0.3 * talk, tilt: 0.05 * Math.sin(time * 0.8), walk: time * 2, stride: 0.5 * span(43, 44, 52, 54, t) });
        // The one who goes: slower and redder the nearer it gets, as things look from outside.
        let b = [mix(0.085, 0.2, apart), bob(2), mix(0.6, 0.52, apart)];
        b = mix(b, [0.02, 0.1, 0.19], cross);
        const out = ease(37.5, 52, t), risen = t > 36;
        if (risen) b = [mix(0.03, 0.36, out), 0.2 + 0.2 * Math.sin(out * Math.PI * 0.62), mix(0, -0.4, out)];
        const stretch = 1 + 0.55 * ease(28, 34, t) * (risen ? 0 : 1), size = SIZE * (risen ? 0.6 + 0.35 * ease(37, 40, t) : 1 - 0.3 * cross);
        goes.pose({ at: b, size, face: risen ? 2.6 + 0.3 * Math.sin(out * 3) : mix(mix(-0.35, -1.25, ease(5, 8, t)), Math.PI, ease(23.6, 26, t)), show: risen ? ease(37, 38.6, t) * night : night * (1 - ease(32.6, 34.6, t)),
          right: 0.2 + 1.2 * talk * (0.8 + 0.2 * Math.sin(time * 2 + 2)) + (risen ? 0.6 : 0), left: mix(0.1, 1.15, talk) + 2.45 * wave + 0.5 * cross * (risen ? 1.2 : 1), leftOut: 0.55 * hold * (1 - talk) + 0.35 * Math.sin(time * 5 + 1) * wave + 0.1 + (risen ? 0.9 : 0.3 * cross), rightOut: 0.12 + (risen ? 0.9 : 0.3 * cross),
          look: 0.3 * talk, tilt: -0.05 * Math.sin(time * 0.9), lean: risen ? 0.25 : 0.1 * cross, walk: time * 2.2, stride: risen ? 0.35 : 0 });
        goes.root.size = [size / Math.sqrt(stretch), size * stretch, size / Math.sqrt(stretch)];
        const red = risen ? 0 : ease(27, 33.5, t);
        for (const n of goes.parts) n.set({ tint: [1, 0.16, 0.06], mix: 0.85 * red, lit: 0.6 * red });

        thanks.forEach((n, i) => {
          const from = 8.6 + i * 0.75, x = ease(from, from + 1.5, t), way = i % 2 ? 1 : -1, end = way > 0 ? a : b;
          const p = [way * mix(0.055, -0.055, x) + (a[0] + b[0]) / 2, 0.24 + 0.09 * Math.sin(x * Math.PI), 0.63];
          // Afterwards they keep circling the one who got them.
          const k = ease(from + 1.5, from + 3, t), spin = time * 1.3 + i * 1.26, keep = [end[0] + 0.075 * Math.sin(spin), end[1] + 0.16 + 0.05 * Math.sin(i * 2 + time), end[2] + 0.075 * Math.cos(spin)];
          n.set({ at: mix(p, keep, k), show: ease(from - 0.3, from, t) * night * (way < 0 && t > 32 && t < 38 ? 0 : 1), glow: 1.1 + 0.3 * Math.sin(time * 3 + i) });
        });
        trail.forEach((n, i) => {
          const back = out - 0.012 * (i + 1), p = [mix(0.03, 0.36, back), 0.27 + 0.2 * Math.sin(back * Math.PI * 0.62), mix(0, -0.4, back)];
          n.set({ at: p, show: back > 0 ? night * (1 - i / 28) : 0, size: 1.1 - i * 0.03, glow: 1.1 - i * 0.03 });
        });
      };
    }
  });
})();
