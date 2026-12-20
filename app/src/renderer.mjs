import { santaHat } from './winter-art.mjs';
// Composes the mascot from pixel-art parts cut from the reference picture. Sprite units, origin bottom-left, y up.
// Every draw function expects a y-up context (see beginYUp).
import { CELL, LegRows, MascotRig, Palette, RefMap, Side, rgb, withAlpha } from './geometry.mjs';
import { dome, grain, tone } from './artstyle.mjs';
import * as FX from './pixelfx.mjs';
import * as Props from './props.mjs';
import { drawPizzaBox } from './food.mjs';
import { drawVomit } from './vomit.mjs';
import { drawFloat, drawSlots, loadPlayArt } from './play-draw.mjs';

/** Switches a canvas context to y-up device-independent units (origin bottom-left of a `height`-tall canvas). */
export function beginYUp(ctx, height, dpr) {
  ctx.setTransform(dpr, 0, 0, -dpr, 0, height * dpr);
  ctx.imageSmoothingEnabled = false;
}

// MARK: Sprites

const PART_DEFS = {
  body: { file: 'body', rect: [117, 135, 243, 390], pivot: [241, 581] },
  armL_up: { file: 'armL_up', rect: [107, 385, 72, 75], pivot: [159, 404] },
  armR_up: { file: 'armR_up', rect: [303, 385, 72, 75], pivot: [323, 404] },
  armL_low: { file: 'armL_low', rect: [129, 442, 33, 65], pivot: [143, 451] },
  armR_low: { file: 'armR_low', rect: [320, 442, 33, 65], pivot: [339, 451] },
  legL: { file: 'legL', rect: [153, 494, 66, 87], pivot: [196, LegRows.hip] },
  legR: { file: 'legR', rect: [270, 494, 66, 87], pivot: [293, LegRows.hip] },
};

let sprites = null;

/** Loads the sprite pieces once. `baseUrl` is the folder that holds the PNG files. */
export async function loadSprites(baseUrl) {
  if (sprites) return sprites;
  const entries = await Promise.all(Object.entries(PART_DEFS).map(async ([name, def]) => {
    const img = new Image();
    img.src = `${baseUrl}/${def.file}.png`;
    await img.decode();
    return [name, { image: img, rect: def.rect, pivot: def.pivot }];
  }));
  await Promise.all([loadPlayArt(), Props.loadBottles(baseUrl)]);
  const parts = Object.fromEntries(entries);
  for (const key of ['L', 'R']) {
    const upper = parts[`arm${key}_up`], lower = parts[`arm${key}_low`];
    upper.edge = armEdge(upper, lower.pivot, 44, true);
    lower.edge = armEdge(lower, lower.pivot, 24, false);
    upper.straight = forearmTexture(0, upper.edge, lower.edge);
  }
  sprites = parts;
  return sprites;
}

/** Draws the piece with its pivot at `anchor` (sprite units), rotated counter-clockwise by `angle`. */
function drawPart(ctx, part, anchor, angle) {
  const k = RefMap.scale;
  const [rx, ry, rw, rh] = part.rect, [px, py] = part.pivot;
  ctx.save();
  ctx.translate(anchor.x, anchor.y);
  ctx.rotate(angle);
  ctx.imageSmoothingEnabled = false;
  const x = (rx - px) * k, y = (py - (ry + rh)) * k, w = rw * k, h = rh * k;
  ctx.translate(x, y + h);                   // the picture is y-down: flip it back inside the y-up context
  ctx.scale(1, -1);
  ctx.drawImage(part.image, 0, 0, w, h);
  ctx.restore();
}

// MARK: Pose maths

