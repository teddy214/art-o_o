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
  const points = [];
  for (let i = 0; i <= 64; i++) {
    const t = tau * i / 64;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t);
    points.push([x, -0.93 * (y + 1.3)]);
  }

  // Trace each successive contour from the cleft, turning its tip to the right.
  const rings = Array.from({length: count}, (_, i) => {
    const depth = i / (count - 1);
    const angle = -depth * twist * 1.44;
    const radius = 2.25 + 7.25 * depth;
    const c = Math.cos(angle) * radius;
    const s = Math.sin(angle) * radius;
    const path = new Path2D();
    let length = 0;
    let lastX, lastY;
    for (const [x, y] of points) {
      const px = c*x - s*y, py = s*x + c*y;
      if (lastX === undefined) path.moveTo(px,py);
      else {
        path.lineTo(px,py);
        length += Math.hypot(px-lastX,py-lastY);
      }
      lastX = px;
      lastY = py;
    }
    return {path, length, depth};
  });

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
    // The clip begins partway through the drawing. Ease back after the last ring.
    const phase = time % 20;
    const visible = phase < 12 ? 9 + phase*0.75 : 13.5 + 4.5*Math.cos((phase-12)*Math.PI/8);
    for (let i=0; i<count && i<visible; i++) {
      const {path,length,depth} = rings[i];
      const progress = Math.min(1,visible-i);
      const pulse = Math.sin(time*beatSpeed - depth*2.6);
      const size = 1 + 0.012*pulse;
      ctx.save();
      ctx.scale(size,size);
      if (progress < 1) ctx.setLineDash([length*progress,length+1]);
      const light = 0.14 + 0.82*depth**2.3 + 0.035*pulse;
      ctx.strokeStyle = "#ff271c";
      ctx.globalAlpha = light*0.105;
      ctx.lineWidth = 4.2;
      ctx.stroke(path);
      ctx.globalAlpha = light;
      ctx.lineWidth = 1.18 + 0.52*depth;
      ctx.stroke(path);
      ctx.restore();
    }
    ctx.restore();
  }

  let elapsed = 0, previous;
  function frame(now) {
    if (previous !== undefined) elapsed += Math.min(now-previous,100)/1000;
    previous = now;
    draw(elapsed);
    requestAnimationFrame(frame);
  }
  fit();
  new ResizeObserver(fit).observe(stage);
  requestAnimationFrame(frame);
})();
