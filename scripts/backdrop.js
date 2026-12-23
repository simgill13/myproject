/* Orthographic samples in world space projected through a moving pinhole camera.
   Rows approach the viewer and bank around the center of the valley. */
(() => {
  'use strict';

  const { sin, cos, min, max, floor, abs, exp } = Math;
  const smooth = (x) => ((x = min(1, max(0, x))), x * x * (3 - 2 * x));
  const sq = (x) => x * x;
  const primitive = (c, x, y, r, color) => {
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fillStyle = color;
    c.fill();
  };
  function mist(c, x, y, rx, ry, core) {
    c.save();
    c.translate(x, y);
    c.scale(rx, ry);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, core);
    g.addColorStop(1, '#05799600');
    primitive(c, 0, 0, 1, g);
    c.restore();
  }

  const depth = new Float32Array(1370);
  const bins = Array.from({ length: 30 }, () => []);
  const lines = Array.from({ length: 6 }, () => []);
  const hash = (i, j) => {
    let h = Math.imul(i, 374761393) + Math.imul(j, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  window.drawTerrain = function drawTerrain(ctx, t, mx = 0, my = 0) {
    ctx.save();
    depth.fill(900);
    for (const b of bins) b.length = 0;
    for (const l of lines) l.length = 0;

    const travel = t * 3.65;
    const drift = 53 * mx + 43 * sin(t * 0.21);
    const eye = 956 + 13 * mx,
      sky = 218 + 8 * my;
    mist(ctx, eye, 340, 570, 254, '#036d8748');
    mist(ctx, 1200, 299, 390, 197, '#07898324');
    mist(ctx, 798 + drift * 0.15, 453, 379, 198, '#13739e20');

    const sweep = (t * 0.18 + 0.27) % 1;
    for (let k = 0; k <= 82; k++) {
      const row = floor(travel) + k;
      const z = row - travel;
      const s = 1 / (1 + 0.036 * z);
      const d = max(0, z / 82);
      const gate = smooth(z / 6) * smooth((82 - z) / 11);
      if (!gate) continue;
      const a = row * 0.109;
      const w = 308 + d * 711 + 96 * sin(a * 0.81);
      const axis = 92 * sin(a * 0.6) + 60 * cos(a * 0.37);
      const width = 119 + d * 216;
      const scan = exp(-sq((d - sweep) * 29));
      const thick = max(0, floor(3.4 * (s - 0.18)));
      const start = floor((172 - eye) / (s * 7.6)) - 2;
      const end = floor((1390 - eye) / (s * 7.6)) + 2;
      let px = -50,
        py = 1000,
        bright = 0;
      for (let j = start; j <= end; j++) {
        const u = j * 7.6;
        const seed = hash(j, row);
        const x = eye + s * (u - drift + (seed - 0.5) * 0.68);
        if (x < 182 || x > 1364) continue;
        const xw = (u - axis) * 0.01;
        const ledge = exp(-sq((abs(u - axis) - w) / width));
        const currents =
          38 * sin(0.82 * xw - 1.8 * a) +
          22 * cos(1.62 * xw + a) +
          12 * sin(2.93 * xw - 2.64 * a) +
          6 * sin(5.57 * xw + 3.84 * a);
        const wall = 168 + d * 426 + 83 * cos(a * 1.26 + xw * 0.48);
        const swell = 47 * sin(0.64 * xw + a * 1.29) + 55 * sin(a * 0.76 - 0.28 * xw);
        const ridge = ledge * wall + currents * (0.72 + d + ledge * 0.47) + swell;
        const y = sky + s * (486 - ridge - my * 45 + 14 * sin(t * 0.31) + 3.3 * (seed - 0.5));
        const ix = floor(x);
        const mark = depth[ix];
        const unhidden = 0.11 + 0.89 * smooth((mark - y + 1.3) / 2.8);
        const slope = px < 0 ? 0 : (py - y) / (x - px);
        const stop = min(1369, ix + 1);
        for (let f = max(0, floor(px)); f <= stop; f++) {
          const v = y + slope * (x - f);
          if (depth[f] > v) depth[f] = v;
        }
        let light = 0;
        if (y > 104 && y < 664) {
          const fade = smooth((x - 248) / 433) * smooth((664 - y) / 66) * smooth((y - 104) / 56);
          const shroud = 1 - 0.81 * exp(-sq((x - eye) / 238) - sq((y - 342) / 126));
          const shade = min(1.27, 0.61 + 0.25 * slope + 0.33 * ledge + 0.14 * cos(a * 4 - xw));
          light = max(
            0,
            fade * shroud * gate * unhidden * (0.56 + 0.44 * s) * (0.35 + 1.08 * seed) * (shade + scan * 0.78)
          );
          if (light > 0.028) {
            const bucket = min(9, floor(11 * light));
            const bin = bins[thick * 10 + bucket];
            bin.push(x, y);
            if (bright > 0.055 && (row % 5 === 0 || scan > 0.68) && abs(py - y) < 27) {
              const strength = min(5, floor((bright + light) * 4));
              lines[strength].push(px, py, x, y);
            }
          }
        }
        px = x;
        py = y;
        bright = light;
      }
    }

    // Batch the sample marks by projected size and luminance.
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (!l.length) continue;
      ctx.beginPath();
      for (let j = 0; j < l.length; j += 4) {
        ctx.moveTo(l[j], l[j + 1]);
        ctx.lineTo(l[j + 2], l[j + 3]);
      }
      ctx.lineWidth = 0.65;
      ctx.strokeStyle = '#46e4f5';
      ctx.globalAlpha = 0.07 + i * 0.058;
      ctx.stroke();
    }
    for (let i = 0; i < bins.length; i++) {
      const b = bins[i];
      if (!b.length) continue;
      const q = i % 10,
        size = 0.92 + floor(i / 10) * 0.36 + q * 0.055;
      ctx.beginPath();
      for (let j = 0; j < b.length; j += 2) {
        ctx.moveTo(b[j] - size * 0.49, b[j + 1]);
        ctx.lineTo(b[j] + size * 0.49, b[j + 1]);
      }
      ctx.strokeStyle = q < 3 ? '#259abc' : q < 7 ? '#36d9df' : '#7af9e8';
      ctx.globalAlpha = 0.075 + q * 0.079;
      ctx.lineWidth = size;
      ctx.stroke();
    }
    ctx.restore();
  };
})();

