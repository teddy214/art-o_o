// record_v3 scene: builds every shape as plain triangles, once, at load.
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
    plain: 0, wall: 1, ground: 2, trunk: 3, bush: 5, grass: 7, person: 9, petal: 10,
    globe: 11, arm: 12, vinyl: 13, bead: 14, falling: 17, window: 18, solid: 20,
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

  // The tree: bare, only a branching trunk.
  const root = [-0.04, hill(-0.04, -0.05) - 0.005, -0.05];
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
    if (depth === 4) return;
    const forks = depth === 0 ? 4 : 2 + (random() < 0.4 ? 1 : 0), turn = random() * tau;
    for (let i = 0; i < forks; i++) {
      const a = turn + i / forks * tau + between(-0.3, 0.3), lean = between(0.55, 0.85);
      const side = [Math.cos(a) * lean, 0.1, Math.sin(a) * lean];
      branch(p, unit(add(d, side)), length * between(0.64, 0.78), radius * 0.6, depth + 1);
    }
  })(root, [0.09, 1, 0.03], 0.175, 0.032, 0);
  // Shrubs and conifers along the wall.
  for (let i = 0; i < 300; i++) {
    const a = random() * tau, r = between(0.66, 0.855), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (stream(x, z) < 0.075 || path(x, z) < 0.085 || (r < 0.74 && random() < 0.5)) continue;
    const base = [x, hill(x, z), z], rand = random();
    const pine = random() < 0.42, size = between(0.85, 1.45);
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
    }
  }

  // Grass blades.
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

  // One person, built standing at the origin and facing +z. The last number of
  // each vertex says which part it is; the shader moves every part on its own.
  const PART = { torso: 0, leg: 1, arm: 3, head: 5, hair: 6, liner: 7, brow: 8, pencil: 9, can: 10, mist: 11,
    smear: 12, spit: 13, pupil: 14, trim: 15, mouth: 16, eye: 17 };
  const HEAD = [0, 0.15, 0], R = 0.028, skin = [0.9, 0.66, 0.52], black = [0.012, 0.01, 0.014], silver = [0.75, 0.76, 0.8];
  const onFace = (x, y, lift = 0) => [x, y, Math.sqrt(Math.max(1e-6, R * R - x * x - (y - HEAD[1]) ** 2)) + lift];
  const EYE = [0.0112, 0.1525];
  // The eyeliner's path for one eye: over the lid from the inside, then a sharp wing.
  const liner = (side, u) => {
    const bend = Math.min(1, u / 0.72), wing = Math.max(0, (u - 0.72) / 0.28), a = (205 - bend * 215) / 360 * tau;
    return onFace(side * (EYE[0] + Math.cos(a) * 0.0063 + wing * 0.0072), EYE[1] + Math.sin(a) * 0.0053 + wing * 0.0062, 0.0011);
  };
  const body = (points, radii, sides, c, part, pivot = [0, 0, 0], rand = 0) => garden.tube(points, radii, sides, c, KIND.person, pivot, rand, part);
  const lump = (center, radius, c, part, pivot = [0, 0, 0], rand = 0, stretch = 1, detail = 10) => garden.ball(center, radius, c, KIND.person, pivot, rand, stretch, detail, part);
  const steps = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const red = [0.66, 0.08, 0.08], jeans = [0.13, 0.15, 0.24];
  body(steps(12, u => [0, 0.054 + u * 0.064, 0]), steps(12, u => u > 0.9 ? 0.0225 - (u - 0.9) * 0.11 : 0.0185 + 0.004 * Math.sin(u * 2.6)), 18, red, PART.torso);
  body([[0, 0.112, 0], [0, 0.126, 0.001]], [0.0085, 0.0085], 12, skin, PART.torso, [0, 0, 0], 1);
  for (const side of [1, -1]) {
    const hip = [side * 0.0105, 0.062, 0], shoulder = [side * 0.0235, 0.11, 0], leg = PART.leg + (side < 0), arm = PART.arm + (side < 0);
    body(steps(10, u => [hip[0], 0.062 - u * 0.054, 0]), steps(10, u => 0.0108 - u * 0.0028), 12, jeans, leg, hip);
    body([[hip[0], 0.006, -0.007], [hip[0], 0.0065, 0.004], [hip[0], 0.005, 0.014], [hip[0], 0.004, 0.0165]], [0.006, 0.0075, 0.006, 0.001], 10, [0.1, 0.1, 0.11], leg, hip, 1);
    body(steps(8, u => [shoulder[0] + side * u * 0.005, 0.112 - u * 0.042, 0]), steps(8, u => 0.0092 - u * 0.0024), 10, red, arm, shoulder);
    lump([side * 0.0225, 0.1095, 0], 0.0102, red, arm, shoulder);
    lump([side * 0.029, 0.066, 0.001], 0.0062, skin, arm, shoulder, 1);
    // Face, half by half.
    const x = side * EYE[0], y = EYE[1], at = onFace(x, y), eye = [x, y, at[2]];
    lump(onFace(x, y, -0.0045), 0.0064, [0.93, 0.92, 0.9], PART.eye, eye, 1, 0.84);
    lump(onFace(x, y, -0.0001), 0.0036, black, PART.pupil, eye, 1);
    lump([x + 0.0011, y + 0.0014, at[2] + 0.0032], 0.0009, [1.3, 1.3, 1.3], PART.pupil, eye, 1, 1, 6);
    const brow = onFace(side * 0.0115, 0.1632, 0.0008);
    body([-1, -0.5, 0, 0.5, 1].map(k => onFace(side * (0.0115 + k * 0.0068), 0.1632 + 0.0011 * (1 - k * k), 0.0008)), [0.0007, 0.0014, 0.0016, 0.0013, 0.0004], 6, [0.08, 0.045, 0.04], PART.brow, brow, 1);
    lump([side * 0.0275, 0.1495, -0.002], 0.0056, skin, PART.head);
    // Eyeliner, drawn segment by segment; the random number is the drawing order.
    const first = side > 0 ? 0 : 0.5;
    for (let i = 0; i < 26; i++) {
      const [a, b] = [i / 26, Math.min(1, (i + 1.5) / 26)], thick = u => u < 0.72 ? 0.0012 + 0.0014 * u : 0.0022 * (1 - (u - 0.72) / 0.29);
      body([liner(side, a), liner(side, b)], [thick(a), thick(b)], 7, black, PART.liner, liner(side, a), first + a * 0.46 + 0.01);
    }
    for (let i = 0; i < 10; i++) {
      const on = k => { const a = (255 + k * 10) / 360 * tau; return onFace(side * (EYE[0] + Math.cos(a) * 0.0062), EYE[1] + Math.sin(a) * 0.0053, 0.0008); };
      body([on(i), on(i + 1.4)], [0.0002 + i * 0.00007, 0.0003 + i * 0.00007], 6, black, PART.liner, on(i), first + 0.47);
    }
    // Where it runs later: two crooked black tears under each eye.
    for (const [shift, long] of [[-0.0022, 0.02], [0.0026, 0.013]]) for (let i = 0; i < 12; i++) {
      const on = k => onFace(side * (EYE[0] + shift + 0.0008 * Math.sin(k * 0.9)), EYE[1] - 0.005 - k / 12 * long, 0.0004);
      body([on(i), on(i + 1.4)], [0.0011 - i * 0.00004, 0.0011 - i * 0.00004], 6, black, PART.smear, on(i), i / 12 * 0.9 + 0.05);
    }
    // The leather jacket's lapels and shoulder studs.
    const lapel = [side * 0.007, 0.108, 0.021];
    garden.quad([[side * 0.0045, 0.121, 0.0135], [side * 0.0145, 0.118, 0.0125], [side * 0.0135, 0.1, 0.0225], [side * 0.003, 0.092, 0.0245]],
      unit([side * 0.25, 0.25, 1]), [0.1, 0.095, 0.11], lapel, KIND.person, 0, PART.trim);
    for (let i = 0; i < 4; i++) lump([side * (0.013 + i * 0.0032), 0.1185 - i * i * 0.00055, 0.0035], 0.0015, silver, PART.trim, [side * 0.02, 0.116, 0.003], 0, 1, 6);
  }
  body(steps(9, u => [0.0018 + u * 0.002, 0.094 - u * 0.036, 0.0232 - Math.abs(u - 0.4) * 0.002]), Array(10).fill(0.0009), 6, silver, PART.trim, [0.003, 0.08, 0.022]);
  body(steps(20, u => [Math.sin(u * tau) * 0.0115, 0.1205, Math.cos(u * tau) * 0.0115]), Array(21).fill(0.0036), 8, [0.07, 0.065, 0.08], PART.trim, [0, 0.12, 0]);
  lump(HEAD, R, skin, PART.head, [0, 0, 0], 0, 1, 22);
  lump(onFace(0, 0.1452, 0.0004), 0.0029, skin, PART.head);
  body(steps(8, u => onFace((u - 0.5) * 0.0125, 0.1372, 0.0004)), [0.0003, 0.0008, 0.001, 0.0011, 0.0011, 0.0011, 0.001, 0.0008, 0.0003], 6, [0.4, 0.13, 0.13], PART.mouth);
  // Hair: a cap, and locks that hang until the spray makes them stand.
  const dark = [0.07, 0.045, 0.045], cap = [0, 0.1535, -0.0045];
  lump(cap, 0.0292, dark, PART.head, [0, 0, 0], 0, 1, 20);
  for (let i = 0; i < 150; i++) {
    const y = 1 - i / 150 * 1.25, a = i * 2.39996, w = Math.sqrt(Math.max(0, 1 - y * y)), out = [Math.sin(a) * w, y, Math.cos(a) * w];
    if (out[2] > 0.25 && y < 0.62) continue;
    const from = add(cap, out, 0.0265), to = unit(add(out, [between(-0.4, 0.4), 0.55, between(-0.35, 0.35)])), long = between(0.017, 0.031);
    body([0, 0.35, 0.7, 1].map(k => add(from, to, long * k)), [0.0062, 0.0048, 0.0027, 0.0002], 6, tint(dark, between(0.8, 1.5)), PART.hair, from, random());
  }
  // The things that dress them up. Each is built around its working end.
  const along = unit([0.5, -0.3, 0.75]);
  body([0, 0.006, 0.0062, 0.05, 0.0502, 0.057, 0.0571].map(k => along.map(x => x * k)), [0.0003, 0.0019, 0.0026, 0.0026, 0.003, 0.003, 0.0001], 10, [1, 0.24, 0.5], PART.pencil);
  body([0, 0.005].map(k => along.map(x => x * k)), [0.0005, 0.0019], 8, black, PART.pencil);
  body([[0.013, -0.062, 0], [0.013, -0.061, 0], [0.013, -0.012, 0], [0.013, -0.008, 0]], [0.001, 0.0135, 0.0135, 0.007], 20, [0.92, 0.2, 0.42], PART.can);
  body([[0.013, -0.044, 0], [0.013, -0.028, 0]], [0.0138, 0.0138], 20, [0.95, 0.95, 1], PART.can);
  body([[0.013, -0.008, 0], [0.013, 0.004, 0], [0.013, 0.005, 0]], [0.0062, 0.0062, 0.001], 14, silver, PART.can);
  for (let i = 0; i < 620; i++) {
    const drop = i >= 600, s = drop ? 0.0013 : between(0.0005, 0.0011);
    garden.quad([[-s, -s, 0], [s, -s, 0], [s, s, 0], [-s, s, 0]], [0, 0, 1], drop ? [0.6, 0.92, 1] : [between(0.8, 1), between(0.7, 0.95), 1],
      [random(), random(), random()], KIND.person, random(), drop ? PART.spit : PART.mist);
  }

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

  // Air: dead leaves still blowing down, moved by the shader as small sprites.
  for (let i = 0; i < 260; i++) {
    const a = random() * tau, r = Math.sqrt(random()) * 0.6, s = 0.0085;
    garden.quad([[-s, 0, 0], [0, -s * 0.6, 0], [s, 0, 0], [0, s * 0.6, 0]], [0, 1, 0], [0.8, between(0.25, 0.45), 0.1],
      [Math.cos(a) * r + root[0], random(), Math.sin(a) * r + root[2]], KIND.falling, random());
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

  return { garden: garden.done(), room: room.done(), arm: arm.done(), lamp, hill, liner };
};
