import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PHRASE_CLIPS } from '../src/phrase-clips.mjs';
import { randomPhrase, frameAt } from '../src/talk.mjs';

test('equal probability intervals select each clip independently', () => {
  const count = PHRASE_CLIPS.length;
  for (const [i, clip] of PHRASE_CLIPS.entries()) {
    for (const offset of [0.01, 0.99]) {
      assert.equal(randomPhrase(PHRASE_CLIPS, () => (i + offset) / count), clip);
    }
  }
});

test('draws can repeat immediately or skip previously unseen items', () => {
  const choices = ['a', 'b', 'c'];
  assert.deepEqual([0.4, 0.4, 0, 0.4].map((r) => randomPhrase(choices, () => r)), ['b', 'b', 'a', 'b']);
});

test('empty and single choices', () => {
  assert.equal(randomPhrase([]), null);
  assert.equal(randomPhrase(['x']), 'x');
});

test('frames advance with time and end after the last one', () => {
  assert.equal(frameAt(0, 10, 12), 0);
  assert.equal(frameAt(0.5, 10, 12), 6);
  assert.equal(frameAt(10 / 12, 10, 12), -1);
  assert.equal(frameAt(Number.NaN, 10, 12), 0);
});

test('every clip is listed once, with a caption and frames for its whole duration', () => {
  const keys = PHRASE_CLIPS.map((c) => c.key);
  const texts = PHRASE_CLIPS.map((c) => c.text);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(new Set(texts).size, texts.length);
  for (const clip of PHRASE_CLIPS) {
    assert.ok(clip.text.length > 0);
    assert.ok(Math.abs(clip.frames / 12 - clip.duration) < 0.1, clip.key);
  }
});
