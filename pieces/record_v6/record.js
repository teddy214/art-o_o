// record_v6: a first love moved to a city he has never seen. His room stands on one side
// of the record and the sea of grooves lies between. The city on the other side is only
// lines, because he has to imagine it, and he imagines it again and again. He keeps
// throwing paper planes; at last one arrives, and a single window lights up.
(function () {
  "use strict";

  const canvas = document.querySelector("canvas");
  const scene = window.buildRecordScene();
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = (from, to, t) => { const x = clamp((t - from) / (to - from)); return x * x * (3 - 2 * x); };
  // Up between a and b, down again between c and d.
  const span = (a, b, c, d, t) => ease(a, b, t) * (1 - ease(c, d, t));

  const LOOP = 56;        // seconds for the whole story
  const LETTERS = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i));
  const mix = (a, b, x) => a + (b - a) * x;

  const wave = (at, up_, down_, t) => ease(at, at + up_, t) * (1 - ease(at + up_, at + up_ + down_, t));

  // When each paper plane is thrown, and for how long it flies. Only the last one arrives.
  const THROWN = [[26.6, 2.4], [28.6, 2.5], [30.6, 2.6], [32.6, 2.7], [34.6, 2.8], [36.6, 2.9], [39.6, 6]];
  // The city is imagined three times, a little differently each time.
  const DRAWN = [[17.6, 20.6, 21], [21.4, 24, 29.4], [30, 33, 99]];

  // The story: every part of the picture as a function of time.
  function story(t) {
    let version = 0, draw = 0, sketch = 0, arm = 0;
    DRAWN.forEach(([from, to, gone], i) => {
      if (t < from) return;
      version = i;
      draw = clamp((t - from) / (to - from));
      sketch = 1 - ease(gone, gone + 0.4, t);
    });
    for (const [at] of THROWN) arm += 2.75 * wave(at - 1, 0.7, 0.3, t) + 1.35 * wave(at - 0.3, 0.3, 0.9, t);
    const night = ease(0, 1.4, t) * (1 - ease(54, 55.7, t)), missing = span(10, 15, 45.6, 49, t);
    return {
      bloom: 1 - 0.85 * missing,
      cold: missing,
      lamp: 1 - 0.5 * missing,
      night,
      home: night * (1 - 0.35 * missing),
      // Her window: dark until a plane arrives. It stays when the rest of the city goes.
      reach: ease(45.5, 47.2, t) * (1 - ease(53.6, 55.2, t)),
      leave: clamp((t - 6.4) / 4.4),
      walk: span(6.3, 6.9, 10.6, 11, t),
      gone: ease(9.8, 11.2, t),
      glance: span(2.2, 3.2, 4.6, 5.6, t),
      after: span(7, 8, 13, 16, t),
      version,
      draw,
      sketch: sketch * (1 - ease(48.6, 52, t)),
      arm,
      raise: span(50.2, 51.2, 53.4, 54.4, t),
      flights: [Math.max(0, (t - 11) / 6.4), ...THROWN.map(([at, long]) => Math.max(0, (t - at) / long))]
    };
  }

  // The record always turns the same way: his room in front, then the city, then his room
  // again, then the city with the plane that arrives, and home. It never quite stops.
  const turning = t => {
    const halves = ease(11.4, 17.6, t) + ease(23.4, 27.8, t) + ease(40, 45.4, t) + ease(48.6, 53.6, t);
    return -(mix(t / LOOP * 4, halves, 0.8)) * Math.PI + 0.5;
  };

  const NAMES = ["bloom", "cold", "lamp", "night", "home", "reach", "leave", "walk", "gone", "glance",
    "after", "version", "draw", "sketch", "arm", "raise"];
  const STATE = NAMES.map((name, i) => "#define " + name + " uState[" + i + "]").join("\n");

  // ---- Shaders ----------------------------------------------------------
  const HEAD = "#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n";
  const NOISE = `
    float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }`;
  // Where she is, and the routes of the airliner (0) and of the paper planes (1 to 7).
  const WALK = `
    uniform float uState[16], uTime, uFlights[8];
    const vec3 LAMP = vec3(-.163, .215, .658), HERS = vec3(.05, .225, -.47);
    vec2 leaving(float k) { return vec2(.085 + .46 * k, .5 - .16 * k * k); }
    vec3 route(int i, float f) {
      f = clamp(f, 0., 1.);
      if (i == 0) return vec3(.5 - .42 * f * f + .3 * sin(f * 3.1416), .02 + .5 * smoothstep(0., .55, f), .34 - .94 * f);
      vec3 hand = vec3(.0, .33, .42); float n = float(i), side = i % 2 == 0 ? 1. : -1.;
      if (i == 7) return vec3(mix(hand.x, HERS.x, f) - .16 * sin(f * 3.1416), mix(hand.y, HERS.y, f) + .2 * sin(f * 3.1416) + .012 * sin(f * 25.), mix(hand.z, HERS.z + .05, f));
      float far = .17 + .073 * n;
      return vec3(side * (.2 + .02 * n) * f * f, mix(hand.y, .012, f * f) + .13 * sin(f * 3.1416) + .012 * sin(f * 17. + n), mix(hand.z, hand.z - .86 * far * 1.25, f));
    }
    vec3 heading(int i, float f) { f = min(f, .97); return normalize(route(i, f + .03) - route(i, f)); }`;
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
        bool second = aInfo.z > .5; int part = int(r + .5);
        float phase = leave * 14., side = part == 2 || part == 4 ? -1. : 1., swing = second ? .47 * cos(phase) * walk : 0.;
        if (part == 2 || part == 3) {
          if (p.y < .058) {
            float knee = second ? -1.05 * max(side * sin(phase), 0.) * walk : 0.; vec2 joint = vec2(0., .058);
            p.zy = turn(p.zy - joint, knee) + joint; n.zy = turn(n.zy, knee);
          }
          p.zy = turn(p.zy - aPiv.zy, -side * swing) + aPiv.zy; n.zy = turn(n.zy, -side * swing);
        } else if (part == 4 || part == 5) {
          // Her left hand pulls the suitcase. His right one throws, and at the end is raised.
          float a = second ? (side > 0. ? -.25 : side * swing * .85) : side > 0. ? max(arm, raise * (2.5 + .16 * sin(uTime * 4.))) : 0.;
          p.zy = turn(p.zy - aPiv.zy, a) + aPiv.zy; n.zy = turn(n.zy, a);
          if (second && side > 0.) { p.xy = turn(p.xy - aPiv.xy, .3) + aPiv.xy; }
        } else if (part == 1) {
          float look = second ? -.75 * glance : .75 * glance + 1.2 * after;
          p.zx = turn(p.zx, look); n.zx = turn(n.zx, look);
        }
        p.y -= .11 * (1. - cos(swing)) * (part == 6 ? 0. : 1.);
        p *= second ? 1.14 : 1.25;
        vec2 at = second ? leaving(leave) : vec2(-.045, .5), ahead = vec2(0., -1.);
        if (second) ahead = normalize(mix(ahead, leaving(leave + .02) - leaving(leave - .02), smoothstep(0., .06, leave)) + vec2(.0001, 0.));
        vec2 out_ = vec2(-ahead.y, ahead.x);
        float ground = at.x < .25 ? .025 : .002;
        p = vec3(out_ * p.x + ahead * p.z, p.y).xzy + vec3(at.x, ground, at.y); n = vec3(out_ * n.x + ahead * n.z, n.y).xzy;
        if (second && gone > .97) p.y = -.2;
      } else if (kind == 30) {
        // Every time he imagines it, the houses stand a little differently. Hers does not.
        float id = aInfo.z; if (id > .5 && id < 30.) p.y *= .62 + .75 * fract(sin(id * 12.9 + version * 4.7) * 437.5);
        if (max(sketch, id < .5 ? reach : 0.) < .01) p.y = -.2;
      } else if (kind == 31 || kind == 32) {
        int i = kind == 32 ? 0 : int(aInfo.z + .5); float f = uFlights[i];
        vec3 z = heading(i, f), at = route(i, f), x = normalize(cross(vec3(0., 1., 0.), z)), y = cross(z, x);
        float size = kind == 32 ? smoothstep(0., .08, f) * (1. - smoothstep(.86, 1., f)) : smoothstep(0., .03, f) * (i == 7 ? (1. - smoothstep(.93, 1., f)) : 1.);
        if (kind == 31 && i < 7 && f > 1.) { z = normalize(vec3(z.x, 0., z.z)); x = normalize(cross(vec3(0., 1., 0.), z)); y = normalize(vec3(.12 * sin(uTime * 1.3 + aInfo.z), 1., .12 * cos(uTime * 1.1 + aInfo.z * 2.))); }
        p = at + (x * p.x + y * p.y + z * p.z) * size * 1.15; n = x * n.x + y * n.y + z * n.z;
        if (size < .01) p.y = -.2;
      } else if (kind == 33) {
        int i = int(aInfo.z + .5); p += route(i, r); if (uFlights[i] <= r) p.y = -.2;
      }

      else if (kind == 10) {
        vec3 axis = normalize(vec3(.12, .55, .82)), d = p - aPiv; float along = dot(d, axis); vec3 out_ = d - axis * along;
        float o = smoothstep(0., 1., clamp(bloom * 1.4 - r * .4, 0., 1.));
        p = aPiv + mix(axis * (along * .4 + length(out_) * .75) + out_ * .2, d, o) * mix(.62, 1., o);
      }
      vec4 w = uModel * vec4(p, 1.);
      // All of it again, upside down, as it is mirrored in the wet record.
      if (uFlip > .5) w.y = p.y < -.1 ? -9. : -w.y;
      vPos = w.xyz; vNor = mat3(uModel) * n; vLocal = p; vPiv = aPiv;
      vLit = uLight * w;
      gl_Position = uView * w;
    }`;
  const DEPTH = HEAD + STATE + NOISE + `
    void main() {}`;
  const FRAGMENT = HEAD + STATE + NOISE + WALK + `
    in vec3 vPos, vNor, vCol, vLocal, vPiv, vInfo; in vec4 vLit; out vec4 color;
    uniform vec3 uEye, uSun, uLampAt; uniform float uFlip; uniform sampler2D uVinyl; uniform sampler2D uShadow;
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
    const vec3 WARM = vec3(1., .7, .36);
    // His desk lamp and her window.
    vec3 lights(vec3 at, vec3 n) {
      vec3 a = LAMP - at, b = HERS - at; float aa = dot(a, a), bb = dot(b, b);
      return WARM * (home * (.3 + .7 * max(dot(n, a) / sqrt(aa), 0.)) * .042 / (.022 + aa) + reach * (.4 + .6 * max(dot(n, b) / sqrt(bb), 0.)) * .06 / (.035 + bb));
    }
    void main() {
      int kind = int(vInfo.x + .5); float r = vInfo.y;
      if (uFlip > .5) {
        // Only what the record itself would mirror.
        vec3 on = mix(uEye, vPos, uEye.y / (uEye.y - vPos.y)); if (dot(on.xz, on.xz) > .965) discard;
      }
      vec3 n = normalize(vNor), eye = normalize(uEye - vPos), base = vCol;
      
      vec3 warm = mix(vec3(1., .86, .66), vec3(.56, .64, .82), cold) * mix(1., .72, cold);
      vec3 lampColor = mix(vec3(1., .72, .38), vec3(.62, .75, 1.), cold) * lamp;
      vec3 sky = mix(vec3(.3, .31, .33), vec3(.22, .27, .4), cold);
      vec3 toLamp = uLampAt - vPos; float far = dot(toLamp, toLamp); toLamp = normalize(toLamp);
      float glow = 1. / (1. + 3.2 * far);

      // Self-lit things first.
      if (kind == 25) {
        bool second = vInfo.z > .5; float f = max(dot(n, eye), 0.), left = (second ? 1. - gone : 1.) * night;
        if (hash(floor(gl_FragCoord.xy * .5)) + 2.5 * (vLocal.y - .03) > left * 1.75) discard;
        vec3 seen = vCol * ((.3 + .3 * max(n.y, 0.) + .5 * f * f) * mix(.8, .6, cold) + lights(vLocal, n) * .5) + (second ? vec3(.7, .55, 1.) : vec3(.3, .9, .7)) * pow(1. - f, 2.) * .3;
        color = vec4(seen, .9); return;
      }
      if (kind == 30) {
        // Lines of light, brightest where the pen is. Her tower stays when the others go.
        float shown = max(sketch, vInfo.z < .5 ? reach : 0.);
        float tip = exp(-(draw - r) * 30.); if (r > draw || hash(floor(gl_FragCoord.xy * .5) + 3.) > shown * 1.02) discard;
        color = vec4(vCol * (.75 + .15 * sin(uTime * 1.7 + vInfo.z * 2.4) + 1.1 * tip * step(draw, .999)) * (1. - (vInfo.z < .5 ? 0. : .5) * reach), .8); return;
      }
      if (kind == 31) {
        if (hash(floor(gl_FragCoord.xy * .5)) > night * 1.02) discard;
        color = vec4(vCol * (.62 + .3 * abs(dot(n, eye)) + .2 * abs(n.y)) * (uFlights[int(vInfo.z + .5)] > 1. ? .72 : 1.05), .9); return;
      }
      if (kind == 32) { color = vec4(vCol * (.45 + .5 * abs(dot(n, eye))), .9); return; }
      if (kind == 33) {
        int i = int(vInfo.z + .5); float f = uFlights[i], now_ = min(f, 1.), old = (now_ - r) * (i == 0 ? 2.2 : 3.) + max(f - 1., 0.) * (i == 7 ? .8 : 3.);
        float ink = exp(-old) * (i == 0 ? .8 : .75) * night; if (ink < .06 || i > 0 && fract(r * 30.) > .5) discard;
        color = vec4((i == 0 ? vec3(.7, .85, 1.) : vec3(1., .9, .7)) * ink, .8); return;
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
        if (vPiv.z < .5) { float a = 1.1 + .35 * sin(uTime * 2.1 + r * 9.); vec2 d = q - vec2(.5, -.1); needle = smoothstep(.02, .0, abs(d.x * sin(a) - d.y * cos(a) * .6)); }
        color = vec4(mix(lampColor * (.62 + .2 * q.y), vec3(.35, .03, .02), needle), 0.); return;
      }
      if (kind == 27) {
        float on = r < .5 ? home : reach, f = max(dot(n, eye), 0.);
        if (r > .5 && hash(floor(gl_FragCoord.xy * .5) + 7.) > on * 1.02) discard;
        if (r < .5) { color = vec4(vec3(.05, .07, .1) + vec3(1., .78, .46) * on * (.7 + .8 * f), .95); return; }
        // Window bars on the four sides, and a darker roof.
        vec3 c = (vLocal - HERS) / vec3(.031, .023, .031), a = abs(c); bool top = a.y > .98; float across = a.x > a.z ? a.z : a.x;
        float bar = top ? .5 : across < .07 || a.y < .06 || across > .9 || a.y > .88 ? .28 : 1. - .25 * c.y;
        color = vec4(vec3(1., .56, .2) * on * bar * (1.45 + .5 * f), .95); return;
      }
      if (kind == 34) {
        float s = shade(.0035);
        vec3 light = sky * (.5 + .3 * n.y) * .8 + warm * .4 * max(dot(n, uSun), 0.) * s + lights(vLocal, n) * 1.1;
        color = vec4(vCol * light * mix(.25, 1., night), .6); return;
      }
      if (kind == 13) {
        vec2 q = vLocal.xz; float d = length(q);
        base = texture(uVinyl, q * .5 + .5).rgb;
        vec3 around = normalize(vec3(-vPos.z, 0., vPos.x)), h = normalize(uSun + eye), h2 = normalize(vec3(-.75, .5, .35) + eye);
        float fan = pow(1. - pow(abs(dot(around, h)), 2.), 90.) + .5 * pow(1. - pow(abs(dot(around, h2)), 2.), 90.);
        float groove = .55 + .45 * sin(d * 210.);
        base += (d > .22 ? 1. : .12) * warm * fan * .1 * groove;
        float s = shade(.002);
        vec3 seen = base * (.5 + .5 * s) * (.42 + .5 * warm), up_ = vec3(0., 1., 0.);
        // Between the two shores the grooves move like water.
        float sea = smoothstep(.22, .26, d) * (.45 + .55 * (1. - smoothstep(.2, .62, abs(q.y))));
        float swell = noise(vec2(d * 46. - uTime * .35, atan(q.y, q.x) * 7. + uTime * .12));
        seen += mix(vec3(.05, .075, .12), vec3(.04, .08, .17), cold) * sea * (.35 + 1.5 * swell * swell) * (.5 + .5 * groove);
        seen += lights(vLocal, up_) * (base * 1.5 + (d > .22 ? .08 + .1 * groove : .02) * (.6 + .8 * swell)) * (.5 + .5 * s);
        // A faint shine where the lines of the city touch the water.
        vec2 c_ = (q - vec2(0., -.5)) * vec2(1., 1.35); seen += vec3(.1, .2, .3) * sketch * draw * exp(-dot(c_, c_) * 9.) * (.25 + .5 * swell);
        // Rings where a paper plane came down.
        for (int i = 1; i < 7; i++) {
          float age = (uFlights[i] - 1.) * 2.6; if (age < 0.) continue;
          float far_ = length(q - route(i, 1.).xz);
          for (int k = 0; k < 2; k++) { float a = age - float(k) * .45; if (a > 0.) seen += vec3(.45, .55, .7) * exp(-a * 1.3) * (1. - smoothstep(0., .011, abs(far_ - a * .085))); }
          seen += vec3(.09, .085, .07) * exp(-far_ * far_ * 300.) * night;
        }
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
    // The label: the striped edge of an air mail envelope.
    ink.save();
    ink.beginPath();
    ink.arc(0, 0, m * 0.215, 0, 7);
    ink.clip();
    ink.fillStyle = "#b9ae95";
    ink.fillRect(-m, -m, size, size);
    for (let r = 0.2, k = 0; r > 0.03; r -= 0.025, k++) {
      let line = "";
      while (line.length < 90) line += LETTERS[(k * 31 + line.length * 7) % LETTERS.length];
      ink.font = "bold 20px " + MONO;
      const count = Math.floor(6.2832 * r * m / (ink.measureText("m").width * 1.12));
      around(line.slice(0, count), r * m, k, "bold 20px " + MONO, "#8f8570");
    }
    for (let k = 0; k < 28; k++) {
      // Filled rather than stroked: Safari left out short stroked arcs here.
      const corner = (r, i) => ink.lineTo(r * m * Math.cos(i / 28 * 6.2832), r * m * Math.sin(i / 28 * 6.2832));
      ink.fillStyle = k % 4 === 0 ? "#b8323a" : k % 4 === 2 ? "#2c4a8c" : "#d8cfb8";
      ink.beginPath();
      corner(0.181, k);
      corner(0.22, k);
      corner(0.22, k + 1);
      corner(0.181, k + 1);
      ink.fill();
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
  function common(p, matrix, state, time, flights) {
    p.use();
    gl.uniformMatrix4fv(p.at("uView"), false, matrix);
    gl.uniformMatrix4fv(p.at("uLight"), false, light);
    gl.uniform1fv(p.at("uState"), state);
    gl.uniform1fv(p.at("uFlights"), flights);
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
    common(programs.depth, light, state, time, now.flights);
    gl.uniform1f(programs.depth.at("uFlip"), 0);
    shape(programs.depth, "street", spin);

    // 2. The scene itself. Alpha carries how strongly letters show.
    const p = programs.scene;
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.buffer);
    gl.viewport(0, 0, targets.w, targets.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    common(p, view, state, time, now.flights);
    gl.uniform3fv(p.at("uEye"), eye);
    gl.uniform3fv(p.at("uSun"), SUN);
    gl.uniform3fv(p.at("uLampAt"), scene.lamp);
    bind(0, textures.vinyl);
    bind(2, targets.shadow);
    gl.uniform1i(p.at("uVinyl"), 0);
    gl.uniform1i(p.at("uShadow"), 2);
    // First everything upside down, then the record over it, letting some of it through.
    gl.uniform1f(p.at("uFlip"), 1);
    shape(p, "street", spin);
    gl.uniform1f(p.at("uFlip"), 0);
    const mirror = 0.38;
    gl.enable(gl.BLEND);
    gl.blendColor(mirror, mirror, mirror, 0);
    gl.blendFuncSeparate(gl.ONE, gl.CONSTANT_COLOR, gl.ONE, gl.ZERO);
    shape(p, "record", spin);
    gl.disable(gl.BLEND);
    shape(p, "room", STILL);
    shape(p, "street", spin);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ONE, gl.ONE);
    shape(p, "arm", turned(-0.13, 1.0, 0.083, -0.74));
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
    gl.uniform1f(q.at("uSlip"), 0);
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
