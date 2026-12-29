// record_v4: the meaning of a song on a record. Two trees stand by leaning on each
// other. One is blown away. The other blazes, dances and makes the whole garden dance
// with it - and when the noise stops it is still leaning, on nobody.
(function () {
  "use strict";

  const canvas = document.querySelector("canvas");
  const scene = window.buildRecordScene();
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = (from, to, t) => { const x = clamp((t - from) / (to - from)); return x * x * (3 - 2 * x); };
  // Up between a and b, down again between c and d.
  const span = (a, b, c, d, t) => ease(a, b, t) * (1 - ease(c, d, t));

  const LOOP = 46;        // seconds for the whole story
  const LETTERS = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i));
  const SKIPS = [15.5, 16.1, 18.5, 22.9, 26.4];
  const TURN = Math.PI * 2;
  const mix = (a, b, x) => a + (b - a) * x;

  // Walks through [time, value] pairs, easing from each to the next.
  function pass(keys, t) {
    let i = keys.findIndex(k => k[0] > t);
    if (i < 0) return keys[keys.length - 1][1];
    if (!i) return keys[0][1];
    return mix(keys[i - 1][1], keys[i][1], ease(keys[i - 1][0], keys[i][0], t));
  }
  // The tree that stays: puffing itself up the wrong way, slipping, acting as if
  // nothing happened. Later it tries to stand straight, once, and cannot.
  const LEAN = 0.52;
  const BRAVADO = [[15.4, 0], [16.4, -0.62], [18.4, -0.58], [18.8, 0.5], [19.3, 0.28], [20.1, -0.5], [22.8, -0.66], [23.2, 0.58],
    [23.7, 0.34], [24.4, -0.42], [26.3, -0.7], [26.7, 0.4], [27.4, -0.4], [28.8, -0.45], [30.6, 0.16], [32.4, 0.1], [34, -0.24], [34.5, -0.22], [35.4, 0.08], [37, 0]];

  // The story: every part of the picture as a function of time.
  function story(t) {
    let jolt = 0;
    for (const at of SKIPS) if (t > at) jolt += Math.exp((at - t) * 5);
    const tip = t - 15.5, party = span(15.6, 17.4, 28.8, 30.6, t), beat = Math.sin((t - 15.5) * Math.PI * 1.9);
    const alone = Math.max(0, t - 11.8), stagger = 0.42 * Math.exp(-alone * 1.25) * Math.sin(alone * 5) * (t < 16 ? 1 : 0);
    const breath = 0.018 * Math.sin(t / LOOP * TURN * 9);
    return {
      play: 1,
      wilt: span(11, 15, 38, 43, t) * (1 - 0.5 * party),
      bloom: 1 - span(11.5, 15, 39, 43.5, t),
      falling: 0.35 + 0.65 * span(8, 9.5, 12, 14, t) - 0.35 * span(12, 15, 36, 40, t),
      cold: 0.5 * span(11, 14, 15.5, 17, t) + 0.6 * span(29.5, 32, 38, 43, t),
      neon: party,
      heat: span(15.5, 17.5, 29.4, 32.5, t),
      lamp: 1 - 0.55 * span(12, 14.5, 38, 43, t),
      // The record tips with the second half and only mends when the memory returns.
      lean: t < 15.5 ? 0 : (1 - Math.exp(-tip * 2.4) * Math.cos(tip * 7)) * (1 - 0.65 * ease(29, 33, t)) * (1 - ease(37, 43, t)),
      jolt: Math.min(1, jolt),
      clear: clamp(shot(t) * 1.15),
      leanA: LEAN + pass(BRAVADO, t) + stagger + breath + 0.13 * party * beat,
      leanB: LEAN + breath,
      tall: 1 + party * (0.07 + 0.075 * Math.cos((t - 15.5) * Math.PI * 3.8)) - 0.05 * span(30, 33, 38, 42, t),
      hop: 0.035 * party * beat * beat,
      // Leaves stand on end while it shows off, then hang.
      spike: party - 0.55 * span(30, 33, 37, 41, t),
      gone: clamp((t - 8.6) / 5.2),
      back: clamp((t - 35) / 7.2),
      ghost: span(30.8, 33.6, 40, 43, t),
      solid: 1 - span(9.8, 13.2, 39.5, 43, t)
    };
  }

  // How far the record has turned: it only sways, except for two wild turns
  // in the middle. Every skip of the needle knocks it back a little.
  function turning(t) {
    let turns = 0.035 * Math.sin(t / LOOP * TURN * 2) + 2 * ease(15.6, 30.8, t);
    for (const at of SKIPS) if (t > at) turns -= 0.03 * Math.exp((at - t) * 6);
    return -turns * TURN;
  }

  // How close the camera is to the trees.
  const shot = t => 0.7 + 0.15 * span(9, 12, 14.5, 15.6, t) - 0.26 * span(15.4, 16.4, 28.5, 32, t) + 0.3 * span(29, 33.5, 39, 44.5, t);
  const NAMES = ["play", "wilt", "bloom", "falling", "cold", "neon", "heat", "lamp", "lean", "jolt", "clear",
    "leanA", "leanB", "tall", "hop", "spike", "gone", "back", "ghost", "solid"];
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
    uniform mat4 uView, uModel, uLight; uniform float uState[20], uTime; uniform vec3 uRight, uUp;
    out vec3 vPos, vNor, vCol, vLocal, vPiv, vInfo; out vec4 vLit;
    vec2 turn(vec2 p, float a) { return vec2(cos(a) * p.x - sin(a) * p.y, sin(a) * p.x + cos(a) * p.y); }
    const vec3 ROOT_A = vec3(${scene.roots[0].map(x => x.toFixed(4))}), ROOT_B = vec3(${scene.roots[1].map(x => x.toFixed(4))});
    // Leans a tree from its root, a little more towards the top.
    vec3 bend(vec3 p, vec3 root, float a, float tall_) {
      vec3 d = p - root; d.y *= tall_; d.xz /= sqrt(tall_);
      d.xy = turn(d.xy, -a * (.55 + .45 * smoothstep(0., .42, d.y))); return root + d;
    }
    float born(float amount, float late) { return smoothstep(0., 1., clamp(amount * 1.5 - late * .5, 0., 1.)); }
    void main() {
      int kind = int(aInfo.x + .5); float r = aInfo.y;
      vec3 p = aPos, n = aNor, sprite = vec3(0.); vCol = aCol; vInfo = aInfo;
      if (kind == 1) {
        // Tipped over, no slab stands straight any more.
        vec2 out_ = normalize(p.xz), side = vec2(-out_.y, out_.x);
        p.xz += (out_ * (aPiv.x - .6) * .5 + side * (aPiv.y - .5) * .5) * p.y * lean; p.y += (aPiv.z - .5) * .09 * lean * step(.1, aPos.y);
        // The wall dances like the bars of an equalizer.
        p.y *= 1. + neon * (.12 + .4 * sin(uTime * (4. + 3.5 * aPiv.x) + aPiv.y * 20.));
        p.y *= 1. - .85 * clear * smoothstep(.1, .55, (uModel * vec4(p, 1.)).z);
      } else if (kind == 3) { p = bend(p, ROOT_A, leanA, tall); p.y += hop; }
      else if (kind == 4) {
        float grow = 1. + spike * (.08 + .5 * r * r * r), size = 1. + .5 * max(spike, 0.);
        vec3 heart = ROOT_A + vec3(0., .42, 0.), c = heart + (aPiv - heart) * vec3(grow, mix(1., grow, .8), grow);
        c.y -= max(-spike, 0.) * (.05 + .1 * r) * smoothstep(.02, .2, length(aPiv.xz - heart.xz));
        c = bend(c, ROOT_A, leanA + .05 * neon * sin(uTime * 9. + aPiv.y * 14.), tall); c.y += hop * 1.4;
        p = c + (p - aPiv) * size; p.x += sin(uTime * 1.4 + aPiv.x * 14. + aPiv.z * 9.) * .0035;
      } else if (kind == 23) { p = bend(p, ROOT_B, -leanB, 1.); if (solid < .01 && ghost < .01) p.y = -.2; }
      else if (kind == 24) {
        vec3 home = bend(aPiv, ROOT_B, -leanB, 1.), d = p - aPiv; float size = 1., a = fract(aPiv.x * 917.3) * 6.283, far_ = .08 + .46 * sqrt(fract(aPiv.z * 1331.7));
        home.x += sin(uTime * 1.4 + aPiv.x * 14. + aPiv.z * 9.) * .0035;
        vec3 lying = vec3(.2 + cos(a) * far_, .05, sin(a) * far_ * .9 + .02);
        bool stays = r < .16;
        if (back <= 0.) {
          float g = clamp(gone * 1.7 - r * .7, 0., 1.);
          if (stays) p = mix(home, lying, g * g * (3. - 2. * g)) + vec3(.1 * sin(g * 8. + a), 0., .1 * cos(g * 7. + a)) * g * (1. - g);
          else {
            p = home + vec3(.85 + .6 * fract(r * 7.1), .3 + .6 * fract(r * 13.7), .7 * (fract(r * 29.) - .5)) * g * g + .07 * g * vec3(sin(g * 11. + a), cos(g * 9. + a), sin(g * 7. + a));
            size = 1. - smoothstep(.55, 1., g);
          }
        } else {
          // The fallen blossom gathers, turning, into the shape of what is missing.
          float b = clamp(back * 1.7 - (.35 * fract(r * 5.7) + .35 * smoothstep(.1, .6, aPiv.y)), 0., 1.); b = b * b * (3. - 2. * b);
          float w = b * (1. - b) * 4.; p = mix(lying, home, b) + vec3(cos(a + b * 7.), .25, sin(a + b * 7.)) * .16 * w;
          size = stays ? 1. : smoothstep(0., .2, b);
        }
        if (stays) p.y += neon * .05 * abs(sin(uTime * 5.97 + r * 9.)) * smoothstep(.95, 1., gone);
        if (r > .86) { float shy = .4 * ghost * (.6 + .4 * sin(uTime * 2. + r * 300.)); if (back > 0. || gone >= 1.) { size = max(shy, back > 0. ? smoothstep(.5, 1., back) : 0.); p = home; } vInfo.y = 2.; }
        p += d * size; if (size < .01) p = vec3(0., -.2, 0.);
      } else if (kind == 8) {
        float g = born(max(bloom, neon * .9), r); p = aPiv + (p - aPiv) * g; p.y += neon * .02 * abs(sin(uTime * 5.97 + aPiv.x * 6.)) * g; if (g < .01) p.y = -.2;
      }
      else if (kind == 5) {
        p.y = aPiv.y + (p.y - aPiv.y) * (1. + neon * .45 * sin(uTime * 5.97 + aPiv.x * 7. + aPiv.z * 5.));
        p.x += sin(uTime * 5.97 + aPiv.z * 6.) * (p.y - aPiv.y) * .35 * neon;
        p.x += sin(uTime * 1.2 + aPiv.x * 20.) * (p.y - aPiv.y) * .035;
      } else if (kind == 7) {
        float g = 1. - .35 * wilt;
        p = aPiv + (p - aPiv) * g; p.x += aInfo.z * g * sin(uTime * 1.7 + aPiv.x * 13. + aPiv.z * 7.) * .006;
        if (g < .01) p.y = -.2;
      }
      else if (kind == 10) {
        vec3 axis = normalize(vec3(.12, .55, .82)), d = p - aPiv; float along = dot(d, axis); vec3 out_ = d - axis * along;
        float o = smoothstep(0., 1., clamp(bloom * 1.4 - r * .4, 0., 1.));
        p = aPiv + mix(axis * (along * .4 + length(out_) * .75) + out_ * .2, d, o) * mix(.62, 1., o);
      } else if (kind == 17) {
        float y = fract(aPiv.y - uTime * .13 * (.7 + .6 * r)), a = uTime * 3. + r * 60.;
        sprite = p * step(r, falling) * smoothstep(1., .9, y) * smoothstep(0., .05, y); sprite.y += sprite.x * sin(a); sprite.x *= cos(a);
        p = vec3(aPiv.x, .03 + y * .42, aPiv.z); p.xz += .05 * vec2(sin(uTime * .9 + r * 50.), cos(uTime * .7 + r * 80.));
      }
      vec4 w = uModel * vec4(p, 1.);
      // Petals never blow right in front of the lens.
      if (kind == 17) sprite *= smoothstep(.5, .7, (uView * w).w);
      w.xyz += uRight * sprite.x + uUp * sprite.y;
      vPos = w.xyz; vNor = mat3(uModel) * n; vLocal = p; vPiv = aPiv;
      vLit = uLight * w;
      gl_Position = uView * w;
    }`;
  const DEPTH = HEAD + STATE + NOISE + `
    void main() {}`;
  const FRAGMENT = HEAD + STATE + NOISE + `
    in vec3 vPos, vNor, vCol, vLocal, vPiv, vInfo; in vec4 vLit; out vec4 color;
    uniform float uState[20], uTime; uniform vec3 uEye, uSun, uLampAt; uniform sampler2D uVinyl; uniform sampler2D uShadow;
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
      warm *= mix(1., .82, max(wilt * (1. - neon) * (1. - cold), cold)) * mix(1., .5, neon);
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
      if (kind == 2) {
        vec2 q = vLocal.xz; float d = length(q);
        float big = noise(q * 7.), small = noise(q * 60.);
        base = mix(vec3(.15, .215, .06), vec3(.3, .335, .115), big) * (.72 + .5 * small);
        base = mix(base, mix(vec3(.16, .14, .1), vec3(.25, .23, .16), big) * (.7 + .5 * small), wilt);
        // While the tree shows off, rings of colored light run out from under it.
        float ring = length(q - vec2(-.25, .02)), wave = pow(.5 + .5 * sin(ring * 24. - uTime * 5.), 2.);
        vec3 shine = mix(pink, blue, smoothstep(.3, .7, .5 + .5 * sin(ring * 12. - uTime * 2.5 + big * 3.)));
        float walk = q.y > .24 ? abs(q.x + .05 * sin(q.y * 7.)) : 1.;
        base = mix(vec3(.62, .52, .32) * (.8 + .4 * small), base, smoothstep(.018, .032, walk + (small - .5) * .012));
        float water = abs(q.x - .5 - .09 * sin(q.y * 4.2 + .6)), wet = 1. - smoothstep(.031, .038, water + (small - .5) * .006);
        base *= mix(1., .75, 1. - smoothstep(.035, .06, water));
        float ripple = .75 + .35 * noise(vec2(q.x * 60., q.y * 24. - uTime * 2.2));
        base = mix(base, mix(vec3(.1, .25, .42), mix(blue, pink, .5 + .5 * sin(q.y * 9. + uTime)) * .8, neon) * ripple * 1.15, wet);
        base = mix(base, base * .3 + shine * (.07 + .5 * wave) * (.6 + .6 * small), neon);
        base *= mix(.55, 1., smoothstep(.91, .78, d));
      } else if (kind == 1) {
        if (vInfo.z < .5) {
          float a = atan(vLocal.z, vLocal.x);
          base *= .8 + .3 * noise(vec2(a * 90., vLocal.y * 16.)) + .12 * noise(vec2(a * 30., vLocal.y * 90.));
          base *= mix(.72, 1., smoothstep(0., .16, vLocal.y));
        } else { base *= .7 + .5 * step(.35, fract(atan(vLocal.z, vLocal.x) * 90.)); }
      } else if (kind == 5) { base = mix(base, vec3(.2, .18, .12) * (.6 + base.g * 2.), wilt * .8);
      } else if (kind == 7) base = mix(base, vec3(base.g * .75, base.g * .68, base.g * .42), wilt);
      else if (kind == 4) {
        base *= mix(.45, 1.25, smoothstep(.2, .5, vPiv.y));
        base = mix(base, mix(vec3(.24, .2, .13), vec3(.34, .24, .12), vInfo.z) * (.5 + .7 * r), .75 * wilt * (1. - heat));
        base = mix(base, mix(vec3(.85, .02, .06), mix(vec3(1., .1, .3), vec3(1., .5, .12), step(.8, vInfo.z)), smoothstep(.2, .9, r)) * mix(.12, .8, smoothstep(.22, .62, vPiv.y)) * (.35 + .65 * max(n.y, abs(n.z))), smoothstep(0., 1., clamp(heat * 1.6 - r * .6, 0., 1.)));
      } else if (kind == 23 && solid < 1.) {
        // The other tree crumbles from the top; later only an outline of it is left.
        float crumb = noise(vLocal.xy * 70. + vLocal.z * 50.) * .5 + .5 * smoothstep(.55, .05, vLocal.y);
        if (crumb > solid * 1.02) {
          if (hash(floor(gl_FragCoord.xy * .5)) > ghost * .75) discard;
          color = vec4(vec3(.55, .72, 1.) * (.12 + .75 * pow(1. - abs(dot(n, eye)), 1.4)) * ghost, .6); return;
        }
        base += vec3(1.2, .5, .6) * smoothstep(solid - .06, solid, crumb);
      }
      if (kind == 24 && r > 1.5 && back < .5 && gone > .99) { color = vec4(.55, .66, .95, .5); return; }

      bool leafy = kind == 4 || kind == 5 || kind == 7 || kind == 8 || kind == 24;
      if (kind >= 1 && kind <= 9 || kind == 17 || kind == 23 || kind == 24) {
        float s = kind == 17 ? 1. : shade(leafy ? .006 : .0035);
        float d = dot(n, uSun); d = leafy ? .35 + .65 * max(d, 0.) : max(d, 0.);
        if (kind == 5) base = mix(base, vec3(.42, .4, .5) * (.5 + base.g * 2.), neon);
        vec3 light = sky * (.62 + .38 * n.y) + warm * 1.02 * d * s + lampColor * glow * .55 * max(.3 + .7 * dot(n, toLamp), 0.);
        light += vec3(.3, .3, .31) * max(dot(n, normalize(vec3(-.5, .3, .8))), 0.);
        // Neon from both sides.
        light += (pink * max(dot(n, normalize(vec3(-.8, .35, .3))), 0.) + blue * max(dot(n, normalize(vec3(.8, .3, .45))), 0.)) * .85 * neon;
        vec3 seen = pow(base * light, vec3(.92)) * 1.04;
        if (kind == 3) seen += mix(pink, blue, smoothstep(.2, .5, vLocal.y)) * neon * (.25 + .75 * pow(1. - abs(dot(n, eye)), 1.3));
        color = vec4(seen, print); return;
      }
      // The room: only the lamp and a trace of light reach it.
      float d = max(dot(n, toLamp), 0.);
      float soft = kind == 10 || kind == 20 ? 1. : 0.;
      vec3 light = vec3(.27, .255, .27) * (.6 + .4 * n.y) + lampColor * glow * (.35 + 2.4 * d);
      if (soft > .5) light = vec3(.33, .33, .37) * mix(1., .6, neon) + warm * .5 * max(dot(n, normalize(vec3(.3, .6, .75))), 0.) + lampColor * glow * 1.2 * d;
      if (kind == 10) light *= mix(.55, 1.25, bloom);
      color = vec4(base * light, soft);
    }`;
  const SCREEN = HEAD + "void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(p, 0., 1.); }";
  // Prints the scene as letters: large ones in the dark room, tiny ones in the garden.
  const PRINT = HEAD + NOISE + `
    out vec4 color; uniform sampler2D uScene, uGlyphs;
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
      float big = letter(at, large, floor(hash(b + late * 31.) * 94.));
      vec3 garden = mix(here.rgb, near, .2) * (.66 + 1.05 * tiny);
      vec3 dark = mix(here.rgb, wide.rgb, .55) * (.42 + 3. * big);
      vec3 solid = here.rgb * (.9 + .25 * tiny);
      vec3 c = here.a < .5 ? mix(dark, garden, here.a * 2.) : mix(garden, solid, here.a * 2. - 1.);
      // A soft bloom from the shrunken copies of the picture.
      vec3 haze = textureLod(uScene, uv, 3.).rgb * .3 + textureLod(uScene, uv, 5.).rgb * .4 + textureLod(uScene, uv, 6.5).rgb * .3;
      c += haze * haze * .5 + haze * .05;
      vec2 v = uv - .5; c *= 1. - .75 * dot(v, v);
      color = vec4(c, 1.);
    }`;

  // ---- Drawn images: the record and the letters -------------------------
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
        const word = Array.from({ length: 6 }, (_, i) => LETTERS[(k * 53 + Math.floor(a * 97) + i * 41) % LETTERS.length]).join("");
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
      while (line.length < 90) line += LETTERS[(k * 31 + line.length * 7) % LETTERS.length];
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
    for (const name of ["garden", "room", "arm"]) {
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
    textures = { vinyl: image(drawVinyl()), glyphs: image(drawGlyphs()) };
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
  function aim(roll, shakeX, shakeY, target, close) {
    const aspect = width / height, wide = Math.max(1.36, 1.17 / aspect), lift = aspect < 1 ? 0.02 : 0.32;
    const body = Math.max(0.46, 0.46 / aspect), half = Math.exp(mix(Math.log(wide), Math.log(body), close));
    const tilt = mix(0.68, 0.3, close), away = half * mix(7 / wide, 3.2, close);
    const at = [0, lift * Math.cos(0.68), -lift * Math.sin(0.68)].map((x, i) => mix(x, target[i], close));
    eye = [at[0], at[1] + away * Math.sin(tilt), at[2] + away * Math.cos(tilt)];
    // Close up, whatever stands right before the lens is cut away.
    const near = Math.max(away * 0.1, away - mix(5, 1, close)), distant = away + 9;
    const camera = look(eye, at), f = away / half, c = Math.cos(roll), s = Math.sin(roll);
    right = camera.x.map((x, i) => c * x + s * camera.y[i]);
    up = camera.x.map((x, i) => c * camera.y[i] - s * x);
    view = times([f / aspect * c, f * s, 0, 0, -f / aspect * s, f * c, 0, 0, 0, 0, (distant + near) / (near - distant), -1, 0, 0, 2 * distant * near / (near - distant), 0], camera.matrix);
    // Shaking slides the finished picture, in screen units.
    for (let i = 0; i < 4; i++) { view[i * 4] += shakeX * view[i * 4 + 3]; view[i * 4 + 1] += shakeY * view[i * 4 + 3]; }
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
    gl.uniform3fv(p.at("uRight"), right);
    gl.uniform3fv(p.at("uUp"), up);
  }

  function draw(time) {
    if (!width || gl.isContextLost()) return;
    const t = time % LOOP, now = story(t), state = NAMES.map(name => now[name]);
    // Everything leans: the record one way, the room and the letters the other.
    const wild = now.neon * 0.35, tip = rolled(-0.16 * now.lean + 0.03 * now.jolt + 0.02 * wild * Math.sin(time * 3.5), 0.05 * now.lean, 0.17 * now.lean);
    const shake = 0.02 * now.jolt + 0.006 * wild;
    const spin = times(tip, turned(turning(t), 0, 0, 0));
    const target = [0, 1, 2].map(i => spin[4 + i] * 0.3 + spin[12 + i]);
    aim(0.055 * now.lean, shake * Math.sin(time * 31), shake * Math.sin(time * 37 + 1), target, shot(t));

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
    bind(2, targets.shadow);
    gl.uniform1i(p.at("uVinyl"), 0);
    gl.uniform1i(p.at("uShadow"), 2);
    shape(p, "room", STILL);
    shape(p, "garden", spin);
    // The glass arm swings in low, then lifts to clear the rising wall.
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ONE, gl.ONE);
    shape(p, "arm", times(tip, turned(0.09 - 0.42 * now.play + 0.09 * now.jolt, 1.0, 0.42 + 0.05 * now.jolt, -0.74)));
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
    gl.uniform1i(q.at("uScene"), 0);
    gl.uniform1i(q.at("uGlyphs"), 1);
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
