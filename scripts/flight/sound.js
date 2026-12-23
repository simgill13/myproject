/* Route the portfolio's original flight cues through a real-time arcade effects rack.
   The original one-shots are rendered once, locally, inside the browser. */
(() => {
  'use strict';
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const limit = (v) => clamp(v, 0, 1);
  const Context = window.AudioContext || window.webkitAudioContext;
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  let sourceBank = null;
  async function captureOriginals() {
    const rate = 44100,
      frames = rate * 6;
    const audio = new Offline(1, frames, rate);
    const bank = {};
    let at = 0;
    function soundFx(hz, duration = 0.13, after = 0) {
      try {
        const now = at + after,
          oscillator = audio.createOscillator(),
          amp = audio.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.value = hz;
        amp.gain.setValueAtTime(0.001, now);
        amp.gain.exponentialRampToValueAtTime(0.093, now + 0.012);
        amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        oscillator.connect(amp);
        amp.connect(audio.destination);
        oscillator.start(now);
        oscillator.stop(now + duration + 0.02);
      } catch {}
    }

    function clip(key, duration, run) {
      bank[key] = { at, len: duration };
      run();
      at += duration + 0.045;
    }

    clip('go', 0.18, () => {
      soundFx(440);
    });
    clip('miss', 0.26, () => {
      soundFx(175, 0.22);
    });
    clip('lock', 0.18, () => {
      soundFx(830, 0.13);
    });
    clip('down', 0.18, () => {
      soundFx(523);
    });
    clip('win', 0.64, () => {
      soundFx(523, 0.3);
      soundFx(659, 0.3, 0.12);
      soundFx(784, 0.38, 0.23);
    });
    for (let i = 0; i < 5; i++)
      clip('hit' + i, 0.37, () => {
        soundFx(493 + i * 55, 0.2);
        soundFx(740 + i * 82, 0.22, 0.075);
      });

    const buffer = await audio.startRendering();
    return { buffer, bank };
  }
  const fold = new Float32Array(2049);
  for (let i = 0; i < fold.length; i++) {
    const x = i / 1024 - 1;
    fold[i] = Math.tanh(x * 2.9);
  }
  function ramp(param, value, at, t = 0.035) {
    param.cancelScheduledValues(at);
    param.setTargetAtTime(value, at, t);
  }
  function gain(ctx, destination, v = 1) {
    const a = ctx.createGain();
    a.gain.value = v;
    a.connect(destination);
    return a;
  }
  function pan(ctx, destination, amount) {
    if (!ctx.createStereoPanner) return gain(ctx, destination);
    const a = ctx.createStereoPanner();
    a.pan.value = amount;
    a.connect(destination);
    return a;
  }
  function color(ctx, destination, amount, cutoff) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    filter.Q.value = 0.43;
    filter.connect(destination);
    const drive = ctx.createWaveShaper();
    drive.curve = fold;
    drive.oversample = '2x';
    drive.connect(filter);
    return { input: gain(ctx, drive, amount), filter };
  }
  function echo(ctx, from, destination, sec, level, side) {
    const delay = ctx.createDelay(0.45);
    delay.delayTime.value = sec;
    const out = pan(ctx, gain(ctx, destination, level), side);
    from.connect(delay);
    delay.connect(out);
  }
  function session(ctx, bank) {
    // A single output gate silences ongoing sounds and pending delay tails together.
    const output = gain(ctx, ctx.destination, 0.82);
    const safety = ctx.createDynamicsCompressor();
    safety.threshold.value = -12;
    safety.knee.value = 8;
    safety.ratio.value = 5;
    safety.attack.value = 0.003;
    safety.release.value = 0.12;
    safety.connect(output);
    const fx = gain(ctx, safety, 0.48);
    const direct = color(ctx, fx, 2.95, 7300);
    const repeats = ctx.createGain();
    const echoBus = color(ctx, repeats, 2.5, 3800);
    echo(ctx, repeats, fx, 0.069, 0.3, -0.73);
    echo(ctx, repeats, fx, 0.143, 0.21, 0.72);
    echo(ctx, repeats, fx, 0.232, 0.11, -0.48);
    const props = gain(ctx, safety, 0.8),
      heads = new Set(),
      loops = [];
    let closed = false,
      flight = false,
      lastImpact = -5,
      elapsed = 0;
    function source() {
      const head = ctx.createBufferSource();
      head.buffer = bank.buffer;
      heads.add(head);
      head.onended = () => {
        heads.delete(head);
        try {
          head.disconnect();
        } catch {}
      };
      return head;
    }
    function play(name, opts = {}) {
      if (closed) return;
      const { at, len } = bank.bank[name],
        head = source(),
        now = ctx.currentTime;
      const { side = 0, from = 1, to = from, power = 1, wet = 0.7 } = opts;
      const send = gain(ctx, echoBus.input, wet);
      const level = gain(ctx, pan(ctx, direct.input, side), power);
      head.connect(level);
      level.connect(send);
      head.playbackRate.setValueAtTime(from, now);
      if (from !== to) head.playbackRate.exponentialRampToValueAtTime(to, now + len * 0.8);
      head.start(now, at, len);
      lastImpact = now;
    }
    function spool() {
      if (closed || flight) return;
      flight = true;
      // Two tape loops from the attack of the existing takeoff cue. Loop boundaries
      // are zero crossings of the source. Left and right respond to bank independently.
      for (const side of [-1, 1]) {
        const head = source(),
          clip = bank.bank.go,
          now = ctx.currentTime;
        head.loop = true;
        head.loopStart = clip.at + 6 / 440;
        head.loopEnd = clip.at + (side < 0 ? 19 : 21) / 440;
        const position = pan(ctx, props, side * 0.36),
          level = gain(ctx, position, 0);
        const tone = color(ctx, level, 6.9, 1250);
        head.playbackRate.value = 0.155;
        head.connect(tone.input);
        head.start(now, head.loopStart);
        loops.push({ head, side, position, level, tone });
      }
    }
    function drive(s) {
      if (closed || !flight) return;
      const now = ctx.currentTime;
      if (now - elapsed < 0.018) return;
      elapsed = now;
      const speed = limit(s.speed / 14.3),
        turn = clamp(s.bank / 0.325, -1, 1);
      const climb = clamp(s.vy / 5.8, -1, 1),
        load = limit(0.72 * speed + 0.27 * Math.abs(turn) + 0.42 * Math.max(climb, 0));
      const landing = s.mode === 'landing' ? limit((s.time - s.downAt) / 1.6) : s.mode === 'done' ? 1 : 0;
      const acceleration = limit((s.time + 0.05) * 1.9);
      const goal = window.Ridge.target(s),
        dist = goal.z - s.z;
      const rush = s.at < 5 ? limit(1 - dist / 8) : 0;
      const duck = 1 - 0.5 * limit(1 - (now - lastImpact) / 0.39);
      const gainScale = (1 - landing) * (0.46 + 0.54 * acceleration) * duck;
      for (const { head, side, position, level, tone } of loops) {
        const pitch =
          0.195 +
          speed * 0.096 +
          climb * 0.055 +
          0.014 * side +
          Math.abs(turn) * 0.036 -
          side * turn * 0.022 +
          rush * 0.04;
        const frequency = clamp(pitch * (1 - landing * 0.34), 0.118, 0.44);
        const levelValue = 0.05 + 0.021 * load + 0.015 * rush;
        ramp(head.playbackRate, frequency, now, 0.068);
        ramp(level.gain, levelValue * gainScale * (1 + 0.19 * side * turn), now, 0.046);
        ramp(tone.filter.frequency, 670 + 1650 * load + 1400 * rush, now, 0.07);
        if (position.pan) ramp(position.pan, side * 0.34 + turn * 0.44, now, 0.059);
      }
    }
    function quiet() {
      if (closed) return;
      const now = ctx.currentTime;
      flight = false;
      for (const { head, level } of loops) {
        ramp(level.gain, 0, now, 0.012);
        try {
          head.stop(now + 0.07);
        } catch {}
      }
      loops.length = 0;
    }
    function stop() {
      if (closed) return;
      closed = true;
      const now = ctx.currentTime;
      ramp(output.gain, 0, now, 0.005);
      for (const src of heads)
        try {
          src.stop(now + 0.034);
        } catch {}
      heads.clear();
      loops.length = 0;
      setTimeout(() => {
        try {
          output.disconnect();
        } catch {}
      }, 80);
    }
    return { play, drive, spool, quiet, stop };
  }
  window.createFlightMix = function (button, announce) {
    const key = 'sg.ridge.sound.v2';
    let ctx = null,
      enabled = true,
      audition = false,
      live = null,
      ticket = 0,
      active = false,
      dead = false,
      combo = 0,
      preview = false;
    try {
      enabled = localStorage.getItem(key) !== 'off';
    } catch {}
    function refresh() {
      const on = (enabled || audition) && !dead;
      const title = dead ? 'Sound unavailable' : on ? 'Mute sound (M)' : 'Enable sound (M)';
      button.disabled = dead;
      button.title = title;
      button.setAttribute('aria-label', dead ? 'Flight audio unavailable' : 'Flight audio');
      button.setAttribute('aria-pressed', String(on));
    }
    function release() {
      ticket++;
      if (live) live.stop();
      live = null;
    }
    function fail() {
      release();
      dead = true;
      refresh();
      announce('Audio is unavailable. You can continue flying.');
    }
    function start(s, initial = true, demo = false) {
      release();
      active = true;
      preview = demo;
      audition = demo && !enabled;
      if (initial) combo = 0;
      refresh();
      if (!(enabled || audition) || dead) return;
      const stamp = ticket;
      try {
        if (!ctx || ctx.state === 'closed') ctx = new Context();
        const ready = ctx.state === 'running' ? Promise.resolve() : ctx.resume();
        sourceBank = sourceBank || captureOriginals();
        Promise.all([ready, sourceBank])
          .then(([, bank]) => {
            if (ticket !== stamp || !active) return;
            live = session(ctx, bank);
            live.spool();
            live.drive(s);
            if (initial) live.play('go', { from: 0.68, to: 1.32, wet: 0.96 });
          })
          .catch(() => {
            if (stamp === ticket) fail();
          });
      } catch {
        fail();
      }
    }
    function stop() {
      active = false;
      audition = false;
      preview = false;
      release();
      refresh();
      const stamp = ticket;
      setTimeout(() => {
        if (ticket === stamp && ctx?.state === 'running') ctx.suspend().catch(() => {});
      }, 95);
    }
    function toggle(s, playing) {
      if (dead) return;
      enabled = !(enabled || audition);
      audition = false;
      try {
        localStorage.setItem(key, enabled ? 'on' : 'off');
      } catch {}
      if (!enabled) release();
      else if (playing) start(s, false, preview);
      refresh();
      announce(enabled ? 'Sound on' : 'Sound muted');
    }
    function event(name, s) {
      if (!live) return;
      if (name === 'gate') {
        const gate = s.at - 1,
          check = s.checks[gate],
          p = window.Ridge.gates[gate];
        const side = clamp((p.x - s.x) * 0.23, -0.7, 0.7);
        if (!check.hit) {
          combo = 0;
          live.play('miss', { side, from: 1.1, to: 0.55, power: 1.22, wet: 0.24 });
        } else {
          combo++;
          const perfect = check.offset < 0.65;
          live.play('hit' + gate, {
            side,
            from: perfect ? 1.09 : 1,
            to: 1,
            power: perfect ? 1.12 : 0.96,
            wet: (perfect ? 1 : 0.45) + 0.12 * combo,
          });
        }
      }
      if (name === 'lock') live.play('lock', { wet: 0.4, power: 0.92 });
      if (name === 'down') live.play('down', { from: 1, to: 0.56, wet: 0.9 });
      if (name === 'win') {
        live.quiet();
        live.play('win', { power: 1.12, wet: 1.34 });
      }
    }
    function update(s) {
      live?.drive(s);
    }
    refresh();
    return { start, stop, toggle, event, update };
  };
})();