/** Applies the body transform of a pose to a point (sprite units). */
export function bodyPoint(pose, p) {
  const pv = pose.pivot;
  let x = p.x - pv.x, y = p.y - pv.y;
  x *= 1 + pose.squash * 0.6; y *= 1 - pose.squash;
  const c = Math.cos(pose.tilt), s = Math.sin(pose.tilt);
  [x, y] = [x * c - y * s, x * s + y * c];
  x += pv.x + pose.shift.x; y += pv.y + pose.shift.y;
  if (pose.hangTilt !== 0) {
    const h = MascotRig.hangHand;
    x -= h.x; y -= h.y;
    const c2 = Math.cos(pose.hangTilt), s2 = Math.sin(pose.hangTilt);
    [x, y] = [x * c2 - y * s2, x * s2 + y * c2];
    x += h.x; y += h.y;
  }
  return { x, y };
}

/** Same transform as `bodyPoint`, applied to the canvas. */
function applyBodyTransform(ctx, pose) {
  const pv = pose.pivot;
  if (pose.hangTilt !== 0) {
    const h = MascotRig.hangHand;
    ctx.translate(h.x, h.y); ctx.rotate(pose.hangTilt); ctx.translate(-h.x, -h.y);
  }
  ctx.translate(pv.x + pose.shift.x, pv.y + pose.shift.y);
  ctx.rotate(pose.tilt);
  ctx.scale(1 + pose.squash * 0.6, 1 - pose.squash);
  ctx.translate(-pv.x, -pv.y);
}

/** Where a hand ends up in sprite units (used to launch the thrown bottle). */
export function handPoint(pose, side) {
  return bodyPoint(pose, localGrip(pose, side));
}

function localGrip(pose, side) {
  return MascotRig.grip(side, pose.hands[side] ?? MascotRig.restHand[side], pose.elbowBend[side]);
}

/** Where the mouth ends up in sprite units (used to launch spit and smoke). */
export const mouthPoint = (pose) => bodyPoint(pose, MascotRig.mouth);

/** A point given in a held prop's local frame, in body units (before the body transform). */
function propLocalToBody(pose, prop, local) {
  const hand = localGrip(pose, prop.side);
  const [sx, sy] = propScale(prop);
  const x = local.x * sx, y = local.y * sy, c = Math.cos(prop.angle), s = Math.sin(prop.angle);
  return { x: hand.x + x * c - y * s, y: hand.y + x * s + y * c };
}

/** A prop pushed toward the viewer (`depth` 1) looks bigger and foreshortened along its length. */
const propScale = (prop) => {
  const d = prop.depth ?? 0;
  return [prop.scale * (1 + 0.5 * d), prop.scale * (1 + 0.5 * d) * (1 - 0.8 * d)];
};

/** Burning end of the held cigarette in sprite units, or null (used to place the burn mark). */
export function emberPoint(pose) {
  const prop = pose.prop;
  if (!prop || prop.kind !== 'cigarette') return null;
  return bodyPoint(pose, propLocalToBody(pose, prop, Props.cigaretteEmber(prop.burnt)));
}

// MARK: Drawing

/** `talkingFace` (optional, from PhrasePlayer.face()) replaces the painted face with a frame of a meme clip. */
export function drawMascot(ctx, pose, talkingFace = null) {
  if (!sprites) return;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (!pose.effects.airborne) drawShadow(ctx, pose);
  if (pose.effects.hookah) drawHookahScene(ctx, pose);
  if (pose.effects.pizzaBox) drawPizzaBoxScene(ctx, pose.effects.pizzaBox);
  if (pose.effects.slots) drawSlots(ctx, pose.effects.slots);
  const ring = pose.effects.float;
  if (ring?.detached) drawFloat(ctx, ring, false);
  ctx.save();
  applyBodyTransform(ctx, pose);
  if (ring && !ring.detached) drawFloat(ctx, ring, false);
  for (const side of Side.both) drawLeg(ctx, pose, side);
  drawPart(ctx, sprites.body, RefMap.point(241, 581), 0);
  if (talkingFace) drawTalkingFace(ctx, talkingFace);
  else drawFaceOverlay(ctx, pose.face, pose.isBlinking);
  ctx.save();
  ctx.scale(1, -1);
  santaHat(ctx, 60, -168, 36);
  ctx.restore();
  if (pose.prop) drawProp(ctx, pose, pose.prop);
  const lighting = pose.prop2?.kind === 'lighter';
  if (pose.prop2 && !lighting) drawProp(ctx, pose, pose.prop2);
  if (ring && !ring.detached && !ring.coversArms) drawFloat(ctx, ring, true);
  for (const side of Side.both) drawArm(ctx, pose, side);
  if (lighting) drawProp(ctx, pose, pose.prop2);
  if (ring?.coversArms) drawFloat(ctx, ring, true);
  drawBodyEffects(ctx, pose);
  ctx.restore();
  if (ring?.detached) drawFloat(ctx, ring, true);
  drawWorldEffects(ctx, pose);
  ctx.restore();
}

