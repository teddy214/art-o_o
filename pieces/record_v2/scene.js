// record_v2 scene: builds every shape as plain triangles, once, at load.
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
    plain: 0, wall: 1, ground: 2, trunk: 3, leaf: 4, bush: 5, rose: 6, grass: 7,
    flower: 8, person: 9, petal: 10, globe: 11, arm: 12, vinyl: 13, bead: 14,
    bird: 15, rain: 16, falling: 17, window: 18, sleeve: 19, solid: 20,
    house: 21, sign: 22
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
      ball(center, radius, c, kind = 0, pivot = [0, 0, 0], rand = 0, stretch = 1, detail = 14) {
        const rows = [];
        for (let i = 0; i <= detail; i++) {
          const a = i / detail * Math.PI, row = [];
          for (let j = 0; j <= detail * 2; j++) {
            const b = j / detail / 2 * tau, n = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
            row.push(m.vertex([center[0] + n[0] * radius, center[1] + n[1] * radius * stretch, center[2] + n[2] * radius],
              n, c, pivot, kind, rand));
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

  // ---- The garden, which turns with the record --------------------------
  const garden = mesh();
  const WALL = 0.93, HIGH = 0.33;
  const hill = (x, z) => 0.022 + 0.085 * Math.exp(-((x + 0.04) ** 2 + (z + 0.05) ** 2) / 0.17) +
    0.007 * Math.sin(9 * x + 1.3) * Math.sin(8 * z);
  const stream = (x, z) => Math.abs(x - 0.5 - 0.09 * Math.sin(z * 4.2 + 0.6));
  const path = (x, z) => z > 0.26 ? Math.abs(x + 0.05 * Math.sin(z * 7)) : 9;

  // Record, label and glowing beads around the platter.
  const center = garden.vertex([0, 0, 0], [0, 1, 0], [1, 1, 1], [0, 0, 0], KIND.vinyl);
  const rim = [];
  for (let i = 0; i <= 128; i++) {
    const a = i / 128 * tau;
    rim.push(garden.vertex([Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [1, 1, 1], [0, 0, 0], KIND.vinyl));
  }
  for (let i = 0; i < 128; i++) garden.face(center, rim[i], rim[i + 1]);
  for (let i = 0; i < 128; i++) {
    const [a, b] = [i, i + 1].map(k => k / 128 * tau), n = [Math.cos(a), 0, Math.sin(a)];
    garden.quad([[a, 0], [b, 0], [b, -0.05], [a, -0.05]].map(([t, y]) =>
      [Math.cos(t) * (1 - y * 0.6), y, Math.sin(t) * (1 - y * 0.6)]), n, [0.05, 0.045, 0.045], [0, 0, 0], KIND.plain);
  }
  for (let i = 0; i < 110; i++) {
    const a = i / 110 * tau, w = 0.013;
    const t = [-Math.sin(a) * w, 0, Math.cos(a) * w], p = [Math.cos(a) * 1.045, -0.035, Math.sin(a) * 1.045];
    garden.quad([add(p, t, -1), add(p, t), add(add(p, t), [0, 0.032, 0]), add(add(p, t, -1), [0, 0.032, 0])],
      [Math.cos(a), 0, Math.sin(a)], [1, 0.62, 0.24], [0, 0, 0], KIND.bead, random());
  }

  // Stone wall: slabs rise one after another from the back to the gate at +z.
  const SLABS = 46;
  for (let i = 0; i < SLABS; i++) {
    const a0 = (i + 0.03) / SLABS * tau + Math.PI / 2 - Math.PI / SLABS, a1 = a0 + tau / SLABS * 0.94;
    const order = 1 - Math.abs(((i / SLABS + 0.5) % 1) - 0.5) * 2;
    const loose = [random(), random(), random()];
    const gate = i === 0, high = HIGH + between(-0.008, 0.008);
    const shade = between(0.78, 1.06), stone = [0.66 * shade, 0.62 * shade, 0.57 * shade];
    const at = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    const inner = WALL - 0.035, mid = (a0 + a1) / 2, out = [Math.cos(mid), 0, Math.sin(mid)];
    const put = (points, n, c = stone, extra = 0) => garden.quad(points, n, c, loose, KIND.wall, order, extra);
    put([at(a0, WALL, 0), at(a1, WALL, 0), at(a1, WALL, high), at(a0, WALL, high)], out);
    put([at(a0, inner, 0), at(a1, inner, 0), at(a1, inner, high), at(a0, inner, high)], tint(out, -1));
    put([at(a0, inner, high), at(a1, inner, high), at(a1, WALL, high), at(a0, WALL, high)], [0, 1, 0], tint(stone, 1.15));
    for (const a of [a0, a1]) {
      put([at(a, inner, 0), at(a, WALL, 0), at(a, WALL, high), at(a, inner, high)], [-Math.sin(a), 0, Math.cos(a)], tint(stone, 0.5));
    }
    // A buttress and a cap stone at each joint.
    const b = a0 - 0.004, across = [-Math.sin(b), 0, Math.cos(b)];
    for (const [r, w, y0, y1, k] of [[WALL + 0.007, 0.0075, 0, high * 0.985, 0.32], [WALL - 0.017, 0.014, high, high + 0.02, 1.2]]) {
      const p = at(b, r, 0), o = [Math.cos(b), 0, Math.sin(b)];
      const corner = (s, d, y) => add(add(add(p, across, s * w), o, d * w), [0, y, 0]);
      for (const [n, ps] of [
        [o, [[-1, 1, y0], [1, 1, y0], [1, 1, y1], [-1, 1, y1]]], [tint(o, -1), [[-1, -1, y0], [1, -1, y0], [1, -1, y1], [-1, -1, y1]]],
        [across, [[1, -1, y0], [1, 1, y0], [1, 1, y1], [1, -1, y1]]], [tint(across, -1), [[-1, -1, y0], [-1, 1, y0], [-1, 1, y1], [-1, -1, y1]]],
        [[0, 1, 0], [[-1, -1, y1], [1, -1, y1], [1, 1, y1], [-1, 1, y1]]]
      ]) put(ps.map(q => corner(...q)), n, tint(stone, k));
    }
    if (gate) for (const [r, face] of [[WALL + 0.003, 1], [inner - 0.003, -1]]) {
      const w = 0.036;
      put([at(mid - w, r, 0), at(mid + w, r, 0), at(mid + w, r, 0.18), at(mid - w, r, 0.18)], tint(out, face), [0.2, 0.11, 0.06], 1);
      put([at(mid - w * 1.35, r, 0.18), at(mid + w * 1.35, r, 0.18), at(mid + w * 1.35, r, 0.205), at(mid - w * 1.35, r, 0.205)], tint(out, face), [0.85, 0.8, 0.72], 1);
    }
  }

  // Ground: a soft hill. Grass, stream, path and the night street are painted by the shader.
  const RINGS = 40, SPOKES = 120, REACH = WALL - 0.036, rows = [];
  for (let i = 0; i <= RINGS; i++) {
    const row = [];
    for (let j = 0; j <= SPOKES; j++) {
      const r = i / RINGS * REACH, a = j / SPOKES * tau, x = Math.cos(a) * r, z = Math.sin(a) * r, e = 0.01;
      const n = unit([hill(x - e, z) - hill(x + e, z), 2 * e, hill(x, z - e) - hill(x, z + e)]);
      row.push(garden.vertex([x, hill(x, z), z], n, [1, 1, 1], [x, 0, z], KIND.ground));
    }
    rows.push(row);
  }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SPOKES; j++) {
    garden.face(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i][j], rows[i + 1][j + 1], rows[i + 1][j]);
  }

  // The tree: a branching trunk, then leaves clustered around the outer twigs.
  const root = [-0.04, hill(-0.04, -0.05) - 0.005, -0.05], tips = [];
  (function branch(from, dir, length, radius, depth) {
    const points = [from], radii = [radius];
    let p = from, d = dir;
    for (let i = 1; i <= 3; i++) {
      d = unit(add(d, [between(-0.22, 0.22), 0.07, between(-0.22, 0.22)]));
      p = add(p, d, length / 3);
      points.push(p);
      radii.push(radius * (1 - 0.13 * i));
    }
    const bark = between(0.85, 1.15);
    garden.tube(points, radii, depth < 2 ? 7 : 4, [0.25 * bark, 0.155 * bark, 0.1 * bark], KIND.trunk, root);
    if (depth >= 2) tips.push(p);
    if (depth === 4) return;
    const forks = depth === 0 ? 4 : 2 + (random() < 0.4 ? 1 : 0), turn = random() * tau;
    for (let i = 0; i < forks; i++) {
      const a = turn + i / forks * tau + between(-0.3, 0.3), lean = between(0.55, 0.85);
      const side = [Math.cos(a) * lean, 0.1, Math.sin(a) * lean];
      branch(p, unit(add(d, side)), length * between(0.64, 0.78), radius * 0.6, depth + 1);
    }
  })(root, [0.09, 1, 0.03], 0.175, 0.032, 0);
  const crown = tint(tips.reduce((a, b) => add(a, b), [0, 0, 0]), 1 / tips.length);
  for (let i = 0; i < 6000; i++) {
    const tip = tips[Math.floor(random() * tips.length)];
    const off = unit([between(-1, 1), between(-1, 1), between(-1, 1)]);
    const p = add(tip, [off[0], off[1] * 0.75, off[2]], 0.08 * Math.sqrt(random()));
    const n = unit(add(add(off, unit(sub(p, crown)), 0.9), [0, 0.35, 0]));
    const deep = 0.6 + 0.5 * Math.min(1, Math.hypot(...sub(p, crown)) / 0.17), warm = random();
    garden.leaf(p, n, between(0.009, 0.016), [(0.12 + 0.26 * warm) * deep, (0.27 + 0.2 * warm) * deep, 0.05 * deep],
      KIND.leaf, p, random(), warm);
  }

  // Shrubs, conifers and an arc of roses along the wall.
  for (let i = 0; i < 300; i++) {
    const a = random() * tau, r = between(0.66, 0.855), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (stream(x, z) < 0.075 || path(x, z) < 0.085 || (r < 0.74 && random() < 0.5)) continue;
    const base = [x, hill(x, z), z], rand = random();
    const rosy = a > 3.3 && a < 4.85, pine = !rosy && random() < 0.42, size = between(0.85, 1.45);
    const green = pine ? [0.045, 0.17, 0.095] : [between(0.08, 0.17), between(0.2, 0.31), 0.075];
    if (pine) {
      const tall = 0.125 * size;
      for (let k = 0; k < 90; k++) {
        const u = random(), b = random() * tau, w = (1 - u) * 0.032 * size * between(0.6, 1);
        const n = unit([Math.cos(b), 0.5, Math.sin(b)]);
        garden.leaf(add(base, [Math.cos(b) * w, 0.008 + u * tall, Math.sin(b) * w]), n, 0.011, tint(green, between(0.7, 1.35)), KIND.bush, base, rand);
      }
    } else {
      for (let k = 0; k < 80; k++) {
        const n = unit([between(-1, 1), between(-0.2, 1), between(-1, 1)]), w = 0.042 * size * between(0.75, 1);
        garden.leaf(add(base, [n[0] * w, 0.012 + n[1] * w * 1.15, n[2] * w]), n, 0.011, tint(green, between(0.65, 1.35)), KIND.bush, base, rand);
      }
      if (rosy) for (let k = 0; k < 13; k++) {
        const n = unit([between(-1, 1), between(0.25, 1), between(-1, 1)]), p = add(base, [n[0] * 0.046, 0.018 + n[1] * 0.052, n[2] * 0.046]);
        for (let q = 0; q < 5; q++) {
          const m = unit(add(n, [between(-0.7, 0.7), between(-0.7, 0.7), between(-0.7, 0.7)]));
          garden.leaf(add(p, m, 0.007), m, 0.0115, q ? [between(0.7, 0.95), 0.12, 0.1] : [1, 0.6, 0.5], KIND.rose, base, rand);
        }
      }
    }
  }

  // Grass blades and meadow flowers.
  const free = (x, z) => stream(x, z) > 0.05 && path(x, z) > 0.03;
  for (let i = 0; i < 9500; i++) {
    const a = random() * tau, r = Math.sqrt(random()) * 0.87, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!free(x, z)) continue;
    const base = [x, hill(x, z) - 0.002, z], b = random() * tau, w = 0.0035, tall = between(0.014, 0.034), k = between(0.75, 1.3);
    const c = [between(0.18, 0.28) * k, between(0.26, 0.36) * k, 0.09 * k], n = unit([Math.cos(b) * 0.4, 1, Math.sin(b) * 0.4]);
    const ids = [[-Math.sin(b) * w, 0, Math.cos(b) * w], [Math.sin(b) * w, 0, -Math.cos(b) * w], [Math.cos(b) * tall * 0.4, tall, Math.sin(b) * tall * 0.4]]
      .map((o, j) => garden.vertex(add(base, o), n, tint(c, j === 2 ? 1.35 : 0.6), base, KIND.grass, random(), j === 2 ? 1 : 0));
    garden.face(...ids);
  }
  for (let i = 0; i < 1000; i++) {
    const a = random() * tau, r = Math.sqrt(random()) * 0.84, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!free(x, z) || Math.sin(x * 11 + 2) * Math.sin(z * 9) + between(-0.7, 0.7) < 0) continue;
    const base = [x, hill(x, z), z], c = random() < 0.55 ? [0.95, 0.95, 0.9] : random() < 0.7 ? [0.6, 0.56, 0.98] : [1, 0.82, 0.35];
    garden.leaf(add(base, [0, between(0.02, 0.032), 0]), unit([between(-0.4, 0.4), 1, between(-0.2, 0.8)]), between(0.005, 0.008), c, KIND.flower, base, random());
  }

  // Two people, built standing at the origin and facing +z. The shader bends
  // each limb around its joint (the pivot) and walks them through the story.
  [[[0.62, 0.07, 0.07], [0.07, 0.07, 0.09], [0.07, 0.05, 0.05]], [[0.88, 0.76, 0.42], [0.3, 0.34, 0.42], [0.3, 0.16, 0.08]]].forEach(([coat, legs, hair], who) => {
    const skin = [0.86, 0.62, 0.47], part = (id, joint) => [KIND.person, joint, who, id];
    garden.tube([[0, 0.056, 0], [0, 0.066, 0], [0, 0.1, 0], [0, 0.116, 0]], [0.017, 0.022, 0.019, 0.008], 10, coat, ...part(0, [0, 0, 0]));
    garden.ball([0, 0.136, 0], 0.0185, skin, KIND.person, [0, 0, 0], who, 1, 8);
    garden.ball([0, 0.141, -0.0045], 0.0195, hair, KIND.person, [0, 0, 0], who, 0.95, 8);
    for (const side of [1, -1]) {
      const hip = [side * 0.0095, 0.062, 0], shoulder = [side * 0.0215, 0.106, 0];
      garden.tube([hip, [hip[0], 0.03, 0], [hip[0], 0.004, 0], [hip[0], 0.003, 0.012]], [0.0095, 0.0085, 0.007, 0.005], 7, legs, ...part(side > 0 ? 1 : 2, hip));
      garden.tube([shoulder, [side * 0.027, 0.082, 0], [side * 0.028, 0.06, 0]], [0.0075, 0.0065, 0.005], 6, coat, ...part(side > 0 ? 3 : 4, shoulder));
    }
  });

  // The night city: crooked little houses and neon signs that push up where the
  // garden was. The random number decides when each one lights up and goes dark.
  for (let i = 0, placed = 0; i < 400 && placed < 44; i++) {
    const a = random() * tau, r = between(0.63, 0.83), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (stream(x, z) < 0.09 || path(x, z) < 0.07) continue;
    const base = [x, 0.01, z], rand = random(), w = between(0.055, 0.095), d = between(0.055, 0.095), h = between(0.12, 0.23);
    const wall = [[0.16, 0.13, 0.24], [0.2, 0.12, 0.17], [0.1, 0.14, 0.23]][placed % 3];
    garden.box([x, h / 2, z], [w, h, d], wall, KIND.house, base, rand, 0);
    garden.box([x, h + 0.006, z], [w * 1.1, 0.012, d * 1.1], tint(wall, 1.6), KIND.house, base, rand, 1);
    const neon = [[1, 0.1, 0.42], [0.1, 0.75, 1], [1, 0.22, 0.12], [0.75, 0.25, 1], [1, 0.75, 0.2]][Math.floor(random() * 5)];
    const side = random() < 0.5 ? 1 : -1;
    garden.box([x + side * (w / 2 + 0.013), h * 0.62, z + d * 0.3], [0.02, h * 0.5, 0.012], neon, KIND.sign, base, rand);
    if (random() < 0.55) garden.box([x, h + 0.034, z], [w * 0.85, 0.028, 0.01], neon, KIND.sign, base, rand);
    garden.box([x, h * 0.2, z + d / 2 + 0.002], [w * 1.02, 0.006, 0.006], neon, KIND.sign, base, rand);
    garden.box([x, h * 0.2, z - d / 2 - 0.002], [w * 1.02, 0.006, 0.006], neon, KIND.sign, base, rand);
    placed++;
  }

  // Birds: the pivot holds each bird's orbit; extra marks the wing tips.
  for (let i = 0; i < 9; i++) {
    const orbit = [between(0.3, 0.62), between(0.36, 0.5), i * 0.13 + between(0, 0.1)], c = [0.95, 0.95, 0.92];
    for (const side of [-1, 1]) {
      const ids = [[0, 0, 0.012], [0, 0, -0.012], [side * 0.034, 0, -0.006]]
        .map((p, j) => garden.vertex(p, [0, 1, 0], c, orbit, KIND.bird, i / 9, j === 2 ? 1 : 0));
      garden.face(...ids);
    }
  }
  // Air: raindrops and falling leaves, moved by the shader as small sprites.
  for (let i = 0; i < 900; i++) {
    const rain = i < 520, a = random() * tau, r = Math.sqrt(random()) * (rain ? 0.88 : 0.3), s = rain ? between(0.011, 0.02) : 0.0085;
    const place = [Math.cos(a) * r + (rain ? 0 : root[0]), random(), Math.sin(a) * r + (rain ? 0 : root[2])];
    const c = rain ? [1, 1, 1] : [0.95, between(0.25, 0.5), 0.08], rand = random();
    garden.quad(rain ? [[-0.0016, 0, 0], [0, -s * 1.5, 0], [0.0016, 0, 0], [0, s * 1.5, 0]] : [[-s, 0, 0], [0, -s * 0.6, 0], [s, 0, 0], [0, s * 0.6, 0]], [0, 1, 0], c, place, rain ? KIND.rain : KIND.falling, rand);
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

  // The record sleeve is its own piece, so it can lie wherever the screen has room.
  const sleeve = mesh();
  sleeve.face(...[[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].map(([u, v]) =>
    sleeve.vertex([u, 0, v], [0, 1, 0], [1, 1, 1], [(u + 1) / 2, (v + 1) / 2, 0], KIND.sleeve)));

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

  return { garden: garden.done(), room: room.done(), arm: arm.done(), sleeve: sleeve.done(), lamp, hill };
};
