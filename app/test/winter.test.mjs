import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Snowbank } from '../src/winter.mjs';

test('ground contact compresses snow, kicks powder and leaves a recovering print', () => {
  const b = new Snowbank(400);
  b.press('boot', 200, 30, 11);
  assert.deepEqual(b.depth, b.base);
  b.press('boot', 200, 0, 11);
  assert.ok(b.powder.length > 0);
  b.press('boot', 200, 15, 11);
  const print = b.depth[50];
  assert.ok(print < b.base[50] - 1);
  for (let i = 0; i < 240; i++) b.step(1/30);
  assert.ok(b.depth[50] > print + 1);
  assert.equal(b.powder.length, 0);
});

test('cursor must roll continuously in snow; finished figures melt', () => {
  const b = new Snowbank(600);
  b.roll(10, 4);
  b.roll(99, 34);
  b.roll(192, 3);
  assert.equal(b.ball, null);
  for (let x = 200; x < 340; x += 8) b.roll(x, 6);
  assert.ok(b.ball);
  for (let x = 340; x < 442; x += 8) b.roll(x, 6);
  assert.equal(b.men.length, 1);
  for (let i = 0; i < 950; i++) b.step(.05);
  assert.equal(b.men.length, 0);
  assert.equal(b.ball, null);
});

test('edge crossings and long sessions keep particles and snow depth bounded', () => {
  const b = new Snowbank(1024);
  for (let i = 0; i < 3000; i++) {
    const x = (i * 13 % 1150) - 60;
    b.roll(x, 5);
    b.press('baba', x, 2, 42);
    b.press('fog', 1024 - x, 0, 19);
    b.step(.05);
    assert.ok(b.powder.length <= 48 && b.men.length <= 5);
    assert.ok(b.depth.every(h => h >= 1 && h <= 17));
  }
});

test('a planted boot emits no repeated puffs or waves and the strip can sleep', () => {
  const b = new Snowbank(500);
  b.press('left', 130, 0, 11);
  const footprint = b.depth.slice();
  for (let i = 0; i < 450; i++) {
    b.left = b.width;
    b.right = 0;
    b.press('left', 130 + Math.sin(i), 0, 11);
    b.step(1/30);
  }
  assert.deepEqual(b.depth, footprint);
  assert.equal(b.powder.length, 0);
  assert.ok(b.left >= b.right);
});

test('only visible snowman pixels respond, once, even during melting', () => {
  const b = new Snowbank(500);
  b.men.push({x:100, life:30}, {x:250, life:1.5});
  for (const [x, y] of [[111,30],[100,2],[250,31],[100,48]]) assert.equal(b.breakAt(x,y), false);
  assert.ok(b.hit(100,44));
  assert.ok(b.breakAt(100,30));
  assert.equal(b.breakAt(100,30), false);
  assert.equal(b.men.length, 1);
  assert.ok(b.breakAt(250,18));
  assert.ok(b.powder.length > 0);
  for (let i = 0; i < 60; i++) b.step(1/30);
  assert.equal(b.powder.length, 0);
});
