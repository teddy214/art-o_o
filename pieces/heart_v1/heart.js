// heart_v1: a heart-shaped wall of glowing "I love you" words in 3D.
// The heart outline is stretched in depth into a wide band, and every word is a
// rung lying across that band, so "I", "love" and "you" form parallel strands.
// The band is seen from the side: where the outline runs along the view it
// shrinks to a thin streak of light, elsewhere the words read clearly.
// This script only places the words; all motion is CSS animation (heart.css).
(function () {
  "use strict";

  var TEXT = "I love you";
  var VIEW_X = -27;      // deg, camera slightly above
  var VIEW_Y = -42;      // deg, camera to the side
  var SWAY = 6;          // deg, slow swing of the whole scene
  var ROCK = 18;         // deg, rocking of each word around its long axis
  var CYCLE_SEC = 20;    // one full swing there and back (2 x 10 s alternate)
  var WORD_STRETCH = 1.25;// widens words to offset the side view's foreshortening
  var FONT_UNITS = 1.4;  // font size in heart-curve units (the heart is 32 wide)
  var PERSPECTIVE_UNITS = 260;
  var MAX_TURN = 60;     // deg a word may face away; with ROCK and SWAY it stays under 90
  var EDGE_PACKING = 1.1; // extra word density in the thin streaks

  var RAD = Math.PI / 180;
  var heart = document.getElementById("heart");

  // Parametric heart in curve units, y down: sharp cleft on top, rounded tip.
  function heartPoint(t) {
    var s = Math.sin(t), c = Math.cos(t);
    var round = 0.7 * (1 - c) / 2; // 0 at the cleft, strongest at the tip
    return {
      x: 16 * (s * s * s + round * (s - s * s * s)),
      y: -1.04 * (13 * c - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))
    };
  }

  // Narrow screens get fewer words so phones stay smooth.
  function getRungCount(vw, vh) {
    return Math.min(vw, vh) < 600 ? 76 : 100;
  }

  // The wall's cross-section, evenly spaced by arc length. The outline is
  // pre-sheared so that it looks like an upright heart from the side view.
  function sampleWall(count) {
    var a = VIEW_X * RAD, b = VIEW_Y * RAD;
    function wallPoint(u) {
      var p = heartPoint(u * Math.PI * 2);
      var x = p.x / Math.cos(b);
      return { x: x, y: (p.y - x * Math.sin(a) * Math.sin(b)) / Math.cos(a) };
    }
    var toViewer = Math.atan2(Math.sin(a), -Math.sin(b) * Math.cos(a));
    // How far a piece of wall faces away from the viewer, folded to -90..90 so
    // that no word is ever seen from behind (mirrored or upside down).
    function turnBetween(p0, p1) {
      return Math.atan(Math.tan(Math.atan2(p0.x - p1.x, p1.y - p0.y) - toViewer));
    }
    // Even spacing as seen on screen (heartPoint, not the sheared wall), packed
    // gradually closer where the wall is edge-on so the streaks glow.
    var FINE = 4096, us = [0], lens = [0], len = 0, prev = heartPoint(0);
    for (var i = 1; i <= FINE; i++) {
      var q = heartPoint((i / FINE) * Math.PI * 2);
      var edge = Math.pow(Math.sin(turnBetween(wallPoint((i - 1) / FINE), wallPoint(i / FINE))), 6);
      len += Math.hypot(q.x - prev.x, q.y - prev.y) * (1 + EDGE_PACKING * edge);
      us.push(i / FINE);
      lens.push(len);
      prev = q;
    }
    function uAt(s) {
      s = ((s % len) + len) % len;
      var j = 0;
      while (j < FINE - 1 && lens[j + 1] < s) j++;
      return us[j] + (us[j + 1] - us[j]) * (s - lens[j]) / ((lens[j + 1] - lens[j]) || 1);
    }
    var out = [];
    for (var k = 0; k < count; k++) {
      var s = ((k + 0.5) / count) * len;
      var p = wallPoint(uAt(s));
      // Direction from a chord, so neighbors turn smoothly.
      var p0 = wallPoint(uAt(s - len * 0.012)), p1 = wallPoint(uAt(s + len * 0.012));
      var turn = turnBetween(p0, p1);
      // Ease it to MAX_TURN: words in the thin streaks keep a little height and glow.
      var facing = toViewer + turn * MAX_TURN / 90;
      out.push({ x: p.x, y: p.y, nx: Math.cos(facing), ny: Math.sin(facing) });
    }
    return out;
  }

  function measureWord(fontPx) {
    var probe = document.createElement("span");
    probe.className = "love-word";
    probe.style.fontSize = fontPx + "px";
    probe.style.visibility = "hidden";
    probe.style.animation = "none";
    probe.textContent = TEXT;
    heart.appendChild(probe);
    var width = probe.offsetWidth;
    heart.removeChild(probe);
    return width;
  }

  // Screen bounds of the wall over the whole sway. Mirrors the CSS transforms.
  function projectedBounds(wall, unit, depth) {
    var box = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    var persp = PERSPECTIVE_UNITS * unit;
    var ca = Math.cos(VIEW_X * RAD), sa = Math.sin(VIEW_X * RAD);
    for (var n = -1; n <= 1; n += 0.5) {
      var b = (VIEW_Y + SWAY * n) * RAD, cb = Math.cos(b), sb = Math.sin(b);
      wall.forEach(function (p) {
        for (var side = -1; side <= 1; side += 2) {
          var x = p.x * unit, y = p.y * unit, z = side * depth / 2;
          var x1 = x * cb + z * sb, z1 = -x * sb + z * cb;
          var y2 = y * ca - z1 * sa, z2 = y * sa + z1 * ca;
          var k = persp / (persp - z2);
          box.x0 = Math.min(box.x0, x1 * k);
          box.x1 = Math.max(box.x1, x1 * k);
          box.y0 = Math.min(box.y0, y2 * k);
          box.y1 = Math.max(box.y1, y2 * k);
        }
      });
    }
    return box;
  }

  function build() {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var wall = sampleWall(getRungCount(vw, vh));
    var topBar = 36; // room for the back link

    // Word width does not scale exactly with the font (fixed letter-spacing),
    // so settle the scale in a few rounds.
    var unit = Math.min(vw, vh) / 40, fontPx, box;
    for (var round = 0; round < 5; round++) {
      fontPx = unit * FONT_UNITS;
      box = projectedBounds(wall, unit, measureWord(fontPx) * WORD_STRETCH);
      var pad = 2 * (fontPx * 0.6 + 10); // letter height and glow at the edges
      unit *= Math.min(
        (vw * 0.94 - pad) / (box.x1 - box.x0),
        (vh * 0.96 - topBar - pad) / (box.y1 - box.y0)
      );
    }
    fontPx = unit * FONT_UNITS;
    box = projectedBounds(wall, unit, measureWord(fontPx) * WORD_STRETCH);

    // Center what is actually seen, and keep the vanishing point with it.
    heart.style.transform = "translate(" + (-(box.x0 + box.x1) / 2).toFixed(1) + "px," +
      (topBar / 2 - (box.y0 + box.y1) / 2).toFixed(1) + "px)";
    heart.style.perspective = heart.style.webkitPerspective = (PERSPECTIVE_UNITS * unit).toFixed(0) + "px";

    var scene = document.createElement("div");
    scene.className = "scene";
    scene.style.setProperty("--view-x", VIEW_X + "deg");
    scene.style.setProperty("--view-y", VIEW_Y + "deg");
    scene.style.setProperty("--sway", SWAY + "deg");
    scene.style.setProperty("--rock", ROCK + "deg");
    // Phase step so the wave wraps seamlessly once around the heart.
    scene.style.setProperty("--step", (-CYCLE_SEC / wall.length).toFixed(4) + "s");

    wall.forEach(function (p, i) {
      var slot = document.createElement("span");
      slot.className = "love-slot";
      // Text runs into the depth (-z), letters stand along the outline.
      var m = [
        0, 0, -WORD_STRETCH, 0,
        -p.ny, p.nx, 0, 0,
        p.nx, p.ny, 0, 0,
        p.x * unit, p.y * unit, 0, 1
      ];
      slot.style.transform = "matrix3d(" + m.map(function (v) { return +v.toFixed(4); }).join(",") + ")";

      var w = document.createElement("span");
      w.className = "love-word";
      w.textContent = TEXT;
      w.style.fontSize = fontPx.toFixed(2) + "px";
      w.style.setProperty("--i", i);
      slot.appendChild(w);
      scene.appendChild(slot);
    });

    heart.textContent = "";
    heart.appendChild(scene);
    heart.setAttribute("data-word-count", String(wall.length));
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
