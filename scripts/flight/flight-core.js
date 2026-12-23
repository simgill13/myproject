/* An original short F450 flight course. World units are metres. */
(() => {
  'use strict';
  const min = Math.min,
    max = Math.max,
    abs = Math.abs,
    sin = Math.sin;
  const clamp = (n, a, b) => max(a, min(b, n)),
    mix = (a, b, t) => a + (b - a) * t;
  function smooth(a, b, x) {
    const k = clamp((x - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  }
  const gates = [
    [0, 5, 20],
    [-4.6, 7.5, 50],
    [4.2, 4.4, 81],
    [0.4, 8.2, 112],
    [-4.35, 4.3, 143],
  ].map(([x, y, z], i) => ({ x, y, z, i }));
  const pad = { x: 1.6, y: 0, z: 178, r: 2.5 },
    tolerance = 1.55;
  const start = (fast = false) => ({
    x: 0,
    y: 5,
    z: 0,
    vx: 0,
    vy: 0,
    speed: 0,
    time: 0,
    clock: 0,
    bank: 0,
    pitch: 0,
    mode: 'ready',
    fast,
    rad: fast ? 1.95 : 2.55,
    checks: [],
    points: 0,
    hits: 0,
    at: 0,
    message: '',
    eventTime: -5,
    landed: 0,
    offset: null,
    bonus: 0,
    approach: 0,
  });
  function launch(s) {
    if (s.mode === 'ready') s.mode = 'run';
  }
  const target = (s) => gates[s.at] || pad;
  const aligned = (s) => abs(s.x - pad.x) <= tolerance + 1e-9;
  function land(s) {
    if (s.mode !== 'hover' || !aligned(s)) return false;
    s.mode = 'landing';
    s.offset = abs(s.x - pad.x);
    s.downX = s.x;
    s.downAt = s.time;
    s.bonus = 150 + Math.round(100 * max(0, 1 - s.offset / tolerance));
    s.vx = 0;
    return true;
  }
  function update(s, dt, input) {
    if (s.mode === 'done') return;
    s.clock += dt;
    if (s.mode === 'ready') return;
    s.time += dt;
    if (s.mode === 'landing') {
      const fraction = clamp((s.time - s.downAt) / 1.69, 0, 1);
      s.y = 2.8 * (1 - smooth(0, 1, fraction));
      s.pitch *= Math.exp(-4 * dt);
      s.bank *= Math.exp(-5 * dt);
      if (fraction >= 1) {
        s.mode = 'done';
        s.points += s.bonus;
        s.landed = s.time;
      }
      return;
    }
    const t = target(s),
      final = t === pad,
      dx = t.x - s.x,
      dy = t.y - s.y,
      dz = t.z - s.z;
    const dist = Math.hypot(dx, dy);
    const ax = clamp(input.x || 0, -1, 1),
      ay = final ? 0 : clamp(input.y || 0, -1, 1);
    const modifier = s.fast ? 1.3 : 1;
    const adjust = s.mode === 'hover' ? 4.1 : 6.35 * modifier;
    const magnet = !s.fast && !final && dist < 3.1 && dz < 11 ? 0.45 : 0;
    s.vx += (adjust * ax + (ax ? 0 : dx * magnet) - s.vx) * (1 - Math.exp(-dt * (ax ? 6.9 : 9.2)));
    s.vy += (ay * 4.45 * modifier + (ay ? 0 : dy * magnet) - s.vy) * (1 - Math.exp(-dt * (ay ? 6.6 : 9.3)));
    s.x = clamp(s.x + s.vx * dt, -8.35, 8.35);
    s.y = clamp(s.y + s.vy * dt, 2.05, 10.55);
    if (s.mode === 'hover') {
      s.y = 2.8;
      s.vy = 0;
    }
    if (s.mode === 'run') {
      const base = s.fast ? 14.3 : 9.65;
      const brake = !final && !s.fast && dist > s.rad && dz < 9 ? 0.64 : 1;
      s.speed += (base * brake - s.speed) * (1 - Math.exp(-dt * 3));
      if (final) s.speed = min(s.speed, Math.sqrt(2 * 4.15 * max(0, dz)));
      s.z = min(pad.z, s.z + s.speed * dt);
      if (final) {
        s.approach = smooth(146, 178, s.z);
        if (s.z > 146) {
          s.vy = 0;
          s.y = mix(s.y, 2.8, 1 - Math.exp(-dt * 2.0 * s.approach));
        }
        if (pad.z - s.z < 0.01) {
          s.mode = 'hover';
          s.speed = 0;
          s.y = 2.8;
          s.z = pad.z;
          s.approach = 1;
        }
      } else if (s.z >= t.z) {
        const offset = Math.hypot(t.x - s.x, t.y - s.y),
          hit = offset <= s.rad;
        const score = hit ? 100 + Math.round(50 * (1 - offset / s.rad)) : 0;
        s.checks.push({ offset, score, hit, when: s.time });
        s.eventTime = s.time;
        s.at++;
        s.hits += hit ? 1 : 0;
        s.points += score;
        s.message = hit ? (offset < 0.65 ? 'BULLSEYE' : 'CLEARED') + '   +' + score : 'MISSED';
      }
    }
    s.bank += (s.vx * 0.042 - s.bank) * (1 - Math.exp(-dt * 8));
    s.pitch += (s.vy * 0.038 - s.pitch) * (1 - Math.exp(-dt * 7));
  }
  function step(s, dt, input = {}) {
    let part;
    while (dt > 1e-7) {
      part = min(dt, 1 / 100);
      update(s, part, input);
      dt -= part;
    }
  }
  function camera(s, w, h, reduce = false) {
    const a = s.approach,
      f = min(h * 1.08, w * 0.98),
      d = mix(8, 11 + a * max(0, Math.abs(s.x - pad.x) - 5) * 1.12, a);
    const cy = h * (0.31 - 0.145 * a),
      cx = w / 2;
    const y = mix(s.y, 2.8, a) + ((d * h) / f) * (0.327 - 0.064 * a);
    const x = mix(s.x * 0.87, mix(s.x, pad.x, 0.44), a);
    return {
      w,
      h,
      cx,
      cy,
      x,
      y,
      z: s.z - d,
      f,
      reduce,
      unit: clamp(min(w / 950, h / 535), 0.83, 1.5),
      narrow: w / h < 0.92,
    };
  }
  function project(v, x, y, z) {
    const k = v.f / max(0.1, z - v.z);
    return [v.cx + (x - v.x) * k, v.cy + (v.y - y) * k, k];
  }
  function ship(s, v) {
    const a = s.approach,
      p = project(v, s.x, s.y, s.z);
    const width = min(v.w * 0.43, v.h * 0.46) * (1 - a * 0.07);
    const height = (width * 560) / 720;
    const bob = v.reduce || s.mode === 'done' ? 0 : sin(s.clock * 2.57) * min(2.5, s.y * 2);
    const lift = p[1] + bob - (1 - min(1, s.y * 0.6)) * width * 0.126;
    const rise = s.mode === 'landing' ? min(1, (s.time - s.downAt) / 1.69) : s.mode === 'done' ? 1 : 0;
    const spin = rise > 0 ? s.downAt + (s.clock - s.time) + (rise - 0.5 * rise * rise) * 1.69 : s.clock;
    return {
      x: p[0] - width / 2,
      y: lift - height / 2,
      w: width,
      h: height,
      centerX: p[0],
      centerY: lift,
      args: [Math.PI + s.bank * 0.62 + 0.09, 0.32 + s.pitch * 0.78 + a * 0.14, 0, spin * 8.6, -1, s.bank, 0, true],
    };
  }
  function instruction(s) {
    if (s.mode === 'ready') return 'Fly through five rings, then land on the pad.';
    if (s.mode === 'landing') return 'Landing…';
    if (s.mode === 'done') return 'Touchdown';
    const goal = target(s),
      dx = goal.x - s.x,
      dy = goal.y - s.y;
    if (goal === pad) {
      if (s.mode === 'hover' && aligned(s)) return 'Ready to land';
      if (abs(dx) > 1.35) return dx < 0 ? 'Steer left to the pad' : 'Steer right to the pad';
      return 'Hold position';
    }
    const a = abs(dx) > 0.95 ? (dx > 0 ? 'Right' : 'Left') : '',
      b = abs(dy) > 0.87 ? (dy > 0 ? 'Climb' : 'Descend') : '';
    return a && b ? a + ' + ' + b.toLowerCase() : a || b || 'On course';
  }
  window.Ridge = {
    start,
    launch,
    step,
    land,
    target,
    aligned,
    ship,
    project,
    camera,
    instruction,
    gates,
    pad,
    tolerance,
    clamp,
    mix,
    smooth,
  };
})();
