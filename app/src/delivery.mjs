import { santaHat } from './winter-art.mjs';
import { idle, makePerformance, performance, drinkTimeline } from './animator.mjs';
import { BURGER_SCENE, PIZZA_SCENE } from './eating.mjs';
import { Config, MascotRig, Side, lerp } from './geometry.mjs';
import { bump, ease, seg, swing } from './motion.mjs';
import { handPoint } from './renderer.mjs';
import { drawPizzaBox } from './food.mjs';
import * as Props from './props.mjs';

const choices = ['vodka', 'beer', 'burger', 'pizza'];
// The two calls run before the regular eating/drinking clock starts at arrival.
export const DELIVERY = { hurry: 1.4, enter: 2.3, arrive: 4.2, gone: 2.25 };
export function order() {
  const kind = choices[Math.floor(Math.random() * choices.length)];
  return { ...makePerformance(kind), delivery: true };
}

export function deliveryFrame(perf, t, base, pos, screen) {
  const { side, kind } = perf;
  const arm = Side.fromSign(side);
  const elapsed = t + DELIVERY.arrive;
  const pose = t < 0 ? idle(elapsed, base) : performance(perf, t, base);
  if (t < 0) {
    const call = bump(elapsed, .06, 1.17) + bump(elapsed, DELIVERY.hurry, 2.18);
    pose.tilt += side * .09 * call;
    pose.squash -= .046 * call;
    pose.hands[arm] = swing(arm, MascotRig.restSwing + call * 2.35 + .35 * bump(elapsed, DELIVERY.enter, DELIVERY.arrive));
  }
  if (elapsed < DELIVERY.enter) return pose;

  const pizza = kind === 'pizza';
  const take = pizza ? PIZZA_SCENE.place : kind === 'burger' ? BURGER_SCENE.pull : drinkTimeline(kind).pull;
  const enter = ease(seg(elapsed, DELIVERY.enter, DELIVERY.arrive));
  const leave = ease(seg(t, take + .15, DELIVERY.gone));
  const edge = ((side > 0 ? screen.width : 0) - pos.x - Config.spritePad) / Config.spriteScale + side * 125;
  const stop = MascotRig.centerX + side * (pizza ? 177 : 152);
  const stride = 1 - enter + leave;
  const x = lerp(stop, edge, stride);
  const y = 2 + 7 * Math.abs(Math.sin(t * 10)) * Math.min(1, stride * 6);
  const actor = { x, y, side, tilt: side * (.05 * Math.sin(t * 10) * stride + .1 * bump(t, 0, take)) };
  pose.effects.delivery = actor;

  // A single prop changes owner exactly when the original scene would reveal it.
  if (t < take) {
    const target = pizza ? { x: MascotRig.centerX + side * PIZZA_SCENE.distance, y: 0 } : handPoint(pose, arm);
    const k = ease(seg(t, 0, take));
    actor.item = { kind, x: lerp(x - side * 45, target.x, k),
      y: lerp(y + 34, target.y, k) + 10 * bump(t, 0, take) };
    pose.prop = null;
    pose.effects.pizzaBox = null;
  } else if (pizza) pose.effects.pizzaBox.scale = 1;
  else pose.prop.scale = 1;
  return pose;
}

let sprite;
export async function loadBaba(baseUrl) {
  sprite = new Image();
  sprite.src = baseUrl + '/baba.png';
  await sprite.decode();
}

export function drawBaba(ctx, x, y, w, h) {
  ctx.drawImage(sprite, x, y, w, h);
}

export function drawDelivery(ctx, actor, pos, height, dirty) {
  const { x, y, side, tilt, item } = actor;
  const { spriteScale: scale, spritePad: pad } = Config;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(side, -1);
  drawBaba(ctx, -65, -110, 130, 110);
  santaHat(ctx, 4, -99, 46);
  ctx.restore();
  if (item) {
    ctx.save();
    ctx.translate(item.x, item.y);
    if (item.kind === 'pizza') drawPizzaBox(ctx, {});
    else Props.draw(ctx, { kind: item.kind, capOn: true, fill: 1, angle: 0 });
    ctx.restore();
  }
  const left = Math.min(x - 80, item ? item.x - 50 : x);
  const right = Math.max(x + 80, item ? item.x + 50 : x);
  dirty.push({ x: pos.x + pad + left * scale, y: height - pos.y - pad - 160 * scale,
    w: (right - left) * scale, h: 175 * scale });
}
