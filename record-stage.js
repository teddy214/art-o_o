// The stage for record pieces: the player, the room, the light, the fixed camera, the printing
// in letters and the play bar. A piece brings what stands on the record and how it moves.
//
// recordStage({
//   length,                 seconds for the whole story, which then starts again
//   spin(t),                angle of the record; over the length it has to add up to whole turns
//   build(kit),             makes the nodes and returns pose(t, s, time), called for every frame.
//                           s starts from REST below and is changed in place
//   vinyl, label(ink, m, around),  colors of the record and a drawing for its label
//   surface                 optional GLSL that paints on the record: q is the place, seen the color
// })
window.recordStage = function (piece) {
  "use strict";
  const { length: LOOP, spin: turning, build, vinyl = {}, label, paint, surface = "" } = piece;

  const canvas = document.querySelector("canvas");
  const kit = window.recordKit(90210);
  const pose = build(kit), scene = kit.done();
  const LETTERS = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i));
  const ROWS = Math.max(1, kit.nodes.length), sheet = new Float32Array(ROWS * 20);
  const LAMPS = 8, MINE = 24;
  // bloom: the flowers; cold: the room turns blue; lamp: the globe; sun and sky: light on the
  // props; lamps: up to eight { at, color, reach }; mine: numbers for the piece's own surface.
  const REST = () => ({ bloom: 1, cold: 0, lamp: 1, sun: 1, sky: [1, 1, 1], wind: 1, mirror: 0.38, groove: 1, lamps: [], mine: [] });

  // ---- Shaders ----------------------------------------------------------
  const HEAD = "#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n";
  const NOISE = `
    float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }`;
  const VERTEX = HEAD + `
    layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec3 aCol;
    layout(location=3) in vec3 aPiv; layout(location=4) in vec3 aInfo;
    uniform mat4 uView, uModel, uLight; uniform float uFlip, uTime, uBloom, uWind; uniform sampler2D uNodes;
    out vec3 vPos, vNor, vCol, vLocal, vPiv, vInfo; out vec4 vLit, vNode, vTint;
    void main() {
      int kind = int(aInfo.x + .5); float r = aInfo.y;
      vec3 p = aPos, n = aNor; vCol = aCol; vInfo = aInfo; vNode = vec4(1.); vTint = vec4(0.);
      if (kind == 40) {
        int row = int(aPiv.x + .5);
        vec4 a = texelFetch(uNodes, ivec2(0, row), 0), b = texelFetch(uNodes, ivec2(1, row), 0), c = texelFetch(uNodes, ivec2(2, row), 0);
        vNode = texelFetch(uNodes, ivec2(3, row), 0); vTint = texelFetch(uNodes, ivec2(4, row), 0);
        // aInfo.z says how much the wind can move this corner.
        p += vec3(sin(uTime * 1.7 + aPos.x * 21. + aPos.y * 9.), .3 * sin(uTime * 2.3 + aPos.z * 25.), cos(uTime * 1.4 + aPos.z * 19.)) * aInfo.z * uWind * .02;
        vec4 q = vec4(p, 1.); p = vec3(dot(a, q), dot(b, q), dot(c, q)); n = vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n));
        if (vNode.x < .004) { gl_Position = vec4(0., 0., 2., 1.); return; }
      }
      if (kind == 10) {
        vec3 axis = normalize(vec3(.12, .55, .82)), d = p - aPiv; float along = dot(d, axis); vec3 out_ = d - axis * along;
        float o = smoothstep(0., 1., clamp(uBloom * 1.4 - r * .4, 0., 1.));
        p = aPiv + mix(axis * (along * .4 + length(out_) * .75) + out_ * .2, d, o) * mix(.62, 1., o);
      }
      vec4 w = uModel * vec4(p, 1.);
      // All of it again, upside down, as it is mirrored in the record.
      if (uFlip > .5) w.y = -w.y;
      vPos = w.xyz; vNor = mat3(uModel) * n; vLocal = p; vPiv = aPiv;
      vLit = uLight * w;
      gl_Position = uView * w;
    }`;
  const DEPTH = HEAD + `
    in vec3 vLocal, vInfo; void main() { if (vLocal.y < -.0005) discard; }`;
  const FRAGMENT = HEAD + NOISE + `
    in vec3 vPos, vNor, vCol, vLocal, vPiv, vInfo; in vec4 vLit, vNode, vTint; out vec4 color;
    uniform vec3 uEye, uSun, uLampAt, uSky; uniform float uFlip, uTime, uBloom, uCold, uLamp, uSunny, uGroove, uMine[${MINE}];
    uniform vec4 uLamps[${LAMPS * 2}]; uniform int uLampCount;
    uniform sampler2D uVinyl, uShadow;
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
    // The lamps that belong to the piece.
    vec3 lamps(vec3 at, vec3 n) {
      vec3 sum = vec3(0.); at.y = abs(at.y);
      for (int i = 0; i < uLampCount; i++) {
        vec4 where = uLamps[i * 2]; vec3 to = where.xyz - at; float far = dot(to, to), r = where.w * where.w;
        sum += uLamps[i * 2 + 1].rgb * (.3 + .7 * max(dot(n, to) / sqrt(far + 1e-5), 0.)) * r / (r + far * (1. + far / r));
      }
      return sum;
    }
    float line(float x, float w) { return 1. - smoothstep(w * .5, w, abs(x)); }
    #define mine uMine
    void surface(vec2 q, float d, float groove, float lit, inout vec3 seen) {
      ${surface}
    }
    void main() {
      int kind = int(vInfo.x + .5); float r = vInfo.y;
      if (vLocal.y < -.0005 && kind == 40) discard;
      if (uFlip > .5) {
        // Only what the record itself would mirror.
        vec3 on = mix(uEye, vPos, uEye.y / (uEye.y - vPos.y)); if (dot(on.xz, on.xz) > .965) discard;
      }
      vec3 n = normalize(vNor), eye = normalize(uEye - vPos), base = vCol;
      vec3 warm = mix(vec3(1., .86, .66), vec3(.56, .64, .82), uCold) * mix(1., .72, uCold);
      vec3 lampColor = mix(vec3(1., .72, .38), vec3(.62, .75, 1.), uCold) * uLamp;
      vec3 sky = mix(vec3(.3, .31, .33), vec3(.22, .27, .4), uCold);
      vec3 toLamp = uLampAt - vPos; float far = dot(toLamp, toLamp); toLamp = normalize(toLamp);
      float glow = 1. / (1. + 3.2 * far);

      if (kind == 40) {
        if (hash(floor(gl_FragCoord.xy * .5)) > vNode.x * 1.02) discard;
        vec3 c = mix(vCol, vTint.rgb, vTint.a); int look = int(r + .5);
        if (dot(n, eye) < 0.) n = -n;
        float f = dot(n, eye);
        if (look == 1) { color = vec4(c * vNode.y * (.72 + .5 * f), .92); return; }
        if (look == 3) {
          // Glass: only its edge and a few sparks of it are there; the rest is seen through.
          float edge = pow(1. - f, 1.8); if (hash(floor(gl_FragCoord.xy * .5) + 5.) > .1 + 1.3 * edge) discard;
          color = vec4(c * vNode.y * (.35 + .9 * edge), .9); return;
        }
        float s = shade(.0035);
        vec3 light = sky * uSky * (.8 + .4 * n.y) + warm * uSunny * .62 * max(dot(n, uSun), 0.) * s + lamps(vPos, n);
        if (look == 2) light += (sky * uSky + .3 * warm * uSunny) * (.55 * f * f + .7 * pow(1. - f, 2.));
        color = vec4(c * (light + vNode.z), .72); return;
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
      if (kind == 13) {
        vec2 q = vLocal.xz; float d = length(q);
        base = texture(uVinyl, q * .5 + .5).rgb;
        vec3 around = normalize(vec3(-vPos.z, 0., vPos.x)), h = normalize(uSun + eye), h2 = normalize(vec3(-.75, .5, .35) + eye);
        float fan = pow(1. - pow(abs(dot(around, h)), 2.), 90.) + .5 * pow(1. - pow(abs(dot(around, h2)), 2.), 90.);
        float groove = .55 + .45 * sin(d * 210.);
        base += (d > .22 ? 1. : .12) * warm * fan * .1 * groove * uGroove;
        float s = shade(.002);
        vec3 seen = base * (.5 + .5 * s) * (.42 + .5 * warm);
        seen += lamps(vPos, vec3(0., 1., 0.)) * (base * 1.6 + (d > .22 ? .03 + .05 * groove : .02)) * (.5 + .5 * s);
        surface(q, d, groove, s, seen);
        color = vec4(seen, .5); return;
      }
      // The room: only the lamp and a trace of light reach it.
      float d = max(dot(n, toLamp), 0.);
      float soft = kind == 10 || kind == 20 ? 1. : 0.;
      vec3 light = vec3(.27, .255, .27) * (.6 + .4 * n.y) + lampColor * glow * (.35 + 2.4 * d);
      if (soft > .5) light = vec3(.33, .33, .37) + warm * .5 * max(dot(n, normalize(vec3(.3, .6, .75))), 0.) + lampColor * glow * 1.2 * d;
      if (kind == 10) light *= mix(.55, 1.25, uBloom);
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
  function page(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return [c, c.getContext("2d")];
  }
  const MONO = 'Menlo, "Courier New", monospace';
  function drawVinyl() {
    const { base = "#0c0b0d", line = "#1d1b1f", gap = "#070607", ink: letters = "#55505a", bright = "#7c747c", paper = "#b9ae95" } = vinyl;
    const size = 1536, [c, ink] = page(size, size), m = size / 2;
    ink.fillStyle = base;
    ink.fillRect(0, 0, size, size);
    ink.translate(m, m);
    for (let r = 0.24; r < 0.985; r += 0.0105) {
      ink.strokeStyle = Math.round(r * 95) % 9 ? line : gap;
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
        a += around(word, r * m, a, "18px " + MONO, k % 3 ? letters : bright) + 0.16 + ((k * 37 + a * 91) % 1) * 0.5;
      }
    }
    if (paint) { ink.save(); paint(ink, m); ink.restore(); }
    // The label. Only filled shapes: Safari left out short stroked arcs here.
    ink.save();
    ink.beginPath();
    ink.arc(0, 0, m * 0.215, 0, 7);
    ink.clip();
    ink.fillStyle = paper;
    ink.fillRect(-m, -m, size, size);
    if (label) label(ink, m * 0.215);
    ink.restore();
    ink.fillStyle = "#000";
    ink.beginPath();
    ink.arc(0, 0, 7, 0, 7);
    ink.fill();
    return c;
  }
  const GLYPH = { w: 32, h: 52 };
  function drawGlyphs() {
    const [c, ink] = page(GLYPH.w * 16, GLYPH.h * 6);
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
    for (const name of ["record", "props", "room", "arm"]) {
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
    const places = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, places);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 5, ROWS);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    textures = { places, vinyl: image(drawVinyl()), glyphs: image(drawGlyphs()) };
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
  function common(p, matrix, s, time) {
    p.use();
    gl.uniform1i(p.at("uNodes"), 3);
    gl.uniform1f(p.at("uBloom"), s.bloom);
    gl.uniform1f(p.at("uWind"), s.wind);
    gl.uniformMatrix4fv(p.at("uView"), false, matrix);
    gl.uniformMatrix4fv(p.at("uLight"), false, light);
    gl.uniform1f(p.at("uTime"), time);
  }

  function draw(time) {
    if (!width || gl.isContextLost()) return;
    const t = time % LOOP, s = REST(), angle = turning(t), spin = turned(angle, 0, 0, 0);
    pose(t, s, time);
    kit.settle(sheet, angle);
    aim(0, 0, 0);
    bind(3, textures.places);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 5, ROWS, gl.RGBA, gl.FLOAT, sheet);

    // 1. Depth as seen from the light, for shadows.
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.shadowBuffer);
    gl.viewport(0, 0, SHADOW, SHADOW);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    bind(2, null);
    common(programs.depth, light, s, time);
    gl.uniform1f(programs.depth.at("uFlip"), 0);
    shape(programs.depth, "props", spin);

    // 2. The scene itself. Alpha carries how strongly letters show.
    const p = programs.scene;
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.buffer);
    gl.viewport(0, 0, targets.w, targets.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    common(p, view, s, time);
    gl.uniform3fv(p.at("uEye"), eye);
    gl.uniform3fv(p.at("uSun"), SUN);
    gl.uniform3fv(p.at("uLampAt"), scene.lamp);
    gl.uniform3fv(p.at("uSky"), s.sky);
    for (const [name, value] of [["uCold", s.cold], ["uLamp", s.lamp], ["uSunny", s.sun], ["uGroove", s.groove]]) gl.uniform1f(p.at(name), value);
    gl.uniform1fv(p.at("uMine"), Float32Array.from({ length: MINE }, (_, i) => s.mine[i] || 0));
    const lit = new Float32Array(LAMPS * 8), cs = Math.cos(angle), sn = Math.sin(angle);
    s.lamps.slice(0, LAMPS).forEach(({ at: [x, y, z], color, reach = 0.2, still }, i) =>
      lit.set(still ? [x, y, z, reach, ...color] : [cs * x + sn * z, y, cs * z - sn * x, reach, ...color], i * 8));
    gl.uniform4fv(p.at("uLamps"), lit);
    gl.uniform1i(p.at("uLampCount"), Math.min(LAMPS, s.lamps.length));
    bind(0, textures.vinyl);
    bind(2, targets.shadow);
    gl.uniform1i(p.at("uVinyl"), 0);
    gl.uniform1i(p.at("uShadow"), 2);
    // First everything upside down, then the record over it, letting some of it through.
    gl.uniform1f(p.at("uFlip"), 1);
    shape(p, "props", spin);
    gl.uniform1f(p.at("uFlip"), 0);
    const mirror = s.mirror;
    gl.enable(gl.BLEND);
    gl.blendColor(mirror, mirror, mirror, 0);
    gl.blendFuncSeparate(gl.ONE, gl.CONSTANT_COLOR, gl.ONE, gl.ZERO);
    shape(p, "record", spin);
    gl.disable(gl.BLEND);
    shape(p, "room", STILL);
    shape(p, "props", spin);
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
};
