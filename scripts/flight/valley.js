/* World-space LiDAR transects. A moving horizon buffer hides back-facing
   slopes and keeps the flight lane exactly on the plane Y = 0. */
(() => {
  'use strict';
  const { abs, cos, sin, floor, ceil, min, max } = Math;
  const smooth = (a) => ((a = max(0, min(1, a))), a * a * (3 - 2 * a));
  const DX = 0.32,
    DZ = 0.5,
    HALF = 228;
  const samples = new Map();
  const points = Array.from({ length: 40 }, () => []);
  const contours = Array.from({ length: 8 }, () => []);
  let horizon = new Float32Array(0);

  function transect(row) {
    if (samples.has(row)) return samples.get(row);
    const data = new Float32Array((2 * HALF + 1) * 2);
    const z = row * DZ;
    for (let i = -HALF; i <= HALF; i++) {
      const x = i * DX,
        u = abs(x),
        k = 2 * (i + HALF);
      let hash = Math.imul(row, 374761393) + Math.imul(i, 668265263);
      hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
      const grain = ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
      if (u <= 11) {
        data[k + 1] = 0.135 + grain * 0.16 + (i % 16 === 0 ? 0.13 : 0);
        continue;
      }
      // Different phases on either bank keep the canyon asymmetric.
      const q = z + (x < 0 ? 0 : 47.84);
      const foot = smooth((u - 11) / 7);
      const bank = smooth((u - 11) / (17 + 3.4 * sin(0.155 * q)));
      const a = u + 2.6 * sin(0.19 * q + u * 0.15) + 1.7 * cos(q * 0.29 - 0.18 * u);
      const folds =
        3.1 * sin(0.31 * a + 0.134 * q) +
        1.8 * cos(0.65 * a - 0.213 * q) +
        0.84 * cos(0.77 * u + 0.69 * q) +
        0.42 * sin(1.45 * a + 1.08 * q) +
        0.21 * sin(2.9 * u - 1.67 * q);
      const hill = 4.6 * sin(0.1 * q + 0.09 * a) + 2.2 * cos(0.22 * q - 0.28 * a);
      const height =
        bank * (12.4 + hill) +
        foot * (2.75 + folds) +
        smooth((u - 32) / 28) * (6.25 + 3 * sin(0.17 * q + a * 0.23));
      data[k] = max(0.02, height);
      data[k + 1] =
        (0.43 + 0.7 * grain) *
        (0.67 + 0.014 * data[k] + 0.19 * cos(0.31 * a + 0.134 * q) - 0.1 * sin(0.65 * a - 0.213 * q));
    }
    if (samples.size >= 260) samples.delete(samples.keys().next().value);
    samples.set(row, data);
    return data;
  }

  window.drawValley = function drawValley(c, v, t) {
    const { w, h, cx, cy, f } = v;
    if (w < 1 || h < 1) return;
    const edge = ceil(w);
    if (horizon.length < edge + 5) horizon = new Float32Array(edge + 5);
    horizon.fill(h + 10);
    for (const b of points) b.length = 0;
    for (const b of contours) b.length = 0;

    const small = w < 690;
    const sweep = ((t * 0.29 + 0.19) % 1) * 92;
    const maxD = small ? 80 : 100;
    const near = floor((v.z + 2.1) / DZ);
    for (let row = near; row < (v.z + maxD) / DZ; row++) {
      const z = row * DZ - v.z,
        scale = f / z;
      if (z > (small ? 44 : 68) && row % 2 !== 0) continue;
      const fog = smooth((maxD - z) / (maxD * 0.64));
      const scan = smooth(1 - abs(z - sweep) / 2.4) * min(1, sweep * 0.125);
      const thick = min(3, floor(scale * (small ? 0.07 : 0.048)));
      const n = small && z > 35 ? 2 : 1;
      const from = max(-HALF, n * (floor((v.x - cx / scale) / (DX * n)) - 1));
      const end = min(HALF, n * (ceil((v.x + (w - cx) / scale) / (DX * n)) + 1));
      const data = transect(row);
      let px = 0,
        py = 0,
        last = 0;
      for (let j = from; j <= end; j += n) {
        const k = (j + HALF) * 2;
        const u = j * DX;
        const x = cx + (u - v.x) * scale,
          y = cy + (v.y - data[k]) * scale;
        const i = max(0, min(edge, floor(x)));
        const old = horizon[i] + (horizon[i + 1] - horizon[i]) * max(0, min(1, x - i));
        const delta = old - y;
        if (j !== from) {
          const slope = (y - py) / (x - px);
          const stop = min(edge + 1, i);
          let p = max(0, ceil(px)),
            yy = py + (p - px) * slope;
          for (; p <= stop; p++, yy += slope) {
            if (yy < horizon[p]) horizon[p] = yy;
          }
        }
        let light = 0;
        if (x > -22 && x < w + 22 && y < h + 12 && y > -30 && delta > -1.2) {
          const floorPoint = abs(u) <= 11;
          const edgePoint = abs(abs(j) - 33) < 1;
          const detail = floorPoint ? 0.8 : 1;
          const facing = smooth((delta + 1.2) / 3.2);
          light = fog * detail * facing * (data[k + 1] + scan * 0.29 + (edgePoint ? 0.34 : 0));
          if (light > 0.038) {
            const band = min(9, floor(light * 9.2));
            points[thick * 10 + band].push(x, y);
            if (last > 0.048 && (row % (floorPoint ? 8 : 4) === 0 || scan > 0.64)) {
              const shade = min(7, floor((light + last) * 4.6));
              contours[shade].push(px, py, x, y);
            }
          }
        }
        last = light;
        px = x;
        py = y;
      }
    }

    c.save();
    // Blend the implied stretch of floor from the last sample to infinity.
    const floorFog = c.createLinearGradient(0, cy, 0, h);
    floorFog.addColorStop(0, '#07334400');
    floorFog.addColorStop(0.055, '#073344');
    floorFog.addColorStop(0.35, '#061d2f');
    floorFog.addColorStop(1, '#020914');
    c.fillStyle = floorFog;
    c.fillRect(0, cy, w, h - cy);

    // The sky and stars remain visible above the ridge line.
    c.beginPath();
    c.moveTo(0, h + 1);
    for (let x = 0; x <= edge; x += 2) c.lineTo(x, horizon[x]);
    c.lineTo(edge + 1, horizon[edge]);
    c.lineTo(edge + 1, h + 1);
    c.closePath();
    const gradient = c.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, '#091a2a');
    gradient.addColorStop(0.34, '#073344');
    gradient.addColorStop(0.55, '#061d2f');
    gradient.addColorStop(1, '#020914');
    c.fillStyle = gradient;
    c.fill();

    for (let i = 0; i < contours.length; i++) {
      const b = contours[i];
      if (!b.length) continue;
      c.beginPath();
      for (let j = 0; j < b.length; j += 4) {
        c.moveTo(b[j], b[j + 1]);
        c.lineTo(b[j + 2], b[j + 3]);
      }
      c.strokeStyle = i < 3 ? '#249cc8' : '#38efea';
      c.lineWidth = 0.68 + i * 0.05;
      c.globalAlpha = 0.075 + i * 0.045;
      c.stroke();
      if (i > 4) {
        c.lineWidth = 3.6;
        c.globalAlpha = 0.067;
        c.stroke();
      }
    }
    for (let i = 0; i < points.length; i++) {
      const b = points[i];
      if (!b.length) continue;
      const k = i % 10;
      const size = (small ? 0.84 : 1) * (1.02 + floor(i / 10) * 0.46 + 0.047 * k);
      c.beginPath();
      for (let j = 0; j < b.length; j += 2) {
        const x = b[j],
          y = b[j + 1];
        c.moveTo(x - 0.5 * size, y);
        c.lineTo(x + 0.5 * size, y);
      }
      c.strokeStyle = k < 3 ? '#309ecb' : k < 7 ? '#36dee1' : '#84fff0';
      c.globalAlpha = 0.125 + k * 0.081;
      c.lineWidth = size;
      c.stroke();
    }
    c.restore();
  };
})();
