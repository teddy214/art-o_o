// record_v5: the meaning of a song on a record. The grooves are a road at night, and
// street lamps light as two people pass. One does not wait; the lamps go out behind him
// and she is lost in the dark. From the last ember, in the rain, the record is wound
// back. At the same place he waits this time, she hurries to him, the needle steps over
// the groove that hurt, and they walk the whole way hand in hand.
(function () {
  "use strict";

  const canvas = document.querySelector("canvas");
  const scene = window.buildRecordScene();
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = (from, to, t) => { const x = clamp((t - from) / (to - from)); return x * x * (3 - 2 * x); };
  // Up between a and b, down again between c and d.
  const span = (a, b, c, d, t) => ease(a, b, t) * (1 - ease(c, d, t));

  const LOOP = 58;        // seconds for the whole story
  const LETTERS = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i));
  const TURN = Math.PI * 2;
  const mix = (a, b, x) => a + (b - a) * x;

  // How far around the ring each one has come, from 0 to 1. The first time he hurries
  // ahead; the second time he stops at the same place until she is beside him.
  const HURRIED = [[0, 0], [7, 0.17], [9, 0.24], [12, 0.4], [16, 0.57], [20, 0.67], [22.6, 0.7083]];
  const LEFT = [[0, 0], [7, 0.17], [9, 0.21], [12, 0.255], [15, 0.28]];
  const WAITED = [[0, 0], [34.3, 0], [39, 0.24], [39.9, 0.25], [42.4, 0.25], [53.6, 1]];
  const HURRYING = [[0, 0], [34.3, 0], [39, 0.13], [41.5, 0.25], [42.4, 0.25], [53.6, 1]];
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
    if (t > 34) return [along(WAITED, t), along(HURRYING, t)];
    const wound = 1 - ease(29.2, 33.6, t), start = ease(0, 1.2, t);
    return [along(HURRIED, t) * start * wound, Math.min(along(LEFT, t) * start, along(HURRIED, t) * wound)];
  }

  // Street lamps. Each lights as he passes; on the first walk they go out again from the
  // back, the last one to an ember, and it is the ember that lights the rest.
  const LAMPS = 12;
  function lamps(t, head) {
    return Array.from({ length: LAMPS }, (_, i) => {
      const u = (i + 0.5) / LAMPS, passed = ease(u - 0.04, u, head), night = 1 - ease(55.6, 57.4, t);
      if (t > 34) return (i < 8.5 ? 1 : passed) * night;
      if (i === 8) return t > 26 ? 0.1 + 0.9 * ease(26.9, 28.6, t) + 0.025 * Math.sin(t * 3) * (1 - ease(26.5, 27, t)) : passed * (1 - 0.9 * ease(22.8, 24.6, t));
      if (i > 8) return 0;
      const out = 12.4 + i * 1.1;
      return passed * (1 - ease(out, out + 0.9, t)) + (t > 28 ? 1 - ease(u - 0.05, u + 0.01, head) : 0);
    });
  }
  // Rain falls, slows, and falls upward while the record is wound back.
  const pour = t => t < 28 ? t : t < 30 ? t - (t - 28) ** 2 / 2 : 58 - t;

  // The story: every part of the picture as a function of time.
  function story(t) {
    const [headA, headB] = walk(t), alone = span(13, 18.5, 28.4, 33.4, t);
    return {
      play: 1 - span(27.8, 29, 33.6, 34.8, t),
      bloom: 1 - span(14, 18, 34, 40, t),
      cold: alone,
      lamp: 1 - 0.55 * alone,
      rain: span(14.5, 18.5, 32.6, 34.2, t),
      pour: pour(t),
      wet: span(15, 20, 38, 46, t),
      headA,
      headB,
      // The one left behind is lost in the dark, and comes back with the winding.
      lostB: span(14.2, 17.4, 30.6, 33, t),
      // Where she was lost, the record is scratched. The needle steps over it, and it heals.
      scar: span(15, 17.5, 43, 44.6, t),
      hop: span(42.7, 43.1, 43.6, 44.2, t),
      trace: ease(0, 1.4, t) * (1 - ease(55.4, 57.2, t)),
      wound: span(28.8, 29.8, 33, 34, t),
      halt: span(21.3, 23, 28, 29.2, t),
      wait: span(39.3, 40.1, 41.7, 42.5, t),
      hold: span(41, 42.1, 55.4, 57, t),
      lamps: lamps(t, headA)
    };
  }

  // The record turns under their feet: whoever leads stays at the front left, and
  // whoever falls behind is carried away.
  const turning = t => -walk(t)[0] * TURN - 1.12;

  const NAMES = ["play", "bloom", "cold", "lamp", "rain", "pour", "wet", "headA", "headB", "lostB",
    "scar", "trace", "halt", "wait", "hold"];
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
    uniform float uState[15], uTime;
    float around_(vec2 p) { return fract((1.5708 - atan(p.y, p.x)) / 6.28319); }
    vec3 walker(float who) {
      float u = who > .5 ? headB : headA, a = 1.5708 - u * 6.28319, r = .56 + (who > .5 ? .055 : -.055);
      return vec3(cos(a) * r, .002, sin(a) * r);
    }`;
  const VERTEX = HEAD + STATE + WALK + `
    layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec3 aCol;
    layout(location=3) in vec3 aPiv; layout(location=4) in vec3 aInfo;
    uniform mat4 uView, uModel, uLight; uniform vec3 uRight, uUp; uniform float uFlip;
    out vec3 vPos, vNor, vCol, vLocal, vPiv, vInfo; out vec4 vLit;
    vec2 turn(vec2 p, float a) { return vec2(cos(a) * p.x - sin(a) * p.y, sin(a) * p.x + cos(a) * p.y); }
    void main() {
      int kind = int(aInfo.x + .5); float r = aInfo.y;
      vec3 p = aPos, n = aNor, sprite = vec3(0.); vCol = aCol; vInfo = aInfo;
      if (kind == 25) {
        // Walking: each foot is on the ground exactly where its print is left.
        bool second = aInfo.z > .5; int part = int(r + .5);
        float u = second ? headB : headA, phase = u * 94.248, side = part == 2 || part == 4 ? -1. : 1.;
        float going = smoothstep(0., .01, min(u, 1. - u)) * (second ? 1. - lostB : 1. - max(halt, wait)), swing = .47 * cos(phase) * going;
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
          // Alone, he looks for her beside him, then bows his head. Waiting, he looks back.
          float look = second ? -.6 * hold : halt * (1. + .5 * sin(uTime * 1.1)) + .6 * hold * (1. - wait) + 1.15 * wait;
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
      }
      else if (kind == 10) {
        vec3 axis = normalize(vec3(.12, .55, .82)), d = p - aPiv; float along = dot(d, axis); vec3 out_ = d - axis * along;
        float o = smoothstep(0., 1., clamp(bloom * 1.4 - r * .4, 0., 1.));
        p = aPiv + mix(axis * (along * .4 + length(out_) * .75) + out_ * .2, d, o) * mix(.62, 1., o);
      } else if (kind == 17) {
        float y = fract(aPiv.y - pour * .85 * (.8 + .4 * r));
        sprite = p * step(r, rain) * smoothstep(1., .92, y) * step(uFlip, 1.); p = vec3(aPiv.x, .02 + y * .95, aPiv.z);
      }
      vec4 w = uModel * vec4(p, 1.);
      // Rain never falls right in front of the lens.
      if (kind == 17) sprite *= smoothstep(.5, .7, (uView * w).w);
      w.xyz += uRight * sprite.x + uUp * sprite.y;
      // The street again, upside down, as it is mirrored in the wet record.
      if (uFlip > .5) w.y = kind == 17 || p.y < -.1 ? -9. : -w.y;
      vPos = w.xyz; vNor = mat3(uModel) * n; vLocal = p; vPiv = aPiv;
      vLit = uLight * w;
      gl_Position = uView * w;
    }`;
  const DEPTH = HEAD + STATE + NOISE + `
    void main() {}`;
  const FRAGMENT = HEAD + STATE + NOISE + WALK + `
    in vec3 vPos, vNor, vCol, vLocal, vPiv, vInfo; in vec4 vLit; out vec4 color;
    uniform vec3 uEye, uSun, uLampAt; uniform float uLamps[12], uFlip; uniform sampler2D uVinyl; uniform sampler2D uShadow;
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
    const vec3 LIGHT = vec3(1., .66, .3), EMBER = vec3(1., .22, .05);
    // The light of all street lamps at a place: a pool under each.
    vec3 pools(vec3 at, vec3 n) {
      vec3 sum = vec3(0.);
      for (int i = 0; i < 12; i++) {
        float a = 1.5708 - (float(i) + .5) * .523599, on = uLamps[i]; vec3 d = vec3(cos(a) * .5, .4, sin(a) * .5) - at;
        float dd = dot(d, d), down = max(d.y, 0.) / sqrt(dd);
        sum += mix(EMBER, LIGHT, on) * on * pow(down, 6.) * (.25 + .75 * max(dot(n, d) / sqrt(dd), 0.)) * .27 / (.03 + dd);
      }
      return sum;
    }
    void main() {
      int kind = int(vInfo.x + .5); float r = vInfo.y;
      if (uFlip > .5) {
        // Only what the record itself would mirror.
        vec3 on = mix(uEye, vPos, uEye.y / (uEye.y - vPos.y)); if (dot(on.xz, on.xz) > .965) discard;
      }
      vec3 n = normalize(vNor), eye = normalize(uEye - vPos), base = vCol;
      const vec3 GOLD = vec3(1., .68, .16), ROSE = vec3(1., .26, .42);
      vec3 warm = mix(vec3(1., .86, .66), vec3(.56, .64, .82), cold) * mix(1., .72, cold);
      vec3 lampColor = mix(vec3(1., .72, .38), vec3(.62, .75, 1.), cold) * lamp;
      vec3 sky = mix(vec3(.3, .31, .33), vec3(.22, .27, .4), cold);
      vec3 toLamp = uLampAt - vPos; float far = dot(toLamp, toLamp); toLamp = normalize(toLamp);
      float glow = 1. / (1. + 3.2 * far);

      // Self-lit things first.
      if (kind == 25) {
        bool second = vInfo.z > .5; float f = max(dot(n, eye), 0.);
        // Whoever is lost comes apart from the head down.
        float left = (second ? 1. - lostB : 1.) * trace;
        if (hash(floor(gl_FragCoord.xy * .5)) + 2.5 * (vLocal.y - .03) > left * 1.75) discard;
        vec3 seen = vCol * ((.3 + .3 * max(n.y, 0.) + .5 * f * f) * .8 + pools(vLocal, n) * .45) + (second ? ROSE : GOLD) * pow(1. - f, 2.) * .4;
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
      if (kind == 27) {
        float on = uLamps[int(r + .5)], f = max(dot(n, eye), 0.);
        color = vec4(vec3(.035, .04, .055) + mix(EMBER, vec3(1., .8, .5), smoothstep(.05, .6, on)) * (sqrt(on) * (.7 + .8 * f)), .95); return;
      }
      if (kind == 26) {
        float on = uLamps[int(r + .5)];
        vec3 light = sky + warm * .35 * max(dot(n, uSun), 0.) + mix(EMBER, LIGHT, on) * sqrt(on) * (.35 + 1.6 * exp(-9. * abs(vLocal.y - .37))) * (.6 + .4 * n.y) + pools(vLocal, n) * .3;
        color = vec4(vCol * light + vec3(.1, .12, .17) * pow(1. - abs(dot(n, eye)), 3.), .7); return;
      }
      if (kind == 17) { color = vec4(vec3(.32, .4, .58) + pools(vLocal, vec3(0., 1., 0.)) * .35, .8); return; }
      if (kind == 13) {
        vec2 q = vLocal.xz; float d = length(q);
        base = texture(uVinyl, q * .5 + .5).rgb;
        vec3 around = normalize(vec3(-vPos.z, 0., vPos.x)), h = normalize(uSun + eye), h2 = normalize(vec3(-.75, .5, .35) + eye);
        float fan = pow(1. - pow(abs(dot(around, h)), 2.), 90.) + .5 * pow(1. - pow(abs(dot(around, h2)), 2.), 90.);
        float groove = .55 + .45 * sin(d * 210.);
        base += (d > .22 ? 1. : .12) * warm * fan * .1 * groove;
        float s = shade(.002);
        vec3 pool = pools(vLocal, vec3(0., 1., 0.)), seen = base * (.55 + .55 * s) * (.45 + .55 * warm);
        // The road is a band of grooves, worn a little brighter.
        float off = d - .56, lane = (1. - smoothstep(.1, .112, abs(off))) * step(.22, d);
        seen += vec3(.035, .038, .05) * lane * (.6 + .4 * groove);
        seen += pool * (base * 1.6 + (d > .22 ? .075 + .075 * groove : .02) * (.75 + .5 * lane)) * (.45 + .55 * s);
        // Damp footprints, that dry behind them.
        float u = around_(q), cell = u * 30., id = floor(cell), foot = (mod(id, 2.) - .5) * .042, second = step(0., off);
        vec2 f = vec2((fract(cell) - .5) * 1.17, (off - (second > .5 ? .055 : -.055) - foot) * 10.);
        float sole = min(length((f - vec2(.17, 0.)) / vec2(.29, .155 + .05 * f.x)), length((f + vec2(.33, 0.)) / vec2(.13, .12)));
        float mark = (id + .5) / 30., head = second > .5 ? headB : headA;
        float print_ = (1. - smoothstep(.85, 1.1, sole)) * step(mark, head) * exp(-(head - mark) * 11.) * trace * (second > .5 ? 1. - lostB : 1.);
        seen += (second > .5 ? ROSE : GOLD) * print_ * .42;
        // They each give off a little light of their own.
        vec3 first = walker(0.) + vec3(0., .1, 0.) - vLocal, other = walker(1.) + vec3(0., .1, 0.) - vLocal;
        seen += (GOLD * .0011 / (.006 + dot(first, first)) + ROSE * .0011 / (.006 + dot(other, other)) * (1. - lostB)) * trace;
        // Alone, there is a place beside him with nobody in it.
        vec3 gap = walker(1.); float by = 1.5708 - headA * 6.28319; gap = vec3(cos(by), 0., sin(by)) * .625 - vLocal;
        seen += ROSE * halt * .2 * exp(-dot(gap, gap) * 420.);
        // Raindrops open rings on the wet record.
        for (int k = 0; k < 2; k++) {
          vec2 g = q * (13. + 5. * float(k)) + float(k) * 7.3, c = floor(g); float h_ = hash(c), beat = pour * 1.1 + h_ * 9., age = fract(beat);
          vec2 at = fract(g) - .5 - (vec2(hash(c + floor(beat)), hash(c + floor(beat) + 5.)) - .5) * .5;
          seen += (vec3(.13, .17, .26) + pool * .3) * rain * (1. - age) * smoothstep(.05, .0, abs(length(at) - age * .24));
        }
        // The scratch where she was lost.
        float line = (u - .285) * 6.28319 * d + (noise(vec2(d * 26., 3.)) - .5) * .05 + (noise(vec2(d * 90., 8.)) - .5) * .014;
        seen += vec3(.55, .72, 1.) * smoothstep(.0075, .001, abs(line)) * smoothstep(.27, .3, d) * smoothstep(.97, .93, d) * smoothstep(.0, .5, scar * 1.5 - noise(vec2(d * 12., 1.))) * .8;
        color = vec4(seen, .5); return;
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
  // Prints the scene as letters: large ones in the dark room, tiny ones on the record.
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
      vec3 tight = mix(here.rgb, near, .2) * (.66 + 1.05 * tiny);
      vec3 dark = mix(here.rgb, wide.rgb, .55) * (.42 + 3. * big);
      vec3 solid = here.rgb * (.9 + .25 * tiny);
      vec3 c = here.a < .5 ? mix(dark, tight, here.a * 2.) : mix(tight, solid, here.a * 2. - 1.);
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
    // The label: night, with two rings side by side in the colors of the two.
    ink.save();
    ink.beginPath();
    ink.arc(0, 0, m * 0.215, 0, 7);
    ink.clip();
    ink.fillStyle = "#131a30";
    ink.fillRect(-m, -m, size, size);
    for (let r = 0.2, k = 0; r > 0.03; r -= 0.025, k++) {
      let line = "";
      while (line.length < 90) line += LETTERS[(k * 31 + line.length * 7) % LETTERS.length];
      ink.font = "bold 20px " + MONO;
      const count = Math.floor(6.2832 * r * m / (ink.measureText("m").width * 1.12));
      around(line.slice(0, count), r * m, k, "bold 20px " + MONO, "#46527c");
    }
    for (const [r, color] of [[0.128, "#f0b84a"], [0.143, "#e8516f"]]) {
      ink.strokeStyle = color;
      ink.lineWidth = 7;
      ink.beginPath();
      ink.arc(0, 0, r * m, 0, 7);
      ink.stroke();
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
    for (const name of ["record", "street", "room", "arm"]) {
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
    gl.uniform1f(programs.depth.at("uFlip"), 0);
    shape(programs.depth, "street", spin);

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
    gl.uniform1fv(p.at("uLamps"), now.lamps);
    // First the street upside down, then the record over it, letting some of it through.
    gl.uniform1f(p.at("uFlip"), 1);
    shape(p, "street", spin);
    gl.uniform1f(p.at("uFlip"), 0);
    const mirror = 0.2 + 0.3 * now.wet;
    gl.enable(gl.BLEND);
    gl.blendColor(mirror, mirror, mirror, 0);
    gl.blendFuncSeparate(gl.ONE, gl.CONSTANT_COLOR, gl.ONE, gl.ZERO);
    shape(p, "record", spin);
    gl.disable(gl.BLEND);
    shape(p, "room", STILL);
    shape(p, "street", spin);
    // The needle lifts while the record is wound back, and to step over the scratch.
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ONE, gl.ONE);
    shape(p, "arm", turned(0.02 - 0.15 * now.play - 0.05 * now.hop, 1.0, 0.083 + 0.14 * (1 - now.play) + 0.09 * now.hop, -0.74));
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
