import test from 'node:test';
import assert from 'node:assert/strict';
import { MascotController } from '../src/controller.mjs';
import { Config } from '../src/geometry.mjs';
import { DELIVERY } from '../src/delivery.mjs';

const screen = { width: 1200, height: 800, work: { minX: 0, maxX: 1200, minY: 0, maxY: 800 } };

test('tea is picked autonomously and calls both lines once before the entrance', t => {
  t.mock.method(Math, 'random', () => .37);
  let now = 1;
  const lines = [];
  const c = new MascotController({ getScreen: () => screen, clock: () => now,
    deliveryVoice: key => lines.push([key, now]) });
  for (; now < 9; now += .025) {
    const pose = c.tick();
    if (pose.effects.delivery) {
      assert.deepEqual(lines.map(([key]) => key), ['baba_chai', 'bystree']);
      assert.ok(now - lines[1][1] > .75);
      break;
    }
  }
  assert.ok(c.pose.effects.delivery);
  assert.ok(lines[1][1] - lines[0][1] >= 1.2);
});

test('each order enters from either edge and passes one full-sized prop into the matching action', t => {
  let now = 0;
  const random = t.mock.method(Math, 'random', () => .9);
  for (const [i, kind] of ['vodka', 'beer', 'burger', 'pizza'].entries()) {
    for (const side of [-1, 1]) {
      const c = new MascotController({ getScreen: () => screen, clock: () => now });
      c.pos = { x: side > 0 ? -Config.spritePad : screen.width - Config.mascotSize.width + Config.spritePad,
        y: -Config.spritePad };
      random.mock.mockImplementationOnce(() => (i + .5) / 4);
      c.trigger('tea');
      const start = c.state.start;
      assert.equal(c.state.perf.kind, kind);
      assert.equal(c.state.perf.side, side);
      now = start + DELIVERY.enter - DELIVERY.arrive + .001;
      const actor = c.tick().effects.delivery;
      const x = c.pos.x + Config.spritePad + actor.x * Config.spriteScale;
      assert.ok(side < 0 ? x < 0 : x > screen.width);
      for (let frame = 0; frame < 60; frame++) {
        now = start + frame / 60;
        const { prop, effects } = c.tick();
        const held = kind === 'pizza' ? effects.pizzaBox : prop;
        const item = effects.delivery.item;
        assert.notEqual(Boolean(item), Boolean(held));
        if (item) assert.equal(item.kind, kind);
        if (held) assert.equal(held.scale, 1);
      }
      now = start + DELIVERY.gone + .01;
      assert.ok(!c.tick().effects.delivery);
      assert.equal(c.state.perf.kind, kind);
    }
  }
});
