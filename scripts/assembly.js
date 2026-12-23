/* A floating four-layer processor. All surface maps are generated locally. */
(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const rectPath = (p, r, b) => {
    const q = r - b;
    p.beginPath();
    p.moveTo(-q, -r);
    p.lineTo(q, -r);
    p.lineTo(r, -q);
    p.lineTo(r, q);
    p.lineTo(q, r);
    p.lineTo(-q, r);
    p.lineTo(-r, q);
    p.lineTo(-r, -q);
    p.closePath();
  };
  const stops = (g, colors) => {
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  };
  const ramp = (p, x, y, u, v, ...colors) => stops(p.createLinearGradient(x, y, u, v), colors);
  const fill = (p, color, x, y, w, h) => {
    p.fillStyle = color;
    p.fillRect(x, y, w, h);
  };
  const stroke = (p, color, weight) => {
    p.strokeStyle = color;
    p.lineWidth = weight;
    p.stroke();
  };
  const circle = (p, color, x, y, r) => {
    p.beginPath();
    p.arc(x, y, r, 0, TAU);
    p.fillStyle = color;
    p.fill();
  };
  function haze(p, x, y, w, h, ...colors) {
    p.save();
    p.translate(x, y);
    p.scale(w, h);
    fill(p, stops(p.createRadialGradient(0, 0, 0, 0, 0, 1), colors), -1, -1, 2, 2);
    p.restore();
  }
  function texture(w, h, render, dpr = 2) {
    const image = document.createElement('canvas');
    image.width = w * dpr;
    image.height = h * dpr;
    const p = image.getContext('2d');
    p.scale(dpr, dpr);
    render(p);
    return image;
  }
  function fourWays(p, draw) {
    p.save();
    for (let i = 0; i < 4; i++) {
      draw(i);
      p.rotate(Math.PI / 2);
    }
    p.restore();
  }
  // Parallel traces that make two 45-degree turns between a via and the die.
  function traces(p, radius, count, length, random, bright) {
    fourWays(p, () => {
      for (let i = 0; i < count; i++) {
        const x = (i - count / 2) * ((radius * 1.66) / count);
        const y = radius - 4 - random() * 11;
        const turn = radius - length * (0.32 + (Math.floor(i / 8) % 3) * 0.09);
        const dx = -(Math.sign(x) || 1) * (7 + (Math.floor(i / 8) % 3) * 6);
        const color = random() > 0.9 ? bright : random() > 0.5 ? '#d76a2e99' : '#b995725c';
        p.beginPath();
        p.moveTo(x, y);
        p.lineTo(x, turn);
        p.lineTo(x + dx, turn - Math.abs(dx));
        p.lineTo(x + dx, radius - length);
        stroke(p, color, random() < 0.3 ? 1.2 : 0.65);
        circle(p, color, x, y, random() < 0.15 ? 1.8 : 1.05);
      }
    });
  }

  // The cap uses geometric outlines so its engraving is independent of local fonts.
  function cap(p, r, bevel, random) {
    fill(
      p,
      ramp(
        p,
        -r * 0.8,
        -r,
        r * 0.8,
        r,
        '#26282b',
        '#404247',
        '#282a30',
        '#1d1f23',
        '#111217',
        '#191a1f',
        '#292a2d'
      ),
      -r,
      -r,
      r * 2,
      r * 2
    );
    haze(p, -r * 0.8, -r * 0.65, r * 1.2, r, '#9399a040', '#45454c00');
    for (let i = 0; i < 2100; i++) {
      const x = random() * 2 * r - r;
      fill(p, random() > 0.5 ? '#ffffff0a' : '#00000010', x, random() * 2 * r - r, 30 + random() * r, 0.38);
    }
    rectPath(p, r - 7, bevel - 3);
    stroke(p, '#07090c', 2.3);
    stroke(p, '#b8bcbf57', 0.9);
    fourWays(p, () => {
      for (let k = -6; k <= 6; k++) fill(p, k % 3 ? '#cbcbc668' : '#f1ddc6a0', k * 5, r - 17, 0.9, k % 3 ? 2.5 : 4);
      p.beginPath();
      p.moveTo(r - 45, r - 15);
      p.lineTo(r - 27, r - 15);
      p.lineTo(r - 15, r - 27);
      p.lineTo(r - 15, r - 45);
      stroke(p, '#b4a39091', 1.2);
      circle(p, '#0c0d10', r - 28, r - 28, 4.4);
      circle(p, '#80684e', r - 28, r - 28, 2.3);
      circle(p, '#ffcb8c', r - 28.5, r - 28.6, 1);
    });
    p.beginPath();
    p.moveTo(-119, -129);
    p.lineTo(-105, -129);
    p.lineTo(-119, -115);
    p.fillStyle = '#ffa657';
    p.fill();
    for (let x = 69; x < 125;) {
      const width = random() * 2.4 + 0.7;
      fill(p, '#aaa9a2', x, 107, width, 14);
      x += width + 1.3 + random() * 2.3;
    }
    for (let i = 0; i < 5; i++) fill(p, i ? '#8c8d91' : '#fc843a', -119 + 7 * i, 117, 4, 4);
    const mark = new Path2D(
      'M-8 -50H-65L-86 -29V-4L-71 11H-29V29H-83V50H-24L-7 33V6L-23 -10H-64V-29H-8Z ' +
        'M85 -50H27L6 -29V31L25 50H85V-9H46V11H63V29H33L28 24V-23L34 -29H85Z'
    );
    p.save();
    p.transform(1, 0, -0.07, 1, 0, -2);
    p.strokeStyle = '#0f1014';
    p.lineWidth = 4;
    p.stroke(mark);
    p.translate(0, 1.6);
    p.strokeStyle = '#bfc2c7';
    p.lineWidth = 0.9;
    p.stroke(mark);
    p.fillStyle = ramp(p, -89, -50, 68, 79, '#fffffa', '#9da1a8', '#e5e7e9', '#acaeb3', '#f5eee6');
    p.fill(mark);
    p.restore();
  }

  function makeLayer(id, r, bevel, thick, random) {
    const width = r * 2,
      side = width - bevel * 2;
    const lid = id === 3,
      glass = id === 2;
    const top = texture(width, width, (p) => {
      p.translate(r, r);
      rectPath(p, r, bevel);
      p.clip();
      if (lid) return cap(p, r, bevel, random);
      fill(
        p,
        ramp(
          p,
          -r,
          -r,
          r,
          r,
          ...(glass
            ? ['#d84006', '#ffd399', '#f66f0b', '#c44a0c']
            : ['#4b423c', '#15161b', '#393334', '#100f13', '#423226'])
        ),
        -r,
        -r,
        width,
        width
      );
      traces(p, r - 1, glass ? 66 : 78, 72, random, glass ? '#fff0d2' : '#ffae51');
      fourWays(p, () => {
        for (let x = -r + 42; x < r - 45; x += 5) {
          const y = r - 23;
          fill(p, '#110a0b', x - 1, y - 1, 4.8, 9);
          fill(p, random() > 0.65 ? '#fee2ae' : '#b99468', x, y, 2.8, 6);
        }
        for (let x = -r + 55; x < r - 55; x += 38) {
          const y = r - 53;
          fill(p, '#0d0d0e', x, y, 31, 19);
          fill(p, '#5f5753', x + 2, y + 1, 27, 1.3);
          for (let i = 0; i < 6; i++) fill(p, '#b3855b', x + 2 + i * 4.7, y + 17, 2, 4.5);
        }
        const a = r - 24;
        circle(p, '#07080a', a, a, 10);
        circle(p, ramp(p, a - 6, a - 6, a + 5, a + 6, '#fce1b7', '#a05625', '#ffe6c2'), a, a, 8.8);
        circle(p, '#20110b', a, a, 5.7);
        circle(p, '#0a0c0e', a, a - 1, 4.3);
      });
      const n = glass ? 8 : 4;
      const d = (width - 119) / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const x = -r + 60 + i * d,
            y = -r + 60 + j * d;
          fill(p, '#070708', x, y, d - 1, d - 1);
          fill(
            p,
            ramp(p, x, y, x + d, y + d, glass ? '#ffb460' : '#403539', glass ? '#bc2e08' : '#110d0d'),
            x + 1.5,
            y + 1.5,
            d - 4,
            d - 4
          );
        }
      for (const k of [2, 5, 32, 57]) {
        rectPath(p, r - k, k > 6 ? 5 : bevel);
        stroke(p, glass ? '#fff6be' : '#d67938', k === 32 ? 1.7 : 0.9);
      }
      // A thin band of light on the substrate directly beneath each upper edge.
      fourWays(p, () => {
        const edge = r - [29, 14, 9][id];
        fill(
          p,
          ramp(p, 0, edge - 35, 0, edge + 25, '#ff560000', '#fa540036', '#ff6700bb', '#ff69004a', '#ff620000'),
          -edge,
          edge - 35,
          edge * 2,
          60
        );
      });
    });
    const wall = texture(
      side,
      thick,
      (p) => {
        const colors = lid
          ? ['#5a5b5e', '#2f3038', '#17181c', '#101117', '#2b2626', '#8d4220']
          : glass
            ? ['#ffeeb5', '#ff7515', '#ff5200', '#ffe7a5', '#fa5c00']
            : ['#86532d', '#171416', '#261e1d', '#141317', '#91401e'];
        fill(p, ramp(p, 0, 0, 0, thick, ...colors), 0, 0, side, thick);
        if (lid) {
          for (let i = 0; i < side; i += 2.2) fill(p, '#05060957', i, 5, 0.8, 19);
          for (let i = 0; i < 3; i++) {
            const x = side * (0.17 + i * 0.3);
            fill(p, '#030407', x - 13, 10, 26, 7);
            for (let k = 0; k < 5; k++) fill(p, k === 2 ? '#ff7331' : '#6a4331', x - 10 + k * 4.5, 11, 1.9, 5);
          }
          fill(p, '#06080b', 0, 26, side, 3);
          fill(p, '#afa8a2', 0, 27, side, 0.6);
        } else {
          for (let i = 2; i < side - 1; i += 4.5) {
            fill(p, '#140b06a0', i - 1, 1, 4, thick - 3);
            fill(p, random() > 0.7 ? '#ffce91' : '#a76e43', i, 2, 2, thick - 5);
          }
        }
        fill(p, '#ffd7a9', 0, 0.2, side, 0.8);
        fill(p, glass ? '#fff6b5' : '#ff772a', 0, thick - 2.6, side, 1.4);
        fill(p, '#130b07', 0, thick - 1, side, 1);
        fill(
          p,
          ramp(p, 0, 0, side, 0, '#ffdda83b', '#ffffff06', '#00000082', '#ffffff12', '#00000071'),
          0,
          0,
          side,
          thick
        );
      },
      3
    );
    const pins = texture(
      side,
      27,
      (p) => {
        for (let x = 2; x < side - 1; x += 4.7) {
          const h = 24 + random() * 2;
          fill(p, '#1b0d09', x - 1, 0, 3.9, h);
          fill(p, ramp(p, x, 0, x, h, '#693117', '#c26528', '#ffc079', '#6e381f', '#ffd38b'), x, 0, 2.4, h);
          fill(p, '#fff0cc9b', x, 2, 0.8, h - 3);
        }
      },
      3
    );
    return { r, bevel, thick, side, top, wall, pins };
  }

  window.mountAssembly = function mountAssembly(container) {
    const canvas = document.createElement('canvas');
    canvas.style.cssText =
      'position:absolute;inset:0;display:block;width:100%;height:100%;cursor:grab;touch-action:pan-y;user-select:none;-webkit-tap-highlight-color:transparent';
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'button');
    canvas.setAttribute('aria-label', 'Show processor layers separately. Use arrow keys to rotate.');
    canvas.setAttribute('aria-pressed', 'true');
    container.appendChild(canvas);
    const g = canvas.getContext('2d');
    let seed = 7205;
    const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    const layers = [
      [210, 12, 18],
      [183, 9, 17],
      [169, 8, 11],
      [160, 13, 35],
    ].map(([r, b, t], id) => makeLayer(id, r, b, t, random));
    const motes = Array.from({ length: 65 }, () => [
      random() * TAU,
      230 + random() * 110,
      random(),
      0.5 + random() * 0.9,
    ]);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let w,
      h,
      pixelRatio,
      tick = 0,
      last = 0,
      frame = 0,
      visible = true,
      paused = false,
      disposed = false;
    let drag = null,
      yaw = 0.61,
      pitch = 0.56,
      azimuth = yaw,
      elevation = pitch;
    let hoverX = 0,
      hoverY = 0,
      opened = 1,
      spread = 1;

    function render() {
      const ca = Math.cos(azimuth),
        sa = Math.sin(azimuth);
      const sp = Math.sin(elevation),
        cp = Math.cos(elevation);
      // Local x and z directions projected onto the display. Positive y points up.
      const project = (x, z, y) => [x * ca - z * sa, (x * sa + z * ca) * sp - y * cp];
      const plane = (y) => g.transform(ca, sa * sp, -sa, ca * sp, 0, -y * cp);
      const lift = reduce.matches || drag ? 0 : Math.sin(tick * 0.87) * 2.5;
      const heights = [-54 - 34 * spread, -28 - 2 * spread, -5 + 30 * spread, 38 + (65 + lift) * spread];
      const first = heights[0],
        top = heights[3];
      const footprint = (Math.abs(ca) + Math.abs(sa)) * sp;
      const minY = -160 * footprint - top * cp;
      const maxY = 210 * footprint + (41 - first) * cp;
      const size = Math.min(w / 640, h / 526, (h * 0.91) / (maxY - minY));
      g.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      g.clearRect(0, 0, w, h);
      g.translate(w / 2, h / 2 - ((maxY + minY) * size) / 2 + lift * size);
      g.scale(size, size);
      haze(g, 0, 6, 322, 260, '#ff611534', '#ff5a0011', '#ff600000');
      g.save();
      plane(first - 58);

      haze(g, 0, 0, 345, 345, '#010102f2', '#010102ca', '#01010200');
      g.restore();
      for (const [t, r, f, v] of motes) {
        const a = t + tick * 0.025;
        const [x, y] = project(Math.cos(a) * r, Math.sin(a) * r, Math.sin(f * TAU + tick * 0.27) * 110);
        const brightness = clamp(1 - (Math.abs(x) - 215) / 95, 0, 1) * clamp(1 - (Math.abs(y) - 160) / 85, 0, 1);
        if (brightness <= 0) continue;
        g.globalAlpha = brightness * (0.55 + 0.4 * Math.cos(tick * 0.64 + t));
        circle(g, '#ffab5d', x, y, v);
        if (v > 1.2) haze(g, x, y, 7, 7, '#ff710060', '#ff710000');
      }
      g.globalAlpha = 1;

      for (let i = 0; i < layers.length; i++) {
        const { r, bevel: b, thick, side, wall, pins, top: map } = layers[i];
        const y = heights[i],
          base = y - thick,
          edge = r - b;
        const gap = i ? Math.max(0, base - heights[i - 1]) : 34;
        const points = [
          [-edge, -r],
          [edge, -r],
          [r, -edge],
          [r, edge],
          [edge, r],
          [-edge, r],
          [-r, edge],
          [-r, -edge],
        ];
        const faces = [];
        points.forEach(([a, d], k) => {
          const [u, v] = points[(k + 1) % 8];
          const [x1, y1] = project(u, v, y),
            [x2, y2] = project(a, d, y);
          if (x2 - x1 < 0.04) return;
          const length = k % 2 ? Math.SQRT2 * b : side;
          faces.push({ x1, y1, dx: (x2 - x1) / length, dy: (y2 - y1) / length, length, corner: k % 2 });
        });
        // Warm reflected light on the surface below.
        if (i) {
          g.save();
          plane(heights[i - 1] + 0.1);
          rectPath(g, r - 1, b);
          g.fillStyle = '#090808ba';
          g.fill();
          stroke(g, '#ff55002f', 20);
          stroke(g, '#ff640060', 8);
          g.restore();
        }
        const pinHeight = Math.min(gap * 0.76, i === 3 ? 17 : i === 2 ? 10 : 24);
        if (pinHeight > 1) {
          for (const { x1, y1, dx, dy, corner } of faces) {
            if (corner) continue;
            g.save();
            g.transform(dx, dy, 0, cp, x1, y1 + cp * thick);
            g.drawImage(pins, 0, -1, side, pinHeight + 1);
            g.restore();
          }
        }
        // Visible vertical faces, including bevels. The light changes with the viewing angle.
        for (const { x1, y1, dx, dy, length, corner } of faces) {
          g.save();
          g.transform(dx, dy, 0, cp, x1, y1);
          if (corner) {
            fill(
              g,
              ramp(g, 0, 0, length, 0, '#272528', '#87817d', '#2a2625', '#100e0f'),
              -0.2,
              -0.2,
              length + 0.4,
              thick + 0.2
            );
            fill(g, '#fa772b', 0, thick - 2.5, length, 1.5);
          } else {
            g.drawImage(wall, -0.25, -0.3, length + 0.5, thick + 0.3);
            if (dy < 0) fill(g, '#04030655', 0, 0, length, thick);
            const spec = 1 - Math.min(1, Math.abs(dy + 0.18) * 3);
            fill(g, 'rgba(255,238,220,' + spec * 0.12 + ')', 0, 0, length, thick);
          }
          g.restore();
        }
        g.save();
        plane(y);
        g.drawImage(map, -r, -r, 2 * r, 2 * r);
        rectPath(g, r - 0.65, b);
        stroke(g, ramp(g, -r, -r, r, r, '#fff4da', '#777573', '#ece6e0', '#757373', '#f6b57b'), 1.5);
        if (i === 3) {
          g.clip();
          const glint = Math.sin(azimuth * 2.1 + elevation * 3.1) * 180;
          fill(
            g,
            ramp(g, glint - 140, -50, glint + 140, 50, '#ffffff00', '#e3e8ff08', '#e3e7ff1a', '#ffffff00'),
            -r,
            -r,
            2 * r,
            2 * r
          );
        }
        g.restore();

        if (i > 0) {
          g.save();
          g.globalCompositeOperation = 'lighter';
          for (const { x1, y1, dx, dy, length, corner } of faces) {
            g.save();
            g.transform(dx, dy, 0, cp, x1, y1);
            const center = i === 2 ? thick * 0.45 : thick - 2;
            const power = i === 2 ? 1 : 0.57;
            g.globalAlpha = power;
            fill(
              g,
              ramp(
                g,
                0,
                center - 10,
                0,
                center + 17,
                '#ff420000',
                '#ff410021',
                '#ff5900b5',
                '#ff510035',
                '#ff480000'
              ),
              -0.2,
              center - 10,
              length + 0.4,
              27
            );
            fill(g, '#ffc176', 0, center - 0.8, length, 1.5);
            if (!corner) {
              const pos = length * (0.5 + 0.44 * Math.sin(tick * 0.52 + i + 0.7 * dy));
              haze(g, pos, center, 46, 4, '#ffb472be', '#ff6b2500');
            }
            g.restore();
          }
          g.restore();
        }
      }
    }

    function request() {
      if (!frame && visible && !disposed && !document.hidden && w && h) frame = requestAnimationFrame(update);
    }
    function update(now) {
      frame = 0;
      if (disposed || !visible || document.hidden) return;
      const dt = last ? Math.min(0.06, (now - last) / 1000) : 1 / 60;
      last = now;
      const auto = !paused && !reduce.matches && !drag;
      if (auto) tick += dt;
      const ease = reduce.matches ? 1 : 1 - Math.exp(-dt * (drag ? 23 : 7));
      const a = yaw + (auto ? 0.066 * Math.sin(0.37 * tick) + hoverX * 0.17 : 0);
      const e = clamp(pitch + (auto ? 0.018 * Math.sin(0.63 * tick) + hoverY * 0.083 : 0), 0.31, 0.93);
      azimuth += (a - azimuth) * ease;
      elevation += (e - elevation) * ease;
      spread += (opened - spread) * (reduce.matches ? 1 : 1 - Math.exp(-dt * 7));
      render();
      if (auto || Math.abs(opened - spread) + Math.abs(a - azimuth) + Math.abs(e - elevation) > 0.001) request();
    }
    function resize() {
      w = container.clientWidth;
      h = container.clientHeight;
      pixelRatio = Math.min(window.devicePixelRatio || 1, 2, 1700 / Math.max(1, w, h));
      canvas.width = Math.round(w * pixelRatio);
      canvas.height = Math.round(h * pixelRatio);
      request();
    }
    function toggle() {
      opened = 1 - opened;
      canvas.setAttribute('aria-pressed', String(!!opened));
      request();
    }
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    const visibility = new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (visible) {
        last = 0;
        request();
      }
    });
    visibility.observe(container);
    const onVisibility = () => {
      last = 0;
      request();
    };
    document.addEventListener('visibilitychange', onVisibility);
    reduce.addEventListener('change', onVisibility);
    canvas.onpointerdown = (event) => {
      if (event.button !== 0 || !event.isPrimary) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, a: azimuth, e: elevation, moved: false };
      yaw = azimuth;
      pitch = elevation;
      hoverX = hoverY = 0;
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = 'grabbing';
      request();
    };
    canvas.onpointermove = (event) => {
      if (!event.isPrimary) return;
      if (drag) {
        const x = event.clientX - drag.x,
          y = event.clientY - drag.y;
        if (Math.hypot(x, y) > 5) drag.moved = true;
        if (drag.moved) {
          yaw = drag.a - (x / w) * 4.7;
          pitch = clamp(drag.e - (y / h) * 1.3, 0.31, 0.93);
        }
      } else if (event.pointerType === 'mouse' && !paused && !reduce.matches) {
        hoverX = (event.offsetX / w) * 2 - 1;
        hoverY = 1 - (event.offsetY / h) * 2;
      } else return;
      request();
    };
    canvas.onpointerleave = () => {
      hoverX = hoverY = 0;
    };
    canvas.onpointerup =
      canvas.onpointercancel =
      canvas.onlostpointercapture =
        (event) => {
          if (!drag || drag.id !== event.pointerId) return;
          const select = event.type === 'pointerup' && !drag.moved;
          drag = null;
          canvas.style.cursor = 'grab';
          if (select) toggle();
          request();
        };
    canvas.onkeydown = (event) => {
      switch (event.key) {
        case ' ':
        case 'Enter':
          toggle();
          break;
        case 'ArrowLeft':
          yaw += 0.2;
          break;
        case 'ArrowRight':
          yaw -= 0.2;
          break;
        case 'ArrowUp':
          pitch = Math.min(0.93, pitch + 0.08);
          break;
        case 'ArrowDown':
          pitch = Math.max(0.31, pitch - 0.08);
          break;
        case 'Home':
          yaw = 0.61;
          pitch = 0.56;
          break;
        default:
          return;
      }
      event.preventDefault();
      request();
    };
    resize();
    return {
      setPaused(value) {
        if (!!value === paused) return;
        paused = !!value;
        if (paused) {
          yaw = azimuth;
          pitch = elevation;
          hoverX = hoverY = 0;
        }
        last = 0;
        request();
      },
      dispose() {
        disposed = true;
        cancelAnimationFrame(frame);
        resizeObserver.disconnect();
        visibility.disconnect();
        document.removeEventListener('visibilitychange', onVisibility);
        reduce.removeEventListener('change', onVisibility);
        canvas.remove();
      },
    };
  };
})();
