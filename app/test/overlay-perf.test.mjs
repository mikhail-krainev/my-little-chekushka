import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Config } from '../src/geometry.mjs';
import { ShatterWorld, BURN_GLOW_TIME } from '../src/shatter.mjs';
import * as glass from '../src/shatter-draw.mjs';

const world = () => new ShatterWorld({ floor: 0, bounds: { minX: 0, maxX: 1600 }, seed: 1 });

test('an empty physics tick leaves collections intact, but lets glass chime cooldown expire', () => {
  const w = world(), before = w.shards;
  w.chimeDelay = 0.04;
  w.step(1/60); w.step(1/60); w.step(1/60);
  assert.equal(w.shards, before);
  assert.ok(w.chimeDelay <= 0);
  w.throwBottle('beer', {x: 150, y: 100}, {x: 10, y: 10});
  w.step(1/60);
  assert.notEqual(w.bottles[0].pos.x, 150);
});

test('only identical settled glass is retained; motion, first settled frame, fade and final clear are painted', () => {
  const w = world(), gate = new glass.GlassPaintGate();
  assert.equal(gate.needsPaint(w), false);
  const shard = {isResting: false, age: 0};
  w.shards.push(shard);
  assert.equal(gate.needsPaint(w), true);
  assert.equal(gate.needsPaint(w), true);
  shard.isResting = true;
  assert.equal(gate.needsPaint(w), true);
  for (let i = 0; i < 20; i++) { shard.age += 1/144; assert.equal(gate.needsPaint(w), false); }
  w.shards[0] = {...shard};
  assert.equal(gate.needsPaint(w), true, 'replaced object, even with identical item count');
  w.shards[0].age = Config.shardLifetime - .01;
  assert.equal(gate.needsPaint(w), true);
  w.shards.length = 0;
  assert.equal(gate.needsPaint(w), true, 'clear final fading pixels');
  assert.equal(gate.needsPaint(w), false);
  w.burn({ x: 1, y: 2 });
  assert.equal(gate.needsPaint(w), true);
  w.burns[0].age = BURN_GLOW_TIME;
  assert.equal(gate.needsPaint(w), true);
  assert.equal(gate.needsPaint(w), false);
  w.launchSpit({x: 0,y: 2}, {x: 9,y: 6});
  assert.equal(gate.needsPaint(w), true, 'new moving object wakes the layer');
});

test('held drag uses native positions between global polls and drops stale fallback packets', async () => {
  const { HeldDrag } = await import('../src/held-drag.mjs');
  const starts = [], positions = [], drops = [];
  const d = new HeldDrag({ begin: p => starts.push(p.x), move: p => positions.push(p.x), end: v => drops.push(v), click: () => assert.fail('not a click') });
  const p = x => ({ x, y: 100 });
  d.press(p(100), 1);
  d.sample(p(106), 1.005);
  d.sample(p(110), 1.008);
  d.sample(p(104), 1.003);
  d.sample(p(115), 1.015);
  d.release(1.016);
  d.release(1.016);
  assert.deepEqual(starts, [100]);
  assert.deepEqual(positions, [106, 110, 115]);
  assert.equal(drops.length, 1);
  assert.ok(Math.abs(drops[0].x-1000) < .001);
  d.press(p(100), 2);
  d.sample(p(150), 2.02);
  d.release(2.5);
  assert.deepEqual(drops[1], {x: 0, y: 0}, 'stationary holding never throws');
});