/* Copper signal paths, projected from the processor onto a single board. */
(() => {
  'use strict';
  const { sin, cos, PI, hypot } = Math;
  let seed = 784592;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tracks = [];
  for (let side = 0; side < 4; side++) {
    const a = 0.61 + PI * 0.5 * side,
      A = cos(a),
      B = sin(a);
    const orient = (x, y) => [(A * x - B * y) * 1.06, (B * x + A * y) * 0.565];
    for (let bank = 0; bank < 6; bank++) {
      const direction = bank < 3 ? -1 : 1,
        dist = bank < 3 ? 2 - bank : bank - 3;
      const outset = 154 + dist * 55 + Math.floor(rnd() * 35),
        elbow = 65 + dist * 78;
      const count = bank % 3 === 1 ? 6 : 5;
      for (let k = 0; k < count; k++) {
        const y = (dist * 67 + 11 + k * 9.2) * direction,
          x = outset - k * 3.95,
          endY = y + direction * elbow;
        const laneY = endY + direction * (20 + dist * 40);
        const reach = x + elbow + 45 + rnd() * 238;
        const stop = rnd() < 0.42;
        const path = [
          [68, y],
          [x, y],
          [x + elbow, endY],
          [reach, endY],
        ];
        if (!stop)
          path.push([reach + Math.abs(laneY - endY), laneY], [reach + 200 + Math.floor(rnd() * 170), laneY]);
        if (k === 0 && dist > 0 && rnd() < 0.6) path.splice(2);
        const pts = path.map((p) => orient(...p));
        const lengths = [0];
        for (let i = 1; i < pts.length; i++)
          lengths.push(lengths[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
        tracks.push({
          pts,
          lengths,
          len: lengths.at(-1),
          phase: rnd(),
          speed: 62 + 110 * rnd(),
          bright: rnd() > 0.5,
          warm: rnd() > 0.39,
          light: rnd(),
          rev: rnd() > 0.62,
        });
      }
    }
  }
  const dot = (g, x, y, r, c) => {
    g.beginPath();
    g.arc(x, y, r, 0, PI * 2);
    g.fillStyle = c;
    g.fill();
  };
  function aura(g, x, y, r, c) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, c);
    grad.addColorStop(0.35, c.slice(0, 7) + '35');
    grad.addColorStop(1, c.slice(0, 7) + '00');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function pt({ pts, lengths }, d) {
    for (let k = 1; k < pts.length; k++) {
      if (d > lengths[k]) continue;
      const [x, y] = pts[k - 1],
        frac = (d - lengths[k - 1]) / (lengths[k] - lengths[k - 1]);
      return [x + (pts[k][0] - x) * frac, y + (pts[k][1] - y) * frac];
    }
    return pts.at(-1);
  }
  window.drawCircuit = function (g, t, mx, my) {
    g.save();
    const cx = 954 + mx * 14,
      cy = 424 + my * 12;
    g.translate(cx, cy);
    g.save();
    g.scale(1.13, 0.7);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, 566);
    grad.addColorStop(0, '#a14b246b');
    grad.addColorStop(0.51, '#56337f44');
    grad.addColorStop(1, '#2a205500');
    g.fillStyle = grad;
    g.fillRect(-566, -566, 1132, 1132);
    g.restore();
    g.lineJoin = 'round';
    g.lineCap = 'round';
    for (const tr of tracks) {
      const { pts, lengths, len, phase, speed, bright, warm, light, rev } = tr;
      const [x, y] = pts.at(-1);
      const colour = warm ? '#ff8948' : '#998aff',
        hot = warm ? '#ffad63' : '#c0baff';
      g.beginPath();
      g.moveTo(...pts[0]);
      for (let i = 1; i < pts.length; i++) g.lineTo(...pts[i]);
      g.globalAlpha = 0.12 + light * 0.3;
      g.strokeStyle = colour;
      g.lineWidth = bright ? 1.35 : 0.8;
      g.stroke();
      const r = bright ? 3.7 : 2.2;
      dot(g, x, y, r, colour);
      dot(g, x, y, r * 0.62, '#0d0d0e');
      const cursor = Math.hypot(cx + x - 680 * (1 + mx), cy + y - 380 * (1 + my));
      const hover = Math.max(0, 1 - cursor / 170);
      if (!bright && hover === 0) continue;
      const s = (phase * (len + 160) + t * speed) % (len + 160);
      const d = rev ? s : len - s;
      if (s < len) {
        const [u, v] = pt(tr, d);
        g.globalAlpha = 1;
        const from = Math.max(0, rev ? d - 78 : d),
          to = Math.min(len, rev ? d : d + 78);
        const p = pt(tr, from),
          q = pt(tr, to);
        if (to - from > 1) {
          const streak = g.createLinearGradient(...p, ...q);
          streak.addColorStop(rev ? 0 : 1, colour + '00');
          streak.addColorStop(rev ? 1 : 0, hot + 'ee');
          g.beginPath();
          g.moveTo(...p);
          for (let k = 1; k < pts.length; k++) if (lengths[k] > from && lengths[k] < to) g.lineTo(...pts[k]);
          g.lineTo(...q);
          g.strokeStyle = streak;
          g.lineWidth = 1.7;
          g.stroke();
          g.strokeStyle = colour + '16';
          g.lineWidth = 6;
          g.stroke();
        }
        aura(g, u, v, 13 + light * 6, colour + 'bb');
        dot(g, u, v, 1.9, '#fff4e3');
      }
      const flash = Math.max(hover, 1 - Math.abs(rev ? s - len : s) / 52);
      if (flash > 0) {
        g.globalAlpha = flash;
        aura(g, x, y, 24, colour + 'aa');
        dot(g, x, y, r * 0.84, hot);
        dot(g, x, y, 1.5, '#fff9ee');
      }
    }
    g.restore();
  };
})();

