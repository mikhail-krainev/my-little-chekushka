import * as Animator from './animator.mjs';
import { Config, MascotRig, clamp, lerp } from './geometry.mjs';
import { blendPoses } from './pose.mjs';
import { ease, seg, swing } from './motion.mjs';

export const FOG_SEMITONES = -12;
export const STARE = 17.5, EXIT = STARE + 5, END = EXIT + 1.65;
export const FOG_REACTIONS = ['pohuy', 'pyos']; // Resigned, then angry.
export const FOG_LINES = [
  [0.24, 'alarm', ['aaa', 'miliciya']],
  [3.65, 'fog', ['no', 'normalno']],
  [6.45, 'escape', ['bystree', 'blyat_nahuy']],
  [7.75, 'fog', ['molchat', 'no']],
  [12.15, 'alarm', ['miliciya', 'zhestko']],
  [14.85, 'fog', ['bystree', 'normalno']],
  [STARE - .15, 'watch', ['o_blyat', 'pizdec', 'kommentirovat']],
  [STARE + 2.15, 'fog', FOG_REACTIONS],
  [END, 'safe', ['zhivoy', 'vse_budet', 'normaldy']],
];
const sounds = [
  [0, 'whoosh'], [0.84, 'thud'], [1.65, 'clack'], [1.9, 'clack'], [2.15, 'clack'], [2.4, 'clack'], [2.65, 'jump'], [3, 'grab'], [3.65, 'whoosh'],
  [4.25, 'clack'], [4.95, 'whoosh'], [6, 'land'], [6.6, 'jump'], [7.8, 'grab'], [8.7, 'whoosh'], [10, 'land'], [10.33, 'scrape'],
  [11.7, 'jump'], [12.75, 'grab'], [13.35, 'whoosh'], [14.9, 'land'],
  [15.65, 'whoosh'], [16.7, 'land'], [STARE, 'scrape'], [EXIT, 'swish'],
];
const half = Config.mascotSize.width / 2;
const foot = Config.spritePad;
const width = Config.mascotSize.width - 2 * foot;
const height = Config.mascotSize.height - 2 * foot;
const handX = (MascotRig.hangHand.x - 60) * Config.spriteScale;
const handY = MascotRig.hangHand.y * Config.spriteScale;

// x is the centre of the feet, y is the floor. Mirror the whole route away from the entrance.
export function chaseScene(pos, work, edge = Math.floor(Math.random() * 4)) {
  const x = pos.x + half;
  const dir = edge < 2 ? (edge === 0 ? 1 : -1) : x < (work.minX + work.maxX) / 2 ? 1 : -1;
  return { kind: 'fog', edge, dir, startX: x, line: 0, sound: 0, step: -1 };
}

function vault(k, dir, face) {
  const pose = Animator.airborne(k, dir, face);
  const tuck = Math.sin(k * Math.PI);
  pose.pivot.y = 90;
  pose.tilt = -dir * Math.PI * 2 * ease(seg(k, .1, .9));
  for (const side of ['left', 'right']) {
    pose.feet[side].offset.y += 8 * tuck;
    pose.hands[side] = swing(side, 1.9 - 1.7 * tuck);
  }
  return pose;
}

function cling(t, dir, face) {
  const pose = Animator.airborne(.65, dir, face);
  pose.tilt = 0;
  pose.squash = 0;
  pose.hands[dir > 0 ? 'right' : 'left'] = swing(dir > 0 ? 'right' : 'left', 1.92);
  pose.hands[dir > 0 ? 'left' : 'right'] = swing(dir > 0 ? 'left' : 'right', .65 + .3 * Math.sin(t * 15));
  return pose;
}

// The obstacle positions share the chase's mirrored lanes. Heights are relative to the work area.
function course(t, lane, floor, wall, room, dir) {
  const appear = (a, b) => ease(seg(t, a, a + .25)) * (1 - ease(seg(t, b - .25, b)));
  return {
    floor, wall, dir, ladder: lane(.78), ledge: lane(1), opposite: lane(0),
    rail: lane(.67), railWidth: Math.abs(lane(.84) - lane(.5)) + 95, ceiling: floor + room + height,
    gate: lane(.45), gateWidth: Math.min(115, Math.abs(lane(.51) - lane(.39))),
    climb: appear(1, 4.55), overhead: appear(3.35, 6.25),
    tunnel: appear(9.85, 12.9), platform: appear(11.45, 14.3),
  };
}

function climb(t, k, dir, face) {
  const pose = Animator.walk(t * 19, dir, true, face);
  const reach = Math.sin(k * 8 * Math.PI);
  pose.tilt = reach * .035;
  pose.hands.left = swing('left', 2.64 + .48 * reach);
  pose.hands.right = swing('right', 2.64 - .48 * reach);
  pose.elbowBend.left = pose.elbowBend.right = 0;
  return pose;
}

function slide(k, dir, face) {
  const pose = Animator.crouch(k, dir, face);
  pose.pivot.y = 90;
  pose.tilt = dir * Math.PI / 2 * k;
  pose.shift.y = -43 * k;
  pose.squash = 0;
  pose.hands.left = swing('left', .2);
  pose.hands.right = swing('right', .2);
  return pose;
}

