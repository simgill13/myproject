/* Rendering uses the same pinhole projection for the gates, terrain, pad and aircraft. */
(() => {
  'use strict';
  const R = window.Ridge;
  const { clamp, project, gates, pad, mix, smooth } = R;
  const { min, max, abs, sin, cos, PI } = Math,
    T = PI * 2;
  const orange = '#ff8745',
    gold = '#ffd590',
    aqua = '#6dffde',
    white = '#fff9ee',
    ice = '#c9e8ec';
  const dark = '#03101a';
  let seed = 8199;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const stars = Array.from({ length: 201 }, () => [random(), random() * 0.36, random(), random() * T]);
  function stroke(c, col, size) {
    c.lineWidth = size;
    c.strokeStyle = col;
    c.stroke();
  }
  function fill(c, col) {
    c.fillStyle = col;
    c.fill();
  }
  function path(c, p) {
    c.beginPath();
    c.moveTo(...p[0]);
    for (let i = 1; i < p.length; i++) c.lineTo(...p[i]);
  }
  function line(c, p, col, size = 1) {
    path(c, p);
    stroke(c, col, size);
  }
  function poly(c, p, col) {
    path(c, p);
    c.closePath();
    fill(c, col);
  }
  function rect(c, x, y, w, h, col) {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  }
  function box(c, x, y, w, h, col, edge, cut = 8) {
    path(c, [
      [x, y],
      [x + w - cut, y],
      [x + w, y + cut],
      [x + w, y + h],
      [x, y + h],
    ]);
    c.closePath();
    fill(c, col);
    if (edge) stroke(c, edge, 1);
  }
  function gradient(c, x, y, w, h, list) {
    const grad = c.createLinearGradient(x, y, x + w, y + h);
    for (const [k, v] of list) grad.addColorStop(k, v);
    return grad;
  }
  function light(c, x, y, r, col, gain = 1) {
    c.save();
    c.globalAlpha *= gain;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col + 'ff');
    g.addColorStop(0.2, col + '7a');
    g.addColorStop(0.5, col + '29');
    g.addColorStop(1, col + '00');
    rect(c, x - r, y - r, 2 * r, 2 * r, g);
    c.restore();
  }
  function disc(c, x, y, r, col, weight = 0) {
    c.beginPath();
    c.arc(x, y, r, 0, T);
    if (weight) stroke(c, col, weight);
    else fill(c, col);
  }
  function arc(c, x, y, r, a, b, col, size) {
    const n = max(3, Math.ceil(40 * (b - a)));
    c.beginPath();
    for (let j = 0; j <= n; j++) {
      const t = a + ((b - a) * j) / n,
        X = x + r * cos(t),
        Y = y + r * sin(t);
      if (j === 0) c.moveTo(X, Y);
      else c.lineTo(X, Y);
    }
    stroke(c, col, size);
  }
  function sky(c, v, t) {
    const { w, h, cy } = v;
    const sx = w * 0.565 - v.x * 1.4,
      sy = cy - h * 0.06,
      r = min(h * 0.104, w * 0.131);
    rect(
      c,
      0,
      0,
      w,
      h,
      gradient(c, 0, 0, 0, cy * 1.4, [
        [0, '#030917'],
        [0.32, '#0a1a30'],
        [0.56, '#18435d'],
        [0.73, '#4e8588'],
        [1, '#081622'],
      ])
    );
    c.save();
    for (const [x, y, z, k] of stars) {
      const yy = y * h * 0.74;
      c.globalAlpha = z * (0.62 + 0.23 * sin(t * 0.7 + k));
      disc(c, x * w - v.x * 0.62, yy, 0.25 + z * 0.77, '#ebffff');
    }
    c.restore();
    light(c, sx, sy, r * 4.2, '#e96c40', 0.65);
    light(c, sx, sy, r * 1.58, '#ff903d', 0.7);
    disc(
      c,
      sx,
      sy,
      r,
      gradient(c, sx, sy - r, 0, r * 1.9, [
        [0, '#fff1bd'],
        [0.46, '#ffa257'],
        [1, '#fe4a24'],
      ])
    );
    for (let j = 0; j < 9; j++) {
      const d = r * (-0.31 + 0.143 * j),
        x = Math.sqrt(max(0, r * r - d * d));
      line(
        c,
        [
          [sx - x, sy + d],
          [sx + x, sy + d],
        ],
        '#5227459c',
        max(0.75, r * (0.013 + j * 0.006))
      );
    }
    for (let j = 0; j < 3; j++) {
      c.beginPath();
      c.moveTo(0, cy + h * 0.1);
      for (let x = 0; x <= w + 4; x += 4) {
        const u = (x / h) * 12 + j * 2.83 + v.x * 0.02,
          side = abs(x / w - 0.5);
        const ridge = 0.022 * sin(u) + 0.015 * cos(u * 3.2) + 0.009 * sin(7 * u + 0.4 * j) + 0.006 * cos(22.5 * u);
        const y = cy + h * (j * 0.034 - 0.043 - side * 0.15 + ridge);
        c.lineTo(x, y);
      }
      c.lineTo(w, cy + h * 0.1);
      c.closePath();
      fill(c, ['#14304888', '#193349d8', '#0b2539'][j]);
    }
  }
  function beacons(c, v, s) {
    const start = Math.ceil((v.z + 4) / 4) * 4;
    c.save();
    for (let z = start; z < min(v.z + 86, 183); z += 4) {
      const d = z - v.z;
      c.globalAlpha = 1 - smooth(43, 86, d);
      for (const side of [-1, 1]) {
        const [x, y, k] = project(v, side * 9.5, 0.04, z);
        if (y > v.h + 10 || x < 0 || x > v.w) continue;
        const [x2, y2] = project(v, side * 9.5, 0.04, z + 0.93);
        line(
          c,
          [
            [x, y],
            [x2, y2],
          ],
          '#6cf9ec',
          k * 0.063
        );
        if (z % 12 === 0) {
          const height = k * 0.83;
          line(
            c,
            [
              [x, y],
              [x, y - height],
            ],
            '#63cad79d',
            0.043 * k
          );
          light(c, x, y - height, k * 0.52, '#26fff0', 0.8);
          disc(c, x, y - height, k * 0.073, '#c8ffff');
        }
      }
    }
    c.restore();
  }
  function onGround(v, x, z, r, from = 0, through = T, height = 0.06) {
    const n = max(2, Math.round((through - from) * 18)),
      pts = [];
    for (let i = 0; i <= n; i++) {
      const a = from + ((through - from) * i) / n;
      pts.push(project(v, x + r * cos(a), height, z + r * sin(a)).slice(0, 2));
    }
    return pts;
  }
  function trail(c, v, s) {
    const route = [{ x: 0, y: 5, z: 0 }, ...gates, { ...pad, y: 1.95 }];
    const begin = Math.floor(max(0, s.z - 1) / 1.8) * 1.8;
    c.save();
    for (let z = begin; z < min(174, s.z + 66); z += 1.8) {
      const i = route.findIndex((g) => g.z > z),
        a = route[i - 1],
        b = route[i];
      const x = mix(a.x, b.x, smooth(a.z, b.z, z));
      const [u, y, k] = project(v, x, 0.08, z);
      if (y > v.h) continue;
      const pulse = 0.5 + 0.5 * cos((z - s.clock * 11) * 0.65);
      c.globalAlpha = (0.44 + 0.5 * pulse) * (1 - smooth(22, 62, z - s.z));
      poly(
        c,
        [
          [u, y - 0.16 * k],
          [u + 0.24 * k, y + 0.036 * k],
          [u, y],
          [u - 0.24 * k, y + 0.036 * k],
        ],
        '#ffc985'
      );
    }
    c.restore();
  }
  function padArt(c, v, s) {
    if (pad.z - v.z > 78) return;
    c.save();
    c.globalAlpha = smooth(78, 44, pad.z - v.z);
    const [cx, cy, k] = project(v, pad.x, 0.03, pad.z);
    const bright = R.aligned(s) && s.approach > 0.1,
      accent = bright ? aqua : orange;
    const loop = (r, from, to) => onGround(v, pad.x, pad.z, r, from, to);
    poly(c, onGround(v, pad.x, pad.z, 2.74, 0, T, -0.16), '#050e18');
    poly(c, loop(2.74), '#172536');
    line(c, loop(2.74), '#aeced6', 0.033 * k);
    poly(c, loop(2.39), '#071220');
    line(c, loop(2.42), accent, 0.08 * k);
    line(c, loop(1.8), accent + 'bc', 0.037 * k);
    for (let i = 0; i < 36; i++) {
      const a = (i * T) / 36;
      line(c, loop(2.58, a, a + 0.091), i % 3 === 0 ? white : accent, 0.12 * k);
      if (i % 9 === 0) {
        const [x, y] = project(v, pad.x + 2.59 * cos(a), 0.08, pad.z + 2.59 * sin(a));
        light(c, x, y, k * 0.71, accent);
        disc(c, x, y, k * 0.068, white);
      }
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2 + 0.34 * s.clock;
      line(c, loop(1.94, a, a + 1.02), accent, 0.087 * k);
    }
    for (const [x, z, u, l] of [
      [-0.63, -0.93, -0.63, 0.93],
      [0.63, -0.93, 0.63, 0.93],
      [-0.64, 0, 0.64, 0],
    ]) {
      const p = project(v, pad.x + x, 0.07, pad.z + z),
        q = project(v, pad.x + u, 0.07, pad.z + l);
      line(c, [p.slice(0, 2), q.slice(0, 2)], white, 0.31 * k);
    }
    c.restore();
  }
  function hoop(c, v, s, g) {
    const d = g.z - v.z,
      check = s.checks[g.i],
      active = g.i === s.at;
    if (d < 2.5 || d > 87 || g.i - s.at > 2) return;
    const [x, y, k] = project(v, g.x, g.y, g.z);
    const r = s.rad * k;
    const elapsed = check ? s.time - check.when : 0;
    const opacity = check ? 1 - smooth(0.03, 0.42, elapsed) : active ? 1 : g.i === s.at + 1 ? 0.54 : 0.23;
    if (opacity <= 0) return;
    c.save();
    c.globalAlpha = opacity;
    const color = check ? (check.hit ? aqua : '#f47765') : active ? orange : '#72dfe2';

    for (const dir of [-1, 1]) {
      const anchor = g.x + dir * s.rad * 0.72;
      const [bx, by] = project(v, anchor, 0, g.z);
      const [ex, ey] = project(v, anchor, g.y - s.rad * 0.69, g.z);
      line(
        c,
        [
          [bx, by],
          [ex, ey],
        ],
        '#202d34',
        max(1, k * 0.093)
      );
      line(
        c,
        [
          [bx, by],
          [ex, ey],
        ],
        color + 'ba',
        max(1, k * 0.042)
      );
      poly(c, onGround(v, anchor, g.z, 0.42), '#112634');
      line(c, onGround(v, anchor, g.z, 0.41), color, 0.055 * k);
      light(c, bx, by, 0.6 * k, color, 0.6);
    }
    line(c, onGround(v, g.x, g.z, s.rad * 0.9), color + '48', k * 0.028);
    if (active || check) light(c, x, y, r * 1.68, color, 0.17);
    disc(c, x, y, r, color + '10');
    const sw = max(2, r * 0.079);
    disc(c, x, y, r, color + '13', sw * 5);
    disc(c, x, y, r, color + '2a', sw * 2.25);
    disc(c, x, y, r, '#190e1b', sw * 1.5);
    disc(c, x, y, r, color, sw);
    disc(c, x, y, r * 0.986, active ? '#fff1cc' : white + '99', max(0.8, sw * 0.25));
    disc(c, x, y, r * 1.093, color + 'a0', max(0.74, sw * 0.107));
    for (let i = 0; i < 8; i++) {
      const a = (i * T) / 8;
      arc(c, x, y, r, a - 0.023, a + 0.023, '#302a30', sw * 1.48);
      arc(c, x, y, r, a - 0.007, a + 0.007, white, sw * 1.31);
      if (i % 2 === 0) {
        const b = a + s.clock * 0.43;
        arc(c, x, y, r * 1.15, b, b + 0.5, color, sw * 0.25);
        light(c, x + r * cos(a), y + r * sin(a), 0.26 * r, color, 0.89);
        disc(c, x + r * cos(a), y + r * sin(a), sw * 0.28, white);
      }
    }
    if (active) {
      const delta = Math.hypot(g.x - s.x, g.y - s.y);
      const center = delta < s.rad ? aqua : gold;
      disc(c, x, y, max(1.55, r * 0.033), center);
      const px = x + clamp(s.x - g.x, -4, 4) * k,
        py = y + clamp(g.y - s.y, -3.4, 3.4) * k;
      if (delta > 0.33) {
        line(
          c,
          [
            [x, y],
            [px, py],
          ],
          '#fff5d580',
          1
        );
        disc(c, px, py, 5 * v.unit, dark + 'ad');
        disc(c, px, py, 5 * v.unit, white, 1.4);
      }
    }
    if (check && check.hit && !v.reduce) {
      for (let i = 0; i < 29; i++) {
        const a = i * 2.399,
          r0 = r * (1 + 0.4 * elapsed),
          r1 = r0 + r * elapsed * (0.25 + 0.5 * cos(i) ** 2);
        line(
          c,
          [
            [x + r0 * cos(a), y + r0 * sin(a)],
            [x + r1 * cos(a), y + r1 * sin(a)],
          ],
          i % 3 ? color : white,
          max(1, r * 0.009)
        );
      }
    }
    c.restore();
  }
  function paint(c, v, s) {
    c.save();
    sky(c, v, s.clock);
    window.drawValley(c, v, s.clock);
    beacons(c, v, s);
    trail(c, v, s);
    padArt(c, v, s);
    const [x, y, k] = project(v, s.x, 0.12, s.z);
    if (y < v.h + 30) {
      c.save();
      c.translate(x, y);
      c.scale(1, 0.34);
      light(c, 0, 0, k * 2.45, '#000000', 0.93);
      c.restore();
    }
    for (let n = gates.length - 1; n >= 0; n--) hoop(c, v, s, gates[n]);
    c.restore();
  }
  Object.assign(R, {
    paint,
    art: {
      stroke,
      fill,
      path,
      line,
      poly,
      rect,
      box,
      gradient,
      light,
      disc,
      arc,
      orange,
      gold,
      aqua,
      white,
      ice,
      dark,
    },
  });
})();
