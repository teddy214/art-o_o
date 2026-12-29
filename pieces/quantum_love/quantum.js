(function () {
  "use strict";

  const stage = document.querySelector("main");
  const canvas = document.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const count = 18;
  const twist = 1.2;
  const beatSpeed = 3;
  const tau = Math.PI * 2;

  // Keep the short straight chords of the original turtle drawing.
  const path = new Path2D();
  for (let i = 0; i <= 64; i++) {
    const t = tau * i / 64;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t);
    const py = -0.93 * (y + 1.3);
    if (i === 0) path.moveTo(x,py);
    else path.lineTo(x,py);
  }
  path.closePath();

  function smooth(value) {
    const x = Math.min(1, Math.max(0, value));
    return x*x*(3 - 2*x);
  }

  function fit() {
    const size = Math.floor(Math.min(stage.clientWidth*0.96, stage.clientHeight, 840));
    canvas.style.width = canvas.style.height = size + "px";
    canvas.width = canvas.height = Math.round(size * Math.min(devicePixelRatio, 3));
  }

  function draw(time) {
    const side = canvas.width;
    ctx.clearRect(0,0,side,side);
    ctx.save();
    ctx.translate(side/2,side/2);
    const scale = side/380;
    ctx.scale(scale,scale);
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.globalCompositeOperation = "lighter";
    // Each new heart takes the place of an invisible outer contour.
    // Only the spacing wraps; the pulse and outward motion never restart.
    const offset = (time * 1.25) % 1;
    for (let i=0; i<count; i++) {
      const depth = (i + offset) / count;
      const pulse = Math.sin(time*beatSpeed - depth*2.6);
      const size = (0.85 + 9.45*depth) * (1 + 0.012*pulse);
      const opacity = smooth(depth/0.1) * smooth((1-depth)/0.19);
      const light = opacity * (0.2 + 0.76*depth**1.7 + 0.035*pulse);
      ctx.save();
      ctx.rotate(-depth * twist * 1.6);
      ctx.scale(size,size);
      ctx.strokeStyle = "#ff271c";
      ctx.globalAlpha = light*0.105;
      ctx.lineWidth = 4.2/size;
      ctx.stroke(path);
      ctx.globalAlpha = light;
      ctx.lineWidth = (1.18 + 0.52*depth)/size;
      ctx.stroke(path);
      ctx.restore();
    }
    ctx.restore();
  }

  let elapsed = 0, previous;
  const player = window.addPlayer(60, () => elapsed, t => { elapsed = t; });
  function frame(now) {
    if (previous !== undefined && !player.paused) elapsed += Math.min(now-previous,100)/1000;
    previous = now;
    draw(elapsed);
    requestAnimationFrame(frame);
  }
  fit();
  new ResizeObserver(fit).observe(stage);
  requestAnimationFrame(frame);
})();