function drawShadow(ctx, pose) {
  const width = Math.abs(pose.tilt) > 1 ? 130 : 66;
  const slots = pose.effects.slots;
  const x = MascotRig.centerX + (slots?.shadowX ?? 0);
  const alpha = slots ? 0.20 - Math.min(0.1, slots.shadowHeight / 350) : 0.20;
  FX.ellipse(ctx, { x, y: 1 }, width / 2, 4, { color: rgb(0, 0, 0, alpha) });
}

function drawLeg(ctx, pose, side) {
  const { image, rect, pivot } = sprites[side === 'left' ? 'legL' : 'legR'];
  const { socket, ankle, roll } = MascotRig.solveLeg(side, pose.feet[side]);
  const dx = ankle.x - socket.x, dy = socket.y - ankle.y;
  const [x, y, width, height] = rect;
  const k = RefMap.scale;
  // Overlap the two crops at the cuff. Only fabric stretches, the sneaker stays rigid.
  function strip(anchor, angle, top, bottom, origin, scale) {
    const rows = image.naturalHeight / height;
    ctx.save();
    ctx.translate(anchor.x, anchor.y);
    ctx.rotate(angle);
    ctx.scale(k, -k * scale);
    ctx.drawImage(image, 0, (top - y) * rows, image.naturalWidth, (bottom - top) * rows,
      x - pivot[0], top - origin, width, bottom - top);
    ctx.restore();
  }
  const restLength = (LegRows.ankle - LegRows.socket) * k;
  strip(socket, Math.atan2(dx, dy), y, LegRows.ankle + 6, LegRows.socket, Math.hypot(dx, dy) / restLength);
  strip(ankle, roll, LegRows.ankle - 9, y + height, LegRows.ankle, 1);
}

/** Trim the two rounded elbow ends. Sample the full-width skin rows left at
 * the sleeve and wrist so the connecting surface inherits their lighting. */
function armEdge(part, elbow, row, sleeve) {
  const { image, rect: [x, y, w, h] } = part;
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, row, canvas.width, 1).data;
  const colors = [];
  let first = -1;
  for (let i = 0; i < canvas.width; i++) {
    const j = i * 4;
    if (!pixels[j + 3]) continue;
    if (first < 0) first = i;
    colors.push(`rgb(${pixels[j]},${pixels[j + 1]},${pixels[j + 2]})`);
  }
  if (sleeve) ctx.clearRect(0, row + 1, canvas.width, canvas.height);
  else ctx.clearRect(0, 0, canvas.width, row);
  part.image = canvas;
  return {
    x: x + first * w / canvas.width - elbow[0],
    y: y + row * h / canvas.height - elbow[1],
    width: colors.length * w / canvas.width, rowHeight: h / canvas.height, colors,
  };
}

/** A continuous taper in elbow-local reference pixels. The two edges turn
 * with their bones while the middle follows the bend's bisector. */
export function forearmRails(bend, cuff, wrist) {
  const c = Math.cos(bend), s = Math.sin(bend);
  return (t) => {
    const x = wrist.x + wrist.width * t, y = wrist.y + wrist.rowHeight;
    const mid = (t - 0.5) * (cuff.width + wrist.width) / 2;
    return {
      start: cuff.x + cuff.width * t,
      cx: mid * Math.cos(bend / 2), cy: -mid * Math.sin(bend / 2),
      endX: x * c + y * s, endY: y * c - x * s,
    };
  };
}

