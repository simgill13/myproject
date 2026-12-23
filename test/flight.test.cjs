const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../scripts/flight/flight-core.js'), 'utf8'), { window });
const { start, launch, step, aligned, land, instruction, gates, pad, tolerance } = window.Ridge;

// Fly using only the steering hints given to a visitor.
function fly(fast, fps, skip = -1) {
  const state = start(fast);
  assert.equal(land(state), false);
  launch(state);
  for (let frame = 0; frame < fps * 40 && state.mode !== 'done'; frame++) {
    if (state.mode === 'hover' && aligned(state)) assert(land(state));
    const cue = state.at === skip ? '' : instruction(state).toLowerCase();
    step(state, 1 / fps, {
      x: Number(cue.includes('right')) - Number(cue.includes('left')),
      y: Number(cue.includes('climb')) - Number(cue.includes('descend')),
    });
  }
  assert.equal(state.mode, 'done');
  return state;
}

for (const fast of [false, true]) {
  test((fast ? 'Sprint' : 'Cruise') + ' can be completed at high and low refresh rates', () => {
    for (const fps of [15, 30, 60, 120]) {
      const state = fly(fast, fps);
      assert.equal(state.hits, gates.length);
      assert(state.points > 750 && state.points <= 1000);
      const missed = fly(fast, fps, 1);
      assert.equal(missed.hits, gates.length - 1);
      assert.equal(missed.checks[1].hit, false);
    }
  });
}

test('landing must be aligned and the bonus is awarded only once', () => {
  const state = start();
  launch(state);
  for (const gate of gates) {
    Object.assign(state, { x: gate.x, y: gate.y, z: gate.z - 0.01, speed: 9.65, vx: 0, vy: 0 });
    step(state, 0.01);
  }
  Object.assign(state, { x: pad.x + tolerance + 0.1, z: pad.z - 0.001 });
  step(state, 0.02);
  assert.equal(land(state), false);
  state.x = pad.x;
  assert(land(state));
  step(state, 1.68);
  assert.equal(state.points, 750);
  step(state, 0.03);
  assert.equal(state.points, 1000);
  assert.equal(land(state), false);
  step(state, 2);
  assert.equal(state.points, 1000);
});
