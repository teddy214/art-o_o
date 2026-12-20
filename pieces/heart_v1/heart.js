// heart_v1: a fixed heart outline drawn by "I love you" words that keep
// flowing along it like train cars. Each frame only the words' transforms
// change, so the browser never has to recompute layout.
(function () {
  "use strict";

  var TEXT = "I love you";
  var MAX_STEP_SEC = 0.1; // clamp frame gaps (e.g. returning from a background tab)

  var heart = document.getElementById("heart");

  // Classic parametric heart. Returns curve units with y pointing up.
  function heartPoint(t) {
    var s = Math.sin(t);
    return {
      x: 16 * s * s * s,
      y: 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
    };
  }

  // Resample the closed curve into TABLE_N points spaced evenly by arc length,
  // so a word moving at a constant fraction per second moves at constant speed
  // and the last point connects seamlessly to the first.
  var TABLE_N = 1024;
  var tableX = new Float32Array(TABLE_N);
  var tableY = new Float32Array(TABLE_N);
  var CURVE_LEN = 0;
  var CURVE_W = 32;
  var CURVE_H = 0;
  var CURVE_MID_Y = 0;
  (function buildTable() {
    var FINE = 4096;
    var xs = [], ys = [], lens = [];
    var len = 0, minY = Infinity, maxY = -Infinity;
    for (var i = 0; i <= FINE; i++) {
      var p = heartPoint((i / FINE) * Math.PI * 2);
      if (i > 0) len += Math.hypot(p.x - xs[i - 1], p.y - ys[i - 1]);
      xs.push(p.x); ys.push(p.y); lens.push(len);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    CURVE_LEN = len;
    CURVE_H = maxY - minY;
    CURVE_MID_Y = (maxY + minY) / 2;
    var j = 0;
    for (var k = 0; k < TABLE_N; k++) {
      var target = (k / TABLE_N) * len;
      while (lens[j + 1] < target) j++;
      var span = lens[j + 1] - lens[j] || 1;
      var a = (target - lens[j]) / span;
      tableX[k] = xs[j] + (xs[j + 1] - xs[j]) * a;
      tableY[k] = ys[j] + (ys[j + 1] - ys[j]) * a;
    }
  })();

  // Point at arc fraction f (any real number; wraps around). Writes into out.
  function sample(f, out) {
    var pos = (f - Math.floor(f)) * TABLE_N;
    var i = Math.floor(pos);
    var a = pos - i;
    var i0 = i % TABLE_N;
    var i1 = (i + 1) % TABLE_N;
    out.x = tableX[i0] + (tableX[i1] - tableX[i0]) * a;
    out.y = tableY[i0] + (tableY[i1] - tableY[i0]) * a;
  }

  // Layout settings. Narrow screens get fewer words so phones stay smooth.
  // Layers go back to front: smaller, dimmer and slower at the back.
  var LAYERS = [
    { scale: 0.88, alpha: 0.6,  period: 23 },
    { scale: 0.92, alpha: 0.75, period: 21.5 },
    { scale: 0.96, alpha: 0.88, period: 20 },
    { scale: 1.0,  alpha: 1.0,  period: 18.5 }
  ];
  function getRings(vw, vh) {
    return Math.min(vw, vh) < 600
      ? [{ scale: 1, count: 22 }, { scale: 0.62, count: 13 }]                               // 4 x 35 = 140
      : [{ scale: 1, count: 34 }, { scale: 0.72, count: 24 }, { scale: 0.44, count: 14 }];  // 4 x 72 = 288
  }

  function measureWord(fontPx) {
    var probe = document.createElement("span");
    probe.className = "love-word";
    probe.style.fontSize = fontPx + "px";
    probe.style.visibility = "hidden";
    probe.textContent = TEXT;
    heart.appendChild(probe);
    var size = { w: probe.offsetWidth, h: probe.offsetHeight };
    heart.removeChild(probe);
    return size;
  }

  var words = [];   // { el, scale, base, period, half }
  var unit = 1;     // px per curve unit
  var offsetY = 0;  // px, shifts the heart below the back link

  function build() {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var rings = getRings(vw, vh);

    // Font follows the short side of the screen, capped at the reference 1.4rem.
    var fontPx = Math.max(10, Math.min(22, Math.min(vw, vh) / 34));
    var word = measureWord(fontPx);

    // Words turn with the curve, so reserve room for a word sticking out in
    // any direction, then fit the curve into what is left.
    var margin = word.w * 0.45;
    var topBar = 48;
    unit = Math.min(
      (vw * 0.96 - 2 * margin) / CURVE_W,
      (vh * 0.96 - topBar - 2 * margin) / CURVE_H
    );
    unit = Math.max(unit, 4);
    offsetY = topBar / 2;

    var frag = document.createDocumentFragment();
    words = [];
    for (var l = 0; l < LAYERS.length; l++) {
      var layer = LAYERS[l];
      for (var r = 0; r < rings.length; r++) {
        var ring = rings[r];
        var scale = ring.scale * layer.scale;
        // The word's tilt follows the chord across a span a bit longer than the
        // word itself (as an arc fraction), so it turns smoothly through the
        // two cusps (top dip and bottom tip) instead of snapping.
        var half = (word.w * 0.75) / (CURVE_LEN * scale * unit);
        var stagger = (l * 0.37 + r * 0.21) / ring.count; // keep layers from lining up

        for (var i = 0; i < ring.count; i++) {
          var el = document.createElement("span");
          el.className = "love-word";
          el.textContent = TEXT;
          el.style.fontSize = fontPx + "px";
          el.style.opacity = (layer.alpha * (0.8 + 0.2 * ((i * 7 + l * 3) % 5) / 4)).toFixed(2);
          frag.appendChild(el);
          words.push({ el: el, scale: scale, base: i / ring.count + stagger, period: layer.period, half: half });
        }
      }
    }

    heart.textContent = "";
    heart.appendChild(frag);
    heart.setAttribute("data-word-count", String(words.length));
    render();
  }

  var elapsed = 0; // seconds of motion; kept across rebuilds so resizing doesn't jump
  var p = { x: 0, y: 0 }, a = { x: 0, y: 0 }, b = { x: 0, y: 0 };

  function render() {
    for (var n = 0; n < words.length; n++) {
      var w = words[n];
      var f = w.base + elapsed / w.period;
      sample(f, p);
      sample(f - w.half, a);
      sample(f + w.half, b);
      var k = w.scale * unit;
      var x = p.x * k;
      var y = -(p.y - CURVE_MID_Y) * k + offsetY;
      // Screen y points down, so flip the curve's y for the direction.
      var angle = Math.atan2(-(b.y - a.y), b.x - a.x);
      w.el.style.transform =
        "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0) rotate(" +
        angle.toFixed(4) + "rad) translate(-50%,-50%)";
    }
  }

  var lastTime = null;
  function frame(now) {
    if (lastTime !== null) {
      elapsed += Math.min((now - lastTime) / 1000, MAX_STEP_SEC);
    }
    lastTime = now;
    render();
    requestAnimationFrame(frame);
  }

  // Rebuild on any viewport size change (window resize, phone rotation).
  var resizeTimer = null;
  var lastW = window.innerWidth;
  var lastH = window.innerHeight;
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      var vw = window.innerWidth;
      var vh = window.innerHeight;
      // iOS Safari fires resize when its toolbar shows/hides; ignore those small height changes.
      if (vw === lastW && Math.abs(vh - lastH) < 80) return;
      lastW = vw;
      lastH = vh;
      build();
    }, 150);
  }

  build();
  requestAnimationFrame(frame);
  window.addEventListener("resize", onResize);
  window.addEventListener("orientationchange", onResize);
})();
