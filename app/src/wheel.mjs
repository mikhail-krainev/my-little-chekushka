import { snowCap } from './winter-art.mjs';
import { drawActionIcon, pixels } from './action-icons.mjs';

// Coordinates are local to the display, y down. The wheel stays put while the pet moves.
const R = 166, HUB = 85, TAU = Math.PI * 2;
const ink = '#30303b', paper = '#fff8ec', accent = '#e0533f';
export function placement(button, work, height) {
  const scale = Math.min(1, (work.maxX - work.minX) / 352, (work.maxY - work.minY) / 352);
  const pad = 176 * scale;
  const x = button.x + button.w / 2, y = button.y + button.h / 2;
  const side = x + 2 * pad <= work.maxX || x < (work.minX + work.maxX) / 2 ? 1 : -1;
  return {
    x: Math.max(work.minX + pad, Math.min(work.maxX - pad, x + side * (R - 12) * scale)),
    y: height - Math.max(work.minY + pad, Math.min(work.maxY - pad, y)),
    scale,
  };
}

export function targetAt(center, point, count) {
  const x = (point.x - center.x) / center.scale, y = (point.y - center.y) / center.scale;
  const r = Math.hypot(x, y);
  if (r > R + 4) return null;
  if (r > HUB) return Math.round((Math.atan2(y, x) / TAU + 1.25) * count) % count;
  if (Math.abs(x) < 56 && y >= 27 && y <= 60) return 'page';
  if (Math.abs(x) < 19 && y < -32 && y >= -68) return 'close';
  return 'hub';
}

const cross = [
  '.kk....kk.', 'krrk..krrk', 'krrrkkrrrk', '.krrrrrrk.', '..krrrrk..',
  '..krrrrk..', '.krrrrrrk.', 'krrrkkrrrk', 'krrk..krrk', '.kk....kk.',
];
const close = cross.map(row => row.replaceAll('r', 'w'));
const check = [
  '........kk.', '.......kvvk', '......kvvvk', '.kk..kvvvk.', 'kvvkkvvvk..',
  'kvvvvvvk...', '.kvvvvk....', '..kvvk.....', '...kk......',
];
const gear = [
  '...www...', '.w.www.w.', '.wwwwwww.', 'www...www', 'www...www',
  'www...www', '.wwwwwww.', '.w.www.w.', '...www...',
];
const back = ['...ww....','..ww.....','.ww......','wwwwwwwww','.ww......','..ww.....','...ww....'];

function petal(ctx, angle, half, item, hover) {
  ctx.save();
  ctx.rotate(angle);
  const a = half - 0.012, b = half - 0.022;
  const outer = hover ? R : R - 4, inner = HUB + 2;
  ctx.beginPath();
  const x = Math.cos(a), y = Math.sin(a), u = Math.cos(b), v = Math.sin(b);
  ctx.moveTo(inner * u, -inner * v + 7);
  ctx.quadraticCurveTo(inner * u, -inner * v, (inner + 9) * u, -(inner + 9) * v);
  ctx.lineTo((outer - 15) * x, -(outer - 15) * y);
  ctx.quadraticCurveTo(outer * x, -outer * y, outer * Math.cos(a - .09), -outer * Math.sin(a - .09));
  ctx.arc(0, 0, outer, .09 - a, a - .09);
  ctx.quadraticCurveTo(outer * x, outer * y, (outer - 15) * x, (outer - 15) * y);
  ctx.lineTo((inner + 9) * u, (inner + 9) * v);
  ctx.quadraticCurveTo(inner * u, inner * v, inner * u, inner * v - 7);
  ctx.closePath();
  ctx.lineJoin = 'round';
  const highlight = item.checked === undefined ? accent : '#ffbd37';
  ctx.fillStyle = item.disabled ? '#cdc8c1' : hover ? highlight : item.checked ? '#ffd48a' : paper;
  ctx.strokeStyle = ink; ctx.lineWidth = 2.5; ctx.fill(); ctx.stroke();
  ctx.translate(item.checked === undefined ? 124 : 120, 0);
  ctx.rotate(-angle);
  drawActionIcon(ctx, item.id, item.disabled);
  if (item.checked !== undefined) {
    ctx.translate(5, 5);
    ctx.scale(2, 2);
    pixels(ctx, 0, 0, item.checked ? check : cross);
  }
  ctx.restore();
}