export function chaseFrame(sc, t, screen, cursor, face, sound, speak) {
  const { work: w } = screen, d = sc.dir;
  const floor = w.minY, room = Math.max(0, w.maxY - floor - height);
  const span = w.maxX - w.minX - width;
  const lane = u => (d > 0 ? w.minX + width / 2 : w.maxX - width / 2) + d * span * u;
  const wall = Math.min(290, room * .74);
  let x = sc.startX, y = floor, pose, running = false;
  const run = dir => { running = true; return Animator.walk(t * 19, dir, true, face); };
  const arc = (k, from, to, lift) => floor + Math.min(room, lerp(from, to, k) + 4 * lift * k * (1 - k));
  const grab = {
    x: clamp(cursor.x - handX, w.minX + width / 2, w.maxX - width / 2),
    y: clamp(cursor.y - handY - floor, 0, room),
  };
  if (t >= 7.15) sc.passSide ??= grab.x < lane(.5) ? 1 : -1;
  if (t < .35) {
    pose = Animator.crouch(t / .35, d, face);
  } else if (t < 1.65) {
    x = lerp(sc.startX, lane(.78), seg(t, .35, 1.65));
    pose = run(d);
  } else if (t < 2.65) {
    const k = t - 1.65;
    x = lane(.78);
    y += wall * (k - .012 * Math.sin(k * Math.PI * 8));
    pose = climb(t, k, d, face);
  } else if (t < 3) {
    const k = seg(t, 2.65, 3);
    x = lane(.78 + .22 * k); y = arc(k, wall, wall, 34);
    pose = Animator.airborne(k, d, face);
  } else if (t < 3.65) {
    x = lane(1); y += wall;
    pose = cling(t, d, face);
  } else if (t < 4.25) {
    const k = seg(t, 3.65, 4.25);
    x = lane(1 - .2 * k); y += lerp(wall, room, 1 - (1 - k) ** 2);
    pose = Animator.airborne(k, -d, face);
  } else if (t < 4.95) {
    const k = seg(t, 4.25, 4.95);
    x = lane(.8 - .26 * k); y += room;
    pose = Animator.hanging(t, d * .14 * Math.sin(k * Math.PI * 2), face);
    pose.hands.left = swing('left', Math.PI - .26);
  } else if (t < 6) {
    const k = seg(t, 4.95, 6);
    x = lane(.54 - .3 * k); y += room * (1 - k * k);
    pose = vault(k, -d, face);
  } else if (t < 6.6) {
    x = lane(lerp(.24, .1, seg(t, 6, 6.6)));
    pose = run(-d);
  } else if (t < 8.7) {
    const k = seg(t, 6.6, 7.8);
    x = lerp(lane(.1), grab.x, k);
    y = arc(k, 0, grab.y, Math.min(225, room * .84));
    pose = t < 7.8 ? Animator.airborne(k, d, face) : Animator.hanging(t, d * .48 * Math.sin((t - 7.8) * 7), face);
    sc.release = grab;
  } else if (t < 10) {
    const from = sc.release ?? grab, k = seg(t, 8.7, 10);
    x = lerp(from.x, lane(.69), k);
    y = arc(k, from.y, 0, Math.min(245, room * .86));
    pose = vault(k, Math.sign(lane(.69) - from.x) || d, face);
  } else if (t < 11.7) {
    x = lane(lerp(.69, .21, seg(t, 10, 11.7)));
    const duck = ease(seg(t, 10.1, 10.45)) * (1 - ease(seg(t, 11.25, 11.6)));
    pose = duck ? slide(duck, -d, face) : run(-d);
  } else if (t < 12.75) {
    const k = seg(t, 11.7, 12.75);
    x = lane(.21 * (1 - k)); y = arc(k, 0, wall, wall * .44);
    pose = Animator.airborne(k, -d, face);
  } else if (t < 13.35) {
    x = lane(0); y += wall;
    pose = cling(t, -d, face);
  } else if (t < 14.9) {
    const k = seg(t, 13.35, 14.9);
    x = lane(.62 * k); y = arc(k, wall, 0, wall * .71);
    pose = vault(k, d, face);
  } else if (t < 15.65) {
    x = lane(lerp(.62, .78, seg(t, 14.9, 15.65)));
    pose = run(d);
  } else if (t < 16.7) {
    const k = seg(t, 15.65, 16.7);
    x = lane(.78 + .16 * k); y = arc(k, 0, 0, wall * .65);
    pose = Animator.airborne(k, d, face);
  } else {
    x = lane(.94);
    pose = t < 17 ? Animator.land(seg(t, 16.7, 17), face) : Animator.idle(t, face);
    pose.tilt += d * .11 * (1 - ease(seg(t, EXIT, END)));
    pose.squash += .034 * Math.sin(t * 9) * (1 - seg(t, EXIT, END));
  }
  if (y > floor + 5) pose.effects.airborne = true;
  if (t < EXIT) pose.effects.sweat = (t * 1.9) % 1;
  // Blend limbs across take-offs and landings. Unwrap the completed turn before blending.
  const beat = sounds.findLastIndex(([at]) => t >= at);
  if (beat !== sc.beat) {
    sc.beat = beat;
    sc.from = sc.last;
  }
  const elapsed = t - sounds[beat][0];
  if (sc.from && elapsed < .12 && !(t >= 7.8 && t < 8.7)) {
    const tilt = Math.atan2(Math.sin(sc.from.tilt), Math.cos(sc.from.tilt));
    pose = blendPoses({ ...sc.from, tilt }, pose, ease(elapsed / .12));
  }
  sc.last = pose;
  const step = Math.floor(t * 19 / Math.PI);
  if (running && step !== sc.step) { sc.step = step; sound('step', .62); }
  sc.fog = pursuit(sc, t, screen, lane, floor, wall, x, y);
  sc.fog.course = course(t, lane, floor, wall, room, d);
  const stride = Math.floor(t * 15 / Math.PI);
  if (stride !== sc.stride && sc.fog.moving > .5 && Math.abs(sc.fog.y - floor) < 1) sound('stomp', .34);
  sc.stride = stride;
  while (sc.sound < sounds.length && sounds[sc.sound][0] <= t) {
    const [at, name] = sounds[sc.sound++];
    if (t - at < .25) sound(name);
  }
  while (sc.line < FOG_LINES.length && FOG_LINES[sc.line][0] <= t) {
    const [at, role, keys] = FOG_LINES[sc.line++];
    if (t - at < .5 || role === 'safe') speak(keys, role === 'fog');
  }
  return { pos: { x: x - half, y: y - foot }, pose };
}

