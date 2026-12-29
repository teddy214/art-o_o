// voice_v1: a round cloud of glowing vowels that listens to the microphone.
// The louder the sound, the farther the letters jump and spread.
// Only the loudness is measured; sound is never recorded, played or sent.
(function () {
  "use strict";

  const canvas = document.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const start = document.querySelector(".start");
  const button = start.querySelector("button");
  const message = start.querySelector("p");
  const tau = Math.PI * 2;
  const clamp = x => Math.max(0, Math.min(1, x));
  let seed = 5309;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }

  // ---- Microphone -------------------------------------------------------

  const QUIET = -100;     // decibels reported for complete silence
  const RANGE = 26;       // least distance between the room's hush and "loud"
  const GATE = 5;         // sounds this close to the hush are ignored
  let audio = null, stream = null, analyser = null, samples = null;
  let floor = -50, peak = -24, fresh = true;
  let attempt = 0;        // a newer attempt or a stop makes older ones give up

  function stop(text) {
    attempt++;
    if (stream) stream.getTracks().forEach(track => { track.onended = null; track.stop(); });
    if (audio) { audio.onstatechange = null; audio.close().catch(() => {}); }
    audio = stream = analyser = null;
    button.disabled = false;
    message.textContent = text || "";
    start.classList.remove("hidden");
  }

  function explain(error) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError") {
      return "마이크를 쓸 수 없어요. 브라우저 설정에서 마이크를 허용한 뒤 다시 탭해 주세요.";
    }
    if (error.name === "NotFoundError") return "마이크를 찾지 못했어요. 연결을 확인한 뒤 다시 탭해 주세요.";
    return "마이크를 시작하지 못했어요. 다시 탭해 주세요.";
  }

  async function listen() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      message.textContent = "이 주소에서는 마이크를 쓸 수 없어요. https 주소로 열어 주세요.";
      return;
    }
    const mine = ++attempt;
    button.disabled = true;
    message.textContent = "";
    try {
      // iPhone Safari only lets sound processing begin inside the tap itself,
      // so this comes before waiting for the permission question.
      audio = new (window.AudioContext || window.webkitAudioContext)();
      audio.resume().catch(() => {});
      // Automatic volume would flatten the very loudness we want to see.
      const input = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      if (mine !== attempt) { input.getTracks().forEach(track => track.stop()); return; }
      stream = input;
      stream.getTracks().forEach(track => { track.onended = () => stop("마이크가 꺼졌어요. 다시 탭해 주세요."); });
      analyser = audio.createAnalyser();
      analyser.fftSize = 1024;
      samples = new Float32Array(analyser.fftSize);
      // A silent path to the output keeps every browser pulling the sound through.
      const mute = audio.createGain();
      mute.gain.value = 0;
      audio.createMediaStreamSource(stream).connect(analyser);
      analyser.connect(mute);
      mute.connect(audio.destination);
      floor = -50;
      peak = -24;
      fresh = true;
      audio.onstatechange = recover;
      start.classList.add("hidden");
      recover();
    } catch (error) {
      if (mine === attempt) stop(explain(error));
    }
  }

  // Calls and app switches can pause the microphone. Wake it up, and if that
  // needs another tap, bring the button back.
  function recover() {
    if (!stream || document.hidden || audio.state === "running") return;
    const mine = attempt;
    audio.resume().catch(() => {});
    setTimeout(() => {
      if (mine === attempt && !document.hidden && audio.state !== "running") stop("다시 탭하면 이어서 들어요.");
    }, 1500);
  }

  button.addEventListener("click", listen);
  document.addEventListener("visibilitychange", recover);
  // Never keep the microphone open behind another page.
  window.addEventListener("pagehide", () => stop());

  // Loudness from 0 to 1, judged against how quiet and how loud it has been.
  function hear(dt) {
    if (!analyser || audio.state !== "running") return 0;
    analyser.getFloatTimeDomainData(samples);
    let sum = 0;
    for (const s of samples) sum += s * s;
    const db = sum ? Math.max(QUIET, 10 * Math.log10(sum / samples.length)) : QUIET;
    if (db === QUIET) return 0;
    if (fresh) { floor = Math.max(-72, Math.min(-40, db)); fresh = false; }
    // The hush drops quickly but rises slowly, so a steady fan fades out while
    // speech does not.
    floor += (db - floor) * (1 - Math.exp(-dt * (db < floor ? 4 : 0.05)));
    floor = Math.max(-72, floor);
    peak = Math.max(db, peak + (floor + RANGE - peak) * (1 - Math.exp(-dt * 0.1)), floor + RANGE);
    return clamp((db - floor - GATE) / (peak - floor - GATE));
  }

  // ---- Letters ----------------------------------------------------------

  // Letter sprites with a soft halo. Rows go from calm blue to loud rose.
  const glyphs = "aeiou~";
  const colors = ["#5fb8ff", "#7fe9ff", "#e8fdff", "#ffd3f3", "#ff86c8"];
  const cell = 64;
  const atlas = document.createElement("canvas");
  const ink = atlas.getContext("2d");
  atlas.width = cell * glyphs.length;
  atlas.height = cell * colors.length;
  ink.font = 'bold 28px Menlo, "Courier New", monospace';
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  colors.forEach((color, row) => {
    [...glyphs].forEach((glyph, column) => {
      const x = (column + 0.5) * cell, y = (row + 0.5) * cell;
      const halo = ink.createRadialGradient(x, y, 0, x, y, cell / 2);
      halo.addColorStop(0, color + "48");
      halo.addColorStop(0.4, color + "18");
      halo.addColorStop(1, color + "00");
      ink.fillStyle = halo;
      ink.fillRect(x - cell / 2, y - cell / 2, cell, cell);
      ink.fillStyle = color;
      ink.fillText(glyph, x, y);
    });
  });

  // Positions are measured from the center in units where the resting cloud has
  // radius 1. Sunflower spacing keeps the letters even from center to rim.
  const COUNT = 1300;
  const STEP = 1 / 120;   // fixed physics step in seconds
  const SPRING = 58;      // how firmly letters follow the sound
  const DRAG = 6.4;       // low enough that they overshoot and bounce
  const JUMP = 46;        // how hard a sudden sound throws letters
  const TRAVEL = 0.22;    // seconds for a sound to run from center to rim
  const letters = [];
  for (let i = 0; i < COUNT; i++) {
    letters.push({
      r: Math.sqrt((i + 0.5) / COUNT),
      angle: i * 2.399963 + (random() - 0.5) * 0.05,
      x: 0, y: 0, vx: 0, vy: 0,
      reach: 0.25 + 0.95 * random() ** 1.3,     // some letters fly much farther
      jump: random() ** 4,                      // and a few leap ahead
      glyph: Math.floor(random() * glyphs.length),
      size: 0.85 + random() * 0.4,
      phase: random() * tau
    });
  }

  // Recent loudness, so a sound runs outward from the center as a wave.
  const history = new Float32Array(64);
  let head = 0, level = 0, slow = 0;
  let width = 0, height = 0, radius = 1, edgeX = 1, edgeY = 1, turn = 0, time = 0;

  function place(p, loud) {
    const a = p.angle + turn;
    const breath = p.r * (1 + 0.035 * Math.sin(time * 1.1 - p.r * 2.5));
    const spread = loud * p.reach * (0.3 + 0.7 * p.r);
    return [
      Math.cos(a) * (breath + spread * Math.max(0.2, edgeX - 1)),
      Math.sin(a) * (breath + spread * Math.max(0.2, edgeY - 1))
    ];
  }

  function move(dt, sound) {
    // Rises at once, falls gently.
    level += (sound - level) * (1 - Math.exp(-dt * (sound > level ? 38 : 6.5)));
    slow += (level - slow) * (1 - Math.exp(-dt * 7));
    const sudden = Math.max(0, level - slow);
    head = (head + 1) % history.length;
    history[head] = level;
    turn += dt * (0.05 + 0.12 * slow);
    time += dt;
    const calm = Math.exp(-DRAG * dt);
    for (const p of letters) {
      const ago = Math.round(p.r * TRAVEL / STEP);
      const loud = history[(head - ago + history.length) % history.length];
      const [hx, hy] = place(p, loud);
      const d = Math.hypot(p.x, p.y) || 1;
      const throwing = JUMP * sudden * p.jump / d;
      p.vx = (p.vx + ((hx - p.x) * SPRING + p.x * throwing * edgeX) * dt) * calm;
      p.vy = (p.vy + ((hy - p.y) * SPRING + p.y * throwing * edgeY) * dt) * calm;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      // Letters bounce off the edge of the screen instead of leaving it.
      if (Math.abs(p.x) > edgeX) { p.x = Math.sign(p.x) * edgeX; p.vx *= -0.5; }
      if (Math.abs(p.y) > edgeY) { p.y = Math.sign(p.y) * edgeY; p.vy *= -0.5; }
    }
  }

  function draw() {
    const scale = canvas.width / width * radius;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
    ctx.globalCompositeOperation = "lighter";
    const spacing = Math.sqrt(Math.PI / COUNT);
    for (const p of letters) {
      // Heat is how far this letter has been carried from its resting place.
      const away = Math.max(0, Math.hypot(p.x, p.y) - p.r);
      const heat = clamp(away * 0.75 + slow * 0.35);
      const row = Math.min(colors.length - 1, Math.floor(heat * 4.2 + (p.phase / tau) * 0.8));
      const twinkle = 0.75 + 0.25 * Math.sin(time * 1.9 + p.phase * 3);
      ctx.globalAlpha = Math.min(1, twinkle * (0.72 + 0.6 * heat));
      const d = p.size * spacing * 2.9 * (1 + 0.75 * heat);
      ctx.drawImage(atlas, p.glyph * cell, row * cell, cell, cell, p.x - d / 2, p.y - d / 2, d, d);
    }
  }

  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio || 1, 3, 2560 / Math.max(w, h));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    width = w;
    height = h;
    radius = Math.min(w, h) * 0.33;
    edgeX = (w / 2 - 16) / radius;
    edgeY = (h / 2 - 16) / radius;
  }

  const player = window.addReplay(
    () => [time, slow].concat(...letters.map(p => [p.x, p.y])),
    list => {
      [time, slow] = list;
      letters.forEach((p, i) => { p.x = list[2 + i * 2]; p.y = list[3 + i * 2]; });
    });
  let last, owed = 0;
  function frame(now) {
    if (last !== undefined && width) {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      if (player.step(dt)) {
        const sound = hear(dt);
        owed += dt;
        while (owed >= STEP) { move(STEP, sound); owed -= STEP; }
      }
      draw();
    }
    last = now;
    requestAnimationFrame(frame);
  }

  fit();
  for (const p of letters) [p.x, p.y] = place(p, 0);
  new ResizeObserver(() => { fit(); if (width) draw(); }).observe(canvas);
  requestAnimationFrame(frame);
})();
