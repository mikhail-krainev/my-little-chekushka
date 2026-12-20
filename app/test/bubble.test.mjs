import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MicButton, buttonColors } from '../src/mic.mjs';
import { wrapText } from '../src/bubble.mjs';
import { describeEvent } from '../src/events.mjs';

const measure = (s) => s.length * 8;

test('text wraps on word boundaries', () => {
  assert.deepEqual(wrapText(measure, 'aaa bbb ccc', 56), ['aaa bbb', 'ccc']);
});

test('a single word longer than the line is split by characters', () => {
  assert.deepEqual(wrapText(measure, 'abcdefghij', 40), ['abcde', 'fghij']);
});

test('empty text still gives one line', () => {
  assert.deepEqual(wrapText(measure, '', 100), ['']);
});

test('system events carry an emote and a caption', () => {
  assert.equal(describeEvent('fileCreated', 'a.txt').emote, 'excited');
  assert.match(describeEvent('appQuit', 'Notes').caption, /Notes/);
  assert.throws(() => describeEvent('nope', 'x'));
});

test('four hover buttons stay in order and on screen in every corner', () => {
  const button = new MicButton(() => 0);
  const work = { minX: 10, maxX: 900, minY: 40, maxY: 600 };
  for (const x of [10, 798]) for (const y of [40, 447]) {
    const frame = { x, y, w: 102, h: 153 };
    const mic = button.rect(frame, work);
    const menu = button.menuRect(mic);
    assert.equal(menu.x, mic.x);
    assert.ok(menu.y > mic.y + mic.h && menu.y + menu.h <= work.maxY);
    const sub = button.subtitleRect(mic);
    const winter = button.winterRect(mic);
    assert.equal(winter.x, mic.x);
    assert.ok(winter.y >= work.minY && winter.y + winter.h < sub.y);
    assert.equal(sub.x, mic.x);
    assert.ok(sub.y + sub.h < mic.y);
    assert.ok(sub.y >= work.minY && mic.y + mic.h <= work.maxY);
    assert.ok(sub.x >= work.minX && sub.x + sub.w <= work.maxX);
    assert.ok(sub.x >= x + frame.w || sub.x + sub.w <= x);
  }
});

test('hover controls fade together after half a second even while listening', () => {
  let now = 0;
  const button = new MicButton(() => now);
  assert.equal(button.isVisible, false);
  assert.equal(button.opacity, 0);
  button.setHovered(true);
  now = 0.07;
  assert.ok(button.opacity > 0 && button.opacity < 1);
  now = 1;
  button.setHovered(false);
  button.setStatus({ state: 'listening' });
  now = 1.5;
  assert.equal(button.opacity, 1);
  button.setHovered(false);
  now = 1.6;
  const half = button.opacity;
  assert.ok(half > 0 && half < 1);
  button.setHovered(true);
  assert.ok(Math.abs(button.opacity - half) < 1e-8);
  now = 2;
  assert.equal(button.opacity, 1);
  button.setHovered(false);
  now = 2.71;
  assert.equal(button.opacity, 0);
  assert.equal(button.isVisible, false);
  assert.equal(button.isListening, true);
});

test('hover highlights every button state and keeps active controls distinct', () => {
  for (const state of ['off', 'listening', 'loading', 'downloading', 'error']) {
    assert.notEqual(buttonColors(state, true).fill, buttonColors(state, false).fill);
  }
  assert.notEqual(buttonColors('off', true).fill, buttonColors('listening', true).fill);
});

test('overlapping control strokes fade in a single composite pass', t => {
  const original = globalThis.OffscreenCanvas;
  t.after(() => {
    if (original === undefined) delete globalThis.OffscreenCanvas;
    else globalThis.OffscreenCanvas = original;
  });
  const tiles = [];
  globalThis.OffscreenCanvas = class {
    constructor(w, h) { tiles.push([w, h]); }
    getContext() { return { fillRect() {} }; }
  };
  let now = 0;
  const button = new MicButton(() => now);
  button.setHovered(true);
  now = 1;
  button.setHovered(false);
  now = 1.6;
  const layerCtx = new Proxy({}, { get: (_, key) => {
    assert.notEqual(key, 'globalAlpha');
    return () => {};
  }, set: (_, key) => key !== 'globalAlpha' });
  button.layer = { width: 100, height: 260, getContext: () => layerCtx };
  const draws = [];
  const ctx = {
    save() {}, restore() {},
    drawImage(layer) { draws.push([layer, this.globalAlpha]); },
  };
  button.drawControls(ctx, { x: 100, y: 200 }, 600, 2, false, null);
  assert.deepEqual(tiles, [[16, 16], [16, 16], [16, 16], [16, 16]]);
  assert.equal(button.layer.height, 340);
  assert.equal(draws.length, 1);
  assert.equal(draws[0][0], button.layer);
  assert.ok(Math.abs(draws[0][1] - 0.5) < 1e-8);
});
