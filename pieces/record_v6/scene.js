// record_v6 scene: builds every shape as plain triangles, once, at load.
// Units: the record has radius 1 and lies on y = 0; the camera looks from +z.
window.buildRecordScene = function () {
  "use strict";
  const tau = Math.PI * 2;
  let seed = 90210;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const between = (a, b) => a + (b - a) * random();
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const sub = (a, b) => add(a, b, -1);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const d = Math.hypot(...a) || 1; return a.map(x => x / d); };
  const tint = (c, k) => c.map(x => x * k);

  // What a vertex belongs to; the shaders animate and color each kind.
  const KIND = {
    plain: 0, petal: 10, globe: 11, arm: 12, vinyl: 13, bead: 14, window: 18, solid: 20,
    person: 25, light: 27, sketch: 30, paper: 31, jet: 32, trail: 33, thing: 34
  };

  // Interleaved: position 3, normal 3, color 3, pivot 3, info 3 (kind, random, extra).
  function mesh() {
    const data = [], index = [];
    let count = 0;
    const m = {
      vertex(p, n, c, pivot, kind, rand = 0, extra = 0) {
        data.push(...p, ...n, ...c, ...pivot, kind, rand, extra);
        return count++;
      },
      face(...i) { index.push(...i); },
      quad(points, n, c, pivot, kind, rand, extra) {
        const i = points.map(p => m.vertex(p, n, c, pivot, kind, rand, extra));
        index.push(i[0], i[1], i[2], i[0], i[2], i[3]);
      },
      box(center, size, c, kind = 0, pivot = [0, 0, 0], rand = 0, extra = 0) {
        for (let axis = 0; axis < 3; axis++) for (const s of [-1, 1]) {
          const u = (axis + 1) % 3, v = (axis + 2) % 3, n = [0, 0, 0];
          n[axis] = s;
          m.quad([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
            const p = [...center];
            p[axis] += s * size[axis] / 2; p[u] += a * size[u] / 2; p[v] += b * size[v] / 2;
            return p;
          }), n, c, pivot, kind, rand, extra);
        }
      },
      // A round tube through points, with a radius at each.
      tube(points, radii, sides, c, kind = 0, pivot = [0, 0, 0], rand = 0, extra = 0) {
        const rings = points.map((p, i) => {
          const along = unit(sub(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]));
          const u = unit(cross(along, Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(along, u);
          return Array.from({ length: sides + 1 }, (_, s) => {
            const a = s / sides * tau, n = add(tint(u, Math.cos(a)), v, Math.sin(a));
            return m.vertex(add(p, n, radii[i]), n, c, pivot, kind, rand, extra);
          });
        });
        for (let i = 1; i < rings.length; i++) for (let s = 0; s < sides; s++) {
          const [a, b] = [rings[i - 1], rings[i]];
          index.push(a[s], a[s + 1], b[s + 1], a[s], b[s + 1], b[s]);
        }
      },
      ball(center, radius, c, kind = 0, pivot = [0, 0, 0], rand = 0, stretch = 1, detail = 14, extra = 0) {
        const rows = [];
        for (let i = 0; i <= detail; i++) {
          const a = i / detail * Math.PI, row = [];
          for (let j = 0; j <= detail * 2; j++) {
            const b = j / detail / 2 * tau, n = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
            row.push(m.vertex([center[0] + n[0] * radius, center[1] + n[1] * radius * stretch, center[2] + n[2] * radius],
              n, c, pivot, kind, rand, extra));
          }
          rows.push(row);
        }
        for (let i = 0; i < detail; i++) for (let j = 0; j < detail * 2; j++) {
          index.push(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i][j], rows[i + 1][j + 1], rows[i + 1][j]);
        }
      },
      // A small diamond-shaped leaf at p, facing roughly along n.
      leaf(p, n, size, c, kind, pivot, rand, extra) {
        const u = unit(cross(n, [between(-1, 1), between(-1, 1), between(-1, 1)])), v = cross(n, u);
        m.quad([add(p, u, size), add(p, v, size * 0.55), add(p, u, -size), add(p, v, -size * 0.55)],
          n, c, pivot, kind, rand, extra);
      },
      done: () => ({ data: new Float32Array(data), index: new Uint32Array(index) })
    };
    return m;
  }

  // ---- The record itself -------------------------------------------------
  const record = mesh();
  // Record, label and glowing beads around the platter.
  const center = record.vertex([0, 0, 0], [0, 1, 0], [1, 1, 1], [0, 0, 0], KIND.vinyl);
  const rim = [];
  for (let i = 0; i <= 128; i++) {
    const a = i / 128 * tau;
    rim.push(record.vertex([Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [1, 1, 1], [0, 0, 0], KIND.vinyl));
  }
  for (let i = 0; i < 128; i++) record.face(center, rim[i], rim[i + 1]);
  for (let i = 0; i < 128; i++) {
    const [a, b] = [i, i + 1].map(k => k / 128 * tau), n = [Math.cos(a), 0, Math.sin(a)];
    record.quad([[a, 0], [b, 0], [b, -0.05], [a, -0.05]].map(([t, y]) =>
      [Math.cos(t) * (1 - y * 0.6), y, Math.sin(t) * (1 - y * 0.6)]), n, [0.05, 0.045, 0.045], [0, 0, 0], KIND.plain);
  }
  for (let i = 0; i < 110; i++) {
    const a = i / 110 * tau, w = 0.013;
    const t = [-Math.sin(a) * w, 0, Math.cos(a) * w], p = [Math.cos(a) * 1.045, -0.035, Math.sin(a) * 1.045];
    record.quad([add(p, t, -1), add(p, t), add(add(p, t), [0, 0.032, 0]), add(add(p, t, -1), [0, 0.032, 0])],
      [Math.cos(a), 0, Math.sin(a)], [1, 0.62, 0.24], [0, 0, 0], KIND.bead, random());
  }

  // ---- What stands on it: his room, a sea, and a city he has never seen ---
  const street = mesh();
  // His room is a floor and a window, open on every side. The window looks across the sea.
  const thing = (at, size, c) => street.box(at, size, c, KIND.thing);
  const oak = [0.5, 0.3, 0.17], pale = [0.72, 0.62, 0.5], FLOOR = 0.022;
  thing([0, FLOOR / 2, 0.58], [0.5, FLOOR, 0.36], [0.34, 0.2, 0.12]);
  for (let i = 0; i < 9; i++) thing([-0.22 + i * 0.055, FLOOR + 0.0008, 0.58], [0.052, 0.0016, 0.352], tint([0.42, 0.26, 0.15], between(0.85, 1.15)));
  thing([0.03, FLOOR + 0.003, 0.6], [0.24, 0.004, 0.17], [0.3, 0.2, 0.34]);
  for (const x of [-0.17, 0, 0.17]) thing([x, 0.2, 0.415], [x ? 0.016 : 0.009, 0.36, 0.016], pale);
  for (const [y, w] of [[0.03, 0.018], [0.13, 0.02], [0.24, 0.009], [0.38, 0.018]]) thing([0, y, 0.415], [0.356, w, y === 0.13 ? 0.034 : 0.016], pale);
  // A desk with a lamp and sheets of paper, and two stools.
  thing([-0.17, 0.13, 0.62], [0.13, 0.01, 0.2], oak);
  for (const x of [-0.225, -0.115]) for (const z of [0.53, 0.71]) thing([x, 0.075, z], [0.01, 0.11, 0.01], tint(oak, 0.7));
  for (let i = 0; i < 5; i++) thing([-0.165 + between(-0.008, 0.008), 0.137 + i * 0.0016, 0.61 + between(-0.008, 0.008)], [0.05, 0.001, 0.068], [0.95, 0.92, 0.84]);
  street.tube([[-0.195, 0.135, 0.69], [-0.195, 0.143, 0.69], [-0.195, 0.144, 0.69], [-0.2, 0.2, 0.695], [-0.18, 0.235, 0.675]], [0.02, 0.018, 0.004, 0.0035, 0.0035], 8, [0.3, 0.45, 0.42], KIND.thing);
  street.tube([[-0.18, 0.24, 0.675], [-0.165, 0.222, 0.66]], [0.008, 0.028], 12, [0.35, 0.55, 0.5], KIND.thing);
  street.ball([-0.163, 0.219, 0.658], 0.017, [1, 1, 1], KIND.light, [0, 0, 0], 0);
  for (const x of [-0.03, 0.1]) {
    thing([x, 0.085, 0.67], [0.066, 0.01, 0.066], oak);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) thing([x + a * 0.025, 0.05, 0.67 + b * 0.025], [0.007, 0.06, 0.007], tint(oak, 0.7));
  }

  // The two of them. Each stands at the origin facing +z; the shader moves the joints.
  // Parts: 0 body, 1 head, 2-3 legs, 4-5 arms, 6 her suitcase.
  for (const who of [0, 1]) {
    const coat = who ? [0.86, 0.72, 1] : [0.2, 0.62, 0.5], legs = who ? [0.2, 0.18, 0.34] : [0.13, 0.17, 0.26];
    const skin = [1, 0.78, 0.6], hair = who ? [0.3, 0.13, 0.07] : [0.09, 0.06, 0.06], wide = who ? 0.021 : 0.026;
    const limb = (part, joint, points, radii, c) => street.tube(points, radii, 8, c, KIND.person, joint, part, who);
    const round = (part, joint, at, r, c) => street.ball(at, r, c, KIND.person, joint, part, 1, 10, who);
    limb(0, [0, 0, 0], who ? [[0, 0.066, 0], [0, 0.1, 0], [0, 0.134, 0], [0, 0.166, 0], [0, 0.18, 0], [0, 0.19, 0]] : [[0, 0.1, 0], [0, 0.13, 0], [0, 0.166, 0], [0, 0.18, 0], [0, 0.19, 0]],
      who ? [0.034, 0.027, 0.02, 0.022, 0.017, 0.007] : [0.025, 0.024, 0.029, 0.022, 0.008], coat);
    const neck = [0, 0.186, 0];
    round(1, neck, [0, 0.208, 0.002], 0.0205, skin);
    round(1, neck, [0, 0.2135, -0.0045], 0.022, hair);
    if (who) for (const x of [-0.012, 0, 0.012]) limb(1, neck, [[x * 0.8, 0.218, -0.012], [x, 0.196, -0.021], [x * 1.1, 0.168, -0.028], [x * 0.7, 0.158, -0.026]], [0.01, 0.0125, 0.0105, 0.001], hair);
    for (const s of [-1, 1]) {
      const x = s * 0.012, hip = [x, 0.11, 0], shoulder = [s * wide, 0.17, 0], out = s * (wide + 0.006);
      limb(s < 0 ? 2 : 3, hip, [[x, 0.112, 0], [x, 0.062, 0], [x, 0.054, 0], [x, 0.008, 0]], [0.012, 0.0105, 0.01, 0.008], legs);
      limb(s < 0 ? 2 : 3, hip, [[x, 0.007, -0.01], [x, 0.007, -0.007], [x, 0.007, 0.012], [x, 0.005, 0.02]], [0.001, 0.0085, 0.0085, 0.001], legs);
      limb(s < 0 ? 4 : 5, shoulder, [shoulder, [out, 0.135, 0], [out, 0.1, 0]], [0.0095, 0.008, 0.007], coat);
      round(s < 0 ? 4 : 5, shoulder, [out, 0.096, 0], 0.0075, skin);
    }
  }
  street.box([0.05, 0.043, -0.02], [0.022, 0.07, 0.05], [0.9, 0.36, 0.26], KIND.person, [0, 0, 0], 6, 1);
  for (const z of [-0.036, -0.004]) street.box([0.05, 0.095, z], [0.004, 0.04, 0.003], [0.5, 0.5, 0.55], KIND.person, [0, 0, 0], 6, 1);

  // The city is only lines, drawn one after another. rand runs from 0 to 1 in the order of
  // drawing; the pivot holds a number for each building, so it can be imagined again.
  function line(points, from, to, id) {
    const w = 0.0019, total = points.length - 1;
    for (let i = 0; i < total; i++) {
      const a = points[i], b = points[i + 1], d = unit(sub(b, a)), u = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u);
      const s = [i, i + 1].map(k => from + (to - from) * k / total);
      for (const side of [u, v]) {
        const ids = [[a, -1, s[0]], [a, 1, s[0]], [b, 1, s[1]], [b, -1, s[1]]].map(([p, k, order]) =>
          street.vertex(add(p, side, k * w), [0, 1, 0], [0.5, 0.82, 1], [id, 0, 0], KIND.sketch, order, id));
        street.face(ids[0], ids[1], ids[2]);
        street.face(ids[0], ids[2], ids[3]);
      }
    }
  }
  const HERS = [0.05, 0.225, -0.47];
  const blocks = [[0.05, -0.47, 0.034, 0.034, 0.31]];
  for (let k = 0; blocks.length < 17 && k < 900; k++) {
    const x = between(-0.3, 0.3), z = between(-0.7, -0.34), w = between(0.022, 0.04), d = between(0.022, 0.04);
    if (Math.hypot(x / 0.31, (z + 0.52) / 0.19) > 1 || blocks.some(b => Math.abs(b[0] - x) < b[2] + w + 0.014 && Math.abs(b[1] - z) < b[3] + d + 0.014)) continue;
    blocks.push([x, z, w, d, between(0.1, 0.36) * (1 - 0.45 * Math.abs(x) / 0.31)]);
  }
  blocks.forEach(([x, z, w, d, h], i) => {
    const from = 0.62 * i / blocks.length, ring = y => [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([a, b]) => [x + a * w, y, z + b * d]);
    line(ring(0.004), from, from + 0.05, i);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], k) => line([[x + a * w, 0.004, z + b * d], [x + a * w, h, z + b * d]], from + 0.04 + 0.01 * k, from + 0.13 + 0.01 * k, i));
    line(ring(h), from + 0.15, from + 0.21, i);
    for (let y = 0.05, k = 0; y < h - 0.02; y += 0.05, k++) line(ring(y), from + 0.2 + 0.015 * k, from + 0.24 + 0.015 * k, i);
    if (i % 4 === 1) line([[x - w, h, z], [x, h + 0.045, z], [x + w, h, z]], from + 0.22, from + 0.27, i);
  });
  // Mountains, a hanging bridge and white sails by the water: all he knows of it.
  const range = (z, tall, seed_) => Array.from({ length: 15 }, (_, k) => {
    const x = -0.42 + k * 0.06, peak = Math.exp(-((x + 0.1) ** 2) / 0.012) + 0.85 * Math.exp(-((x - 0.13) ** 2) / 0.01);
    return [x, 0.02 + tall * (0.35 + 0.65 * peak) * (1 - (x / 0.46) ** 4) + 0.025 * Math.sin(k * seed_), z - 0.1 * Math.sqrt(Math.max(0, 1 - (x / 0.5) ** 2)) + 0.02 * Math.sin(k * 2.1)];
  });
  line(range(-0.76, 0.4, 2.4), 0.66, 0.84, 40);
  line(range(-0.74, 0.3, 3.7), 0.7, 0.88, 40);
  const deck = u => [0.36 + 0.34 * u * 0.62, 0.075, -0.5 + 0.42 * u], rope = u => { const p = deck(u), v = Math.abs(((u - 0.25) / 0.5 + 10) % 1 - 0.5) * 2; return [p[0], 0.09 + 0.12 * v * v, p[2]]; };
  const along = (f, n) => Array.from({ length: n + 1 }, (_, k) => f(k / n));
  line(along(deck, 8), 0.78, 0.88, 41);
  line(along(rope, 24), 0.84, 0.97, 41);
  for (const u of [0.25, 0.75]) line([[deck(u)[0], 0.002, deck(u)[2]], [deck(u)[0], 0.215, deck(u)[2]]], 0.82, 0.88, 41);
  for (let k = 0; k <= 16; k++) line([deck(k / 16), rope(k / 16)], 0.9, 0.96, 41);
  for (let k = 0; k < 5; k++) { const x = -0.3 + k * 0.045; line([[x - 0.02, 0.02, -0.33], [x, 0.09, -0.33], [x + 0.022, 0.02, -0.33], [x - 0.02, 0.02, -0.33]], 0.9 + 0.015 * k, 0.95 + 0.01 * k, 42); }
  // One lit room in it, high up in the tallest tower. It is hers.
  street.box(HERS, [0.062, 0.046, 0.062], [1, 1, 1], KIND.light, [0, 0, 0], 1);

  // Paper planes, folded from triangles, and the airliner. They fly along routes in the shader.
  const kite = (points, kind, c, id) => {
    const n = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
    street.face(...points.map(p => street.vertex(p, n, c, [0, 0, 0], kind, 0, id)));
  };
  for (let i = 1; i <= 7; i++) {
    const nose = [0, 0, 0.05], fold = [0, 0.002, -0.036], keel = [0, -0.018, -0.032], white = [1, 0.96, 0.86];
    for (const s of [-1, 1]) {
      kite([nose, [s * 0.031, 0.008, -0.036], [s * 0.004, 0.002, -0.036]], KIND.paper, white, i);
      kite([nose, [s * 0.004, 0.002, -0.036], keel], KIND.paper, tint(white, 0.8), i);
      kite([[s * 0.025, 0.0072, -0.022], [s * 0.031, 0.0085, -0.036], [s * 0.022, 0.0066, -0.036]], KIND.paper, s < 0 ? [0.95, 0.2, 0.2] : [0.2, 0.4, 0.95], i);
    }
  }
  const steel = [0.8, 0.86, 0.95];
  street.tube([[0, 0, 0.06], [0, 0, 0.05], [0, 0, 0.03], [0, 0, -0.03], [0, 0.004, -0.06]], [0.001, 0.007, 0.0095, 0.0095, 0.002], 10, steel, KIND.jet);
  for (const s of [-1, 1]) {
    kite([[0, 0, 0.022], [s * 0.066, 0.004, -0.022], [0, 0, -0.008]], KIND.jet, steel, 0);
    kite([[0, 0.003, -0.04], [s * 0.025, 0.005, -0.06], [0, 0.003, -0.054]], KIND.jet, steel, 0);
  }
  kite([[0, 0.004, -0.036], [0, 0.03, -0.062], [0, 0.004, -0.056]], KIND.jet, [0.95, 0.3, 0.25], 0);
  for (let i = 0; i <= 7; i++) for (let k = 0; k < 90; k++) for (const side of [[1, 0, 0], [0, 1, 0]]) {
    const w = i ? 0.0013 : 0.0022, s = [k / 90, (k + 1) / 90];
    const ids = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([a, b]) => street.vertex(tint(side, a * w), [0, 1, 0], [1, 1, 1], [0, 0, 0], KIND.trail, s[b], i));
    street.face(ids[0], ids[1], ids[2]);
    street.face(ids[0], ids[2], ids[3]);
  }

  // ---- The dark room around it ------------------------------------------
  const room = mesh();
  const wood = [0.13, 0.075, 0.045];
  room.quad([[-9, -0.09, -2.3], [9, -0.09, -2.3], [9, -0.09, 6], [-9, -0.09, 6]], [0, 1, 0], [0.085, 0.06, 0.045], [0, 0, 0], KIND.plain);
  room.quad([[-9, -0.09, -2.3], [9, -0.09, -2.3], [9, 7, -2.3], [-9, 7, -2.3]], [0, 0, 1], [0.05, 0.035, 0.028], [0, 0, 0], KIND.plain);
  // Turntable body under the platter.
  room.box([0.08, -0.075, 0], [2.66, 0.03, 2.4], [0.075, 0.055, 0.045]);
  for (let y = 1.02, row = 0; row < 8; y += 0.62, row++) {
    room.box([0, y - 0.025, -2.05], [18, 0.045, 0.5], wood);
    for (let x = -6; x < 6;) {
      const w = between(0.035, 0.1), h = between(0.34, 0.52), k = between(0.55, 1.3);
      const c = [[0.17, 0.08, 0.06], [0.07, 0.1, 0.13], [0.12, 0.12, 0.07], [0.15, 0.12, 0.1], [0.09, 0.07, 0.12]][Math.floor(random() * 5)];
      if (random() > 0.05) room.box([x + w / 2, y + h / 2, -2 + between(-0.03, 0.03)], [w * 0.93, h, 0.3], tint(c, k));
      x += w;
    }
  }
  // An old radio with lit windows and dials.
  room.box([-0.02, 0.34, -1.82], [1.35, 0.86, 0.34], [0.1, 0.062, 0.04]);
  room.box([-0.02, 0.785, -1.82], [1.41, 0.03, 0.4], wood);
  for (const [x, y, w, h, arch] of [[-0.32, 0.56, 0.1, 0.19, 1], [-0.16, 0.56, 0.1, 0.19, 1], [0, 0.56, 0.1, 0.19, 1], [-0.27, 0.22, 0.29, 0.17, 0], [0.07, 0.22, 0.29, 0.17, 0]]) {
    const z = -1.645;
    [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => room.vertex([x + (u - 0.5) * w, y + (v - 0.5) * h, z], [0, 0, 1], [1, 0.66, 0.28], [u, v, arch], KIND.window, random()))
      .forEach((id, i, ids) => { if (i > 1) room.face(ids[0], ids[i - 1], id); });
  }
  for (const [x, y, r] of [[0.4, 0.52, 0.085], [0.32, 0.22, 0.04], [0.45, 0.22, 0.04]]) {
    room.tube([[x, y, -1.65], [x, y, -1.61], [x, y, -1.608]], [r, r * 0.9, 0.001], 24, [0.2, 0.15, 0.11]);
  }

  // A pot of lilac flowers that open as the music starts.
  const potX = -0.98, potZ = -1.22;
  room.tube([[potX, -0.09, potZ], [potX, 0.2, potZ], [potX, 0.2, potZ], [potX, 0.27, potZ], [potX, 0.27, potZ], [potX, 0.235, potZ], [potX, 0.23, potZ]],
    [0.125, 0.175, 0.195, 0.198, 0.175, 0.17, 0.001], 28, [0.42, 0.17, 0.09], KIND.solid);
  const facing = unit([0.12, 0.55, 0.82]);
  [[-0.17, 0.85, 0.02], [0.05, 0.98, -0.05], [0.24, 0.86, 0.02], [-0.02, 0.68, 0.12], [-0.27, 0.62, 0.1], [0.17, 0.62, 0.12]].forEach(([dx, y, dz], f) => {
    const head = [potX + dx, y, potZ + dz], foot = [potX + dx * 0.2, 0.22, potZ + dz * 0.3];
    const bend = add(add(foot, sub(head, foot), 0.55), [-dx * 0.22, 0.06, 0]);
    const line = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8;
      return [0, 1, 2].map(k => foot[k] * (1 - t) ** 2 + 2 * bend[k] * t * (1 - t) + head[k] * t * t);
    });
    room.tube(line, line.map((_, i) => 0.0095 - i * 0.0005), 6, [0.12, 0.34, 0.12], KIND.solid);
    const u = unit(cross(facing, [0, 1, 0])), v = cross(facing, u), size = between(0.105, 0.125), twist = random();
    for (let k = 0; k < 6; k++) {
      const a = (k + twist) / 6 * tau, out = add(tint(u, Math.cos(a)), v, Math.sin(a)), side = cross(facing, out), ring = [];
      for (let i = 0; i <= 6; i++) {
        const t = i / 6, w = Math.sin(Math.PI * Math.min(1, t * 0.88 + 0.1)) ** 0.8 * 0.032 * (t === 1 ? 0 : 1);
        const mid = add(add(head, out, t * size), facing, 0.035 * Math.sin(t * 2.4) + (k % 2) * 0.004);
        const c = [0.34 + 0.48 * t, 0.26 + 0.5 * t, 0.86 + 0.14 * t], n = unit(add(facing, out, 0.5 - t));
        ring.push([-1, 0, 1].map(s => room.vertex(add(add(mid, side, s * w), facing, s ? 0.007 : 0), unit(add(n, side, s * 0.55)),
          s ? c : tint(c, 0.8), head, KIND.petal, f / 6)));
      }
      for (let i = 1; i <= 6; i++) for (let s = 0; s < 2; s++) {
        room.face(ring[i - 1][s], ring[i - 1][s + 1], ring[i][s + 1], ring[i - 1][s], ring[i][s + 1], ring[i][s]);
      }
    }
    room.ball(add(head, facing, 0.026), 0.011, [1, 0.6, 0.12], KIND.petal, head, f / 6, 1, 6);
  });
  for (let i = 0; i < 20; i++) {
    const a = random() * tau, long = between(0.2, 0.42), out = [Math.cos(a), 0, Math.sin(a) * 0.7], side = [-out[2], 0, out[0]], c = tint([0.1, 0.3, 0.12], between(0.7, 1.3));
    let before;
    for (let k = 0; k <= 7; k++) {
      const t = k / 7, w = 0.013 * Math.sin(Math.PI * (0.15 + 0.85 * t));
      const p = [potX + out[0] * (0.03 + long * 0.75 * t * t), 0.22 + long * (1.5 * t - 0.85 * t * t), potZ + out[2] * (0.03 + long * 0.75 * t * t)];
      const now = [-1, 1].map(s => room.vertex(add(p, side, s * w), unit([out[0] * -t, 1, 0.5]), c, [0, 0, 0], KIND.solid));
      if (before) room.face(before[0], before[1], now[1], before[0], now[1], now[0]);
      before = now;
    }
  }

  // The lamp: a glass globe on a wooden foot.
  const lamp = [0.98, 0.44, -1.2];
  room.box([lamp[0], -0.04, lamp[2]], [0.5, 0.1, 0.42], [0.3, 0.13, 0.07], KIND.solid);
  room.box([lamp[0], 0.06, lamp[2]], [0.4, 0.1, 0.33], [0.36, 0.16, 0.085], KIND.solid);
  room.box([lamp[0], 0.16, lamp[2]], [0.26, 0.1, 0.24], [0.3, 0.13, 0.07], KIND.solid);
  room.tube([[lamp[0], 0.2, lamp[2]], [lamp[0], 0.285, lamp[2]]], [0.1, 0.075], 24, [0.75, 0.48, 0.16], KIND.solid);
  room.ball(lamp, 0.185, [1, 0.8, 0.5], KIND.globe, lamp, 0, 1, 24);

  // ---- The tone arm, built around its own pivot and pointing along +z ---
  const arm = mesh(), glass = [0.35, 0.78, 0.95];
  const put = (points, radii, sides = 14) => arm.tube(points, radii, sides, glass, KIND.arm);
  put([[0, -0.3, 0], [0, 0.03, 0], [0, 0.045, 0]], [0.038, 0.034, 0.001], 20);
  put([[0, 0, -0.25], [0, 0, -0.245], [0, 0, -0.12], [0, 0, -0.115]], [0.001, 0.05, 0.05, 0.001], 18);
  const bend = Array.from({ length: 17 }, (_, i) => { const t = i / 16; return [0.055 * Math.sin(t * Math.PI), 0.02 * Math.sin(t * Math.PI), -0.13 + t * 1.01]; });
  put(bend, bend.map(() => 0.0145), 10);
  arm.box([-0.004, -0.018, 0.93], [0.07, 0.03, 0.13], glass, KIND.arm);
  put([[0.03, 0, 0.95], [0.1, 0.012, 0.965]], [0.005, 0.004], 6);
  put([[-0.004, -0.03, 0.96], [-0.004, -0.075, 0.965]], [0.006, 0.001], 6);

  return { record: record.done(), street: street.done(), room: room.done(), arm: arm.done(), lamp };
};
