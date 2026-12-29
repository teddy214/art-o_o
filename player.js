// The play bar shared by every piece: pause, and jump to any moment, like a video.
(function () {
  "use strict";

  const REST = 3000;      // milliseconds without a touch before the bar fades away
  const KEEP = 30;        // seconds that a live piece can be wound back
  const clamp = x => Math.max(0, Math.min(1, x));
  const clock = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");

  // read() gives { at, length } in seconds; seek(at) moves the piece there.
  function build(read, seek) {
    const bar = document.createElement("div");
    bar.className = "player";
    bar.innerHTML = '<button type="button" aria-label="Pause"></button>' +
      '<div role="slider" tabindex="0" aria-label="Time" aria-valuemin="0"><div><div></div></div></div><span></span>';
    const [button, slider, label] = bar.children, line = slider.firstChild, done = line.firstChild;
    let paused = false, holding = false, wanted = null, seen = 0;

    const wake = () => { seen = performance.now(); bar.classList.remove("away"); };
    function point(event) {
      const box = line.getBoundingClientRect();
      wanted = clamp((event.clientX - box.left) / box.width) * read().length;
    }
    button.addEventListener("click", () => {
      paused = !paused;
      bar.classList.toggle("paused", paused);
      button.setAttribute("aria-label", paused ? "Play" : "Pause");
    });
    slider.addEventListener("pointerdown", event => {
      if (event.button) return;
      slider.setPointerCapture(event.pointerId);
      holding = true;
      point(event);
    });
    slider.addEventListener("pointermove", event => { if (holding) point(event); });
    for (const end of ["pointerup", "pointercancel", "lostpointercapture"]) slider.addEventListener(end, () => { holding = false; });
    slider.addEventListener("keydown", event => {
      const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const { at, length } = read();
      wanted = Math.max(0, Math.min(length, at + step));
    });
    for (const sign of ["pointerdown", "pointermove", "keydown"]) window.addEventListener(sign, wake, { passive: true });

    function show(now) {
      if (wanted !== null) { seek(wanted); wanted = null; }
      if (holding) seen = now;
      if (now - seen > REST) bar.classList.add("away");
      else {
        const { at, length } = read();
        const text = clock(at) + " / " + clock(length);
        done.style.width = (length ? clamp(at / length) * 100 : 100) + "%";
        if (label.textContent !== text) {
          label.textContent = text;
          slider.setAttribute("aria-valuemax", Math.round(length));
          slider.setAttribute("aria-valuenow", Math.floor(at));
          slider.setAttribute("aria-valuetext", text);
        }
      }
      requestAnimationFrame(show);
    }
    document.body.append(bar);
    wake();
    requestAnimationFrame(show);
    return { get paused() { return paused || holding; } };
  }

  // For pieces that follow a clock. now() is the piece's own time in seconds, which may
  // run on past length; go(time) sets it. Jumps stay within the round being played.
  window.addPlayer = function (length, now, go) {
    return build(() => ({ at: now() % length, length }),
      at => go(Math.floor(now() / length) * length + Math.min(at, length - 0.01)));
  };

  // For pieces that answer to a finger, a voice or the real time. There is no script to
  // jump around in, so the last moments are remembered and can be watched again.
  // save() gives the picture as a list of numbers and load(list) brings it back.
  window.addReplay = function (save, load) {
    let frames = [], live = 0, at = null;       // at: the moment being replayed, if any
    const first = () => frames.length ? frames[0].at : live;
    function present() {
      if (at === null) return;
      load(frames[frames.length - 1].data);
      at = null;
    }
    const player = build(() => ({ at: (at === null ? live : at) - first(), length: live - first() }), wanted => {
      if (!frames.length) return;
      if (at === null) frames.push({ at: live, data: Float32Array.from(save()) });
      at = first() + wanted;
      if (at >= live) present(); else show();
    });
    function show() {
      let i = frames.length - 1;
      while (i > 0 && frames[i].at > at) i--;
      load(frames[i].data);
    }
    return {
      present,
      // Forgets everything, for when old pictures no longer fit the screen.
      forget() { present(); frames = []; },
      // Call once per frame. True means: carry on living; otherwise only draw.
      step(dt) {
        if (player.paused) return false;
        if (at !== null) {
          at += dt;
          if (at < live) { show(); return false; }
          present();
        }
        const latest = frames[frames.length - 1];
        if (!latest || live - latest.at >= 0.03) frames.push({ at: live, data: Float32Array.from(save()) });
        while (live - frames[0].at > KEEP) frames.shift();
        live += dt;
        return true;
      }
    };
  };
})();
