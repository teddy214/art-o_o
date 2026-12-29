// The kit for record pieces: builds shapes from plain triangles, the room that every record
// piece shares, and things that can be posed: nodes, people, cars and trees.
// Units: the record has radius 1 and lies on y = 0; the camera looks from +z.
window.recordKit = function (seed) {
  "use strict";
  const tau = Math.PI * 2;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const between = (a, b) => a + (b - a) * random();
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const sub = (a, b) => add(a, b, -1);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const d = Math.hypot(...a) || 1; return a.map(x => x / d); };
  const tint = (c, k) => c.map(x => x * k);
  const clamp = x => Math.max(0, Math.min(1, x));
  const mix = (a, b, x) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * x) : a + (b - a) * x;
  const ease = (from, to, t) => { const x = clamp((t - from) / (to - from)); return x * x * (3 - 2 * x); };
  // Up between a and b, down again between c and d.
  const span = (a, b, c, d, t) => ease(a, b, t) * (1 - ease(c, d, t));
  // A place on the record: an angle, a distance from the middle and a height.
  const polar = (angle, radius, y = 0) => [Math.sin(angle) * radius, y, Math.cos(angle) * radius];

  // What a vertex belongs to; the shaders color each kind.
  const KIND = { plain: 0, petal: 10, globe: 11, arm: 12, vinyl: 13, bead: 14, window: 18, solid: 20, prop: 40 };
  // How a prop answers to light: matte, shining by itself, or cloth and skin with a soft edge.
  const MATTE = 0, LIGHT = 1, SOFT = 2, GLASS = 3;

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

  // ---- What stands on the record: nodes that can be posed ----------------
  const props = mesh(), nodes = [];
  // Every node owns some triangles and a place, relative to its parent.
  function node(parent, still = false) {
    const id = nodes.length, pivot = [id, 0, 0], P = KIND.prop;
    const n = {
      parent, still, at: [0, 0, 0], turn: 0, tip: 0, roll: 0, size: 1,
      show: 1, glow: 1, lit: 0, tint: [1, 1, 1], mix: 0, world: new Float32Array(12), seen: 1,
      set(values) { Object.assign(n, values); return n; },
      box(at, size, c, look = MATTE, sway = 0) { props.box(at, size, c, P, pivot, look, sway); return n; },
      tube(points, radii, c, look = MATTE, sides = 10, sway = 0) {
        props.tube(points, Array.isArray(radii) ? radii : points.map(() => radii), sides, c, P, pivot, look, sway);
        return n;
      },
      ball(at, radius, c, look = MATTE, stretch = 1, detail = 10, sway = 0) { props.ball(at, radius, c, P, pivot, look, stretch, detail, sway); return n; },
      leaf(at, normal, size, c, look = MATTE, sway = 0) { props.leaf(at, unit(normal), size, c, P, pivot, look, sway); return n; },
      quad(points, c, look = MATTE, sway = 0) {
        props.quad(points, unit(cross(sub(points[1], points[0]), sub(points[2], points[0]))), c, pivot, P, look, sway);
        return n;
      },
      // A flat shape seen from the side, [z, y] points in order, given a width along x.
      slab(outline, width, c, look = MATTE, x = 0) {
        for (const s of [-1, 1]) {
          const ids = outline.map(([z, y]) => props.vertex([x + s * width / 2, y, z], [s, 0, 0], c, pivot, P, look, 0));
          for (let i = 2; i < ids.length; i++) props.face(ids[0], ids[i - 1], ids[i]);
        }
        const mid = outline.reduce((a, b) => [a[0] + b[0] / outline.length, a[1] + b[1] / outline.length], [0, 0]);
        outline.forEach((a, i) => {
          const b = outline[(i + 1) % outline.length];
          let out = unit([0, a[0] - b[0], b[1] - a[1]]);
          if (out[1] * ((a[1] + b[1]) / 2 - mid[1]) + out[2] * ((a[0] + b[0]) / 2 - mid[0]) < 0) out = tint(out, -1);
          props.quad([[-1, a], [1, a], [1, b], [-1, b]].map(([s, p]) => [x + s * width / 2, p[1], p[0]]), out, c, pivot, P, look, 0);
        });
        return n;
      },
      // A blade of grass or a stem: thin at the top, where the wind can move it most.
      blade(at, tall, lean, width, c, look = MATTE, sway = 1) {
        const side = unit([lean[1] + 0.001, 0, -lean[0]]), out = unit([lean[0], 0.5, lean[1] + 0.3]);
        let before;
        for (let k = 0; k <= 3; k++) {
          const x = k / 3, p = [at[0] + lean[0] * x * x, at[1] + tall * x * (1.15 - 0.15 * x), at[2] + lean[1] * x * x];
          const now = [-1, 1].map(s => props.vertex(add(p, side, s * width * (1 - x) ** 0.7), out, tint(c, 0.55 + 0.6 * x), pivot, P, look, sway * x * x));
          if (before) props.face(before[0], before[1], now[1], before[0], now[1], now[0]);
          before = now;
        }
        return n;
      },
      // A flat strip along points, lying level: roads, rails, light on the ground.
      strip(points, width, c, look = MATTE) {
        const edge = points.map((p, i) => {
          const d = unit(sub(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)])), side = unit([d[2], 0, -d[0]]);
          return [add(p, side, -width / 2), add(p, side, width / 2)];
        });
        for (let i = 1; i < edge.length; i++) props.quad([edge[i - 1][0], edge[i - 1][1], edge[i][1], edge[i][0]], [0, 1, 0], c, pivot, P, look, 0);
        return n;
      }
    };
    nodes.push(n);
    return n;
  }

  // Works out where every node is. Parents always come before their children.
  function settle(sheet, spin) {
    const cs = Math.cos(spin), sn = Math.sin(spin);
    nodes.forEach((n, i) => {
      const cy = Math.cos(n.turn), sy = Math.sin(n.turn), cx = Math.cos(n.tip), sx = Math.sin(n.tip), cz = Math.cos(n.roll), sz = Math.sin(n.roll);
      const [kx, ky, kz] = Array.isArray(n.size) ? n.size : [n.size, n.size, n.size], m = n.world, p = n.parent && n.parent.world;
      const a = [
        (cy * cz + sy * sx * sz) * kx, (sy * sx * cz - cy * sz) * ky, sy * cx * kz, n.at[0],
        cx * sz * kx, cx * cz * ky, -sx * kz, n.at[1],
        (cy * sx * sz - sy * cz) * kx, (sy * sz + cy * sx * cz) * ky, cy * cx * kz, n.at[2]];
      if (p) for (let r = 0; r < 12; r += 4) for (let c = 0; c < 4; c++) m[r + c] = p[r] * a[c] + p[r + 1] * a[4 + c] + p[r + 2] * a[8 + c] + (c === 3 ? p[r + 3] : 0);
      // A still node stays where it is while the record turns underneath.
      else if (n.still) for (let c = 0; c < 4; c++) { m[c] = cs * a[c] - sn * a[8 + c]; m[4 + c] = a[4 + c]; m[8 + c] = sn * a[c] + cs * a[8 + c]; }
      else m.set(a);
      n.seen = n.show * (n.parent ? n.parent.seen : 1);
      sheet.set(m, i * 20);
      sheet.set([n.seen, n.glow, n.lit, 0, ...n.tint, n.mix], i * 20 + 12);
    });
  }

  // ---- People ------------------------------------------------------------
  // About 0.23 tall, standing at their own origin and facing +z.
  function person({ coat = [0.8, 0.5, 0.3], legs = [0.14, 0.17, 0.26], skin = [1, 0.78, 0.6], hair = [0.09, 0.06, 0.06], long = false, skirt = false, big = 1, parent, still } = {}) {
    const root = node(parent, still), body = node(root), head = node(body), wide = long ? 0.021 : 0.026;
    if (skirt) body.tube([[0, 0.066, 0], [0, 0.1, 0], [0, 0.134, 0], [0, 0.166, 0], [0, 0.18, 0], [0, 0.19, 0]], [0.036, 0.028, 0.02, 0.022, 0.017, 0.007], coat, SOFT);
    else body.tube([[0, 0.1, 0], [0, 0.101, 0], [0, 0.13, 0], [0, 0.166, 0], [0, 0.18, 0], [0, 0.19, 0]], [0.002, 0.025, 0.024, 0.029, 0.022, 0.008], coat, SOFT);
    head.ball([0, 0.022, 0.002], 0.0205, skin, SOFT).ball([0, 0.0275, -0.0045], 0.022, hair, SOFT);
    if (long) for (const x of [-0.012, 0, 0.012]) head.tube([[x * 0.8, 0.032, -0.012], [x, 0.01, -0.021], [x * 1.1, -0.018, -0.028], [x * 0.7, -0.028, -0.026]], [0.01, 0.0125, 0.0105, 0.001], hair, SOFT, 8);
    const arm = s => {
      const upper = node(body), fore = node(upper);
      upper.tube([[0, 0.004, 0], [0, -0.004, 0], [0, -0.037, 0]], [0.004, 0.0095, 0.008], coat, SOFT, 8);
      fore.tube([[0, 0.004, 0], [0, 0, 0], [0, -0.032, 0]], [0.004, 0.008, 0.007], coat, SOFT, 8).ball([0, -0.037, 0], 0.0078, skin, SOFT, 1, 8);
      return [upper.set({ at: [s * wide, 0.17, 0] }), fore.set({ at: [0, -0.037, 0] })];
    };
    const leg = s => {
      const thigh = node(root), shin = node(thigh);
      thigh.tube([[0, 0.004, 0], [0, 0, 0], [0, -0.052, 0]], [0.004, 0.0125, 0.0105], legs, SOFT, 8);
      shin.tube([[0, 0.006, 0], [0, 0, 0], [0, -0.048, 0]], [0.004, 0.0103, 0.008], legs, SOFT, 8)
        .tube([[0, -0.051, -0.01], [0, -0.051, -0.007], [0, -0.051, 0.012], [0, -0.053, 0.02]], [0.001, 0.0085, 0.0085, 0.001], tint(legs, 0.6), SOFT, 8);
      return [thigh.set({ at: [s * 0.012, 0.11, 0] }), shin.set({ at: [0, -0.052, 0] })];
    };
    const [armL, foreL] = arm(-1), [armR, foreR] = arm(1), [legL, shinL] = leg(-1), [legR, shinR] = leg(1);
    return {
      root, body, head, foreL, foreR, parts: [body, head, armL, armR, foreL, foreR, legL, legR, shinL, shinR],
      // How far along a stride someone is after walking a distance.
      gait: (distance, size = 1.3) => distance / (0.2 * size) * tau,
      // sit is on a chair, fold on the floor with the legs tucked under, kneel on one knee.
      // Angles in radians. Arms and elbows lift forward; out lifts an arm sideways.
      pose({ at = [0, 0, 0], face = 0, size = 1.3, walk = 0, stride = 0, sit = 0, left = 0, right = 0, leftBend = 0.15, rightBend = 0.15,
        leftOut = 0.12, rightOut = 0.12, look = 0, nod = 0, lean = 0, tilt = 0, show = 1, lit = 0, kneel = 0, fold = 0 }) {
        const swing = 0.47 * Math.sin(walk) * stride, bend = s => Math.max(0, s * Math.cos(walk)) * stride;
        root.set({ at: [at[0], at[1] - 0.11 * (1 - Math.cos(swing)) * size - (0.05 * kneel + 0.088 * fold) * size, at[2]], turn: face, size, show, roll: tilt });
        body.set({ at: [0, 0.1 - 0.1 * Math.cos(lean), -0.1 * Math.sin(lean)], tip: lean });
        head.set({ at: [0, 0.186, 0], turn: look, tip: nod, size: big });
        legL.tip = -swing - 1.5 * sit - 1.5 * kneel - 1.45 * fold; legR.tip = swing - 1.5 * sit + 0.1 * kneel - 1.45 * fold;
        shinL.tip = bend(1) + 1.5 * sit + 1.5 * kneel + 2.9 * fold; shinR.tip = bend(-1) + 1.5 * sit + 1.5 * kneel + 2.9 * fold;
        armL.set({ tip: -left + swing * 0.8, roll: -leftOut }); armR.set({ tip: -right - swing * 0.8, roll: rightOut });
        foreL.tip = -leftBend - 0.25 * stride; foreR.tip = -rightBend - 0.25 * stride;
        for (const n of [body, head, armL, armR, foreL, foreR, legL, legR, shinL, shinR]) n.lit = lit;
      }
    };
  }

  // Someone's way over the record: stops are [time, x, z], reached one after another. Gives the
  // place, the direction, and the walk and stride that pose() wants.
  function route(stops, size = 1.3) {
    const legs = [];
    let gone = 0, face = 0;
    for (let i = 1; i < stops.length; i++) {
      const [a, b] = [stops[i - 1], stops[i]], x = b[1] - a[1], z = b[2] - a[2], far = Math.hypot(x, z);
      if (far > 1e-4) face = Math.atan2(x, z);
      legs.push({ a, b, far, gone, face });
      gone += far;
    }
    if (legs.length > 1 && legs[0].far < 1e-4) legs[0].face = legs.find(l => l.far > 1e-4)?.face || 0;
    return t => {
      let i = legs.findIndex(l => t < l.b[0]);
      if (i < 0) i = legs.length - 1;
      const l = legs[i], long = l.b[0] - l.a[0], x = clamp((t - l.a[0]) / long), k = mix(x, x * x * (3 - 2 * x), 0.3);
      const before = i && legs[i - 1].face, by = Math.atan2(Math.sin(l.face - before), Math.cos(l.face - before));
      const stride = l.far < 1e-4 ? 0 : ease(0, 0.25, t - l.a[0]) * (1 - ease(long - 0.25, long, t - l.a[0]));
      return {
        x: mix(l.a[1], l.b[1], k), z: mix(l.a[2], l.b[2], k), stride,
        face: i ? before + by * ease(0, 0.5, t - l.a[0]) : l.face,
        walk: (l.gone + l.far * k) / (0.2 * size) * tau
      };
    };
  }

  // ---- Cars --------------------------------------------------------------
  // About 0.26 long, driving toward +z, wheels on y = 0.
  function car({ paint = [0.9, 0.5, 0.1], roof = paint, sign = null, open = false, clear = false, parent, still } = {}) {
    const root = node(parent, still), lamps = node(root), tail = node(root), top = node(root), cabin = node(root);
    root.slab([[-0.128, 0.022], [0.126, 0.022], [0.13, 0.034], [0.126, 0.05], [0.066, 0.06], [-0.122, 0.062], [-0.131, 0.04]], 0.112, paint)
      .box([0, 0.026, 0], [0.114, 0.008, 0.2], [0.05, 0.05, 0.06]);
    if (!open) {
      cabin.slab([[-0.092, 0.06], [0.064, 0.06], [0.024, 0.096], [-0.066, 0.096]], 0.096, clear ? [0.6, 0.75, 0.9] : [0.16, 0.2, 0.26], clear ? GLASS : MATTE);
      root.slab([[-0.066, 0.095], [0.024, 0.095], [0.018, 0.102], [-0.06, 0.102]], 0.098, clear ? [0.6, 0.75, 0.9] : roof, clear ? GLASS : MATTE);
      for (const s of [-1, 1]) for (const [a, b] of [[[-0.092, 0.06], [-0.064, 0.097]], [[0.064, 0.06], [0.023, 0.097]], [[-0.014, 0.06], [-0.014, 0.097]]]) {
        root.tube([[s * 0.049, a[1], a[0]], [s * 0.049, b[1], b[0]]], 0.003, roof, MATTE, 6);
      }
    } else {
      // No roof: seats, a windscreen and a wheel, so that the driver can be seen.
      root.box([0, 0.064, -0.068], [0.09, 0.03, 0.012], [0.3, 0.2, 0.16]).box([0, 0.063, -0.02], [0.092, 0.004, 0.09], [0.16, 0.12, 0.11]);
      cabin.slab([[0.058, 0.06], [0.061, 0.06], [0.041, 0.094], [0.038, 0.094]], 0.094, [0.8, 0.92, 1], GLASS);
      root.tube(Array.from({ length: 13 }, (_, i) => [0.022 + Math.cos(i / 12 * tau) * 0.013, 0.078 + Math.sin(i / 12 * tau) * 0.011, 0.028 - Math.sin(i / 12 * tau) * 0.006]), 0.0022, [0.1, 0.1, 0.1], MATTE, 5);
    }
    const wheels = [];
    for (const z of [-0.08, 0.08]) {
      const w = node(root);
      for (const s of [-1, 1]) w.tube([[s * 0.036, 0, 0], [s * 0.037, 0, 0], [s * 0.058, 0, 0], [s * 0.0582, 0, 0]], [0.001, 0.022, 0.022, 0.001], [0.05, 0.05, 0.055], MATTE, 16)
        .box([s * 0.0585, 0, 0], [0.002, 0.02, 0.02], [0.6, 0.6, 0.65]);
      wheels.push(w.set({ at: [0, 0.022, z] }));
    }
    for (const s of [-1, 1]) {
      lamps.ball([s * 0.04, 0.043, 0.124], 0.0105, [1, 0.9, 0.66], LIGHT, 1, 6);
      tail.box([s * 0.042, 0.048, -0.128], [0.02, 0.01, 0.006], [1, 0.12, 0.08], LIGHT);
    }
    if (sign) top.box([0, 0.112, -0.02], [0.046, 0.02, 0.02], sign, LIGHT);
    return {
      root, lamps, tail, top, cabin,
      // driven: how far it has gone, for the wheels. size as for a node.
      drive({ driven = 0, size = 1, ...rest }) {
        root.set({ size, ...rest });
        for (const w of wheels) w.tip = driven / (0.022 * size);
      }
    };
  }

  // Steam or smoke: puffs that rise from a place and thin out.
  function steam(count, still) {
    const puffs = Array.from({ length: count }, (_, i) => ({ n: node(null, still).ball([0, 0, 0], 0.011, [0.95, 0.95, 1], SOFT, 1.2, 6), p: i / count, w: random() * tau }));
    return (at, amount, time, high = 0.14, wide = 0.016) => puffs.forEach(({ n, p, w }) => {
      const x = (time * 0.28 + p) % 1;
      n.set({ at: [at[0] + Math.sin(time * 1.4 + w + x * 4) * wide * (0.3 + x), at[1] + x * high, at[2] + Math.cos(time * 1.1 + w) * wide * 0.6], size: 0.5 + 1.3 * x, show: amount * 0.34 * Math.sin(Math.PI * Math.min(1, x * 1.15 + 0.03)), lit: 0.35 });
    });
  }

  // ---- Trees -------------------------------------------------------------
  // A trunk with branches and a crown of small leaves. grown is a node for the leaves alone.
  function tree({ at = [0, 0, 0], tall = 0.4, wide = 0.17, bark = [0.24, 0.15, 0.12], leaves = [[1, 0.7, 0.8], [1, 0.82, 0.88]], count = 260, size = 0.013, look = SOFT, parent, still } = {}) {
    const root = node(parent, still).set({ at }), crown = node(root), tips = [];
    const lean = [between(-0.05, 0.05), 0, between(-0.05, 0.05)], fork = [lean[0] * 0.5, tall * 0.42, lean[2] * 0.5];
    root.tube([[0, 0, 0], [lean[0] * 0.2, tall * 0.2, lean[2] * 0.2], fork], [tall * 0.052, tall * 0.036, tall * 0.03], bark, MATTE, 8);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * tau + between(-0.3, 0.3), r = wide * between(0.45, 0.8), tip = [lean[0] + Math.sin(a) * r, tall * between(0.66, 0.92), lean[2] + Math.cos(a) * r];
      root.tube([fork, mix(fork, tip, 0.5).map((v, k) => k === 1 ? v + tall * 0.05 : v), tip], [tall * 0.022, tall * 0.014, tall * 0.005], bark, MATTE, 6);
      tips.push(tip);
    }
    for (let i = 0; i < count; i++) {
      const n = unit([between(-1, 1), between(-0.7, 1), between(-1, 1)]), tip = tips[i % 6], r = wide * 0.55 * Math.cbrt(random());
      const p = [tip[0] + n[0] * r, tip[1] + n[1] * r * 0.8, tip[2] + n[2] * r];
      crown.leaf(p, add(n, [0, 0.4, 0.2]), size * between(0.7, 1.3), tint(leaves[i % leaves.length], between(0.8, 1.1)), look, 0.35);
    }
    return { root, crown, tips };
  }

  return {
    tau, random, between, add, sub, cross, unit, tint, clamp, mix, ease, span, polar, MATTE, LIGHT, SOFT, GLASS,
    node, person, route, car, steam, tree, nodes, settle,
    done: () => ({ record: record.done(), props: props.done(), room: room.done(), arm: arm.done(), lamp })
  };
};