function forearmTexture(bend, cuff, wrist, previous) {
  const size = 54; // Reference pixels around the elbow, including the rotated wrist.
  const canvas = previous?.image ?? document.createElement('canvas');
  if (!previous) canvas.width = canvas.height = 36;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(canvas.width / size, 0, 0, canvas.height / size, canvas.width / 2, canvas.height / 2);
  ctx.clearRect(-size / 2, -size / 2, size, size);
  const rail = forearmRails(bend, cuff, wrist);
  // Nested fills avoid antialiasing gaps between adjacent strips.
  const right = rail(1);
  const n = cuff.colors.length;
  for (let i = 0; i < n; i++) {
    const left = rail(i / n);
    const shade = ctx.createLinearGradient(left.start, cuff.y, left.endX, left.endY);
    shade.addColorStop(0, cuff.colors[i]);
    shade.addColorStop(1, wrist.colors[Math.floor(i * wrist.colors.length / n)]);
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(left.start, cuff.y);
    ctx.quadraticCurveTo(left.cx, left.cy, left.endX, left.endY);
    ctx.lineTo(right.endX, right.endY);
    ctx.quadraticCurveTo(right.cx, right.cy, right.start, cuff.y);
    ctx.fill();
  }
  return { image: canvas, rect: [-size / 2, -size / 2, size, size], pivot: [0, 0] };
}

function drawArm(ctx, pose, side) {
  const key = side === 'left' ? 'L' : 'R';
  const sol = MascotRig.solveArm(side, pose.hands[side] ?? MascotRig.restHand[side]);
  const shoulder = MascotRig.shoulder[side], elbowRest = MascotRig.elbowRest[side];
  const turn = Math.atan2(sol.elbow.y - sol.shoulder.y, sol.elbow.x - sol.shoulder.x) - Math.atan2(elbowRest.y - shoulder.y, elbowRest.x - shoulder.x);
  const upper = sprites[`arm${key}_up`], lower = sprites[`arm${key}_low`];
  const bend = pose.elbowBend[side];
  drawPart(ctx, lower, sol.elbow, turn + bend);
  drawPart(ctx, upper, sol.shoulder, turn);
  if (bend && upper.lastBend !== bend) {
    upper.bent = forearmTexture(bend, upper.edge, lower.edge, upper.bent);
    upper.lastBend = bend;
  }
  drawPart(ctx, bend ? upper.bent : upper.straight, sol.elbow, turn);
}

function drawProp(ctx, pose, prop) {
  const hand = localGrip(pose, prop.side);
  ctx.save();
  ctx.translate(hand.x, hand.y);
  ctx.rotate(prop.angle);
  const [sx, sy] = propScale(prop);
  ctx.scale(sx, sy);
  Props.draw(ctx, prop);
  ctx.restore();
}

/** The hookah is drawn a little larger than its pixel grid so it reads next to the sitting mascot. */
const HOOKAH_SIZE = 1.2;

/** Hookah on the floor beside the mascot and the hose to the mouthpiece in its hand. Drawn behind the body. */
function drawHookahScene(ctx, pose) {
  const h = pose.effects.hookah;
  const base = { x: MascotRig.centerX + h.side * h.distance, y: 0 };
  const facing = -h.side;                                     // the hose port faces the mascot
  ctx.save();
  FX.ellipse(ctx, { x: base.x, y: 1 }, 15 * h.scale, 3, { color: rgb(0, 0, 0, 0.18) });
  ctx.translate(base.x, base.y);
  ctx.scale(h.scale * HOOKAH_SIZE, h.scale * HOOKAH_SIZE);
  Props.drawHookah(ctx, { side: facing, glow: h.glow, bubbles: h.bubbles, time: h.time });
  ctx.restore();
  if (h.scale < 0.9) return;
  const port = { x: base.x + facing * (Props.HOOKAH_PORT.length + 1.5) * CELL * HOOKAH_SIZE, y: (Props.HOOKAH_PORT.row + 1) * CELL * HOOKAH_SIZE };
  const pipe = pose.prop?.kind === 'mouthpiece' && pose.prop.scale > 0.5 ? pose.prop : null;
  const end = pipe ? bodyPoint(pose, propLocalToBody(pose, pipe, Props.MOUTHPIECE_HOSE_JOINT)) : { x: port.x + facing * 14, y: 3 };
  Props.drawHose(ctx, port, end);
}

