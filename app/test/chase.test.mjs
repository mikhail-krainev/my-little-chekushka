import { existsSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { chaseFrame, chaseScene, STARE, EXIT, END, FOG_LINES, FOG_SEMITONES } from '../src/chase.mjs';
import { Config } from '../src/geometry.mjs';
import { newFace } from '../src/pose.mjs';
import { handPoint } from '../src/renderer.mjs';
import { MascotController } from '../src/controller.mjs';
import { PHRASE_CLIPS } from '../src/phrase-clips.mjs';
import { PhrasePlayer } from '../src/talk.mjs';

const screen = { width: 1440, height: 900, work: { minX: 0, maxX: 1440, minY: 62, maxY: 875 } };
const cursor = { x: 642, y: 430 };
const noop = () => {};

test('four entrances, wall jumps, live grip, flips, five second stare and clean exit', () => {
  for (let edge = 0; edge < 4; edge++) {
    const sc = chaseScene({ x: 620 }, screen.work, edge);
    const lines = [], sounds = [];
    let stareX, flips = 0;
    for (let i = 0; i <= END * 60; i++) {
      const t = i / 60, point = { x: cursor.x + Math.sin(t) * 55, y: cursor.y };
      const { pos, pose } = chaseFrame(sc, t, screen, point, newFace(), name => sounds.push(name),
        (keys, fog) => lines.push([keys, fog]));
      const f = sc.fog;
      if (!i) assert.ok([f.x < 0, f.x > screen.width, f.y > screen.height, f.y < 0][edge]);
      assert.ok(Number.isFinite(pos.x + pos.y + f.x + f.y + pose.tilt));
      const x = pos.x + Config.mascotSize.width / 2, y = pos.y + Config.spritePad;
      assert.ok(Math.abs(f.x - x) > 85 || Math.abs(f.y - y) > 145, String(t));
      if (t >= 7.8 && t < 8.7) {
        const hand = handPoint(pose, 'right');
        assert.ok(Math.abs(pos.x + Config.spritePad + hand.x * Config.spriteScale - point.x) < .001);
        assert.ok(Math.abs(y + hand.y * Config.spriteScale - point.y) < .001);
      }
      if (Math.abs(pose.tilt) > 3) flips++;
      if (t >= STARE && t < EXIT) {
        stareX ??= f.x;
        assert.equal(f.x, stareX);
        assert.equal(f.moving, 0);
      }
    }
    assert.equal(EXIT - STARE, 5);
    assert.ok(flips > 0);
    assert.equal(sounds.filter(s => s === 'grab').length, 3);
    assert.deepEqual(lines, FOG_LINES.map(([, role, keys]) => [keys, role === 'fog']));
    assert.ok(sc.fog.x < 0 || sc.fog.x > screen.width);
  }
});

test('parkour contacts and separation survive a short display in either direction', () => {
  const view = { width: 960, height: 540, work: { minX: 0, minY: 0, maxX: 960, maxY: 540 } };
  for (const edge of [0, 1]) {
    const sc = chaseScene({ x: 375 }, view.work, edge);
    for (let i = 0; i <= 17 * 60; i++) {
      const t = i / 60, prev = sc.fog;
      const { pos, pose } = chaseFrame(sc, t, view, cursor, newFace(), noop, noop);
      const { course, x, duck } = sc.fog;
      if (prev) assert.ok(Math.abs(x - prev.x) < 70, 'horizontal jump at ' + t);
      if (t === 2) assert.equal(pos.x + Config.mascotSize.width / 2, course.ladder);
      if (t === 4.5) {
        assert.equal(course.overhead, 1);
        assert.equal(pos.y + Config.mascotSize.height - Config.spritePad, course.ceiling);
        const grip = handPoint(pose, 'right');
        assert.ok(Math.abs(pos.y + Config.spritePad + grip.y * Config.spriteScale - (course.ceiling - 62)) < 6);
      }
      if (t === 10.85) {
        assert.ok(Math.abs(pos.x + Config.mascotSize.width / 2 - course.gate) < 1);
        assert.equal(Math.abs(pose.tilt), Math.PI / 2);
        assert.equal(course.tunnel, 1);
      }
      if (t === 12) assert.equal(duck, 1);
    }
  }
});

test('both the wheel and an autonomous pick start a chase and finish in idle', t => {
  t.mock.method(Math, 'random', () => .35);
  for (const manual of [true, false]) {
    let now = 1;
    const c = new MascotController({ getScreen: () => screen, getCursor: () => cursor, clock: () => now });
    if (manual) c.trigger('fog');
    for (; now < 4; now += .05) c.tick();
    assert.ok(c.fog);
    assert.equal(c.chatterTrigger, null);
    for (; now < 28; now += .05) c.tick();
    assert.equal(c.fog, null);
    assert.equal(c.state.type, 'idle');
  }
});

test('Fog alternates resignation and anger during the stare, before leaving', () => {
  let now = 1;
  const reactions = [];
  const c = new MascotController({
    getScreen: () => screen, getCursor: () => cursor, clock: () => now,
    chaseVoice(keys, fog) {
      const elapsed = now - c.state.start;
      if (!fog || elapsed < STARE) return;
      assert.equal(keys.length, 1);
      const clip = PHRASE_CLIPS.find(clip => clip.key === keys[0]);
      assert.ok(elapsed + clip.duration < EXIT);
      reactions.push(clip.key);
    },
  });
  for (let i = 0; i < 3; i++) {
    c.trigger('fog');
    const end = now + END + 1;
    for (; now < end; now += .05) c.tick();
  }
  assert.deepEqual(reactions, ['pohuy', 'pyos', 'pohuy']);
});

test('even the longest lines fit between cues at the original tempo', () => {
  for (const [i, [at, role, keys]] of FOG_LINES.entries()) {
    const available = (FOG_LINES[i + 1]?.[0] ?? Infinity) - at;
    for (const key of keys) {
      const clip = PHRASE_CLIPS.find(c => c.key === key);
      if (role === 'fog') {
        assert.equal(FOG_SEMITONES, -12);
        assert.ok(existsSync(new URL('../assets/fog/' + key + '.ogg', import.meta.url)));
      }
      assert.ok(clip && clip.duration < available, key);
    }
  }
});

test('Fog does not animate the mascot face or change the next playback of the same clip', () => {
  let now = 0;
  const player = new PhrasePlayer(() => now, '');
  const audio = { play: async () => {}, pause: noop, paused: true };
  const clip = { key: 'no', frames: 12, audio };
  const lowered = { ...audio };
  player.fogAudio.set(clip.key, lowered);
  player.play(clip, true);
  assert.equal(player.current.audio, lowered);
  now = .75;
  assert.equal(player.isTalking, true);
  assert.equal(player.face(), null);
  now = 1.01;
  assert.equal(player.isTalking, false);
  player.play(clip);
  assert.equal(player.current.audio, audio);
  assert.ok(player.face());
});
