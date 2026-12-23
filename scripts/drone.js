/* F450-inspired quadcopter. Each part is a mesh in the same local space.
   The renderer draws to a Canvas pixel buffer, so the standalone portfolio
   works offline and doesn't require graphics drivers or an external library. */
(() => {
  'use strict';
  const { PI, sin, cos, min, max, abs, sqrt, hypot } = Math,
    TAU = 2 * PI;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const cross = ([x, y, z], [a, b, c]) => [y * c - z * b, z * a - x * c, x * b - y * a];
  const unit = (a) => mul(a, 1 / (hypot(...a) || 1));
  const mix = (a, b, u) => add(mul(a, 1 - u), mul(b, u));
  const up = [0, 0, 1],
    forward = [0, 1, 0],
    right = [1, 0, 0];
  const clamp = (x, a, b) => min(b, max(a, x));
  const orange = 0xf86812,
    gold = 0xff903d,
    carbon = 0x30343a,
    black = 0x121316,
    obsidian = 0x080b0f,
    steel = 0xa9aeb3,
    titanium = 0x555860,
    silver = 0xe1e8e7,
    pcb = 0x20423e,
    copper = 0xbb5d23;
  const SATIN = 0,
    METAL = 1,
    RUBBER = 2,
    LED = 3,
    WOVEN = 4,
    GLASS = 5;

  function airframe() {
    const data = [],
      faces = [],
      lights = [],
      rotors = [];
    let layer = 0,
      rotor = -1;
    function vertex(p, n) {
      const i = data.length / 8;
      data.push(...p, ...n, layer, rotor);
      return i;
    }
    function panel(loop, color, material = SATIN, normal) {
      const n = normal || unit(cross(sub(loop[1], loop[0]), sub(loop[2], loop[0])));
      const v = loop.map((p) => vertex(p, n));
      for (let i = 2; i < v.length; i++) faces.push(v[0], v[i - 1], v[i], color, material);
    }
    function band(a, b, c, d, n, m, color, mat) {
      const j = vertex(a, n),
        k = vertex(b, m),
        l = vertex(c, m),
        p = vertex(d, n);
      faces.push(j, k, l, color, mat, j, l, p, color, mat);
    }
    function lathe(origin, axis, profile, N = 20) {
      const base = unit(cross(axis, abs(axis[2]) > 0.95 ? forward : up)),
        tangent = cross(axis, base);
      const dirs = Array.from({ length: N }, (_, i) =>
        add(mul(base, cos((TAU * i) / N)), mul(tangent, sin((TAU * i) / N)))
      );
      let prev;
      for (let k = 0; k < profile.length; k++) {
        const [z, r, color, mat = SATIN] = profile[k];
        const ring = dirs.map((v) => add(origin, add(mul(axis, z), mul(v, r))));
        if (k === 0) panel([...ring].reverse(), color, mat, mul(axis, -1));
        else {
          const [pz, pr] = profile[k - 1],
            dz = z - pz,
            dr = r - pr;
          const normals = dirs.map((v) => unit(sub(mul(v, dz), mul(axis, dr))));
          for (let i = 0; i < N; i++) {
            const j = (i + 1) % N;
            band(prev[i], prev[j], ring[j], ring[i], normals[i], normals[j], color, mat);
          }
        }
        if (k === profile.length - 1) panel(ring, color, mat, axis);
        prev = ring;
      }
    }
    function rod(a, b, r, color, mat = SATIN, N = 8) {
      const dir = sub(b, a);
      lathe(
        a,
        unit(dir),
        [
          [0, r, color, mat],
          [hypot(...dir), r, color, mat],
        ],
        N
      );
    }
    function outline(x, y, w, l, angle = 0, cut = 2) {
      let a = w / 2,
        b = l / 2,
        h = min(cut, a * 0.98, b * 0.98);
      return [
        [-a + h, -b],
        [a - h, -b],
        [a, -b + h],
        [a, b - h],
        [a - h, b],
        [-a + h, b],
        [-a, b - h],
        [-a, -b + h],
      ].map(([dx, dy]) => [x + dx * cos(angle) - dy * sin(angle), y + dx * sin(angle) + dy * cos(angle)]);
    }
    function shell(sections) {
      let prev;
      sections.forEach(([ring, z, col, mat = SATIN], idx) => {
        const p = ring.map(([x, y]) => [x, y, z]);
        if (!idx) panel([...p].reverse(), col, mat);
        else
          for (let i = 0; i < p.length; i++) {
            const j = (i + 1) % p.length;
            panel([prev[i], prev[j], p[j], p[i]], col, mat);
          }
        if (idx === sections.length - 1) panel(p, col, mat);
        prev = p;
      });
    }
    function box(x, y, z, w, l, h, col, mat = SATIN, angle = 0, chamfer = 0) {
      const loop = chamfer
        ? outline(x, y, w, l, angle, chamfer)
        : [
            [-w / 2, -l / 2],
            [w / 2, -l / 2],
            [w / 2, l / 2],
            [-w / 2, l / 2],
          ].map(([a, b]) => [x + a * cos(angle) - b * sin(angle), y + a * sin(angle) + b * cos(angle)]);
      shell([
        [loop, z - h / 2, col, mat],
        [loop, z + h / 2, col, mat],
      ]);
    }
    function bolt(x, y, z, r = 2.5) {
      lathe(
        [x, y, z],
        up,
        [
          [0, r, black],
          [0.95, r, steel, METAL],
          [1.45, 0.78 * r, titanium, METAL],
        ],
        8
      );
      lathe(
        [x, y, z],
        up,
        [
          [1.46, r * 0.45, black],
          [1.65, r * 0.44, obsidian],
        ],
        6
      );
    }
    function lamp(p, r, c = 0xff7420) {
      lights.push([...p, r, layer, c]);
    }
    // Central avionics, dampers and power distribution plates
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        rod([s * 43, t * 51, -17], [s * 43, t * 51, 14], 4, steel, METAL, 8);
        rod([s * 43, t * 51, -14], [s * 43, t * 51, -6], 5.7, orange, METAL, 8);
        rod([s * 43, t * 51, 6], [s * 43, t * 51, 13], 5.7, orange, METAL, 8);
      }
    }
    box(0, 0, -16, 118, 140, 4, black, WOVEN, 0, 23);
    box(0, 0, -13, 117, 139, 2, orange, METAL, 0, 23);
    box(0, -7, 0, 82, 116, 24, black, RUBBER, 0, 11);
    for (let i = -3; i <= 3; i++) box(0, i * 9, -1, 85, 4, 20, titanium, METAL);
    box(0, 0, 12, 126, 138, 5, carbon, WOVEN, 0, 25);
    box(0, 0, 15, 124, 135, 1.6, steel, METAL, 0, 25);
    box(0, 0, 16.6, 121, 132, 2.5, black, WOVEN, 0, 25);
    for (const s of [-1, 1]) for (const t of [-1, 1]) bolt(44 * s, 48 * t, 18, 3.4);
    function circuit(width, length, z, col) {
      box(0, 0, z, width, length, 3, col, SATIN, 0, 5);
      for (const s of [-1, 1]) {
        for (let j = -4; j <= 4; j++) {
          box(s * (width / 2 - 6), j * 6, z + 3, 5, 3, 3, steel, METAL);
          box(s * (width / 2 - 7), j * 6, z + 4.7, 2.6, 3.1, 1, black);
        }
        for (const t of [-1, 1]) {
          rod(
            [s * (width / 2 - 8), t * (length / 2 - 7), z - 9],
            [s * (width / 2 - 8), t * (length / 2 - 7), z],
            2.6,
            gold,
            METAL,
            6
          );
          bolt(s * (width / 2 - 8), t * (length / 2 - 7), z + 1.6);
        }
      }
      for (let j = -3; j <= 3; j++) box(0, j * 5, z + 1.65, width - 24, 1, 0.2, copper, METAL);
      box(-5, -5, z + 4, 28, 28, 4, black, SATIN, 0, 2);
      box(-5, -5, z + 6.5, 22, 22, 1.5, titanium, METAL);
      for (const s of [-1, 1]) box(11 * s, length / 2 - 5, z + 5.3, 17, 12, 8, titanium, METAL, 0, 2);
    }
    layer = 33;
    circuit(94, 103, 25, pcb);
    layer = 71;
    circuit(76, 82, 39, carbon);
    box(0, -2, 45, 48, 51, 10, black, RUBBER, 0, 5);
    box(0, -2, 50.5, 40, 43, 1.5, steel, METAL, 0, 4);
    // Faceted, vented anodised cover with raised SG lettering
    layer = 143;
    const cut = (w, l, c) => outline(0, 0, w, l, 0, c);
    shell([
      [cut(111, 125, 21), 29, black],
      [cut(115, 128, 21), 35, titanium, METAL],
      [cut(115, 128, 21), 38, orange, LED],
      [cut(112, 126, 20), 40, gold, METAL],
      [cut(112, 126, 20), 48, carbon],
      [cut(91, 105, 16), 59, 0x464950, METAL],
      [cut(86, 100, 14), 61, carbon, WOVEN],
    ]);
    box(0, 0, 61.33, 66, 86, 1, black, SATIN, 0, 11);
    box(0, 1, 61.97, 60, 79, 1, 0x24282f, METAL, 0, 9);
    for (const s of [-1, 1]) {
      for (let i = -3; i <= 3; i++) box(s * 38, i * 8, 61, 6, 4, 1.4, obsidian, RUBBER, 0, 1.3);
      for (let j = 0; j < 3; j++) {
        box(s * (10 + j * 6), 32, 62.6, 3.3, 5, 0.5, j === 0 ? orange : steel, LED);
        box(s * (10 + j * 6), -32, 62.6, 3.3, 5, 0.5, j === 0 ? orange : steel, LED);
      }
      for (const t of [-1, 1]) bolt(s * 29, t * 44, 61, 2.4);
      box(s * 30, 63, 42, 12, 3, 3, orange, LED);
      lamp([s * 30, 65, 42], 11);
    }
    const lettering = [
      '11110 01111',
      '10000 10000',
      '10000 10000',
      '11110 10111',
      '00010 10001',
      '00010 10001',
      '11110 01111',
    ];
    lettering.forEach((line, i) => {
      for (const m of line.matchAll(/1+/g))
        box(
          (m.index + (m[0].length - 1) * 0.5 - 5) * 4.5,
          (i - 3) * 4,
          62.95,
          4.5 * m[0].length,
          4.05,
          1.1,
          silver,
          METAL
        );
    });
    // Twin landing rails, vibration mounts and a forward camera on a gimbal
    layer = -51;
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        const p = [37 * s, 42 * t, -21],
          q = [68 * s, 71 * t, -90];
        rod(p, q, 5, carbon, WOVEN);
        rod(p, mix(p, q, 0.25), 7.5, titanium, METAL);
        rod(mix(p, q, 0.2), mix(p, q, 0.26), 7.65, orange);
        rod(q, mix(p, q, 0.83), 6.6, black);
        rod([68 * s, 71 * t - 8, -90], [68 * s, 71 * t + 8, -90], 8, black);
        rod([68 * s, 88 * t, -90], [68 * s, 96 * t, -90], 5.75, orange);
        rod([68 * s, 96 * t, -90], [68 * s, 104 * t, -85], 5.6, black);
      }
      rod([68 * s, -88, -90], [68 * s, 88, -90], 5.5, titanium, METAL, 12);
    }
    layer = -17;
    box(0, 10, -26, 78, 95, 13, black, RUBBER, 0, 9);
    box(0, 50, -34, 62, 35, 8, carbon, METAL, 0, 5);
    for (const s of [-1, 1]) {
      box(s * 25, 52, -49, 6, 21, 33, titanium, METAL, 0, 3);
      rod([s * 19, 54, -59], [s * 31, 54, -59], 10, black, METAL, 16);
      rod([s * 30, 54, -59], [s * 32, 54, -59], 7, gold, METAL, 16);
    }
    box(0, 51, -59, 42, 37, 37, carbon, METAL, 0, 5);
    lathe(
      [0, 67, -59],
      forward,
      [
        [0, 19, black],
        [6, 19, titanium, METAL],
        [7, 18, orange],
        [9, 18, gold, METAL],
        [10, 17, black],
        [18, 17, black],
        [19, 16, steel, METAL],
        [20, 14, black],
        [20.6, 12, 0x345269, GLASS],
        [22.8, 9, 0x123b62, GLASS],
        [23.8, 6, 0x101528, GLASS],
        [24, 4, 0x0c1429],
      ],
      28
    );
    rod([3, 90.1, -55], [3, 91.2, -55], 1.9, 0x90eaff, LED);
    // Small navigation aerial on the aft fuselage
    layer = 50;
    rod([0, -68, 10], [0, -87, 79], 2.4, titanium, METAL);
    lathe(
      [0, -87, 76],
      up,
      [
        [0, 12, black],
        [3, 17, black],
        [7, 17, orange],
        [8, 16, titanium, METAL],
        [12, 13, carbon],
      ],
      20
    );
    // Recessed truss arms, ESC wiring, outrunners and two-bladed rotors
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        const x = s * 156,
          y = t * 156,
          u = [s / Math.SQRT2, t / Math.SQRT2, 0],
          v = [-u[1], u[0], 0],
          angle = Math.atan2(t, s);
        const pos = (a, b, h) => add(add(mul(u, a), mul(v, b)), [0, 0, h]);
        const armCol = t > 0 ? orange : 0x474b52;
        layer = 0;
        function beam(a, b, side, width, z, height, mat, col) {
          const p = pos((a + b) / 2, side, z);
          box(p[0], p[1], p[2], b - a, width, height, col, mat, angle, 1.2);
        }
        for (const r of [-1, 1]) {
          beam(48, 224, r * 12, 5.4, -9, 5, SATIN, armCol);
          beam(48, 224, r * 12, 5.4, 9, 5, SATIN, armCol);
          for (let i = 0; i < 8; i++) {
            const dist = 62 + i * 18;
            rod(pos(dist, r * 12, i % 2 ? -8 : 8), pos(dist + 18, r * 12, i % 2 ? 8 : -8), 2.2, armCol, SATIN, 5);
          }
        }
        beam(57, 218, 0, 20, -9, 3, WOVEN, carbon);
        beam(48, 114, 0, 28, 9, 6, WOVEN, carbon);
        beam(90, 105, 0, 30, 12.2, 0.7, SATIN, t < 0 ? orange : 0x181b1f);
        for (let j = 0; j < 3; j++) beam(68 + j * 6, 71 + j * 6, 0, 29, 12.4, 1, METAL, steel);
        for (let i = -1; i <= 1; i++) {
          const path = [pos(79, i * 5, 8), pos(122, i * 5, 0), pos(182, i * 5, -1), pos(207, i * 4, 8)];
          for (let j = 1; j < path.length; j++) rod(path[j - 1], path[j], 1.7, i === -1 ? copper : obsidian);
        }
        for (const c of [118, 164, 194]) beam(c - 2, c + 2, 0, 28, 9, 5, METAL, titanium);
        lathe(
          [x, y, 0],
          up,
          [
            [-19, 11, black],
            [-16, 16, titanium, METAL],
            [-12, 19, armCol],
            [-9, 19, armCol],
            [-7, 19, orange, LED],
            [8, 19, black],
            [11, 18, titanium, METAL],
          ],
          24
        );
        lamp([x, y, -8], 25);
        layer = 34;
        lathe(
          [x, y, 0],
          up,
          [
            [11, 17, black],
            [14, 19, titanium, METAL],
            [16, 19, orange, LED],
            [17, 18, black],
            [21, 17, black],
            [26, 17, copper, METAL],
            [27, 19, steel, METAL],
            [38, 19, carbon, METAL],
            [40, 18, steel, METAL],
            [42, 15, 0x282d32, METAL],
            [43, 8, black],
            [49, 6, steel, METAL],
          ],
          28
        );
        for (let i = 0; i < 16; i++) {
          const a = (i * TAU) / 16,
            c = cos(a),
            d = sin(a);
          box(x + 17 * c, y + 17 * d, 23.5, 2, 3.2, 6, gold, METAL, a);
          box(x + 19 * c, y + 19 * d, 33, 1.1, 2.5, 7.2, obsidian, RUBBER, a);
          if (i % 2 === 0) box(x + 10 * c, y + 10 * d, 42.65, 6.8, 3.5, 1.2, obsidian, RUBBER, a, 0.8);
        }
        layer = 75;
        rotor = rotors.push([x, y, s * t, angle + (s * t > 0 ? -0.68 : 0.58)]) - 1;
        for (const sign of [-1, 1]) {
          // Chord and pitch taper along each blade. Opposite arms counter-rotate.
          const blade = [
            [3, 5, 0, 1],
            [12, 7, 0, 2],
            [30, 11, 1, 3.6],
            [52, 13, 2, 3.3],
            [77, 11.5, 3.7, 2.7],
            [98, 9, 6, 2],
            [101, 8.4, 6.4, 1.9],
            [104, 8, 7.1, 1.75],
            [113, 6.4, 9, 1.4],
            [118, 3, 11, 1.1],
            [119, 0.3, 11.5, 0.7],
          ];
          let last;
          blade.forEach(([r, w, offset, pitch], i) => {
            let edge = [
              [-1, -1],
              [-0.65, -0.23],
              [0.11, 0.47],
              [0.82, 0.88],
              [1, 0.89],
              [0.85, 0.32],
              [-0.75, -1.09],
            ];
            const ring = edge.map(([a, b], j) => [
              x + sign * r,
              y + sign * s * t * (a * w + offset),
              50 + b * pitch + (j >= 5 ? -1.2 : 0),
            ]);
            if (i)
              for (let k = 0; k < ring.length; k++) {
                const h = (k + 1) % ring.length;
                const tint =
                  i === 6 || i >= 8
                    ? k <= 2
                      ? orange
                      : gold
                    : k === 3
                      ? steel
                      : k === 0
                        ? 0x747981
                        : k === 1
                          ? 0x3f434c
                          : k === 2
                            ? 0x343842
                            : 0x17191f;
                panel([last[k], ring[k], ring[h], last[h]], tint, i < 6 ? WOVEN : SATIN);
              }
            last = ring;
          });
        }
        lathe(
          [x, y, 0],
          up,
          [
            [46, 9, black],
            [53, 9, titanium, METAL],
            [55, 8, orange],
            [56, 7, steel, METAL],
            [61, 4, black, METAL],
          ],
          12
        );
        bolt(x, y, 61, 3.5);
        rotor = -1;
      }
    return { verts: new Float32Array(data), faces: new Uint32Array(faces), lights, rotors };
  }

  // Project the meshes once per frame and resolve intersecting parts with a
  // depth buffer. The second pass adds contact shadows and highlights at edges.
  let cached;
  function makeRenderer(W, H, out) {
    const { verts, faces, lights, rotors } = cached || (cached = airframe());
    const screen = new Float32Array(verts.length),
      depth = new Float32Array(W * H);
    const empty = -9000;
    const raster = new Uint8ClampedArray(out.buffer);
    const bounds = new Int32Array(H * 2);
    function triangle(i, j, k, color, mat) {
      const ax = screen[i],
        ay = screen[i + 1],
        bx = screen[j],
        by = screen[j + 1],
        cx = screen[k],
        cy = screen[k + 1];
      const dx = bx - ax,
        dy = by - ay,
        ex = cx - ax,
        ey = cy - ay,
        area = dx * ey - ex * dy;
      if (abs(area) < 0.03) return;
      const xmin = max(0, Math.ceil(min(ax, bx, cx))),
        xmax = min(W - 1, Math.floor(max(ax, bx, cx)));
      const ymin = max(0, Math.ceil(min(ay, by, cy))),
        ymax = min(H - 1, Math.floor(max(ay, by, cy)));
      const du = ey / area,
        dv = -dy / area;
      const r = color >> 16,
        g = (color >> 8) & 255,
        b = color & 255;
      const reflect =
        mat === METAL ? 0.97 : mat === GLASS ? 1.6 : mat === RUBBER ? 0.1 : mat === WOVEN ? 0.36 : 0.32;
      const lit = mat === LED;
      const za = screen[i + 2],
        zu = screen[j + 2] - za,
        zv = screen[k + 2] - za;
      const shade = screen[i + 3],
        su = screen[j + 3] - shade,
        sv = screen[k + 3] - shade;
      const highlight = screen[i + 4],
        hu = screen[j + 4] - highlight,
        hv = screen[k + 4] - highlight;
      const rim = screen[i + 5],
        ru = screen[j + 5] - rim,
        rv = screen[k + 5] - rim;
      for (let y = ymin; y <= ymax; y++) {
        let u = ((xmin - ax) * ey - (y - ay) * ex) / area,
          v = (dx * (y - ay) - dy * (xmin - ax)) / area;
        for (let x = xmin, p = W * y + x; x <= xmax; x++, p++, u += du, v += dv) {
          if (u < -0.00001 || v < -0.00001 || u + v > 1.00001) continue;
          const z = za + u * zu + v * zv;
          if (z < depth[p] - 0.0001) continue;
          depth[p] = z;
          if (x < bounds[2 * y]) bounds[2 * y] = x;
          if (x > bounds[2 * y + 1]) bounds[2 * y + 1] = x;
          let value = lit ? 1.3 : shade + u * su + v * sv;
          const spec = lit ? 25 : (highlight + u * hu + v * hv) * reflect;
          const back = lit ? 0 : (rim + u * ru + v * rv) * (0.5 + reflect * 0.6);
          let grain = (((x * 113 + y * 191 + x * y * 17) & 31) - 15.5) * 0.19;
          if (mat === WOVEN) grain += ((x + y) % 5 < 2 ? 2 : -2) + ((x - y + W) % 5 < 2 ? 1.4 : -1.4);
          const idx = p * 4;
          raster[idx] = value * r + spec * 0.95 + back + grain;
          raster[idx + 1] = value * g + spec + back * 0.44 + grain;
          raster[idx + 2] = value * b + spec * 1.075 + back * 0.15 + grain;
          raster[idx + 3] = 255;
        }
      }
    }
    function gloss(px, py, radius, tint, amount) {
      const x0 = max(0, Math.floor(px - radius)),
        x1 = min(W - 1, Math.ceil(px + radius));
      const y0 = max(0, Math.floor(py - radius)),
        y1 = min(H - 1, Math.ceil(py + radius));
      const red = tint >> 16,
        green = (tint >> 8) & 255,
        blue = tint & 255;
      for (let j = y0; j <= y1; j++)
        for (let i = x0; i <= x1; i++) {
          const d = ((i - px) ** 2 + (j - py) ** 2) / radius ** 2;
          if (d >= 1) continue;
          const v = (amount * (1 - d) ** 3) / (1 + 7 * d),
            p = 4 * (j * W + i),
            q = raster[p + 3] / 255;
          if (q === 1) {
            raster[p] += red * v;
            raster[p + 1] += green * v;
            raster[p + 2] += blue * v;
          } else {
            const a = min(1, q + v);
            raster[p] = (raster[p] * q + red * v) / a;
            raster[p + 1] = (raster[p + 1] * q + green * v) / a;
            raster[p + 2] = (raster[p + 2] * q + blue * v) / a;
            raster[p + 3] = 255 * a;
          }
        }
    }
    let lastFloor = new Uint32Array(W * H),
      floorKey;
    function floor(scale, c, s, cy) {
      const key = Math.round(s * 30) + Math.round(scale * 60) * 1000;
      if (key === floorKey) {
        out.set(lastFloor);
        return;
      }
      floorKey = key;
      out.fill(0);
      const base = cy + 128 * c * scale;
      for (let y = max(0, (base - 265 * scale * s) | 0); y < min(H, base + 265 * scale * s); y++) {
        const yy = (y - base) / (scale * s);
        for (let x = max(0, (W * 0.5 - 270 * scale) | 0); x < min(W, W * 0.5 + 270 * scale); x++) {
          const xx = (x - W * 0.5) / scale,
            r2 = yy * yy + xx * xx;
          if (r2 > 68500) continue;
          const r = sqrt(r2),
            a = Math.atan2(yy, xx);
          const soft = max(0, 1 - abs(r - 169) / 92);
          let gain = soft * soft * 0.13;
          if (abs(r - 183) < 1.2 / scale) gain += 0.2;
          if (abs(r - 174) < 1.6 / scale && cos(a * 64) > 0.28) gain += 0.38;
          if (abs(r - 154) < 0.88 / scale && sin(4 * a + 0.8) > -0.15) gain += 0.31;
          if (abs(r - 229) < 0.75 / scale && sin(6 * a) > 0.2) gain += 0.15;
          if (abs(r - 200) < 10 && (sin(4 * a) > 0.9995 || sin(4 * a) < -0.9995)) gain += 0.45;
          if (gain > 0.001) out[y * W + x] = ((min(1, gain) * 255) << 24) | 0x2178ff;
        }
      }
      lastFloor.set(out);
    }
    return function draw(
      yaw = -0.37,
      elevation = 0.57,
      open = 0,
      t = 0,
      part = -1,
      bank = 0,
      boost = 0,
      flight = false
    ) {
      const cy = cos(yaw),
        sy = sin(yaw),
        sp = sin(elevation),
        cp = cos(elevation);
      const scale = min(W / (722 + 24 * open), H / (max(510, sp * 700 + 128 * cp) + open * 68));
      const center = H * 0.5 + (8 + 20 * open) * scale;
      const cx = W * 0.5;
      const lift = sin(t * 1.43) * 5;
      const cb = cos(bank),
        sb = sin(bank);
      const phase = t * 0.74;
      const blades = rotors.map(([x, y, sign, start]) => {
        const a = start + sign * (phase + (boost * (cy * x - sy * y)) / 198);
        return [x, y, cos(a), sin(a)];
      });
      if (flight) out.fill(0);
      else floor(scale, cp, sp, center);
      depth.fill(empty);
      for (let j = 0; j < H; j++) {
        bounds[2 * j] = W;
        bounds[2 * j + 1] = -1;
      }
      for (let i = 0; i < verts.length; i += 8) {
        let x = verts[i],
          y = verts[i + 1],
          z = verts[i + 2] + verts[i + 6] * open + lift;
        let vx = verts[i + 3],
          vy = verts[i + 4],
          vz = verts[i + 5];
        const spin = verts[i + 7];
        if (spin >= 0) {
          const f = blades[spin],
            a = f[2],
            b = f[3],
            tx = x - f[0],
            ty = y - f[1],
            ux = vx;
          x = f[0] + tx * a - ty * b;
          y = f[1] + tx * b + ty * a;
          vx = ux * a - vy * b;
          vy = ux * b + vy * a;
        }
        const sideX = cy * x - sy * y;
        const right = sideX * cb + z * sb,
          front = sy * x + cy * y;
        z = z * cb - sideX * sb;
        const zz = front * cp + z * sp;
        const factor = (scale * 1750) / (1750 - zz);
        screen[i] = cx + right * factor;
        screen[i + 1] = center + (sp * front - cp * z) * factor;
        screen[i + 2] = zz;
        let nx = cy * vx - sy * vy,
          ny = sy * vx + cy * vy,
          nz = vz;
        const sideN = nx;
        nx = nx * cb + nz * sb;
        nz = nz * cb - sideN * sb;
        let ndv = ny * cp + nz * sp;
        if (ndv < 0) {
          ndv = -ndv;
          nx = -nx;
          ny = -ny;
          nz = -nz;
        }
        const main = max(0, -0.42 * nx + 0.3 * ny + 0.855 * nz);
        const side = max(0, 0.82 * nx - 0.42 * ny + 0.38 * nz);
        const sheen = max(0, -0.44 * nx + 0.64 * ny + 0.63 * nz);
        const stripe = max(0, 0.94 * nx + 0.18 * ny + 0.29 * nz);
        const edge = max(0, 1 - ndv);
        screen[i + 3] = 0.34 + main * 0.87 + side * 0.5;
        screen[i + 4] = 15 * main ** 5 + 128 * sheen ** 30 + 88 * stripe ** 22 + 34 * edge ** 4;
        screen[i + 5] = 100 * max(0, 0.83 * nx - 0.24 * ny + 0.49 * nz) ** 8 + 36 * edge ** 4;
      }
      for (let i = 0; i < faces.length; i += 5) {
        const v = faces[i] * 8;
        let color = faces[i + 3],
          material = faces[i + 4];
        if (part >= 0) {
          const layer = verts[v + 6];
          const target = part === 0 ? layer === 33 : part === 1 ? layer === 71 : layer === 34 || layer === 75;
          const r = color >> 16,
            g = (color >> 8) & 255,
            b = color & 255;
          if (target) {
            color = (min(255, 112 + r) << 16) | (min(255, 59 + g) << 8) | min(255, 17 + b);
            if (layer === 75 || r < 64) material = LED;
          } else {
            const grey = r * 0.3 + g * 0.49 + b * 0.21;
            color = ((grey * 0.59) << 16) | ((grey * 0.65) << 8) | Math.round(grey * 0.78);
            material = SATIN;
          }
        }
        triangle(v, faces[i + 1] * 8, faces[i + 2] * 8, color, material);
      }
      // An indirect occlusion pass keeps thin wires, gaps and rotor edges legible.
      const step = max(2, Math.round(6 * scale)),
        near = max(1, Math.round(1.05 * scale));
      const rays = [1, -1, W, -W];
      for (let y = 0; y < H; y++)
        for (let x = bounds[2 * y], p = W * y + x; x <= bounds[2 * y + 1]; x++, p++) {
          const z = depth[p];
          if (z === empty) continue;
          let dark = 0,
            light = 0;
          for (let j = 0; j < 4; j++) {
            const d = depth[p + step * rays[j]] - z;
            if (d > 3 && d < 98) dark += 0.12 * (1 - d / 120);
            if (z - depth[p + near * rays[j]] > 7) light += j % 2 === 0 ? 10 : 43;
          }
          const k = p * 4;
          raster[k] = raster[k] * (1 - dark) + light;
          raster[k + 1] = raster[k + 1] * (1 - dark) + light * 0.96;
          raster[k + 2] = raster[k + 2] * (1 - dark) + light * 0.91;
        }
      for (const [x, y, z0, r, layer, color] of lights) {
        if (part >= 0) continue;
        const right = cy * x - sy * y,
          alt = z0 + layer * open + lift,
          z = alt * cb - right * sb,
          front = sy * x + cy * y,
          zz = front * cp + z * sp;
        const factor = (scale * 1750) / (1750 - zz);
        const px = cx + (right * cb + alt * sb) * factor,
          py = center + (sp * front - cp * z) * factor;
        if (depth[(py | 0) * W + (px | 0)] > zz + 38) continue;
        gloss(px, py, r * scale, color, 0.72 + 0.09 * sin(t * 2.3));
      }
      if (part >= 0) {
        function aura(x, y, h, r) {
          const front = sy * x + cy * y,
            z = h + lift,
            factor = (scale * 1750) / (1750 - front * cp - z * sp);
          gloss(
            cx + (cy * x - sy * y) * factor,
            center + (sp * front - cp * z) * factor,
            r * factor,
            0xff791c,
            0.58
          );
        }
        if (part === 2) for (const [x, y] of rotors) aura(x, y, 27 + 34 * open, 52);
        else if (part === 0) aura(0, 24, 25 + 33 * open, 76);
        else aura(0, 22, 40 + 71 * open, 65);
      }
    };
  }

  window.f450Renderer = makeRenderer;
  window.mountDrone = function mountDrone(container) {
    const canvas = document.createElement('canvas');
    canvas.style.cssText =
      'position:absolute;inset:0;display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab;user-select:none;outline-offset:-4px';
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'button');
    canvas.setAttribute(
      'aria-label',
      'Autonomous drone. Toggle separated layers with Enter or Space. Use the arrow keys to rotate and Home to reset.'
    );
    canvas.setAttribute('aria-pressed', 'false');
    container.appendChild(canvas);
    const g = canvas.getContext('2d'),
      reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const events = new AbortController();
    const listen = (o, name, cb) => o.addEventListener(name, cb, { signal: events.signal });
    let buffer,
      draw,
      frame = 0,
      last = 0,
      elapsed = 0,
      drag = null,
      visible = true,
      paused = false,
      disposed = false;
    let yaw = -0.37,
      elevation = 0.57,
      opened = 0,
      spread = 0,
      hover = 0,
      yawDisplayed = yaw;
    let highlight = -1,
      gustStart = 0,
      afterGust = null;
    function setSpread(value) {
      opened = value;
      canvas.setAttribute('aria-pressed', String(Boolean(value)));
      last = 0;
      request();
    }
    function endGust() {
      if (!afterGust) return;
      const done = afterGust;
      afterGust = null;
      setSpread(1);
      done();
    }
    const moving = () => !paused && !reduced.matches && !drag;
    function request() {
      if (!frame && !disposed && draw && visible && !document.hidden) frame = requestAnimationFrame(update);
    }
    function update(now) {
      frame = 0;
      if (!visible || disposed || document.hidden || !draw) return;
      const auto = moving();
      const step = abs(spread - opened) > 0.001;
      if (auto && !step && last && now - last < 39) {
        request();
        return;
      }
      const delta = last ? min(0.08, (now - last) * 0.001) : 0;
      last = now;
      if (auto) {
        elapsed += delta;
        const target = yaw + 0.116 * sin(elapsed * 0.51) + hover;
        yawDisplayed += (target - yawDisplayed) * (1 - Math.exp(-delta * 5.6));
      } else yawDisplayed = yaw;
      if (!step || paused || reduced.matches) spread = opened;
      else spread += (opened - spread) * (1 - Math.exp(-delta * 6.8));
      const age = afterGust ? max(0, elapsed - gustStart - 0.78) : 0;
      // A short, damped, illustrative response to a sideways gust.
      const phase = age * 5;
      const bank = age > 0 ? 0.425 * sin(phase) * Math.exp(-age * 1.72) : 0;
      const boost = age > 0 ? 0.34 * (1 - cos(phase)) * Math.exp(-age * 1.72) : 0;
      const accent = afterGust ? (age < 0.32 ? -1 : age < 0.8 ? 2 : 1) : highlight;
      draw(yawDisplayed, elevation, spread, elapsed, accent, bank, boost);
      if (age > 2.62) endGust();
      g.putImageData(buffer, 0, 0);
      if (auto || spread !== opened) request();
    }
    function size() {
      const w = container.clientWidth,
        h = container.clientHeight;
      if (!w || !h) return;
      const ratio = min(2, window.devicePixelRatio || 1, 1080 / max(w, h));
      const W = Math.round(w * ratio),
        H = Math.round(h * ratio);
      if (draw && canvas.width === W && canvas.height === H) return;
      canvas.width = W;
      canvas.height = H;
      buffer = g.createImageData(W, H);
      draw = makeRenderer(W, H, new Uint32Array(buffer.data.buffer));
      last = 0;
      request();
    }
    function toggle() {
      endGust();
      opened = 1 - opened;
      canvas.setAttribute('aria-pressed', String(!!opened));
      last = 0;
      request();
    }
    function down(e) {
      if (e.button !== 0 || !e.isPrimary) return;
      endGust();
      yaw = yawDisplayed;
      hover = 0;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, elevation, moved: false };
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
    }
    function move(e) {
      if (drag && drag.id === e.pointerId) {
        const dx = e.clientX - drag.x,
          dy = e.clientY - drag.y;
        if (hypot(dx, dy) > 5) drag.moved = true;
        if (drag.moved) {
          yaw = drag.yaw + (dx * 5.2) / container.clientWidth;
          yawDisplayed = yaw;
          elevation = clamp(drag.elevation - (dy * 1.35) / container.clientHeight, 0.22, 1.17);
          request();
        }
      } else if (e.pointerType === 'mouse' && moving()) {
        hover = ((e.clientX - canvas.getBoundingClientRect().left) / container.clientWidth - 0.5) * 0.32;
      }
    }
    function release(e) {
      if (!drag || drag.id !== e.pointerId) return;
      const click = !drag.moved && e.type === 'pointerup' && hypot(e.clientX - drag.x, e.clientY - drag.y) <= 5;
      canvas.style.cursor = 'grab';
      drag = null;
      last = 0;
      if (click) toggle();
      else request();
    }
    listen(canvas, 'pointerdown', down);
    listen(canvas, 'pointermove', move);
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(canvas, event, release);
    listen(canvas, 'pointerleave', () => {
      hover = 0;
    });
    listen(canvas, 'click', (e) => {
      if (e.detail === 0) toggle();
    });
    listen(canvas, 'keydown', (e) => {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      switch (e.key) {
        case 'Enter':
        case ' ':
          if (!e.repeat) toggle();
          break;
        case 'ArrowRight':
          yaw += 0.25;
          break;
        case 'ArrowLeft':
          yaw -= 0.25;
          break;
        case 'ArrowUp':
          elevation = min(1.17, elevation + 0.1);
          break;
        case 'ArrowDown':
          elevation = max(0.22, elevation - 0.1);
          break;
        case 'Home':
          endGust();
          yaw = -0.37;
          elevation = 0.57;
          elapsed = 0;
          hover = 0;
          opened = 0;
          canvas.setAttribute('aria-pressed', 'false');
          break;
        default:
          return;
      }
      e.preventDefault();
      yawDisplayed = yaw;
      last = 0;
      request();
    });
    const resize = new ResizeObserver(size);
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      last = 0;
      request();
    });
    resize.observe(container);
    view.observe(container);
    listen(document, 'visibilitychange', () => {
      last = 0;
      request();
    });
    listen(reduced, 'change', () => {
      last = 0;
      request();
    });
    size();
    return {
      inspect(index) {
        endGust();
        highlight = index;
        elevation = highlight < 0 ? 0.57 : 0.39;
        yaw = -0.37;
        hover = 0;
        setSpread(index < 0 ? 0 : 1);
      },
      gust(onFinish) {
        if (paused || reduced.matches) {
          onFinish();
          return;
        }
        gustStart = elapsed;
        afterGust = onFinish;
        setSpread(0);
      },
      endGust,
      setPaused(value) {
        if (!!value === paused) return;
        paused = !!value;
        if (paused) {
          yaw = yawDisplayed;
          hover = 0;
        }
        last = 0;
        request();
      },
      dispose() {
        disposed = true;
        cancelAnimationFrame(frame);
        view.disconnect();
        resize.disconnect();
        events.abort();
        canvas.remove();
        draw = buffer = null;
      },
    };
  };
})();
