// "I love you" heart: words placed along nested heart curves on several
// depth layers inside a CSS 3D container that turns around the vertical axis.
(function () {
  "use strict";

  var TEXT = "I love you";
  var TILT_DEG = -30; // rotateZ from the reference style

  var stage = document.getElementById("stage");
  var heart = document.getElementById("heart");

  // Classic parametric heart. Returns curve units with y pointing up.
  function heartPoint(t) {
    var s = Math.sin(t);
    return {
      x: 16 * s * s * s,
      y: 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
    };
  }

  // Sample the curve once and build a cumulative arc-length table so words
  // can be spaced evenly along it.
  var SAMPLES = 720;
  var curve = [];
  var totalLength = 0;
  var minY = Infinity;
  var maxY = -Infinity;
  (function buildCurve() {
    var prev = null;
    for (var i = 0; i <= SAMPLES; i++) {
      var p = heartPoint((i / SAMPLES) * Math.PI * 2);
      if (prev) totalLength += Math.hypot(p.x - prev.x, p.y - prev.y);
      p.len = totalLength;
      curve.push(p);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
      prev = p;
    }
  })();
  var CURVE_W = 32;
  var CURVE_H = maxY - minY;
  var CURVE_MID_Y = (maxY + minY) / 2;

  // Point at a fraction (0..1) of the total arc length.
  function pointAt(fraction) {
    var target = (((fraction % 1) + 1) % 1) * totalLength;
    var lo = 0;
    var hi = curve.length - 1;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (curve[mid].len < target) lo = mid + 1; else hi = mid;
    }
    var b = curve[lo];
    var a = curve[Math.max(0, lo - 1)];
    var span = b.len - a.len || 1;
    var k = (target - a.len) / span;
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  }

  // Layout settings. Narrow screens get fewer words so phones stay smooth.
  function getConfig(vw, vh) {
    var narrow = Math.min(vw, vh) < 600;
    return narrow
      ? { layers: 4, rings: [{ scale: 1, count: 22 }, { scale: 0.62, count: 13 }] }
      : { layers: 4, rings: [{ scale: 1, count: 34 }, { scale: 0.72, count: 24 }, { scale: 0.44, count: 14 }] };
  }

  function measureWord(fontPx) {
    var probe = document.createElement("span");
    probe.className = "love-word";
    probe.style.fontSize = fontPx + "px";
    probe.style.visibility = "hidden";
    probe.style.transform = "none";
    probe.textContent = TEXT;
    heart.appendChild(probe);
    var size = { w: probe.offsetWidth, h: probe.offsetHeight };
    heart.removeChild(probe);
    return size;
  }

  function build() {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var cfg = getConfig(vw, vh);

    // Font follows the short side of the screen, capped at the reference 1.4rem.
    var fontPx = Math.max(10, Math.min(22, Math.min(vw, vh) / 34));
    var word = measureWord(fontPx);

    // Screen footprint of one tilted word, used as a margin around the curve.
    var rad = Math.abs(TILT_DEG) * Math.PI / 180;
    var wordExtX = word.w * Math.cos(rad) + word.h * Math.sin(rad);
    var wordExtY = word.w * Math.sin(rad) + word.h * Math.cos(rad);

    // Pick the curve unit (px per curve unit) so the heart plus word margins
    // fits the viewport, leaving room for the nearest layer's perspective growth.
    var topBar = 48;
    var growth = 1.12;
    var unit = Math.min(
      (vw * 0.94 - wordExtX) / (CURVE_W * growth),
      (vh * 0.94 - topBar - wordExtY) / (CURVE_H * growth)
    );
    unit = Math.max(unit, 4);

    var heartW = CURVE_W * unit;
    var depthGap = heartW * 0.07;
    stage.style.perspective = Math.round(heartW * 3.2) + "px";

    // Shift down a little so the back link never overlaps the top lobes.
    var offsetY = topBar / 2;

    var frag = document.createDocumentFragment();
    var layers = cfg.layers;
    for (var l = 0; l < layers; l++) {
      var depthPos = l - (layers - 1) / 2;           // e.g. -1.5 .. 1.5
      var z = depthPos * depthGap;
      var edge = Math.abs(depthPos) / ((layers - 1) / 2); // 0 middle .. 1 outer
      var layerScale = 1 - 0.1 * edge * edge;        // outer layers slightly smaller: puffy look
      var layerAlpha = 1 - 0.25 * edge;

      for (var r = 0; r < cfg.rings.length; r++) {
        var ring = cfg.rings[r];
        // Inner rings are thinner in depth, like a rounded solid.
        var ringZ = z * (0.55 + 0.45 * ring.scale);
        var phase = (l * 0.5 + r * 0.33) / ring.count; // stagger so layers don't line up

        for (var i = 0; i < ring.count; i++) {
          var p = pointAt(i / ring.count + phase);
          var s = ring.scale * layerScale;
          var x = p.x * s * unit;
          var y = -(p.y * s - CURVE_MID_Y * s) * unit + offsetY;

          var el = document.createElement("span");
          el.className = "love-word";
          el.textContent = TEXT;
          el.style.fontSize = fontPx + "px";
          el.style.opacity = (layerAlpha * (0.8 + 0.2 * ((i * 7 + l * 3) % 5) / 4)).toFixed(2);
          el.style.transform =
            "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px," + ringZ.toFixed(1) + "px)" +
            " rotateZ(" + TILT_DEG + "deg) translate(-50%,-50%)";
          frag.appendChild(el);
        }
      }
    }

    heart.textContent = "";
    heart.appendChild(frag);
    heart.setAttribute("data-word-count", String(heart.childElementCount));
  }

  var resizeTimer = null;
  var lastW = 0;
  var lastH = 0;
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      // iOS Safari fires resize when the toolbar shows/hides; skip tiny height changes.
      var w = window.innerWidth;
      var h = window.innerHeight;
      if (w === lastW && Math.abs(h - lastH) < 80) return;
      lastW = w;
      lastH = h;
      build();
    }, 200);
  }

  lastW = window.innerWidth;
  lastH = window.innerHeight;
  build();
  window.addEventListener("resize", onResize);
  window.addEventListener("orientationchange", onResize);
})();