// The pursuer arrives late at each take-off, overshoots, then doubles back under the vault.
const route = [
  [.84, .19], [2.95, .78], [3.85, .78], [4.45, .94], [5.45, .63], [6.65, .28],
  [7.6, .17], [8.8, .34], [9.56, .87], [11.1, .77], [12.85, .27],
  [13.7, .18], [14.2, .065], [14.65, .11], [16.9, .68], [STARE, .72],
];
function pursuit(sc, t, screen, lane, floor, wall, heroX, heroY) {
  const { dir, edge } = sc;
  const left = -125, right = (screen.width ?? screen.work.maxX) + 125;
  const off = dir > 0 ? left : right;
  let x = lane(.72), y = floor, facing = dir, duck = 0;
  if (t < .84) {
    const k = seg(t, 0, .84);
    x = lerp(edge < 2 ? off : lane(.08), lane(.19), k);
    const start = edge === 2 ? (screen.height ?? screen.work.maxY) + 40 : edge === 3 ? -245 : floor;
    y = lerp(start, floor, k) + 4 * (edge === 3 ? 245 : 98) * k * (1 - k);
  } else if (t < STARE) {
    const i = route.findIndex(([at]) => at > t);
    const [a, u] = route[i - 1], [b, v] = route[i];
    const k = seg(t, a, b);
    x = lane(lerp(u, v, k * .65 + ease(k) * .35));
    facing = dir * Math.sign(v - u);
    const leap = (a, b) => Math.sin(Math.PI * seg(t, a, b));
    const top = screen.work.maxY - floor - 158;
    // Leave room under the overhead rail to pass the runner even on short displays.
    const rung = Math.min(wall, Math.max(0, top - 205));
    if (t < 4.45) y += rung * ease(seg(t, 2.95, 3.85));
    else if (t < 5.45) y += lerp(rung, top, ease(seg(t, 4.45, 5.45)));
    else if (t < 6.65) y += top * (1 - seg(t, 5.45, 6.65) ** 2);
    else if (t >= 12.85) y += wall * leap(14.1, 15.15);
    duck = ease(seg(t, 11.4, 11.74)) * (1 - ease(seg(t, 12.55, 12.85)));
    if (t >= 7.15 && t < 9.56) {
      const weight = ease(seg(t, 7.15, 7.85)) * (1 - ease(seg(t, 8.7, 9.56)));
      const target = clamp(heroX + sc.passSide * 166, screen.work.minX + 60, screen.work.maxX - 60);
      x = lerp(x, target, weight);
      facing = weight > .55 ? -sc.passSide : facing;
    }
  } else if (t >= EXIT) {
    x = lerp(x, off, ease(seg(t, EXIT, END)));
    facing = -dir;
  }
  // Switch sides only at the apex of a vault, never by snapping through the runner.
  const side = t < 4.4 ? -dir : t < 7.15 ? dir : t < 9.35 ? sc.passSide : t < 14.1 ? dir : -dir;
  const clearance = ease(seg(Math.abs(heroY - y), 135, 205));
  const behind = side > 0 ? Math.max(x, heroX + 128) : Math.min(x, heroX - 128);
  x = lerp(behind, x, clearance);
  const moving = 1 - ease(seg(t, STARE - .4, STARE)) + ease(seg(t, EXIT, EXIT + .3));
  return { x, y, facing, moving, duck, t, grabbing: t >= 6.6 && t < 10 };
}
