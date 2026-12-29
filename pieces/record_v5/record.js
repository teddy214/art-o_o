// record_v5: the meaning of a song on a record. Two people walk side by side around a
// ring road and flowers open behind them. One hurries ahead, and the other is left
// behind and lost. Alone in the snow it stops; the record is wound back to the start;
// and this time they hold hands and keep one pace, all the way around.
(function () {
  "use strict";

  const canvas = document.querySelector("canvas");
  const scene = window.buildRecordScene();
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = (from, to, t) => { const x = clamp((t - from) / (to - from)); return x * x * (3 - 2 * x); };
  // Up between a and b, down again between c and d.
  const span = (a, b, c, d, t) => ease(a, b, t) * (1 - ease(c, d, t));

  const LOOP = 50;        // seconds for the whole story
  const LETTERS = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i));
  const TURN = Math.PI * 2;
  const mix = (a, b, x) => a + (b - a) * x;

  // How far around the ring each one has come, from 0 to 1: together, then apart,
  // then wound back, then together all the way.
  const HURRIED = [[0, 0], [7, 0.17], [9, 0.25], [12, 0.42], [16, 0.6], [20, 0.68], [23.4, 0.72]];
  const LEFT = [[0, 0], [7, 0.17], [9, 0.215], [12, 0.262], [15, 0.29]];
  // Straight between the marks, only softened, so nobody halts at each one.
  function along(keys, t) {
    let sum = 0;
    for (let i = -4; i <= 4; i++) {
      const at = Math.max(0, t + i * 0.22), k = keys.findIndex(key => key[0] > at);
      sum += k < 0 ? keys[keys.length - 1][1] : mix(keys[k - 1][1], keys[k][1], (at - keys[k - 1][0]) / (keys[k][0] - keys[k - 1][0]));
    }
    return sum / 9;
  }
  function walk(t) {
    if (t > 33) { const u = clamp((t - 33.4) / 12.8); return [0, 0].fill(mix(u, u * u * (3 - 2 * u), 0.45)); }
    const wound = 1 - ease(28.2, 32.6, t), start = ease(0, 1.2, t);
    return [along(HURRIED, t) * start * wound, Math.min(along(LEFT, t) * start, along(HURRIED, t) * wound)];
  }

  // The story: every part of the picture as a function of time.
  function story(t) {
    const [headA, headB] = walk(t), alone = span(13, 19, 29, 33, t);
    return {
      play: 1 - span(26.6, 28, 32.6, 34, t),
      wilt: alone,
      bloom: 1 - span(14, 18, 34, 40, t),
      falling: 0.12 + 0.88 * span(15.5, 19, 28, 30, t) + 0.25 * span(38, 43, 47, 49.5, t),
      cold: alone,
      lamp: 1 - 0.55 * alone,
      // The tree's blossom: blown off while alone, back with the second walk.
      crown: 1 - span(11.5, 17.5, 29.5, 34, t),
      headA,
      headB,
      // The one left behind goes out; an outline of the walk that was missed stays a moment.
      lostB: span(14, 17.5, 30, 32.4, t),
      ghost: span(23.6, 25.6, 27.6, 29, t),
      // The prints fade once the circle is closed, and the walk begins again.
      trace: ease(0, 1.4, t) * (1 - ease(47.4, 49.4, t)),
      whole: span(45.4, 46.8, 47.6, 49.6, t),
      wound: span(27.8, 28.8, 32, 33, t),
      halt: span(21.5, 23.6, 27, 28.2, t),
      hold: span(34.2, 36.4, 47.6, 49.4, t)
    };
  }

  // The record turns under their feet: whoever leads stays at the front left, and
  // whoever falls behind is carried away.
  const turning = t => -walk(t)[0] * TURN - 1.12;

  const NAMES = ["play", "wilt", "bloom", "falling", "cold", "lamp", "crown", "headA", "headB",
    "lostB", "ghost", "trace", "whole", "wound", "halt", "hold"];
  const STATE = NAMES.map((name, i) => "#define " + name + " uState[" + i + "]").join("\n");

  // ---- Shaders ----------------------------------------------------------
  const HEAD = "#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n";
  const NOISE = `
    float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }`;
  // Where on the ring a place is, and where each one walks now.
  const WALK = `
    uniform float uState[16], uTime;
    float around(vec2 p) { return fract((1.5708 - atan(p.y, p.x)) / 6.28319); }
    vec3 walker(float who) {
      float u = who > .5 ? headB : headA, a = 1.5708 - u * 6.28319, r = .56 + (who > .5 ? .055 : -.055);
      vec2 at = vec2(cos(a), sin(a)) * r;
      return vec3(at.x, .027 + .005 * sin(9. * at.x + 1.3) * sin(8. * at.y), at.y);
    }`;
  const VERTEX = HEAD + STATE + WALK + `
    layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec3 aCol;
    layout(location=3) in vec3 aPiv; layout(location=4) in vec3 aInfo;
    uniform mat4 uView, uModel, uLight; uniform vec3 uRight, uUp;
    out vec3 vPos, vNor, vCol, vLocal, vPiv, vInfo; out vec4 vLit;
    vec2 turn(vec2 p, float a) { return vec2(cos(a) * p.x - sin(a) * p.y, sin(a) * p.x + cos(a) * p.y); }
    float born(float amount, float late) { return smoothstep(0., 1., clamp(amount * 1.5 - late * .5, 0., 1.)); }
    void main() {
      int kind = int(aInfo.x + .5); float r = aInfo.y;
      vec3 p = aPos, n = aNor, sprite = vec3(0.); vCol = aCol; vInfo = aInfo;
      if (kind == 4) {
        // Blossom is blown off to the side, leaf by leaf, and flies back.
        float g = clamp((1. - crown) * 1.7 - r * .7, 0., 1.), a = r * 40.; vec3 d = p - aPiv;
        p = aPiv + vec3(.5 + .5 * fract(r * 7.1), .1 + .4 * fract(r * 13.7), .8 * (fract(r * 29.) - .5)) * g * g + .05 * g * vec3(sin(g * 11. + a), cos(g * 9. + a), sin(g * 7. + a));
        p.x += sin(uTime * 1.4 + aPiv.x * 14. + aPiv.z * 9.) * .003;
        p += d * (1. - smoothstep(.5, 1., g)); if (g > .99) p = vec3(0., -.2, 0.);
      } else if (kind == 8) {
        // Open once both have passed.
        float here = around(aPiv.xz), g = smoothstep(0., .05, min(headA, headB) - here - .03 * r) * (1. - smoothstep(r * .6, r * .6 + .4, lostB)) * smoothstep(0., .5, trace);
        g *= 1. + .4 * sin(g * 3.1416) + .15 * whole * sin(uTime * 5. - here * 40.);
        p = aPiv + (p - aPiv) * g; p.x += sin(uTime * 1.5 + aPiv.x * 15.) * .002; if (g < .01) p.y = -.2;
      } else if (kind == 25) {
        // Walking: each foot is on the ground exactly where its print is left.
        bool second = aInfo.z > .5; int part = int(r + .5);
        float u = second ? headB : headA, phase = u * 94.248, side = part == 2 || part == 4 ? -1. : 1.;
        float going = smoothstep(0., .01, min(u, 1. - u)) * (second ? 1. - lostB : 1. - halt), swing = .47 * cos(phase) * going;
        if (part == 2 || part == 3) {
          if (p.y < .058) {
            float knee = -1.05 * max(side * sin(phase), 0.) * going; vec2 joint = vec2(0., .058);
            p.zy = turn(p.zy - joint, knee) + joint; n.zy = turn(n.zy, knee);
          }
          p.zy = turn(p.zy - aPiv.zy, -side * swing) + aPiv.zy; n.zy = turn(n.zy, -side * swing);
        } else if (part > 3) {
          // The hand next to the other one is taken, on the second walk.
          float held = second == (side < 0.) ? hold : 0., a = side * swing * .85 * (1. - held), wide = side * (second ? .37 : .23) * held;
          p.zy = turn(p.zy - aPiv.zy, a) + aPiv.zy; n.zy = turn(n.zy, a);
          p.xy = turn(p.xy - aPiv.xy, wide) + aPiv.xy; n.xy = turn(n.xy, wide);
        } else if (part == 1) {
          // Alone and stopped, it looks for the other beside it, then bows its head.
          float look = second ? -.6 * hold : halt * (1. + .5 * sin(uTime * 1.1)) + .6 * hold;
          p.zx = turn(p.zx, look); n.zx = turn(n.zx, look);
          float bow = second ? 0. : -.4 * halt;
          p.zy = turn(p.zy - aPiv.zy, bow) + aPiv.zy; n.zy = turn(n.zy, bow);
        }
        p.y -= .11 * (1. - cos(swing));
        if (second && part < 2) {
          // Skirt and hair swing a little behind the step.
          float loose = part == 0 ? smoothstep(.125, .06, p.y) * .007 : smoothstep(.2, .13, p.y) * .009;
          p.xz += loose * going * vec2(sin(phase - .6), .5 * cos(2. * phase) - .5);
        }
        p *= second ? 1.16 : 1.27;
        vec3 at = walker(aInfo.z); vec2 out_ = normalize(at.xz), ahead = vec2(out_.y, -out_.x);
        p = vec3(out_ * p.x + ahead * p.z, p.y).xzy + at; n = vec3(out_ * n.x + ahead * n.z, n.y).xzy;
        if (aInfo.z > .5 && lostB > .97 || trace < .02) p.y = -.2;
      } else if (kind == 5) {
        p.x += sin(uTime * 1.2 + aPiv.x * 20.) * (p.y - aPiv.y) * .035;
      } else if (kind == 7) {
        float g = 1. - .45 * wilt;
        p = aPiv + (p - aPiv) * g; p.x += aInfo.z * g * sin(uTime * 1.7 + aPiv.x * 13. + aPiv.z * 7.) * .006;
      }
      else if (kind == 10) {
        vec3 axis = normalize(vec3(.12, .55, .82)), d = p - aPiv; float along = dot(d, axis); vec3 out_ = d - axis * along;
        float o = smoothstep(0., 1., clamp(bloom * 1.4 - r * .4, 0., 1.));
        p = aPiv + mix(axis * (along * .4 + length(out_) * .75) + out_ * .2, d, o) * mix(.62, 1., o);
      } else if (kind == 17) {
        float y = fract(aPiv.y - uTime * .11 * (.7 + .6 * r)), a = uTime * 3. + r * 60.;
        sprite = p * (1. + .5 * cold) * step(r, falling) * smoothstep(1., .9, y) * smoothstep(0., .05, y); sprite.y += sprite.x * sin(a); sprite.x *= cos(a);
        p = vec3(aPiv.x, .03 + y * .5, aPiv.z); p.xz += .05 * vec2(sin(uTime * .9 + r * 50.), cos(uTime * .7 + r * 80.));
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
  const FRAGMENT = HEAD + STATE + NOISE + WALK + `
    in vec3 vPos, vNor, vCol, vLocal, vPiv, vInfo; in vec4 vLit; out vec4 color;
    uniform vec3 uEye, uSun, uLampAt; uniform sampler2D uVinyl; uniform sampler2D uShadow;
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
      const vec3 GOLD = vec3(1., .68, .16), ROSE = vec3(1., .26, .42);
      vec3 warm = mix(vec3(1., .86, .66), vec3(.56, .64, .82), cold) * mix(1., .72, cold);
      vec3 lampColor = mix(vec3(1., .72, .38), vec3(.62, .75, 1.), cold) * lamp;
      vec3 sky = mix(vec3(.3, .31, .33), vec3(.22, .27, .4), cold);
      vec3 toLamp = uLampAt - vPos; float far = dot(toLamp, toLamp); toLamp = normalize(toLamp);
      float glow = 1. / (1. + 3.2 * far), print = .5;

      // Self-lit things first.
      if (kind == 25) {
        bool second = vInfo.z > .5; float f = max(dot(n, eye), 0.);
        // Whoever is lost comes apart from the head down.
        float left = (second ? 1. - lostB : 1.) * trace;
        if (hash(floor(gl_FragCoord.xy * .5)) + 2.5 * (vLocal.y - .03) > left * 1.75) discard;
        vec3 seen = vCol * (.3 + .4 * max(n.y, 0.) + .6 * f * f + .3 * max(dot(n, uSun), 0.)) + (second ? ROSE : GOLD) * pow(1. - f, 2.) * .55;
        color = vec4(seen * (second ? 1. : 1. - .1 * halt) * 1.1, .9); return;
      }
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
      vec3 glowing = vec3(0.);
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
        // Snow gathers in patches while it is cold.
        float snow = smoothstep(.85, .45, big * .7 + small * .3 + (1. - cold) * .9);
        base = mix(base, vec3(.74, .78, .86) * (.75 + .35 * small), snow * .85);
        // The road, with two trails of footprints pressed into it.
        float off = d - .56, dirt = 1. - smoothstep(.104, .114, abs(off) + (small - .5) * .012);
        base = mix(base, mix(vec3(.4, .3, .19), vec3(.42, .46, .56), snow * .6) * (.62 + .35 * small), dirt);
        float u = around(q), cell = u * 30., id = floor(cell), foot = (mod(id, 2.) - .5) * .042;
        vec2 f = vec2((fract(cell) - .5) * 1.17, 0.);
        float second = step(0., off), at = off - (second > .5 ? .055 : -.055) - foot; f.y = at * 10.;
        float sole = min(length((f - vec2(.17, 0.)) / vec2(.29, .155 + .05 * f.x)), length((f + vec2(.33, 0.)) / vec2(.13, .12)));
        float shape_ = 1. - smoothstep(.85, 1.1, sole), near = exp(-dot(f, f) * 5.);
        float mark = (id + .5) / 30., head = second > .5 ? headB : headA, on = step(mark, head) * trace;
        float fresh = exp(-max(0., head - mark) * 20.);
        vec3 tone = second > .5 ? ROSE : GOLD;
        if (second > .5) on *= 1. - smoothstep(mark * 2., mark * 2. + .3, lostB);
        glowing = tone * on * (shape_ * (.6 + .7 * fresh + .5 * whole * (.6 + .4 * sin(uTime * 5. - u * 40.))) + near * (.07 + .12 * fresh)) * mix(1., .8, cold * (1. - second));
        // The steps the two could have taken together.
        float missed = second * ghost * step(mark, headA) * step(.29, mark);
        glowing += ROSE * missed * (smoothstep(.75, .95, sole) - smoothstep(1.05, 1.3, sole)) * (1.1 + .4 * sin(uTime * 3. - mark * 60.));
        base *= mix(.6, 1., smoothstep(.8, .74, d));
      } else if (kind == 5) { base = mix(base, vec3(.2, .18, .12) * (.6 + base.g * 2.), wilt * .8);
      } else if (kind == 7) base = mix(base, vec3(base.g * .75, base.g * .68, base.g * .42), wilt);
      else if (kind == 4) base *= mix(.5, 1.2, smoothstep(.2, .45, vPiv.y));
      else if (kind == 17) base = mix(base, vec3(.85, .92, 1.15), cold);

      bool leafy = kind == 4 || kind == 5 || kind == 7 || kind == 8;
      if (kind >= 1 && kind <= 9 || kind == 17) {
        float s = kind == 17 ? 1. : shade(leafy ? .006 : .0035);
        float d = dot(n, uSun); d = leafy ? .35 + .65 * max(d, 0.) : max(d, 0.);
        if (kind == 5) base = mix(base, vec3(.5, .56, .68), cold * .45 * smoothstep(.0, .8, n.y));
        vec3 light = sky * (.62 + .38 * n.y) + warm * 1.02 * d * s + lampColor * glow * .55 * max(.3 + .7 * dot(n, toLamp), 0.);
        light += vec3(.3, .3, .31) * max(dot(n, normalize(vec3(-.5, .3, .8))), 0.);
        // The two of them glow on whatever is close.
        vec3 chest = vec3(0., .1, 0.), first = walker(0.) + chest - vLocal, other = walker(1.) + chest - vLocal;
        light += GOLD * .016 / (.006 + dot(first, first)) * .55 * (1. - .4 * halt) * trace + ROSE * .016 / (.006 + dot(other, other)) * .55 * (1. - lostB) * trace;
        vec3 seen = pow(base * light, vec3(.92)) * 1.04;
        seen += glowing;
        color = vec4(seen, print + .25 * min(1., glowing.r + glowing.b)); return;
      }
      // The room: only the lamp and a trace of light reach it.
      float d = max(dot(n, toLamp), 0.);
      float soft = kind == 10 || kind == 20 ? 1. : 0.;
      vec3 light = vec3(.27, .255, .27) * (.6 + .4 * n.y) + lampColor * glow * (.35 + 2.4 * d);
      if (soft > .5) light = vec3(.33, .33, .37) + warm * .5 * max(dot(n, normalize(vec3(.3, .6, .75))), 0.) + lampColor * glow * 1.2 * d;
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
  function aim(roll, shakeX, shakeY) {
    const tilt = 0.68, away = 7, aspect = width / height;
    const half = Math.max(1.36, 1.17 / aspect), lift = aspect < 1 ? 0.02 : 0.32;
    const at = [0, lift * Math.cos(tilt), -lift * Math.sin(tilt)];
    eye = [at[0], at[1] + away * Math.sin(tilt), at[2] + away * Math.cos(tilt)];
    const camera = look(eye, at), f = away / half, near = 2, distant = 16;
    const c = Math.cos(roll), s = Math.sin(roll);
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
    const spin = turned(turning(t), 0, 0, 0);
    aim(0, 0, 0);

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
    // The needle rides the open grooves, and lifts while the record is wound back.
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ONE, gl.ONE);
    shape(p, "arm", turned(0.02 - 0.15 * now.play, 1.0, 0.083 + 0.14 * (1 - now.play), -0.74));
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
    gl.uniform2f(q.at("uSlant"), 1, 0);
    gl.uniform1f(q.at("uSlip"), 0.3 * now.wound);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ---- Running ----------------------------------------------------------
  let last, time = 0, pace = 16;
  const player = window.addPlayer(LOOP, () => time, t => { time = t; });
  function frame(now) {
    const gap = last === undefined ? 16 : Math.max(0, now - last);
    last = now;
    if (!player.paused) time += Math.min(100, gap) / 1000;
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
