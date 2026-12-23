window.mountFlight = function mountFlight(opened, closed, explore) {
  'use strict';
  const $ = (sel) => document.querySelector(sel),
    R = window.Ridge;
  const dlg = $('#flight'),
    cv = $('#flightView'),
    g = cv.getContext('2d', { alpha: false });
  const board = document.createElement('canvas'),
    ink = board.getContext('2d');
  if (!g || !ink || !dlg.showModal || !window.f450Renderer || !window.drawValley || !R.paint || !R.hud)
    throw new Error('Flight renderer unavailable');
  const prefers = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = matchMedia('(pointer: coarse)');
  const play = $('#flightStart'),
    land = $('#flightLand'),
    sound = $('#flightSound'),
    pause = $('#flightPause');
  const tools = $('#flightTools'),
    brief = $('#briefing'),
    result = $('#flightResult'),
    breakView = $('#flightBreak');
  const keys = new Set(),
    movement = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
  let state = R.start(),
    paused = false,
    raf = 0,
    previous = 0,
    drag = null,
    active = false,
    toBuild = false;
  let W,
    H,
    dpr,
    mesh,
    pixels,
    controls,
    safeY = 0,
    safeBottom = 0;
  const mix = window.createFlightMix(sound, status),
    bests = [0, 0];
  const demo = $('#soundDemo'),
    demoStop = $('#endDemo');
  let showingDemo = false,
    stopTimer = 0,
    demoHover = null;
  function inFlight() {
    return !paused && state.mode !== 'ready' && state.mode !== 'done';
  }
  function changeSound() {
    mix.toggle(state, inFlight());
  }
  function stopDemo() {
    showingDemo = false;
    clearTimeout(stopTimer);
    stopTimer = 0;
    resetInput();
    mix.stop();
    previous = 0;
    state = R.start();
    paused = false;
    demoHover = null;
    updateControls();
    focus(play);
    status('Sound demo stopped');
    paint();
    schedule();
  }
  function startDemo() {
    if (!active || state.mode !== 'ready') return;
    state = R.start(true);
    showingDemo = true;
    demoHover = null;
    begin();
    status('Sound demo playing. The drone will fly automatically.');
  }
  function demoInput() {
    const goal = R.target(state);
    if (state.at === 1 || state.time - state.eventTime < 0.34) return { x: 0, y: 0 };
    const x = goal.x - (state.x + state.vx * 0.113),
      y = goal.y - (state.y + state.vy * 0.11);
    return { x: Math.abs(x) < 0.22 ? 0 : Math.sign(x), y: goal === R.pad || Math.abs(y) < 0.23 ? 0 : Math.sign(y) };
  }
  const focus = (el) => el.focus({ preventScroll: true });
  function status(text) {
    $('#missionStatus').textContent = text;
  }
  function resetInput() {
    keys.clear();
    drag = null;
  }
  function getInput() {
    if (showingDemo) return { ...demoInput(), demo: true };
    const held = (a, b) => Number(keys.has(a) || keys.has(b));
    const x = held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA');
    const y = held('ArrowUp', 'KeyW') - held('ArrowDown', 'KeyS');
    return {
      x: x || drag?.vx || 0,
      y: y || drag?.vy || 0,
      stick: drag && !drag.key ? drag : null,
      touch: touch.matches,
    };
  }
  function resize() {
    if (!active) return;
    W = cv.clientWidth;
    H = cv.clientHeight;
    if (!W || !H) return;
    // Limit the render surface on high-DPI displays, but keep the model supersampled.
    dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2097152 / (W * H)));
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    const w = Math.max(268, Math.min(624, Math.ceil((Math.min(W * 0.43, H * 0.46) * 2) / 36) * 36)),
      h = Math.round((w * 560) / 720);
    if (!mesh || board.width !== w || board.height !== h) {
      board.width = w;
      board.height = h;
      pixels = ink.createImageData(w, h);
      mesh = window.f450Renderer(w, h, new Uint32Array(pixels.data.buffer));
    }
    const computed = getComputedStyle(dlg);
    safeY = parseFloat(computed.getPropertyValue('--safeT')) || 0;
    safeBottom = parseFloat(computed.getPropertyValue('--safeB')) || 0;
    controls = W - tools.getBoundingClientRect().left;
    paint();
  }
  function paint() {
    if (!mesh || !active || !W || !H) return;
    const v = R.camera(state, W, H, prefers.matches);
    v.tools = controls;
    v.safeY = safeY;
    v.safeBottom = safeBottom;
    g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    R.paint(g, v, state);
    const drone = R.ship(state, v);
    mesh(...drone.args);
    ink.putImageData(pixels, 0, 0);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(board, drone.x, drone.y, drone.w, drone.h);
    R.hud(g, v, state, getInput());
  }
  function updateControls() {
    const mode = state.mode;
    brief.hidden = mode !== 'ready' || paused;
    breakView.hidden = !paused;
    result.hidden = mode !== 'done' || paused || showingDemo;
    demoStop.hidden = !showingDemo;
    demo.disabled = sound.disabled;
    demoStop.textContent = mode === 'done' ? 'Demo complete' : 'End demo';
    if (showingDemo) land.hidden = true;
    pause.disabled = showingDemo || mode === 'done' || mode === 'ready';
    pause.setAttribute('aria-label', paused ? 'Resume flight' : 'Pause flight');
    pause.title = paused ? 'Resume (P)' : 'Pause (P)';
    pause.querySelector('use').setAttribute('href', paused ? '#play' : '#pause');
    land.hidden = showingDemo || paused || mode !== 'hover' || !R.aligned(state);
  }
  function reportFlight(phase) {
    document.dispatchEvent(
      new CustomEvent('sg:flight', { detail: { phase, demo: showingDemo, fast: state.fast } })
    );
  }
  function finish() {
    reportFlight('finish');
    resetInput();
    mix.event('win', state);
    if (showingDemo) {
      updateControls();
      status('Sound demo complete.');
      stopTimer = setTimeout(() => {
        if (active && showingDemo) stopDemo();
      }, 1100);
      return;
    }
    const i = state.fast ? 1 : 0,
      key = 'sg.ridge.v1.' + (i ? 'sprint' : 'cruise');
    let previousBest = bests[i];
    try {
      previousBest = Math.max(previousBest, Number(localStorage.getItem(key)) || 0);
    } catch {}
    bests[i] = Math.max(previousBest, state.points);
    try {
      localStorage.setItem(key, String(bests[i]));
    } catch {}
    $('#pointsTotal').textContent = state.points + ' points';
    $('#flightStats').textContent = state.hits + ' / 5 rings  ·  ' + state.offset.toFixed(2) + ' m from centre';
    $('#flightMedal').textContent = previousBest
      ? state.points > previousBest
        ? 'New best'
        : 'Best ' + bests[i] + ' pts'
      : 'Flight complete';
    $('#flySwitch').textContent = state.fast ? 'Try Cruise' : 'Try Sprint';
    $('#flySwitch').title = state.fast ? 'Slower flight and larger rings' : 'Faster flight and smaller rings';

    updateControls();
    focus($('#flyAgain'));
  }
  function schedule() {
    if (
      active &&
      !raf &&
      !paused &&
      !document.hidden &&
      state.mode !== 'done' &&
      (state.mode !== 'ready' || !prefers.matches)
    )
      raf = requestAnimationFrame(frame);
  }
  function frame(now) {
    raf = 0;
    if (!active || paused || document.hidden) return;
    const old = state.mode,
      at = state.at;
    const elapsed = previous ? now - previous : 0;
    if (previous && elapsed < (old === 'ready' ? 38 : 22)) {
      schedule();
      return;
    }
    previous = now;
    R.step(state, Math.min(0.085, elapsed * 0.001), getInput());
    if (showingDemo && state.mode === 'hover') {
      if (demoHover === null) demoHover = state.time;
      if (state.time - demoHover > 0.52 && R.aligned(state)) ground();
    }
    mix.update(state);
    if (state.at !== at) {
      const last = state.checks.at(-1);
      mix.event('gate', state);
      status((last.hit ? 'Ring cleared. ' : 'Ring missed. ') + R.instruction(state));
    }
    if (state.mode === 'hover') {
      const hit = R.aligned(state);
      if ((!showingDemo && land.hidden === hit) || old !== 'hover') {
        land.hidden = showingDemo || !hit;
        status(hit ? 'Aligned. Press Space or select Land.' : R.instruction(state));
        if (hit) mix.event('lock', state);
      }
    }
    if (state.mode !== old) {
      if (state.mode === 'done') finish();
      else updateControls();
    }
    paint();
    schedule();
  }
  function begin() {
    if (!active || state.mode !== 'ready') return;
    R.launch(state);
    reportFlight('start');
    resetInput();
    previous = 0;
    updateControls();
    focus(cv);
    mix.start(state, true, showingDemo);
    schedule();
  }
  function retry(fast) {
    clearTimeout(stopTimer);
    showingDemo = false;
    state = R.start(fast);
    paused = false;
    resetInput();
    begin();
    paint();
  }
  function ground() {
    if (!active || paused || !R.land(state)) return;
    resetInput();
    mix.event('down', state);
    updateControls();
    focus(cv);
    status('Landing');
    schedule();
  }
  function hold(value) {
    if (active && showingDemo) {
      stopDemo();
      return;
    }
    if (active && value && state.mode === 'done') {
      mix.stop();
      return;
    }
    if (!active || state.mode === 'done' || state.mode === 'ready') return;
    paused = value;
    if (value) mix.stop();
    else mix.start(state, false);
    resetInput();
    cancelAnimationFrame(raf);
    raf = 0;
    previous = 0;
    updateControls();
    focus(value ? $('#flightResume') : cv);
    schedule();
  }
  function show() {
    if (active) return;
    active = true;
    toBuild = false;
    state = R.start();
    previous = 0;
    paused = false;
    showingDemo = false;
    resetInput();
    opened();
    updateControls();
    status('');
    dlg.showModal();
    focus(play);
    resize();
    schedule();
  }
  function exit() {
    if (!active) return;
    active = false;
    resetInput();
    cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(stopTimer);
    showingDemo = false;
    mix.stop();
    mesh = pixels = null;
    board.width = board.height = 1;
    cv.width = cv.height = 1;
    closed();
    if (toBuild) explore();
  }
  function keyDown(e) {
    if (!active || e.metaKey || e.ctrlKey || e.altKey) return;
    const code = e.code;
    if (code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      dlg.close();
      return;
    }
    if (code === 'KeyM' && !e.altKey) {
      e.preventDefault();
      if (!e.repeat) changeSound();
      return;
    }
    if (showingDemo) {
      if (code === 'Space' || code === 'KeyP') {
        e.preventDefault();
        if (!e.repeat) stopDemo();
      }
      return;
    }
    if (code === 'KeyP' || code === 'KeyR') {
      e.preventDefault();
      if (!e.repeat) {
        if (code === 'KeyP') hold(!paused);
        else retry(state.fast);
      }
      return;
    }
    if (paused || state.mode === 'done') return;
    if (code === 'Space' || code === 'Enter') {
      if (e.target.tagName === 'BUTTON') return;
      e.preventDefault();
      if (!e.repeat) {
        if (state.mode === 'ready') begin();
        else if (state.mode === 'hover') ground();
      }
      return;
    }
    if (!movement.includes(code)) return;
    e.preventDefault();
    if (state.mode === 'ready') begin();
    keys.add(code);
  }
  function press(e) {
    if (
      !active ||
      showingDemo ||
      paused ||
      state.mode === 'done' ||
      state.mode === 'landing' ||
      e.button !== 0 ||
      !e.isPrimary
    )
      return;
    e.preventDefault();
    if (state.mode === 'ready') begin();
    focus(cv);
    const r = cv.getBoundingClientRect(),
      x = e.clientX - r.left,
      y = e.clientY - r.top;
    const scale = R.camera(state, W, H).unit;
    drag = { id: e.pointerId, x, y, r: Math.min(67, Math.max(38, Math.min(W, H) * 0.09)), vx: 0, vy: 0 };
    if (!touch.matches && W >= 680 && H >= 442) {
      const dx = x / scale - 77,
        dy = (y - H + safeBottom) / scale + 44;
      for (const [a, b] of [
        [-1, 0],
        [1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const px = a * 33,
          py = b === 1 ? -33 : 0;
        if (Math.abs(dx - px) <= 16 && Math.abs(dy - py) <= 16) {
          drag.key = true;
          drag.vx = a;
          drag.vy = b;
          break;
        }
      }
    }
    cv.setPointerCapture(e.pointerId);
  }
  function stick(e) {
    if (!drag || drag.id !== e.pointerId || drag.key) return;
    const r = cv.getBoundingClientRect();
    const x = e.clientX - r.left,
      y = e.clientY - r.top;
    let dx = x - drag.x,
      dy = y - drag.y;
    const radius = Math.hypot(dx, dy);
    if (radius > drag.r) {
      dx *= drag.r / radius;
      dy *= drag.r / radius;
      drag.x = x - dx;
      drag.y = y - dy;
    }
    const soft = (a) => Math.sign(a) * Math.max(0, (Math.abs(a) / drag.r - 0.08) / 0.92);
    drag.vx = soft(dx);
    drag.vy = soft(-dy);
  }
  cv.addEventListener('pointerdown', press);
  cv.addEventListener('pointermove', stick);
  for (let type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    cv.addEventListener(type, (e) => {
      if (drag?.id === e.pointerId) drag = null;
    });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  dlg.addEventListener('keydown', keyDown);
  dlg.addEventListener('keyup', (e) => keys.delete(e.code));
  dlg.addEventListener('close', exit);
  window.addEventListener('blur', () => {
    if (active) {
      resetInput();
      hold(true);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hold(true);
    else {
      previous = 0;
      schedule();
    }
  });
  prefers.addEventListener('change', () => {
    if (active) {
      paint();
      schedule();
    }
  });
  new ResizeObserver(resize).observe(dlg);
  sound.onclick = () => {
    changeSound();
    if (active && !paused && state.mode !== 'ready' && state.mode !== 'done') focus(cv);
  };
  demo.onclick = startDemo;
  demoStop.onclick = stopDemo;
  play.onclick = begin;
  land.onclick = ground;
  pause.onclick = () => hold(!paused);
  $('#flightResume').onclick = () => hold(false);
  $('#flightRestart').onclick = $('#flyAgain').onclick = () => retry(state.fast);
  $('#flySwitch').onclick = () => retry(!state.fast);
  $('#flightExit').onclick = () => dlg.close();
  $('#seeBuild').onclick = () => {
    toBuild = true;
    dlg.close();
  };
  return show;
};
