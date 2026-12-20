import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPIT_DURATION, STRETCH_DURATION, drinkTimeline, hanging, makePerformance, performance, releaseTime, walk } from '../src/animator.mjs';
import { MascotRig } from '../src/geometry.mjs';
import { forearmRails, handPoint } from '../src/renderer.mjs';
import { SMOKE } from '../src/smoking.mjs';
import { tipDistance } from '../src/props.mjs';
import { newFace } from '../src/pose.mjs';

const at = (perf, t) => performance(perf, t, newFace());
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test('arm keeps its length whatever the target', () => {
  for (const side of ['left', 'right']) {
    const shoulder = MascotRig.shoulder[side];
    for (const target of [{ x: 60, y: 98 }, { x: 300, y: 300 }, shoulder]) {
      const sol = MascotRig.solveArm(side, target);
      assert.ok(Math.abs(dist(sol.elbow, sol.shoulder) - MascotRig.upperArm) < 0.01);
      assert.ok(Math.abs(dist(sol.hand, sol.elbow) - MascotRig.foreArm) < 0.01);
    }
  }
});

test('throwing and spitting scenes release their item before they end', () => {
  for (const kind of ['vodka', 'beer', 'spit']) {
    for (const vomits of [false, true]) {
      const perf = makePerformance(kind, { side: 1, vomits });
      const release = releaseTime(perf);
      assert.notEqual(release, null);
      assert.ok(release < perf.duration);
    }
  }
  assert.equal(releaseTime(makePerformance('sit', { side: 1 })), null);
});

test('the bottle is in hand only until the throw', () => {
  for (const kind of ['vodka', 'beer']) {
    for (const vomits of [false, true]) {
      const perf = makePerformance(kind, { side: 1, vomits });
      const release = releaseTime(perf);
      assert.equal(at(perf, 0.1).prop, null);
      assert.notEqual(at(perf, release - 0.1).prop, null);
      assert.equal(at(perf, release + 0.1).prop, null);
    }
  }
});

test('vomiting only happens when the drinker is sick', () => {
  for (const kind of ['vodka', 'beer']) {
    const tl = drinkTimeline(kind, true);
    const sick = makePerformance(kind, { side: 1, vomits: true }), fine = makePerformance(kind, { side: 1, vomits: false });
    const mid = tl.swayEnd + 1.8;
    assert.notEqual(at(sick, mid).effects.vomit, null);
    assert.equal(at(fine, mid).effects.vomit, null);
    assert.ok(sick.duration > fine.duration);
  }
  assert.equal(makePerformance('sit', { side: 1, vomits: true }).vomits, false);
});

test('the face only opens its mouth when spitting or being sick, and only sleeps asleep', () => {
  const calm = [{ kind: 'sit', duration: 6, side: 1 }, { kind: 'stretch', duration: STRETCH_DURATION, side: 1 }, makePerformance('vodka', { side: 1, vomits: false })];
  for (const perf of calm) {
    for (let t = 0; t < perf.duration; t += 0.25) {
      const { face } = at(perf, t);
      assert.equal(face.mouthOpen, 0);
      assert.equal(face.eyesClosed, false);
    }
  }
  assert.ok(at(makePerformance('spit', { side: 1 }), 1.7).face.mouthOpen > 0.2);
  const sleep = { kind: 'sleep', duration: 12, side: 1 };
  assert.equal(at(sleep, 6).face.eyesClosed, true);
  assert.equal(at(sleep, 0.2).face.eyesClosed, false);
});

test('every scene produces finite numbers for its whole length', () => {
  const kinds = ['sit', 'sleep', 'stretch', 'vodka', 'beer', 'spit'];
  for (const kind of kinds) {
    for (const vomits of [false, true]) {
      const perf = makePerformance(kind, { side: -1, vomits });
      for (let t = 0; t <= perf.duration; t += 0.05) {
        const p = at(perf, t);
        for (const v of [p.tilt, p.squash, p.shift.x, p.shift.y, p.hands.left.x, p.hands.right.y]) assert.ok(Number.isFinite(v), `${kind} t=${t}`);
      }
    }
  }
  assert.equal(SPIT_DURATION, makePerformance('spit').duration);
});

test('a drinker is sick about half of the time', () => {
  const sick = Array.from({ length: 4000 }, () => makePerformance('vodka').vomits).filter(Boolean).length;
  assert.ok(Math.abs(sick / 4000 - 0.5) < 0.05);
});