/** The pizza box on the floor beside the mascot, lid opening toward the back. Drawn behind the body. */
function drawPizzaBoxScene(ctx, box) {
  const base = { x: MascotRig.centerX + box.side * box.distance, y: 0 };
  ctx.save();
  FX.ellipse(ctx, { x: base.x + 5, y: 1 }, 38 * box.scale, 3, { color: rgb(0, 0, 0, 0.18) });
  ctx.translate(base.x, base.y);
  ctx.scale(box.scale, box.scale);
  drawPizzaBox(ctx, { lid: box.lid, taken: box.taken });
  ctx.restore();
}

// MARK: Effects

const SPARKLE = ['..X..', '.XXX.', 'XXXXX', '.XXX.', '..X..'];
const TEARDROP = ['.X.', '.X.', 'XXX', 'XXX', '.X.'];
const LETTER_Z = ['XXXXX', '....X', '...X.', '.X...', 'XXXXX'];
const SMOKE_GREY = rgb(0.80, 0.81, 0.83);
const STAR = rgb(0.92, 0.78, 0.36);
const SWEAT = rgb(0.62, 0.76, 0.86);
const SLEEP_BLUE = rgb(0.32, 0.40, 0.62);

function drawBodyEffects(ctx, pose) {
  const e = pose.effects, mouth = MascotRig.mouth;
  if (e.puff > 0) {                                           // exhaled breath: small shaded cloud puffs
    const k = e.puff;
    for (let i = 0; i < 4; i++) {
      const c = { x: mouth.x + e.puffSide * (9 + 20 * k + i * 6 * k), y: mouth.y + 2 + 12 * k + i * 3 * k };
      const r = 2.5 + 5 * k + i * 0.8;
      FX.paint(ctx, { x: c.x - r, y: c.y - r, w: 2 * r, h: 2 * r }, {}, (p, ix, iy) => {
        const dx = (p.x - c.x) / r, dy = (p.y - c.y) / r;
        if (dx * dx + dy * dy > 1) return null;
        return tone(SMOKE_GREY, dome(dx, dy) * 1.15, grain(ix, iy, i) * 0.05, 0.8 * (1 - k));
      });
    }
  }
  if (e.dizzy > 0.02) {
    for (let i = 0; i < 3; i++) {
      const a = pose.time * 4 + i * 2.09;
      const c = { x: MascotRig.headTop.x + Math.cos(a) * 20, y: MascotRig.headTop.y + 6 + Math.sin(a) * 5 };
      FX.bitmap(ctx, SPARKLE, { x: c.x - 3, y: c.y + 3 }, { color: tone(STAR, 1, 0, e.dizzy) });
      FX.block(ctx, { x: c.x, y: c.y }, { color: tone(STAR, 1.25, 0, e.dizzy) });
    }
  }
  if (e.sweat > 0.02) {
    FX.bitmap(ctx, TEARDROP, { x: 85, y: 142 - 6 * e.sweat }, { color: tone(SWEAT, 1, 0, 0.9 * (1 - e.sweat * 0.4)) });
    FX.block(ctx, { x: 86.5, y: 138.5 - 6 * e.sweat }, { color: tone(SWEAT, 1.3, 0, 0.9 * (1 - e.sweat * 0.4)) });
  }
  if (e.capFlight > 0 && e.capFlight < 1) {
    const k = e.capFlight;
    const p = { x: e.capOrigin.x + e.capSide * 60 * k, y: e.capOrigin.y + 80 * k - 130 * k * k };
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(k * 14);
    Props.drawCap(ctx, pose.prop?.kind ?? 'vodka');
    ctx.restore();
  }
}

