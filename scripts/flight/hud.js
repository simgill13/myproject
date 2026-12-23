(() => {
  'use strict';
  const R = window.Ridge;
  const {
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
  } = R.art;
  const { min, max, cos, sin, PI } = Math,
    mono = 'Menlo, Consolas, monospace',
    sans = '-apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif';
  function write(c) {
    return (text, x, y, size, font, color, align = 'center') => {
      c.fillStyle = color;
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.font = (font === 'regular' ? '450 ' : '650 ') + size + 'px ' + (font === 'mono' ? mono : sans);
      c.fillText(text, x, y);
    };
  }
  function mark(c, x, y, q) {
    c.save();
    c.translate(x, y);
    c.scale(q / 42, q / 42);
    poly(
      c,
      [
        [14, 3],
        [41, 3],
        [34, 11],
        [13.5, 11],
        [8, 17],
        [2, 14],
      ],
      orange
    );
    poly(
      c,
      [
        [28, 39],
        [1, 39],
        [8, 31],
        [28.4, 31],
        [34, 25],
        [40, 28],
      ],
      orange
    );
    poly(
      c,
      [
        [2, 14],
        [13.5, 11],
        [40, 28],
        [28.4, 31],
      ],
      white
    );
    c.restore();
  }
  function key(c, x, y, dir, active, u) {
    c.save();
    c.translate(x, y);
    c.rotate((dir * PI) / 2);
    const q = 14 * u;
    rect(c, -q, -q, 2 * q, 2 * q, active ? orange : '#0b1b26ed');
    line(
      c,
      [
        [-q, -q],
        [q, -q],
        [q, q],
        [-q, q],
        [-q, -q],
      ],
      active ? gold : '#acced055'
    );
    const col = active ? dark : ice;
    line(
      c,
      [
        [0, 5 * u],
        [0, -5 * u],
      ],
      col,
      1.65 * u
    );
    line(
      c,
      [
        [-5 * u, 0],
        [0, -5 * u],
        [5 * u, 0],
      ],
      col,
      1.65 * u
    );
    c.restore();
  }
  function pointer(c, k, u) {
    const p = k.stick;
    if (!p) return;
    disc(c, p.x, p.y, p.r, '#03172968');
    disc(c, p.x, p.y, p.r, '#ffffff66', 1.5);
    disc(c, p.x + k.x * p.r, p.y - k.y * p.r, 14 * u, orange);
    disc(c, p.x + k.x * p.r, p.y - k.y * p.r, 14 * u, white, 1.5);
  }
  function hud(c, v, s, k = {}, text = write(c)) {
    const { w, h, unit: u, narrow } = v,
      small = w < 680,
      compact = h < 442,
      goal = R.target(s);
    const x0 = small ? 18 : 29 * u,
      top = (v.safeY || 0) + (compact ? 27 : 39 * u);
    const margin = v.safeBottom || 0;
    const ground = h - margin,
      barY = ground - (compact ? 17 : 29 * u);
    const mid = w / 2,
      done = s.mode === 'done',
      active = s.mode !== 'ready' && !done;
    c.save();
    rect(
      c,
      0,
      0,
      w,
      h,
      gradient(c, 0, 0, 0, h, [
        [0, '#010812f5'],
        [0.14, '#01081237'],
        [0.29, '#01081200'],
        [0.64, '#01081200'],
        [0.85, '#01081296'],
        [1, '#010812fa'],
      ])
    );
    if (s.mode !== 'ready' && !done) {
      const progress = s.z / R.pad.z;
      const rw = w - x0 * 2,
        py = ground - 10;
      rect(c, x0, py, rw, 1, '#80a6b452');
      rect(c, x0, py, progress * rw, 1.65, orange);
      for (let g of R.gates) {
        const x = x0 + (g.z / R.pad.z) * rw;
        rect(c, x, py - 2, 1.5, 5, s.checks[g.i] ? (s.checks[g.i].hit ? aqua : '#f67572') : '#b7dbdb70');
      }
      disc(c, x0 + progress * rw, py, 2.65, white);
    }
    if (!small) {
      mark(c, x0, top - 17 * u, 33 * u);
      text('Nanaimo Ridge', x0 + 44 * u, top - 8 * u, 17 * u, 'bold', white, 'left');
      text(
        'F450   /   ' + (s.fast ? 'SPRINT' : 'CRUISE'),
        x0 + 44 * u,
        top + 12 * u,
        10.7 * u,
        'mono',
        ice,
        'left'
      );
    } else {
      mark(c, x0, top - 15, 28);
      text(s.fast ? 'SPRINT' : 'CRUISE', x0 + 38, top - 9, 10, 'mono', aqua, 'left');
      text(s.points + ' pts', x0 + 38, top + 8, 15, 'bold', white, 'left');
    }
    if (!small) {
      const rx = w - ((v.tools || 140) + 18 * u);
      text('SCORE', rx, top - 12 * u, 10.9 * u, 'mono', ice, 'right');
      text(s.points.toString().padStart(4, '0'), rx, top + 9 * u, 22 * u, 'mono', white, 'right');
    }
    const sy = small ? top + 40 : top - 6 * u;
    for (let i = 0; i < 5; i++) {
      const x = mid + (i - 2) * 27 * u,
        hit = s.checks[i],
        thisOne = i === s.at;
      const tone = hit ? (hit.hit ? aqua : '#ff887b') : thisOne ? orange : '#b0d0da73';
      if (thisOne) light(c, x, sy, 19 * u, orange, 0.54);
      disc(c, x, sy, 6.15 * u, hit && hit.hit ? aqua : '#081526ac');
      disc(c, x, sy, 6.6 * u, tone, 1.8 * u);
      if (hit && hit.hit)
        line(
          c,
          [
            [x - 3.5 * u, sy],
            [x - 0.6 * u, sy + 2.7 * u],
            [x + 3.5 * u, sy - 2.5 * u],
          ],
          dark,
          1.5
        );
      if (hit && !hit.hit)
        line(
          c,
          [
            [x - 3 * u, sy - 3 * u],
            [x + 3 * u, sy + 3 * u],
          ],
          tone,
          1.4
        );
      if (thisOne) disc(c, x, sy, 2.6 * u, white);
    }
    if (!small) text(s.hits + ' / 5 RINGS', mid, sy + 23 * u, 10.5 * u, 'mono', ice);
    if (active) {
      const b = barY - (compact ? 5 : 6) * u;
      if (!small && !compact && !k.touch && !k.demo) {
        const dx = x0 + 48 * u;
        key(c, dx, b - 42 * u, 0, k.y > 0.1, u);
        key(c, dx + 33 * u, b - 9 * u, 1, k.x > 0.1, u);
        key(c, dx, b - 9 * u, 2, k.y < -0.1, u);
        key(c, dx - 33 * u, b - 9 * u, 3, k.x < -0.1, u);
        text('WASD or drag', dx + 60 * u, b - 7 * u, 12 * u, 'regular', ice, 'left');
      }
      const width = small ? min(68, w * 0.195) : 80 * u;
      const instruments = [
        [s.y, 'ALT', 'm', small ? x0 : x0 * -1 + w - width - 28 * u],
        [s.speed, 'SPEED', 'm/s', w - x0],
      ];
      for (let i = 0; i < 2; i++) {
        const [n, label, unit, x] = instruments[i],
          side = small && !i ? 'left' : 'right';
        text(label, x, b - (compact ? 22 : 31) * u, small ? 10 : 11 * u, 'mono', ice, side);
        text(n.toFixed(1) + ' ' + unit, x, b - (compact ? 1 : 7) * u, small ? 12.8 : 16 * u, 'mono', white, side);
      }
      const remaining = Math.ceil(max(0, goal.z - s.z));
      const recent = s.time - s.eventTime < 0.98;
      if (recent) {
        const good = s.checks.at(-1).hit,
          fy = h * 0.215;
        const span = good ? 164 : 118;
        box(c, mid - (span * u) / 2, fy - 15 * u, span * u, 30 * u, '#061722ec', good ? '#76ffcc6c' : '#ff705e6c');
        text(s.message, mid, fy, 13 * u, 'mono', good ? aqua : '#ffac90');
      }
      if (k.demo || !(s.mode === 'hover' && R.aligned(s))) {
        const base = barY - (compact ? 7 : 11) * u;
        const label =
          s.mode === 'landing'
            ? 'DESCENDING'
            : remaining === 0
              ? 'LANDING PAD'
              : (s.at === 5 ? 'PAD' : 'RING 0' + (s.at + 1)) + '   /   ' + remaining + ' m';
        text(
          k.demo && s.mode === 'hover' ? 'PAD LOCK' : label,
          mid,
          base - (compact ? 20 : 27) * u,
          small ? 10.7 : 12 * u,
          'mono',
          orange
        );
        text(k.demo ? 'Sound demo' : R.instruction(s), mid, base, small ? min(16, w / 23) : 21 * u, 'bold', white);
      }
      if (k.touch && !k.stick && s.time < 3.7 && !compact) {
        text('Drag anywhere to steer', mid, ground - (small ? 108 : 102) * u, 14 * u, 'bold', ice);
      }
      pointer(c, k, u);
    }
    c.restore();
  }
  R.hud = hud;
})();