test('running alternates feet, leaves the ground and loops without snapping', () => {
  for (const dir of [-1, 1]) {
    const run = (phase) => walk(phase, dir, true, newFace());
    assert.ok(run(0).feet.left.offset.x * dir > 0);
    assert.ok(run(Math.PI).feet.right.offset.x * dir > 0);
    assert.ok(run(0.81 * Math.PI).shift.y > 6);
    for (const phase of [0.5, 0.62, 1, 1.5, 2]) {
      const before = run(phase * Math.PI - 1e-6), after = run(phase * Math.PI + 1e-6);
      for (const side of ['left', 'right']) {
        assert.ok(dist(before.feet[side].offset, after.feet[side].offset) < 0.001);
        assert.ok(dist(before.hands[side], after.hands[side]) < 0.001);
      }
    }
  }
});

test('the body and hands stay continuous through windup and release', () => {
  for (const side of [-1, 1]) for (const vomits of [false, true]) {
    const perf = makePerformance('beer', { side, vomits });
    const tl = drinkTimeline('beer', vomits);
    for (const t of [tl.vomitEnd, tl.windupEnd, tl.release]) {
      const a = at(perf, t - 1e-6), b = at(perf, t);
      assert.ok(dist(a.shift, b.shift) < 0.001);
      assert.ok(Math.abs(a.tilt - b.tilt) < 0.001);
      for (const hand of ['left', 'right']) assert.ok(dist(a.hands[hand], b.hands[hand]) < 0.001);
    }
  }
});

test('the leg socket stays inside the body and the boot tracks the planted sole', () => {
  for (const side of ['left', 'right']) {
    const hip = MascotRig.hip[side];
    const rest = MascotRig.solveLeg(side, { offset: { x: 0, y: 0 }, toeUp: 0 });
    assert.ok(rest.socket.y > hip.y);
    for (const dir of [-1, 1]) {
      for (let i = 0; i < 80; i++) {
        const foot = walk(i * Math.PI / 40, dir, true).feet[side];
        const { socket, ankle, roll } = MascotRig.solveLeg(side, foot);
        assert.deepEqual(socket, rest.socket);
        const sole = { x: ankle.x + rest.ankle.y * Math.sin(roll), y: ankle.y - rest.ankle.y * Math.cos(roll) };
        assert.ok(Math.abs(sole.x - hip.x - 0.6 * foot.offset.x - hip.y * Math.sin(roll)) < 1e-6);
        assert.ok(Math.abs(sole.y - foot.offset.y - hip.y * (1 - Math.cos(roll))) < 1e-6);
      }
    }
  }
});

test('the raised hand stays on the cursor as the body swings', () => {
  for (const angle of [-0.8, 0, 0.8]) {
    const hand = handPoint(hanging(1, angle), 'right');
    assert.ok(dist(hand, MascotRig.hangHand) < 1e-6);
  }
});

test('forearm tapers continuously from the sleeve to the wrist without an elbow bulge', () => {
  const cuff = { x: -12, width: 27 }, wrist = { x: -9.5, width: 16.5, y: 18, rowHeight: 1.12 };
  for (const bend of [-1, -0.5, 0, 0.5, 1]) {
    const rail = forearmRails(bend, cuff, wrist);
    const left = rail(0), right = rail(1);
    let width = right.start - left.start;
    assert.equal(width, cuff.width);
    for (let i = 1; i <= 50; i++) {
      const t = i / 50, u = 1 - t;
      const dx = u * u * cuff.width + 2 * t * u * (right.cx - left.cx) + t * t * (right.endX - left.endX);
      const dy = 2 * t * u * (right.cy - left.cy) + t * t * (right.endY - left.endY);
      assert.ok(Math.hypot(dx, dy) < width);
      width = Math.hypot(dx, dy);
    }
    assert.ok(Math.abs(width - wrist.width) < 1e-6);
  }
});

test('uncapped bottles and cigarette filters stay at the lips on either side', () => {
  for (const side of [-1, 1]) for (const kind of ['beer', 'vodka', 'smoke']) {
    const perf = makePerformance(kind, { side, vomits: false });
    const times = kind === 'smoke' ? [0, 1, 2].map((i) => SMOKE.firstPuff + i * SMOKE.cycle + 0.4)
      : [drinkTimeline(kind, false).raise, drinkTimeline(kind, false).chugEnd - 0.01];
    for (const t of times) {
      const p = at(perf, t), { kind: item, side: work, angle } = p.prop;
      const hand = MascotRig.grip(work, p.hands[work], p.elbowBend[work]);
      const len = tipDistance(item) * p.prop.scale;
      const tip = { x: hand.x - len * Math.sin(angle), y: hand.y + len * Math.cos(angle) };
      assert.ok(dist(tip, MascotRig.mouth) < 0.01, kind + ' at ' + t);
    }
  }
});
