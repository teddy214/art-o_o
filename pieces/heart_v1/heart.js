// heart_v1: a fixed heart drawn as a thick ribbon of "I love you" words.
// Words never move. Each slice of the ribbon (3-4 words across its width)
// swings around its own vertical axis (CSS rotateY), and the swing starts a
// little later at each step along the curve, so a twist travels around the
// heart. This script only places the words and sets their order (--i);
// the motion itself is a CSS animation.
(function () {
  "use strict";

  var TEXT = "I love you";
  var TILT_DEG = -30;   // rotateZ from the reference style
  var CYCLE_SEC = 20;   // one full swing there and back (2 x 10 s alternate)
  var PERSPECTIVE_EM = 28; // must match perspective(28em) in heart.css

  var heart = document.getElementById("heart");

  // Classic parametric heart. Returns curve units with y pointing up.
  function heartPoint(t) {
    var s = Math.sin(t);
    return {
      x: 16 * s * s * s,
      y: 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
    };
  }

  // Sample the closed curve evenly by arc length (screen orientation: y down).
  function sampleCurve(count) {
    var FINE = 4096;
    var pts = [], lens = [0], len = 0, minY = Infinity, maxY = -Infinity;
    for (var i = 0; i <= FINE; i++) {
      var p = heartPoint((i / FINE) * Math.PI * 2);
      p.y = -p.y;
      if (i > 0) len += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
      lens[i] = len;
      pts.push(p);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    function at(target) {
      var j = 0;
      while (j < FINE && lens[j + 1] < target) j++;
      var a = (target - lens[j]) / ((lens[j + 1] - lens[j]) || 1);
      return { x: pts[j].x + (pts[j + 1].x - pts[j].x) * a, y: pts[j].y + (pts[j + 1].y - pts[j].y) * a };
    }
    var out = [];
    for (var k = 0; k < count; k++) {
      var s = (k / count) * len;
      var p = at(s);
      // Normal from the chord around this point (smooth through the two cusps).
      var a = at((s - len * 0.01 + len) % len), b = at((s + len * 0.01) % len);
      var tx = b.x - a.x, ty = b.y - a.y, tl = Math.hypot(tx, ty) || 1;
      out.push({ x: p.x, y: p.y - (minY + maxY) / 2, nx: -ty / tl, ny: tx / tl });
    }
    out.height = maxY - minY;
    return out;
  }

  // Narrow screens get fewer words so phones stay smooth.
  function getLayout(vw, vh) {
    return Math.min(vw, vh) < 600
      ? { slices: 44, rows: 3 }   // 132 words
      : { slices: 66, rows: 4 };  // 264 words
  }

  // Half-width/half-height of a word's projected corners for rotateY 0..180deg
  // under perspective(p), after the fixed tilt. Mirrors the CSS transforms.
  function swingExtent(w, h, p) {
    var tilt = TILT_DEG * Math.PI / 180, ct = Math.cos(tilt), st = Math.sin(tilt);
    var mx = 0, my = 0;
    for (var deg = 0; deg <= 180; deg += 5) {
      var th = deg * Math.PI / 180;
      for (var cx = -1; cx <= 1; cx += 2) {
        for (var cy = -1; cy <= 1; cy += 2) {
          var x = cx * w / 2, y = cy * h / 2;
          var k = p / (p + x * Math.sin(th));   // depth after rotateY, then perspective
          var px = x * Math.cos(th) * k, py = y * k;
          mx = Math.max(mx, Math.abs(px * ct - py * st));
          my = Math.max(my, Math.abs(px * st + py * ct));
        }
      }
    }
    return { x: mx, y: my };
  }

  function measureWord(fontPx) {
    var probe = document.createElement("span");
    probe.className = "love-word";
    probe.style.fontSize = fontPx + "px";
    probe.style.visibility = "hidden";
    probe.style.position = "absolute"; // shrink-to-fit: #heart itself is zero-width
    probe.style.animation = "none";
    probe.textContent = TEXT;
    heart.appendChild(probe);
    var size = { w: probe.offsetWidth, h: probe.offsetHeight };
    heart.removeChild(probe);
    return size;
  }

  function build() {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var layout = getLayout(vw, vh);

    // Font follows the short side of the screen, capped at the reference 1.4rem.
    var fontPx = Math.max(10, Math.min(22, Math.min(vw, vh) / 34));
    var word = measureWord(fontPx);
    var rowGap = word.h * 0.8;
    var ribbonHalf = rowGap * (layout.rows - 1) / 2;

    // Largest screen footprint of one tilted word over its whole swing
    // (perspective makes the near edge grow), plus half the ribbon width.
    var ext = swingExtent(word.w, word.h, PERSPECTIVE_EM * fontPx);
    var marginX = ext.x + ribbonHalf;
    var marginY = ext.y + ribbonHalf;

    var curve = sampleCurve(layout.slices);
    var topBar = 48;
    var unit = Math.max(4, Math.min(
      (vw * 0.96 - 2 * marginX) / 32,
      (vh * 0.96 - topBar - 2 * marginY) / curve.height
    ));
    var offsetY = topBar / 2;

    // Phase step so the twist wraps seamlessly once around the heart.
    heart.style.setProperty("--step", (-CYCLE_SEC / layout.slices).toFixed(4) + "s");

    var frag = document.createDocumentFragment();
    for (var i = 0; i < curve.length; i++) {
      var c = curve[i];
      for (var r = 0; r < layout.rows; r++) {
        var off = (r - (layout.rows - 1) / 2) * rowGap;   // across the ribbon (curve normal)
        var x = c.x * unit + c.nx * off;
        var y = c.y * unit + c.ny * off + offsetY;

        // Outer: fixed spot and tilt. Inner: the swinging word.
        var slot = document.createElement("span");
        slot.className = "love-slot";
        slot.style.transform =
          "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) rotate(" + TILT_DEG + "deg) translate(-50%,-50%)";

        var w = document.createElement("span");
        w.className = "love-word";
        w.textContent = TEXT;
        w.style.fontSize = fontPx + "px";
        w.style.setProperty("--i", i);

        slot.appendChild(w);
        frag.appendChild(slot);
      }
    }

    heart.textContent = "";
    heart.appendChild(frag);
    heart.setAttribute("data-word-count", String(curve.length * layout.rows));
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
  window.addEventListener("resize", onResize);
  window.addEventListener("orientationchange", onResize);
})();
