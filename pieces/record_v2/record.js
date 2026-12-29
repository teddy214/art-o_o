// record_v2: a story told on a record. Two people share a garden, one of them
// leaves, the needle skips, and everything tips over into a crooked neon night.
// By dawn it has almost, but not quite, straightened out again.
(function () {
  "use strict";

  const canvas = document.querySelector("canvas");
  const scene = window.buildRecordScene();
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = (from, to, t) => { const x = clamp((t - from) / (to - from)); return x * x * (3 - 2 * x); };
  // Up between a and b, down again between c and d.
  const span = (a, b, c, d, t) => ease(a, b, t) * (1 - ease(c, d, t));

  const LOOP = 72;        // seconds for the whole story
  const LAP = 24;         // seconds for one calm turn of the record
  const WORDS = ["tonight", "neon", "alone", "skip", "louder", "lean", "rain", "door",
    "street", "spark", "laugh", "cold", "maybe", "dawn", "tilt", "stay"];
  // What the sleeve says in each scene, in two rows, and when.
  const LINES = [
    [7, 14.3, "우리 꽤", "반듯했는데"],
    [15.2, 24.8, "문 닫히는", "소리만 남았다"],
    [25.6, 32.2, "그래, 오늘은", "똑바로 안 서"],
    [33, 47, "더 크게,", "아무도 못 듣게"],
    [49, 59.5, "사실은", "조금 추웠어"],
    [61, 70.5, "내일은,", "아마도"]
  ];
  const SKIPS = [25.5, 26.2, 26.9, 28.4, 30.2, 36.1, 40.4, 43.8];

  // The story: every part of the picture as a function of time.
  function story(t) {
    let jolt = 0;
    for (const at of SKIPS) if (t > at) jolt += Math.exp((at - t) * 5);
    const tip = t - 25.5, line = LINES.findIndex(l => t < l[1] + 0.6);
    const [from, to] = LINES[Math.max(0, line)];
    return {
      play: span(0.6, 2.4, 69, 71.5, t),
      wall: Math.min(clamp((t - 2) / 3.8), 1 - clamp((t - 65) / 4.5)),
      green: span(4.5, 8.5, 63.5, 68.5, t),
      tree: span(6, 10, 62, 66.5, t),
      plants: span(7, 10.5, 26, 32, t),
      leaves: span(7.5, 11, 20, 29, t),
      flowers: span(8, 11.5, 18, 24, t),
      wilt: span(18.5, 25, 68, 71, t),
      falling: span(19, 21, 27, 30, t),
      rain: span(48.5, 50.5, 57.5, 61, t),
      cold: Math.max(ease(49, 55, t), 1 - ease(0, 5, t)),
      neon: span(29.5, 33.5, 48, 54, t),
      city: span(28.5, 33, 59.5, 64.5, t),
      lights: span(29.5, 35, 47, 55, t),
      birds: span(10, 11.5, 14, 16, t),
      open: span(1.5, 7, 19, 26, t),
      door: span(16.5, 18.5, 22, 22.6, t),
      // The lamp stutters after the door shuts and stays low through the night.
      lamp: 1 - 0.72 * ease(22, 25, t) * (1 - ease(59, 64, t)) - 0.25 * span(22, 22.6, 25, 26, t) * (0.5 + 0.5 * Math.sin(t * 9)),
      spot: span(48, 51, 60, 64, t),
      // The tip-over: a jolt that swings past and settles, and never quite heals.
      lean: t < 25.5 ? 0.22 * (1 - ease(0, 7, t)) : t < 61 ? 1 - Math.exp(-tip * 2.4) * Math.cos(tip * 7) : 1 - 0.78 * ease(61, 69, t),
      jolt: Math.min(1, jolt),
      line: Math.max(0, line),
      sweep: clamp((t - from) / 2.6),
      ink: line < 0 ? 0 : span(from - 0.3, from + 0.2, to, to + 0.6, t)
    };
  }

  // How far the record has turned: steady, hurried in the night, and knocked
  // back a little by every skip of the needle.
  function turning(time) {
    const t = time % LOOP;
    let turns = Math.floor(time / LOOP) * (LOOP / LAP + 0.5) + (t - 6) / LAP + 0.5 * ease(30, 49, t);
    for (const at of SKIPS) if (t > at) turns -= 0.03 * Math.exp((at - t) * 6);
    return -turns * Math.PI * 2;
  }

  // Where the two people are. Angles run around the tree.
  const TREE = [-0.04, -0.05];
  const mix = (a, b, x) => a + (b - a) * x;
  function stayer(t) {
    // Sits, gets up, follows a few steps; later runs laps, dances, and sits again.
    const step = ease(20.5, 23, t);
    let x = mix(0.1, 0.01, step), z = mix(0.06, 0.3, step);
    if (t > 31) {
      const angle = 1.42 + Math.PI * 2 * 1.25 * ease(31, 37.5, t) - Math.PI * 2 * 1.75 * ease(41.5, 48.5, t);
      const r = mix(mix(0.353, 0.44, span(31, 33, 45, 48.5, t)), 0.2, ease(47, 49.8, t));
      x = TREE[0] + Math.cos(angle) * r;
      z = TREE[1] + Math.sin(angle) * r;
    }
    return [x, z];
  }
  function leaver(t) {
    const out = clamp((t - 16.2) / 5.4), z = mix(0.05, 0.9, out);
    return [mix(0.24, -0.05 * Math.sin(z * 7), ease(0, 0.3, out)), z];
  }
  function people(t, now) {
    const pose = (path, sit, dance, size, rest) => {
      const [x, z] = path(t), [bx, bz] = path(t - 0.08);
      const speed = Math.hypot(x - bx, z - bz) / 0.08;
      const heading = speed > 0.012 ? Math.atan2(x - bx, z - bz) : rest;
      return [x, mix(0.004, scene.hill(x, z), now.green), z, heading, clamp(speed / 0.16), sit, dance, size];
    };
    const sitting = Math.max(1 - ease(18.5, 20, t), ease(49.8, 51.2, t));
    const dancing = Math.max(span(37.4, 38, 41, 41.6, t), 0.8 * span(29, 29.8, 30.6, 31.2, t));
    const rest = t < 26 ? 0.1 : t < 48 ? t * 2.2 : 0.5;
    return [
      ...pose(stayer, sitting, dancing, span(8.5, 10.5, 69.5, 71.5, t), rest),
      ...pose(leaver, 1 - ease(15, 16.2, t), 0, span(8.5, 10.5, 21.2, 21.7, t), 0.1)
    ];
  }
  const NAMES = ["play", "wall", "green", "tree", "plants", "leaves", "flowers", "wilt", "falling", "rain", "cold", "neon",
    "city", "lights", "birds", "open", "door", "lamp", "spot", "lean", "jolt", "line", "sweep", "ink"];
  const STATE = NAMES.map((name, i) => "#define " + name + " uState[" + i + "]").join("\n");

  // ---- Shaders ----------------------------------------------------------
  const HEAD = "#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n";
  const NOISE = `
    float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }`;
  const VERTEX = HEAD + STATE + `
    layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec3 aCol;
    layout(location=3) in vec3 aPiv; layout(location=4) in vec3 aInfo;
    uniform mat4 uView, uModel, uLight; uniform float uState[24], uTime; uniform vec3 uRight, uUp; uniform vec4 uWho[4];
    out vec3 vPos, vNor, vCol, vLocal, vPiv, vInfo; out vec4 vLit;
    float born(float amount, float late) { return smoothstep(0., 1., clamp(amount * 1.5 - late * .5, 0., 1.)); }
    void main() {
      int kind = int(aInfo.x + .5); float r = aInfo.y;
      vec3 p = aPos, n = aNor, sprite = vec3(0.);
      vec3 root = vec3(-.04, .1, -.05);
      if (kind == 1) {
        float up = clamp(wall * 4.5 - r * 3.5, 0., 1.); up = up * up * (3. - 2. * up);
        p.y = p.y * up - .012 * (1. - up);
        if (up < .001) p.y = -.02;
        // Tipped over, no slab stands straight any more.
        vec2 out_ = normalize(p.xz), side = vec2(-out_.y, out_.x);
        p.xz += (out_ * (aPiv.x - .6) * .5 + side * (aPiv.y - .5) * .5) * p.y * lean; p.y += (aPiv.z - .5) * .09 * lean * step(.1, aPos.y) * up;
      } else if (kind == 2) { p.y = mix(.004, p.y, smoothstep(0., 1., green)); }
      else if (kind == 3) { p = root + (p - root) * vec3(tree); p.xz += vec2(.42, .12) * (p.y - .1) * lean; if (tree < .01) p = vec3(0., -.2, 0.); }
      else if (kind == 4) {
        float sway = sin(uTime * 1.4 + aPiv.x * 14. + aPiv.z * 9.) * .0035;
        p = aPiv + (p - aPiv) * born(leaves, r); p.x += sway; p.y += sway * .5;
        p = root + (p - root) * tree; p.xz += vec2(.42, .12) * (p.y - .1) * lean;
      } else if (kind == 5 || kind == 6) {
        float g = born(plants, r); if (kind == 6) g *= 1. - .7 * wilt;
        p = aPiv + (p - aPiv) * g;
        p.x += sin(uTime * 1.2 + aPiv.x * 20.) * (p.y - aPiv.y) * .035;
        if (g < .01) p.y = -.2;
      } else if (kind == 7) {
        float g = born(green, clamp(length(aPiv.xz) * 1.05, 0., 1.)) * (1. - neon) * (1. - .35 * wilt);
        p = aPiv + (p - aPiv) * g; p.x += aInfo.z * g * sin(uTime * 1.7 + aPiv.x * 13. + aPiv.z * 7.) * .006;
        if (g < .01) p.y = -.2;
      } else if (kind == 8) { float g = born(flowers, r); p = aPiv + (p - aPiv) * g; if (g < .01) p.y = -.2; }
      else if (kind == 9) {
        int who = int(r + .5) * 2, part = int(aInfo.z + .5); vec4 at = uWho[who], how = uWho[who + 1];
        float side = part == 1 || part == 4 ? 1. : -1., beat = sin(uTime * 7.), a = 0.;
        if (part == 1 || part == 2) a = -how.x * side * .85 * sin(uTime * 11.) - how.y * 1.42 + how.z * .3 * sin(uTime * 7. + side);
        else if (part > 2) a = -how.x * side * .95 * sin(uTime * 11.) - how.y * .55 - how.z * (2.55 + .45 * sin(uTime * 7. + side * 1.6));
        float c = cos(a), s = sin(a); vec3 d = p - aPiv;
        p = aPiv + vec3(d.x, c * d.y - s * d.z, s * d.y + c * d.z); n = vec3(n.x, c * n.y - s * n.z, s * n.y + c * n.z);
        // Sitting folds the back a little; running and dancing bounce.
        p.z += p.y * (how.x * .22 + how.y * .16 * step(.05, p.y)); p.x += how.z * beat * p.y * .16;
        p.y += -how.y * .05 + how.z * abs(beat) * .03 + how.x * abs(sin(uTime * 11.)) * .008;
        c = cos(at.w); s = sin(at.w);
        p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z) * how.w * 1.7 + at.xyz; n = vec3(c * n.x + s * n.z, n.y, -s * n.x + c * n.z);
        if (how.w < .01) p = vec3(0., -.2, 0.);
      } else if (kind == 21 || kind == 22) {
        // Houses are taller at the back of the stage, so they never hide it.
        float g = born(city, r), behind = (uModel * vec4(aPiv, 1.)).z; g *= 1. + .25 * sin(g * 3.1416);
        vec3 d = p - aPiv; d.y *= mix(2.05, .8, smoothstep(-.55, .45, behind)) * g; d.xz *= smoothstep(0., .3, g);
        d.xz += (vec2(fract(r * 7.3), fract(r * 13.7)) - .5) * .55 * d.y * lean;
        p = aPiv + d; if (g < .01) p.y = -.2;
      }
      else if (kind == 10) {
        vec3 axis = normalize(vec3(.12, .55, .82)), d = p - aPiv; float along = dot(d, axis); vec3 out_ = d - axis * along;
        float o = smoothstep(0., 1., clamp(open * 1.4 - r * .4, 0., 1.));
        p = aPiv + mix(axis * (along * .4 + length(out_) * .75) + out_ * .2, d, o) * mix(.62, 1., o);
      } else if (kind == 15) {
        float a = uTime * (.42 + .1 * r) + aPiv.z * 6.; float flap = sin(uTime * 13. + r * 40.);
        vec3 d = p * birds; d.y += aInfo.z * flap * .016 * birds;
        float c = cos(-a), s = sin(-a);
        p = vec3(cos(a) * aPiv.x, aPiv.y + .03 * sin(uTime + r * 9.), sin(a) * aPiv.x) + vec3(c * d.x + s * d.z, d.y, -s * d.x + c * d.z);
        if (birds < .01) p = vec3(0., -.2, 0.);
      } else if (kind == 16 || kind == 17) {
        bool drop = kind == 16; float amount = drop ? rain : falling, high = drop ? .8 : .42;
        float y = fract(aPiv.y - uTime * (drop ? 1.3 : .13) * (.7 + .6 * r));
        sprite = p * step(r, amount) * smoothstep(1., .9, y) * smoothstep(0., .05, y);
        p = vec3(aPiv.x, .03 + y * high, aPiv.z);
        if (!drop) { p.xz += .05 * vec2(sin(uTime * .9 + r * 50.), cos(uTime * .7 + r * 80.)); float a = uTime * 3. + r * 60.; sprite.y += sprite.x * sin(a); sprite.x *= cos(a); }
      }
      vec4 w = uModel * vec4(p, 1.);
      w.xyz += uRight * sprite.x + uUp * sprite.y;
      vPos = w.xyz; vNor = mat3(uModel) * n; vCol = aCol; vLocal = p; vPiv = aPiv; vInfo = aInfo;
      vLit = uLight * w;
      gl_Position = uView * w;
    }`;
  const DEPTH = HEAD + STATE + NOISE + `
    uniform float uState[24]; in vec3 vInfo, vLocal; void main() {
      if (int(vInfo.x + .5) == 2 && length(vLocal.xz) > green) discard; }`;
  const FRAGMENT = HEAD + STATE + NOISE + `
    in vec3 vPos, vNor, vCol, vLocal, vPiv, vInfo; in vec4 vLit; out vec4 color;
    uniform float uState[24], uTime; uniform vec3 uEye, uSun, uLampAt; uniform vec4 uWho[4]; uniform sampler2D uVinyl, uSleeve; uniform sampler2D uShadow;
    float shade(float bias) {
      vec3 s = vLit.xyz / vLit.w * .5 + .5; if (s.x < 0. || s.y < 0. || s.x > 1. || s.y > 1. || s.z > 1.) return 1.;
      // Compared by hand: built-in depth comparison is not dependable on every phone.
      vec2 at = s.xy * float(textureSize(uShadow, 0).x) - .5, f = fract(at); ivec2 i = ivec2(floor(at));
      float sum = 0.;
      for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) {
        vec2 w = vec2(x == -1 ? 1. - f.x : x == 2 ? f.x : 1., y == -1 ? 1. - f.y : y == 2 ? f.y : 1.);
        sum += w.x * w.y * step(s.z - bias, texelFetch(uShadow, clamp(i + ivec2(x, y), ivec2(0), textureSize(uShadow, 0) - 1), 0).r);
      }
      return sum / 9.;
    }
    void main() {
      int kind = int(vInfo.x + .5); float r = vInfo.y;
      vec3 n = normalize(vNor), eye = normalize(uEye - vPos), base = vCol;
      vec3 pink = vec3(1., .16, .5), blue = vec3(.16, .5, 1.);
      vec3 warm = mix(mix(vec3(1., .86, .64), vec3(.5, .64, .92), cold), vec3(.62, .3, .85), neon);
      warm *= mix(1., .62, max(wilt * (1. - neon) * (1. - cold), cold)) * mix(1., .5, max(rain, neon));
      vec3 lampColor = mix(mix(vec3(1., .72, .38), vec3(.62, .75, 1.), cold), mix(pink, blue, .5 + .5 * sin(uTime * 1.3)), neon) * lamp;
      vec3 sky = mix(mix(vec3(.3, .31, .33), vec3(.24, .3, .42), cold), vec3(.17, .1, .3), neon);
      vec3 toLamp = uLampAt - vPos; float far = dot(toLamp, toLamp); toLamp = normalize(toLamp);
      float glow = 1. / (1. + 3.2 * far), print = .5;

      // Self-lit things first.
      if (kind == 11) {
        float f = max(dot(n, eye), 0.); vec3 h = normalize(eye + vec3(-.1, .25, 0.));
        float core = pow(max(dot(n, h), 0.), 7.);
        color = vec4(lampColor * (.24 + .5 * f * f) + mix(lampColor, vec3(1.), .55) * core * .62, 1.); return;
      }
      if (kind == 12) {
        float f = pow(1. - abs(dot(n, eye)), 1.6);
        color = vec4(mix(vec3(.16, .5, .68), vec3(.75, .97, 1.), f) * (.3 + 1.1 * f), 1.); return;
      }
      if (kind == 14) { color = vec4(lampColor * (.55 + .35 * sin(uTime * 2. + r * 40.)) , .5); return; }
      if (kind == 18) {
        vec2 q = vPiv.xy; if (vPiv.z > .5 && q.y > .7 && length((q - vec2(.5, .7)) * vec2(1., 1.67)) > .5) discard;
        float needle = 0.;
        if (vPiv.z < .5) { float a = 1.1 + .35 * sin(uTime * 2.1 + r * 9.) * play + .5 * (1. - play); vec2 d = q - vec2(.5, -.1); needle = smoothstep(.02, .0, abs(d.x * sin(a) - d.y * cos(a) * .6)); }
        color = vec4(mix(lampColor * (.62 + .2 * q.y), vec3(.35, .03, .02), needle), 0.); return;
      }
      if (kind == 16) { color = vec4(.5, .62, .8, .8); return; }
      if (kind == 22) { float on = step(r * .97 + .02, lights) * (.86 + .14 * sin(uTime * (1.5 + 3. * fract(r * 9.)) + r * 60.)); color = vec4(vCol * (.05 + 1.15 * on), .85); return; }

      float lit = 1.;
      if (kind == 13) {
        vec2 q = vLocal.xz; float d = length(q);
        base = texture(uVinyl, q * .5 + .5).rgb;
        vec3 around = normalize(vec3(-vPos.z, 0., vPos.x)), h = normalize(uSun + eye), h2 = normalize(vec3(-.75, .5, .35) + eye);
        float fan = pow(1. - pow(abs(dot(around, h)), 2.), 90.) + .5 * pow(1. - pow(abs(dot(around, h2)), 2.), 90.);
        float groove = .55 + .45 * sin(d * 210.);
        base += (d > .22 ? 1. : .12) * warm * fan * .14 * groove;
        float s = shade(.002);
        color = vec4(base * (.55 + .75 * s) * (.45 + .55 * warm), .5); return;
      }
      if (kind == 19) {
        base = texture(uSleeve, vPiv.xy).rgb;
        // The current line lights up from left to right, one row after the other.
        float row = step(.6, vPiv.y), sung = smoothstep(0., .05, sweep * 2. - row - (vPiv.x - .06) * 1.08);
        float words = step(.36, vPiv.y) * step(vPiv.y, .84), bright = smoothstep(.1, .5, base.g);
        vec3 lightUp = mix(mix(vec3(1., .82, .55), vec3(.72, .86, 1.), cold), vec3(1., .42, .66), neon);
        base = mix(base * .62, base * lightUp * mix(.2, 1.25, sung) * ink, words * bright);
        color = vec4(base, .94); return;
      }

      if (kind == 2) {
        vec2 q = vLocal.xz; float d = length(q);
        float ragged = green * 1.12 + (noise(vec2(atan(q.y, q.x) * 4., 3.)) - .5) * .2 * (1. - green) + (hash(floor(q * 34.)) - .5) * .09 * (1. - green);
        if (d > ragged || green < .005) discard;
        float big = noise(q * 7.), small = noise(q * 60.);
        base = mix(vec3(.15, .215, .06), vec3(.3, .335, .115), big) * (.72 + .5 * small);
        base = mix(base, mix(vec3(.16, .14, .1), vec3(.25, .23, .16), big) * (.7 + .5 * small), wilt);
        // At night the meadow turns into wet asphalt with a ring road and neon in the puddles.
        vec2 fromTree = q - vec2(-.04, -.05); float ring = length(fromTree), round = atan(fromTree.y, fromTree.x);
        vec3 street = vec3(.045, .042, .065) * (.7 + .6 * small);
        float puddle = smoothstep(.42, .72, noise(q * 5. + 3.)), wave = .75 + .25 * sin(uTime * 1.7 + big * 9.);
        vec3 shine = mix(mix(pink, blue, smoothstep(.35, .65, noise(q * 3.2 + 9.))), vec3(1., .5, .16), smoothstep(.66, .8, noise(q * 4. - 5.)));
        street += shine * (.05 + .3 * puddle * wave) * lights;
        float dash = (1. - smoothstep(.006, .01, abs(ring - .44))) * step(.42, fract(round * 4.5));
        float curb = 1. - smoothstep(.004, .009, min(abs(ring - .365), abs(ring - .515)));
        street = mix(street, vec3(.75, .68, .5), dash * .8); street = mix(street, vec3(.3, .28, .36), curb * .7);
        float night = smoothstep(big * .5 + small * .3, big * .5 + small * .3 + .2, city * 1.05);
        base = mix(base, street, night);
        float walk = q.y > .24 ? abs(q.x + .05 * sin(q.y * 7.)) : 1.;
        base = mix(vec3(.62, .52, .32) * (.8 + .4 * small), base, max(smoothstep(.018, .032, walk + (small - .5) * .012), night));
        float water = abs(q.x - .5 - .09 * sin(q.y * 4.2 + .6)), wet = 1. - smoothstep(.031, .038, water + (small - .5) * .006);
        base *= mix(1., .75, 1. - smoothstep(.035, .06, water));
        wet *= 1. - .999 * night * step(.35, ring) * step(ring, .53);
        float ripple = .75 + .35 * noise(vec2(q.x * 60., q.y * 24. - uTime * 2.2));
        base = mix(base, mix(vec3(.1, .25, .42), mix(blue, pink, .5 + .5 * sin(q.y * 9. + uTime)) * .8, neon) * ripple * 1.15, wet);
        // Raindrops ring in the puddles.
        vec2 cellOf = floor(q * 26.); float when = fract(uTime * 1.4 + hash(cellOf)), away = length(fract(q * 26.) - .5);
        base += vec3(.22, .28, .38) * rain * (1. - when) * (1. - smoothstep(.02, .07, abs(away - when * .5)));
        base *= mix(.55, 1., smoothstep(.91, .78, d));
      } else if (kind == 1) {
        if (vInfo.z < .5) {
          float a = atan(vLocal.z, vLocal.x);
          base *= .8 + .3 * noise(vec2(a * 90., vLocal.y * 16.)) + .12 * noise(vec2(a * 30., vLocal.y * 90.));
          base *= mix(.72, 1., smoothstep(0., .16, vLocal.y));
        } else { base *= .7 + .5 * step(.35, fract(atan(vLocal.z, vLocal.x) * 90.)); base += vec3(1.3, .85, .42) * door; }
      } else if (kind == 4) {
        // Light falls through the crown: bright on top, deep below.
        base *= mix(.3, 1.3, smoothstep(.24, .56, vLocal.y));
        base = mix(base, mix(vec3(.5, .34, .12), vec3(.38, .2, .1), r) * (.65 + .6 * vInfo.z), .85 * smoothstep(0., 1., clamp(wilt * 1.9 - vInfo.z * .7, 0., 1.)));
      } else if (kind == 5 || kind == 3) {
        if (kind == 5) base = mix(base, vec3(.2, .18, .12) * (.6 + base.g * 2.), wilt * .8);
      } else if (kind == 7) base = mix(base, vec3(base.g * .75, base.g * .68, base.g * .42), wilt);
      else if (kind == 21) {
        base *= .75 + .4 * noise(vLocal.xz * 40. + vLocal.y * 30.);
      }

      bool leafy = kind == 4 || kind == 5 || kind == 6 || kind == 7 || kind == 8;
      if (kind >= 1 && kind <= 9 || kind == 15 || kind == 17 || kind == 21) {
        float s = kind == 15 || kind == 17 ? 1. : shade(leafy ? .006 : .0035);
        float d = dot(n, uSun); d = leafy ? .35 + .65 * max(d, 0.) : max(d, 0.);
        vec3 light = sky * (.62 + .38 * n.y) + warm * 1.02 * d * s + lampColor * glow * .55 * max(.3 + .7 * dot(n, toLamp), 0.);
        light += vec3(.3, .3, .31) * max(dot(n, normalize(vec3(-.5, .3, .8))), 0.);
        // Neon from both sides, and in the rain a single light over whoever stayed.
        light += (pink * max(dot(n, normalize(vec3(-.8, .35, .3))), 0.) + blue * max(dot(n, normalize(vec3(.8, .3, .45))), 0.)) * .85 * lights;
        vec2 near = vLocal.xz - uWho[0].xz; light += vec3(1., .84, .6) * spot * 2.6 * exp(-dot(near, near) / .03) * (.45 + .55 * max(n.y, 0.));
        if (kind == 9) light += vec3(.3, .28, .3);
        vec3 seen = pow(base * light, vec3(.92)) * 1.04;
        if (kind == 3) seen += mix(pink, blue, smoothstep(.2, .5, vLocal.y)) * neon * (.25 + .75 * pow(1. - abs(dot(n, eye)), 1.3));
        if (kind == 21 && vInfo.z < .5 && abs(n.y) < .5) {
          // Windows: a small grid, each pane with its own time to go dark.
          vec3 d = vLocal - vPiv; float across = abs(n.x) > .5 ? d.z : d.x; vec2 g = vec2(across * 44., d.y * 30.), id = floor(g), f = fract(g);
          float pane = step(.2, f.x) * step(f.x, .8) * step(.22, f.y) * step(f.y, .82), own = hash(id + r * 91.);
          float on = step(own, .62) * step(fract(own * 7.) * .6 + r * .37 + .02, lights);
          seen = mix(seen, mix(vec3(1., .72, .32), mix(pink, blue, step(.5, fract(own * 13.))), step(.45, own)) * (.12 + .95 * on), pane * (.25 + .75 * on));
        }
        color = vec4(seen, kind == 9 ? .8 : print); return;
      }
      // The room: only the lamp and a trace of light reach it.
      float d = max(dot(n, toLamp), 0.);
      float soft = kind == 10 || kind == 20 ? 1. : 0.;
      vec3 light = vec3(.27, .255, .27) * (.6 + .4 * n.y) + lampColor * glow * (.35 + 2.4 * d);
      if (soft > .5) light = vec3(.33, .33, .37) * mix(1., .6, max(neon, rain)) + warm * .5 * max(dot(n, normalize(vec3(.3, .6, .75))), 0.) + lampColor * glow * 1.2 * d;
      if (kind == 10) light *= mix(.55, 1.25, open);
      color = vec4(base * light, soft);
    }`;
  const SCREEN = HEAD + "void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(p, 0., 1.); }";
  // Prints the scene as letters: large ones in the dark room, tiny ones in the garden.
  const PRINT = HEAD + NOISE + `
    out vec4 color; uniform sampler2D uScene, uGlyphs; uniform highp usampler2D uText;
    uniform vec2 uSize, uSlant; uniform float uTime, uDot, uSlip;
    vec2 back(vec2 p) { return vec2(uSlant.x * p.x + uSlant.y * p.y, -uSlant.y * p.x + uSlant.x * p.y); }
    float letter(vec2 at, vec2 cell, float pick) {
      vec2 f = fract(at / cell); vec2 g = vec2(mod(pick, 16.), floor(pick / 16.));
      return textureGrad(uGlyphs, (g + f) / vec2(16., 6.), dFdx(at) / cell / vec2(16., 6.), dFdy(at) / cell / vec2(16., 6.)).r;
    }
    void main() {
      vec2 at = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y), uv = gl_FragCoord.xy / uSize;
      // The page of letters itself leans, and rows slip sideways when the needle skips.
      at = vec2(uSlant.x * at.x - uSlant.y * at.y, uSlant.y * at.x + uSlant.x * at.y);
      float strip = floor(at.y / (22. * uDot)), slip = (hash(vec2(strip, floor(uTime * 9.))) - .5) * step(.55, hash(vec2(strip, 4.))) * uSlip;
      uv.x += slip * .05; at.x += slip * 26. * uDot;
      vec4 here = texture(uScene, uv);
      vec2 small = vec2(3., 4.8) * uDot, large = vec2(6.6, 11.) * uDot;
      vec2 a = floor(at / small), b = floor(at / large);
      vec3 near = texture(uScene, vec2(1., -1.) * (back((a + .5) * small) / uSize) + vec2(0., 1.)).rgb;
      vec4 wide = textureLod(uScene, vec2(1., -1.) * (back((b + .5) * large) / uSize) + vec2(0., 1.), 1.5);
      float slow = floor(uTime * .35 + hash(a) * 8.), late = floor(uTime * .22 + hash(b + 7.) * 8.);
      float tiny = letter(at, small, floor(hash(a + slow * 17.) * 94.));
      uint word = texelFetch(uText, (ivec2(b) + 1280) % ivec2(128), 0).r;
      float big = letter(at, large, word > 0u ? float(word) - 1. : floor(hash(b + late * 31.) * 94.));
      vec3 garden = mix(here.rgb, near, .2) * (.66 + 1.05 * tiny);
      vec3 dim = mix(here.rgb, wide.rgb, .55); if (word > 0u) dim = min(dim, vec3(.19));
      vec3 dark = dim * (.42 + (word > 0u ? 5.2 : 1.9) * big) + (word > 0u ? .035 * big : 0.);
      vec3 solid = here.rgb * (.9 + .25 * tiny);
      vec3 c = here.a < .5 ? mix(dark, garden, here.a * 2.) : mix(garden, solid, here.a * 2. - 1.);
      // A soft bloom from the shrunken copies of the picture.
      vec3 haze = textureLod(uScene, uv, 3.).rgb * .3 + textureLod(uScene, uv, 5.).rgb * .4 + textureLod(uScene, uv, 6.5).rgb * .3;
      c += haze * haze * .5 + haze * .05;
      vec2 v = uv - .5; c *= 1. - .75 * dot(v, v);
      color = vec4(c, 1.);
    }`;

  // ---- Drawn images: the record, its sleeve, the letters ----------------
  function sheet(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return [c, c.getContext("2d")];
  }
  const MONO = 'Menlo, "Courier New", monospace';
  function drawVinyl() {
    const size = 1536, [c, ink] = sheet(size, size), m = size / 2;
    ink.fillStyle = "#0c0b0d";
    ink.fillRect(0, 0, size, size);
    ink.translate(m, m);
    for (let r = 0.24; r < 0.985; r += 0.0105) {
      ink.strokeStyle = Math.round(r * 95) % 9 ? "#1d1b1f" : "#070607";
      ink.lineWidth = 3;
      ink.beginPath();
      ink.arc(0, 0, r * m, 0, 7);
      ink.stroke();
    }
    ink.textAlign = "center";
    ink.textBaseline = "middle";
    const around = (text, r, from, font, color) => {
      ink.font = font;
      ink.fillStyle = color;
      const step = ink.measureText("m").width * 1.12 / r;
      [...text].forEach((letter, i) => {
        ink.save();
        ink.rotate(from + i * step);
        ink.fillText(letter, 0, -r);
        ink.restore();
      });
      return step * text.length;
    };
    for (let r = 0.29, k = 0; r < 0.97; r += 0.034, k++) {
      for (let a = k * 1.9, stop = a + 5.9; a < stop;) {
        const word = WORDS[(k * 5 + Math.floor(a * 7)) % WORDS.length];
        a += around(word, r * m, a, "18px " + MONO, k % 3 ? "#55505a" : "#7c747c") + 0.16 + ((k * 37 + a * 91) % 1) * 0.5;
      }
    }
    // The label: two swirling colors, lettered all the way in.
    ink.save();
    ink.beginPath();
    ink.arc(0, 0, m * 0.215, 0, 7);
    ink.clip();
    ink.fillStyle = "#e6dcc0";
    ink.fillRect(-m, -m, size, size);
    ink.fillStyle = "#8f1d3c";
    for (let k = 0; k < 5; k++) {
      ink.beginPath();
      for (let i = 0; i <= 40; i++) { const r = i / 40 * m * 0.22, a = k / 5 * 6.2832 + i / 40 * 2.1; ink.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      for (let i = 40; i >= 0; i--) { const r = i / 40 * m * 0.22, a = (k + 0.5) / 5 * 6.2832 + i / 40 * 2.1; ink.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ink.fill();
    }
    for (let r = 0.2, k = 0; r > 0.03; r -= 0.025, k++) {
      let line = "";
      while (line.length < 90) line += WORDS[(k + line.length) % WORDS.length] + "·";
      ink.font = "bold 20px " + MONO;
      const count = Math.floor(6.2832 * r * m / (ink.measureText("m").width * 1.12));
      around(line.slice(0, count), r * m, k, "bold 20px " + MONO, "#b3907c");
    }
    ink.restore();
    ink.fillStyle = "#000";
    ink.beginPath();
    ink.arc(0, 0, 7, 0, 7);
    ink.fill();
    return c;
  }
  function drawSleeve(index) {
    const [c, ink] = sheet(768, 768), hangul = '-apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    ink.fillStyle = "#15111a";
    ink.fillRect(0, 0, 768, 768);
    ink.strokeStyle = "#7a5a78";
    ink.lineWidth = 4;
    ink.strokeRect(20, 20, 728, 728);
    ink.fillStyle = "#c9a9bd";
    ink.font = "34px " + MONO;
    ink.fillText("side b", 52, 92);
    ink.font = "600 40px " + hangul;
    ink.textAlign = "right";
    ink.fillText("삐딱한 밤", 716, 92);
    ink.textAlign = "left";
    ink.fillStyle = "#fff";
    ink.font = "800 104px " + hangul;
    ink.fillText(LINES[index][2], 48, 416, 672);
    ink.fillText(LINES[index][3], 48, 588, 672);
    // One groove for each scene; the current one is filled in.
    LINES.forEach((_, i) => {
      ink.fillStyle = i === index ? "#ff5f9a" : "#4b3a4e";
      ink.fillRect(52 + i * 112, 676, 96, i === index ? 12 : 6);
    });
    return c;
  }
  const GLYPH = { w: 32, h: 52 };
  function drawGlyphs() {
    const [c, ink] = sheet(GLYPH.w * 16, GLYPH.h * 6);
    ink.font = "bold 47px " + MONO;
    ink.textAlign = "center";
    ink.textBaseline = "middle";
    ink.fillStyle = "#fff";
    for (let i = 0; i < 94; i++) ink.fillText(String.fromCharCode(33 + i), (i % 16 + 0.5) * GLYPH.w, (Math.floor(i / 16) + 0.5) * GLYPH.h + 2);
    return c;
  }
  // A 128 by 128 page of cells, empty except for scattered words.
  function writeWords() {
    const page = new Uint8Array(128 * 128);
    for (let row = 0; row < 128; row++) {
      for (let x = (row * row * 7 + row * 13) % 29, k = row * row; x < 112; k++) {
        const word = WORDS[(k * 7 + (row >> 2)) % WORDS.length];
        [...word].forEach((letter, i) => { if (letter !== " ") page[row * 128 + x + i] = letter.charCodeAt(0) - 32; });
        x += word.length + 9 + (k * k * 11 + row * 17) % 37;
      }
    }
    return page;
  }

  // ---- WebGL ------------------------------------------------------------
  let gl, programs, meshes, textures, targets, width = 0, height = 0, quality = 1;
  function program(vertex, fragment) {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const places = {};
    return { use: () => gl.useProgram(p), at: name => name in places ? places[name] : (places[name] = gl.getUniformLocation(p, name)) };
  }
  function image(source, mips = true) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return t;
  }
  const SHADOW = 1536;
  function setup() {
    programs = { scene: program(VERTEX, FRAGMENT), depth: program(VERTEX, DEPTH), print: program(SCREEN, PRINT) };
    meshes = {};
    for (const name of ["garden", "room", "arm", "sleeve"]) {
      const { data, index } = scene[name], vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
      for (let i = 0; i < 5; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 60, i * 12);
      }
      meshes[name] = { vao, count: index.length };
    }
    textures = { vinyl: image(drawVinyl()), sleeves: LINES.map((_, i) => image(drawSleeve(i))), glyphs: image(drawGlyphs()), text: gl.createTexture() };
    gl.bindTexture(gl.TEXTURE_2D, textures.text);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8UI, 128, 128, 0, gl.RED_INTEGER, gl.UNSIGNED_BYTE, writeWords());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const shadow = gl.createTexture(), shadowBuffer = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, shadow);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowBuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadow, 0);
    gl.drawBuffers([gl.NONE]);
    targets = { shadow, shadowBuffer };
    width = 0;
    fit();
  }

  const times = (a, b) => {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return out;
  };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const d = Math.hypot(...a); return a.map(x => x / d); };
  function look(eye, at) {
    const z = unit(eye.map((x, i) => x - at[i])), x = unit(cross([0, 1, 0], z)), y = cross(z, x);
    return { x, y, matrix: [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1] };
  }
  const SUN = unit([0.62, 0.74, -0.3]);
  const light = (() => {
    const s = 1.12, view = look(SUN.map(x => x * 4), [0, 0.05, 0]).matrix;
    return times([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -1 / 3, 0, 0, 0, -4 / 3, 1], view);
  })();

  // The camera sits at a fixed angle and frames the record on any screen.
  let view, eye, right, up;
  function aim(roll, shakeX, shakeY) {
    // Upright screens leave room below for the sleeve, wide ones beside the record.
    const tilt = 0.68, away = 7, aspect = width / height, wide = aspect > 1.45;
    const half = wide ? 1.36 : Math.max(2.2, 1.17 / aspect), lift = wide ? 0.32 : -0.12;
    const at = [wide ? Math.max(-0.35, 1.72 - half * aspect) : 0, lift * Math.cos(tilt), -lift * Math.sin(tilt)];
    eye = [at[0], at[1] + away * Math.sin(tilt), at[2] + away * Math.cos(tilt)];
    const camera = look(eye, at), f = away / half, near = 2, distant = 16;
    const c = Math.cos(roll), s = Math.sin(roll);
    right = camera.x.map((x, i) => c * x + s * camera.y[i]);
    up = camera.x.map((x, i) => c * camera.y[i] - s * x);
    view = times([f / aspect * c, f * s, 0, 0, -f / aspect * s, f * c, 0, 0, 0, 0, (distant + near) / (near - distant), -1, 0, 0, 2 * distant * near / (near - distant), 0], camera.matrix);
    // Shaking slides the finished picture, in screen units.
    for (let i = 0; i < 4; i++) { view[i * 4] += shakeX * view[i * 4 + 3]; view[i * 4 + 1] += shakeY * view[i * 4 + 3]; }
    // Where the sleeve lies: x, z, half its size, and its turn.
    const left = at[0] - half * aspect;
    return wide ? [Math.max(-1.95, (left - 1.1) / 2), 0.2, Math.min(0.56, (-1.12 - left) * 0.43), 0.06] : [0, 1.92, 0.58, -0.05];
  }

  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || !gl || gl.isContextLost()) return;
    width = w;
    height = h;
    const ratio = Math.min(devicePixelRatio || 1, 3, Math.sqrt(4.6e6 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    // The 3D picture can be coarser than the letters printed over it.
    const fine = Math.min(ratio, 2, Math.sqrt(2.2e6 / (w * h))) * quality;
    const sw = Math.round(w * fine), sh = Math.round(h * fine);
    for (const name of ["color", "depth"]) if (targets[name]) gl.deleteRenderbuffer(targets[name]);
    if (targets.scene) gl.deleteTexture(targets.scene);
    if (!targets.buffer) { targets.buffer = gl.createFramebuffer(); targets.flat = gl.createFramebuffer(); }
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.buffer);
    [["color", gl.RGBA8, gl.COLOR_ATTACHMENT0], ["depth", gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].forEach(([name, format, slot]) => {
      targets[name] = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, targets[name]);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, sw, sh);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, slot, gl.RENDERBUFFER, targets[name]);
    });
    targets.scene = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, targets.scene);
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(sw, sh))) + 1, gl.RGBA8, sw, sh);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.flat);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, targets.scene, 0);
    targets.w = sw;
    targets.h = sh;
    targets.ratio = ratio;
  }

  const turned = (angle, x, y, z) => [Math.cos(angle), 0, -Math.sin(angle), 0, 0, 1, 0, 0, Math.sin(angle), 0, Math.cos(angle), 0, x, y, z, 1];
  const STILL = turned(0, 0, 0, 0);
  const rolled = (a, b, lift) => {
    const [c, s, d, e] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
    return times([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, lift, 0, 1], [1, 0, 0, 0, 0, d, e, 0, 0, -e, d, 0, 0, 0, 0, 1]);
  };
  function bind(slot, texture) {
    gl.activeTexture(gl.TEXTURE0 + slot);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  }
  function shape(p, name, model) {
    gl.uniformMatrix4fv(p.at("uModel"), false, model);
    gl.bindVertexArray(meshes[name].vao);
    gl.drawElements(gl.TRIANGLES, meshes[name].count, gl.UNSIGNED_INT, 0);
  }
  function common(p, matrix, state, time) {
    p.use();
    gl.uniformMatrix4fv(p.at("uView"), false, matrix);
    gl.uniformMatrix4fv(p.at("uLight"), false, light);
    gl.uniform1fv(p.at("uState"), state);
    gl.uniform1f(p.at("uTime"), time);
    gl.uniform4fv(p.at("uWho"), who);
    gl.uniform3fv(p.at("uRight"), right);
    gl.uniform3fv(p.at("uUp"), up);
  }

  let who;
  function draw(time) {
    if (!width || gl.isContextLost()) return;
    const t = time % LOOP, now = story(t), state = NAMES.map(name => now[name]);
    who = people(t, now);
    // Everything leans: the record one way, the room and the letters the other.
    const wild = now.neon * 0.35, tip = rolled(-0.16 * now.lean + 0.03 * now.jolt + 0.02 * wild * Math.sin(time * 3.5), 0.05 * now.lean, 0.17 * now.lean);
    const shake = 0.02 * now.jolt + 0.006 * wild;
    const [sx, sz, size, turn] = aim(0.055 * now.lean, shake * Math.sin(time * 31), shake * Math.sin(time * 37 + 1));
    const spin = times(tip, turned(turning(time), 0, 0, 0));

    // 1. Depth as seen from the light, for shadows.
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.shadowBuffer);
    gl.viewport(0, 0, SHADOW, SHADOW);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    bind(2, null);
    common(programs.depth, light, state, time);
    shape(programs.depth, "garden", spin);

    // 2. The scene itself. Alpha carries how strongly letters show.
    const p = programs.scene;
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.buffer);
    gl.viewport(0, 0, targets.w, targets.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    common(p, view, state, time);
    gl.uniform3fv(p.at("uEye"), eye);
    gl.uniform3fv(p.at("uSun"), SUN);
    gl.uniform3fv(p.at("uLampAt"), scene.lamp);
    bind(0, textures.vinyl);
    bind(1, textures.sleeves[now.line]);
    bind(2, targets.shadow);
    gl.uniform1i(p.at("uVinyl"), 0);
    gl.uniform1i(p.at("uSleeve"), 1);
    gl.uniform1i(p.at("uShadow"), 2);
    shape(p, "room", STILL);
    const lay = turned(turn - 0.13 * now.lean, sx, -0.055, sz);
    for (let i = 0; i < 12; i++) if (i !== 3 && i !== 7 && i !== 11) lay[i] *= size;
    shape(p, "sleeve", lay);
    shape(p, "garden", spin);
    // The glass arm swings in low, then lifts to clear the rising wall.
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ONE, gl.ONE);
    shape(p, "arm", times(tip, turned(0.09 - 0.42 * now.play + 0.09 * now.jolt, 1.0, 0.12 + 0.3 * ease(0, 0.4, now.wall) + 0.05 * now.jolt, -0.74)));
    gl.disable(gl.BLEND);

    // 3. Flatten, shrink copies for the glow, and print as letters.
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, targets.buffer);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, targets.flat);
    gl.blitFramebuffer(0, 0, targets.w, targets.h, 0, 0, targets.w, targets.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    bind(0, targets.scene);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.DEPTH_TEST);
    const q = programs.print;
    q.use();
    bind(1, textures.glyphs);
    bind(2, textures.text);
    gl.uniform1i(q.at("uScene"), 0);
    gl.uniform1i(q.at("uGlyphs"), 1);
    gl.uniform1i(q.at("uText"), 2);
    gl.uniform2f(q.at("uSize"), canvas.width, canvas.height);
    gl.uniform1f(q.at("uTime"), time);
    gl.uniform1f(q.at("uDot"), targets.ratio);
    gl.uniform2f(q.at("uSlant"), Math.cos(0.12 * now.lean), Math.sin(0.12 * now.lean));
    gl.uniform1f(q.at("uSlip"), now.jolt);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ---- Running ----------------------------------------------------------
  let last, time = 0, pace = 16;
  function frame(now) {
    const gap = last === undefined ? 16 : Math.max(0, now - last);
    last = now;
    time += Math.min(100, gap) / 1000;
    // Slow phones get a coarser 3D picture; the letters stay sharp.
    if (gap < 250) pace += (gap - pace) * 0.02;
    if (pace > 26 && quality > 0.5 && time > 2) {
      quality *= 0.8;
      pace = 16;
      fit();
    }
    draw(time);
    requestAnimationFrame(frame);
  }

  gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" });
  if (!gl) {
    document.querySelector("p").hidden = false;
    return;
  }
  canvas.addEventListener("webglcontextlost", event => event.preventDefault());
  canvas.addEventListener("webglcontextrestored", setup);
  setup();
  new ResizeObserver(() => { fit(); draw(time); }).observe(canvas);
  requestAnimationFrame(frame);
})();