/** Effects that stay upright whatever the body does. */
function drawWorldEffects(ctx, pose) {
  if (pose.effects.emberSmoke > 0.02) drawEmberSmoke(ctx, pose);
  if (pose.effects.vomit) {
    drawVomit(ctx, pose.effects.vomit, { mouth: bodyPoint(pose, MascotRig.mouth), puddleX: MascotRig.centerX + pose.shift.x });
  }
  if (!pose.effects.zzz) return;
  const head = bodyPoint(pose, MascotRig.headTop);
  for (let i = 0; i < 3; i++) {
    const phase = (pose.time * 0.55 + i / 3) % 1;
    const origin = { x: head.x + 8 + phase * 22 + Math.sin(phase * 9) * 3, y: head.y + 4 + phase * 34 };
    FX.bitmap(ctx, LETTER_Z, origin, { scale: phase < 0.45 ? 1 : 2, color: tone(SLEEP_BLUE, 1, 0, 1 - phase) });
  }
}

/** A thin ribbon of smoke curling up from the cigarette end. */
function drawEmberSmoke(ctx, pose) {
  const ember = emberPoint(pose);
  if (!ember) return;
  const k = pose.effects.emberSmoke, t = pose.time;
  for (let i = 0; i < 16; i++) {
    const age = (t * 0.7 + i / 16) % 1;
    const p = { x: ember.x + Math.sin(age * 9 + t * 2) * 3 * age + age * 4, y: ember.y + 2 + age * 34 };
    FX.block(ctx, p, { cells: age > 0.4 ? 2 : 1, color: tone(SMOKE_GREY, 1.05, 0, 0.75 * k * (1 - age * 0.8)) });
  }
}

/** A frame of a meme clip laid over the face, on the original clip pixel grid (`rect` is in body.png pixels). */
function drawTalkingFace(ctx, { image, sx, sy, sw, sh, rect }) {
  const body = sprites.body;
  const [rx, ry, , rh] = body.rect, [px, py] = body.pivot;
  const k = RefMap.scale, artPixel = CELL;
  const anchor = RefMap.point(px, py);
  ctx.save();
  ctx.translate(anchor.x + (rx - px) * k, anchor.y + (py - (ry + rh)) * k + rh * k);   // top-left of body.png, y-up
  ctx.scale(1, -1);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, sx, sy, sw, sh, rect.x * artPixel, rect.y * artPixel, rect.w * artPixel, rect.h * artPixel);
  ctx.restore();
}

/** Eyelids and the open mouth painted over the photographic face. The face only blinks (or sleeps);
 *  the mouth opens just for spitting and being sick. */
function drawFaceOverlay(ctx, face, blink) {
  const cell = CELL, origin = FX.BODY_GRID;
  if (blink || face.eyesClosed) {
    for (const side of Side.both) {
      const e = MascotRig.eyes[side];
      FX.ellipse(ctx, { x: e.x, y: e.y + 0.4 }, 6.5, 3.6, { origin, color: Palette.skinLid });
      FX.fill(ctx, { x: e.x - 5, y: e.y - 0.9, w: 10, h: cell }, { origin, color: Palette.lash },
        (p) => Math.abs(p.x - e.x) <= 5 && Math.abs(p.y - (e.y - 0.3)) <= cell * 0.6);
    }
  }
  if (face.mouthOpen > 0.08) {
    const mouth = MascotRig.mouth;
    const w = 15 + 7 * face.mouthOpen, h = 2.2 + 8.5 * face.mouthOpen;
    const c = { x: mouth.x, y: mouth.y - 0.5 };
    FX.ellipse(ctx, c, w / 2, h / 2, { origin, color: Palette.mouthDark });
    if (face.mouthOpen > 0.7) {
      FX.fill(ctx, { x: c.x - w / 2 + 2.5, y: c.y + h / 2 - 3, w: w - 5, h: cell * 1.5 }, { origin, color: Palette.teeth },
        (p) => Math.abs(p.x - c.x) <= w / 2 - 2.5 && p.y >= c.y + h / 2 - 3 && p.y <= c.y + h / 2 - 3 + cell * 1.5);
    }
  }
}

export { withAlpha };