window.mountBackdrop = function (home) {
  'use strict';
  const cv = home.querySelector('#environment'),
    c = cv.getContext('2d');
  const model = home.querySelector('#model'),
    night = home.querySelector('.night');
  const scenes = { Terrain: window.drawTerrain, Circuit: window.drawCircuit };
  let painting,
    visible = true,
    paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    time = 0,
    last = 0,
    frame = 0,
    dirty = true;
  let tx = 0,
    ty = 0,
    x = 0,
    y = 0,
    left = 0,
    top = 0,
    w,
    h,
    sx,
    sy,
    px,
    py;
  function measure() {
    const r = home.getBoundingClientRect(),
      m = model.getBoundingClientRect();
    if (!r.width || !r.height) return;
    w = r.width;
    h = r.height;
    left = r.left;
    top = r.top;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(2300000 / (w * h)));
    cv.width = Math.round(w * ratio);
    cv.height = Math.round(h * ratio);
    const cx = m.left - left + m.width * 0.5,
      cy = m.top - top + m.height * 0.5;
    const narrow = w <= 720;
    const dx = narrow ? Math.max(w / 756, m.height / 597) : Math.max((w - cx) / 406, w / 1360);
    const dy = narrow ? m.height / 515 : Math.min(h / 760, dx * 1.23);
    sx = (cv.width / w) * dx;
    sy = (cv.height / h) * dy;
    px = (cx * cv.width) / w - 954 * sx;
    py = (cy * cv.height) / h - 359 * sy;
    night.style.setProperty('--shadeTop', Math.round(m.top - top - 15) + 'px');
    night.style.setProperty('--shadeBottom', Math.round(m.top - top + m.height + 2) + 'px');
    dirty = true;
    request();
  }
  function request() {
    if (!frame && painting && visible && !document.hidden && w && (dirty || !paused))
      frame = requestAnimationFrame(render);
  }
  function render(now) {
    frame = 0;
    if (!visible || document.hidden || !painting) return;
    if (last && !dirty && now - last < 39) {
      request();
      return;
    }
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (!paused) {
      time += dt;
      x += (tx - x) * (1 - Math.exp(-dt * 5));
      y += (ty - y) * (1 - Math.exp(-dt * 5));
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cv.width, cv.height);
    c.setTransform(sx, 0, 0, sy, px, py);
    c.save();
    painting(c, time, x, y);
    c.restore();
    dirty = false;
    if (!paused) request();
  }
  home.addEventListener(
    'pointermove',
    (event) => {
      if (paused || event.pointerType === 'touch') return;
      tx = Math.min(1, Math.max(-1, ((event.clientX - left) / w) * 2 - 1));
      ty = Math.min(1, Math.max(-1, ((event.clientY + window.scrollY) / h) * 2 - 1));
    },
    { passive: true }
  );
  home.addEventListener('pointerleave', () => {
    tx = ty = 0;
  });
  const ro = new ResizeObserver(measure);
  ro.observe(home);
  ro.observe(model);
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    last = 0;
    if (visible) request();
  }).observe(home);
  document.addEventListener('visibilitychange', () => {
    last = 0;
    request();
  });
  measure();
  return {
    setPaused(value) {
      paused = value;
      last = 0;
      cancelAnimationFrame(frame);
      frame = 0;
      if (paused) tx = ty = 0;
      request();
    },
    change(name) {
      if (painting === scenes[name]) return;
      painting = scenes[name];
      time = last = 0;
      dirty = true;
      if (!paused && cv.animate) cv.animate([{ opacity: 0.08 }, {}], { duration: 460, easing: 'ease-out' });
      request();
    },
    measure,
  };
};