// Keep volumes together and balance the lines around the centre of the wheel.
export function titleLines(title, measure) {
  if (measure(title) <= 144) return [title];
  const words = title.match(/\([^)]*\)|\S+/g);
  let split = 1, shortest = Infinity;
  for (let i = 1; i < words.length; i++) {
    const width = Math.max(measure(words.slice(0, i).join(' ')), measure(words.slice(i).join(' ')));
    if (width < shortest) { split = i; shortest = width; }
  }
  return [words.slice(0, split).join(' '), words.slice(split).join(' ')].filter(Boolean);
}

function hub(ctx, options, target, item) {
  ctx.save();
  ctx.scale(2, 2);
  pixels(ctx, -5, -30, target === 'close' ? cross : close);
  ctx.restore();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = paper;
  ctx.font = '600 16px Chekushka, system-ui';
  const title = item?.label ?? (options ? 'Настройки' : 'Действия');
  const lines = titleLines(title, text => ctx.measureText(text).width);
  if (item?.disabled) lines.push(options ? (item.id === 'reset' ? 'Нет перемещённых' : 'Идёт обновление') : 'Выкл. в настройках');
  lines.forEach((line, i) => {
    if (item?.disabled && i === lines.length - 1) {
      ctx.font = '600 14px Chekushka, system-ui'; ctx.fillStyle = '#ffd48a';
    }
    ctx.fillText(line, 0, -5 + (i - (lines.length - 1) / 2) * 18, 146);
  });
  ctx.fillStyle = target === 'page' ? '#b53529' : '#50505e';
  ctx.fillRect(-54, 34, 108, 18);
  ctx.fillRect(-51, 31, 102, 24);
  ctx.fillRect(-48, 28, 96, 30);
  ctx.fillStyle = target === 'page' ? '#ffac79' : '#858594';
  ctx.fillRect(-48, 28, 96, 2);
  ctx.save();
  ctx.translate(-47, options ? 36 : 34);
  ctx.scale(2, 2);
  pixels(ctx, 0, 0, options ? back : gear);
  ctx.restore();
  ctx.fillStyle = paper; ctx.font = '600 15px Chekushka, system-ui';
  ctx.fillText(options ? 'Действия' : 'Настройки', 13, 43, 70);
}

// Separate, small canvas. Nothing is painted while closed or while the selection stays unchanged.
export class Wheel {
  constructor(select) {
    this.select = select;
    this.canvas = document.createElement('canvas');
    this.canvas.style.imageRendering = 'auto';
    this.canvas.hidden = true;
    document.body.append(this.canvas);
  }

  get open() { return !this.canvas.hidden; }
  get items() { return this.options ? this.menu.options : this.menu.actions; }

  show(button, screen, point) {
    this.options = false;
    this.center = placement(button, screen.work, screen.height);
    const { x, y, scale } = this.center, size = 352 * scale;
    Object.assign(this.canvas.style, { left: x - size / 2 + 'px', top: y - size / 2 + 'px',
      width: size + 'px', height: size + 'px' });
    this.canvas.width = this.canvas.height = Math.round(size * screen.dpr);
    this.canvas.hidden = false;
    this.update(point, true);
    this.canvas.animate([{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: 140, easing: 'ease-out' });
  }

  close() {
    this.canvas.hidden = true;
    document.body.style.cursor = '';
  }

  click(point) {
    this.update(point);
    if (this.target === 'page') {
      this.options = !this.options;
      this.update(point, true);
    } else if (this.target === 'close' || this.target === null) this.close();
    else {
      const item = this.items[this.target];
      if (!item || item.disabled) return;
      if (!item.setting) this.close();
      this.select(item.id);
    }
  }

  update(point, force = false) {
    if (!this.open) return false;
    const target = targetAt(this.center, point, this.items.length);
    if (!force && target === this.target) return target !== null;
    this.target = target;
    const item = this.items[target];
    document.body.style.cursor = target === null || target === 'hub' ? '' : item?.disabled ? 'not-allowed' : 'pointer';
    const ctx = this.canvas.getContext('2d'), half = this.canvas.width / 2;
    ctx.setTransform(half / 176, 0, 0, half / 176, half, half);
    ctx.clearRect(-176, -176, 352, 352);
    ctx.beginPath(); ctx.arc(0, 0, HUB + 4, 0, TAU); ctx.fillStyle = ink; ctx.fill();
    const step = TAU / this.items.length;
    this.items.forEach((entry, i) => petal(ctx, i * step - Math.PI / 2, step / 2, entry, i === target));
    hub(ctx, this.options, target, item);
    snowCap(ctx, -25, -166, 50);
    for (const sign of [-1, 1]) {
      ctx.save();
      ctx.rotate(sign * .69);
      snowCap(ctx, -19, -166, 38);
      ctx.restore();
    }
    return target !== null;
  }
}
