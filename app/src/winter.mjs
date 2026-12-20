import { clamp, rand } from './geometry.mjs';

const CELL = 4;
const STRIP = 60;
const MAX_POWDER = 48;
const ROLL_DISTANCE = 240;

// A footprint stays packed until it fills back in. No spring or lateral flow.
const manScale = m => Math.min(1, m.life / 3, (45 - m.life) * 3);
export class Snowbank {
  constructor(width) {
    this.width = width;
    this.base = Float32Array.from({ length: Math.ceil(width / CELL) + 1 }, (_, i) =>
      Math.round(8 + 1.7 * Math.sin(i * .15) + 1.4 * Math.sin(i * .053) + .8 * Math.sin(i * 2.71)));
    this.depth = this.base.slice();
    this.tracks = new Map();
    this.contacts = new Map();
    this.powder = [];
    this.men = [];
    this.ball = null;
    this.time = 0;
    this.left = 0;
    this.right = width;
  }

  mark(x, radius) {
    this.left = Math.min(this.left, Math.floor(x - radius));
    this.right = Math.max(this.right, Math.ceil(x + radius));
  }

  hit(x, y) {
    if (y <= 5 || y > 47 || y <= this.depth[Math.round(x / CELL)]) return;
    return this.men.find(m => {
      const dx = Math.abs(x - m.x), h = (y - 5) / manScale(m);
      return dx ** 2 + (h - 10) ** 2 <= 144 || dx ** 2 + (h - 25) ** 2 <= 81
        || (dx <= 6 && h >= 32 && h <= 38) || dx ** 2 + (h - 39) ** 2 <= 9;
    });
  }

  breakAt(x, y) {
    const m = this.hit(x, y);
    if (!m) return false;
    this.men.splice(this.men.indexOf(m), 1);
    this.mark(m.x, 14);
    for (let i = 0; i < 18; i++) {
      if (this.powder.length >= MAX_POWDER) this.mark(this.powder.shift().x, 7);
      this.powder.push({ x: m.x + rand(-7, 7), y: 5 + rand(7, 35) * manScale(m),
        vx: rand(-78, 78), vy: rand(12, 72), size: i % 4 + 2,
        color: i < 3 ? '#ba3042' : i % 2 ? '#fff' : '#cce4fa' });
    }
    return true;
  }

  press(id, x, y, radius) {
    if (y > 4 || x < -radius || x > this.width + radius) {
      this.contacts.delete(id);
      return;
    }
    const last = this.contacts.get(id);
    const boot = id === 'left' || id === 'right';
    // Plant each boot once per stride. Sliding guests compress successive patches.
    if (last !== undefined && Math.abs(last.x - x) < (boot ? 42 : CELL)) return;
    const centre = Math.round(x / CELL);
    const r = Math.ceil(radius / CELL);
    this.contacts.set(id, { x: centre * CELL, radius: r * CELL });
    let loose = 0;
    for (let i = Math.max(0, centre - r); i <= Math.min(this.depth.length - 1, centre + r); i++) {
      const inset = Math.abs(i - centre);
      const packed = Math.max(2, this.base[i] - (inset === r ? 1 : inset === r-1 ? 3 : 4));
      loose += Math.max(0, this.depth[i] - packed);
      this.depth[i] = Math.min(this.depth[i], packed);
      this.tracks.set(i, this.time + 4 + (i % 5) * .17);
    }
    if (!loose) return;
    this.mark(x, radius + CELL * 2);
    if (loose < 6 || id === 'cursor') return;
    for (const sign of [-1, 1]) {
      if (this.powder.length >= MAX_POWDER) break;
      this.powder.push({ x: x + sign * radius, y: 7, vx: sign * rand(9, 29), vy: rand(28, 48) });
    }
  }

  roll(x, y) {
    const last = this.pointer;
    this.pointer = y >= 0 && y <= 16 && x >= 0 && x <= this.width ? x : undefined;
    if (this.pointer === undefined || last === undefined) return;
    const dx = x - last;
    if (!dx || Math.abs(dx) > 95) return;
    if (!this.ball && this.men.some(m => Math.abs(m.x - x) < 16)) return;
    if (this.ball) this.mark(this.ball.x, 14);
    if (!this.ball || Math.abs(this.ball.x - last) > 26) this.ball = { travel: 0, angle: 0 };
    const b = this.ball;
    b.x = clamp(x, 14, this.width - 14);
    this.mark(b.x, 14);
    b.travel += Math.abs(dx);
    b.angle += dx / 10;
    b.life = 6;
    for (let j = 0; j < Math.abs(dx); j += CELL) this.press('cursor', last + Math.sign(dx) * j, 1, 7);
    if (b.travel >= ROLL_DISTANCE && this.men.every(m => Math.abs(m.x - b.x) > 33)) {
      if (this.men.length >= 5) this.mark(this.men.shift().x, 14);
      this.men.push({ x: b.x, life: 45 });
      this.ball = null;
    }
  }

  step(dt) {
    this.time += dt;
    if (this.tracks.size && this.time >= (this.nextFill ?? 0)) {
      this.nextFill = this.time + .25;
      for (const [i, due] of this.tracks) {
        if (due > this.time) continue;
        const x = i * CELL;
        let covered = false;
        for (const [id, at] of this.contacts) {
          if (id !== 'cursor' && Math.abs(at.x - x) <= at.radius) covered = true;
        }
        if (covered) continue;
        this.depth[i] += Math.sign(this.base[i] - this.depth[i]);
        this.mark(x, CELL);
        if (this.depth[i] === this.base[i]) this.tracks.delete(i);
        else this.tracks.set(i, this.time + .75);
      }
    }
    for (let i = this.powder.length - 1; i >= 0; i--) {
      const p = this.powder[i];
      this.mark(p.x, 7);
      p.vy -= 280 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      this.mark(p.x, 7);
      if (p.y < 4) this.powder.splice(i, 1);
    }
    if (this.ball && (this.ball.life -= dt) <= 1) {
      this.mark(this.ball.x, 14);
      if (this.ball.life <= 0) this.ball = null;
    }
    for (let i = this.men.length - 1; i >= 0; i--) {
      const m = this.men[i], scale = manScale(m);
      m.life -= dt;
      if (scale !== manScale(m)) this.mark(m.x, 14);
      if (m.life <= 0) this.men.splice(i, 1);
    }
  }
}

function ball(ctx, x, y, r) {
  for (const [offset, color] of [[0,'#92afcc'], [1,'#d4ebff'], [2,'#fbfeff']]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x - offset * .55, y - offset, r - offset * 1.25, 0, 2 * Math.PI);
    ctx.fill();
  }
}

function snowman(ctx, m) {
  ctx.save();
  ctx.translate(m.x, STRIP - 5);
  ctx.scale(1, manScale(m));
  ball(ctx, 0, -10, 12);
  ball(ctx, 0, -25, 9);
  ctx.fillStyle = '#b0293d';
  ctx.fillRect(-8, -33, 16, 4);
  ctx.fillRect(-6, -38, 12, 5);
  ctx.fillRect(-8, -21, 16, 3);
  ctx.fillRect(4, -19, 3, 7);
  ctx.fillStyle = '#29364c';
  for (const x of [-4, 2]) ctx.fillRect(x, -28, 2, 2);
  for (const y of [-15, -10]) ctx.fillRect(-1, y, 2, 2);
  ctx.fillStyle = '#ff8736';
  ctx.fillRect(-7, -25, 7, 2);
  ball(ctx, 0, -39, 3);
  ctx.restore();
}

function paintBank(ctx, bank, terrain, painted) {
  const left = Math.max(0, bank.left), right = Math.min(bank.width, bank.right);
  bank.left = bank.width;
  bank.right = 0;
  if (left >= right) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, 0, right - left, STRIP);
  ctx.clip();
  ctx.clearRect(left, 0, right - left, STRIP);
  for (const m of bank.men) snowman(ctx, m);
  const b = bank.ball;
  if (b) {
    const r = 4 + 8 * Math.min(1, b.travel / ROLL_DISTANCE);
    ctx.save();
    ctx.globalAlpha = Math.min(1, b.life);
    ctx.translate(b.x, STRIP - r - 4);
    ctx.rotate(b.angle);
    ball(ctx, 0, 0, r);
    ctx.restore();
  }
  // Stepped, grainy edge with darker compressed patches.
  for (let i = Math.floor(left / CELL); i * CELL < right; i++) {
    const x = i * CELL, h = bank.depth[i], y = STRIP - h;
    if (painted[i] === h) continue;
    painted[i] = h;
    terrain.clearRect(x, STRIP - 14, CELL, 14);
    const packed = h < bank.base[i];
    terrain.fillStyle = packed ? '#acc7de' : '#d9ebfc';
    terrain.fillRect(x, y, CELL, h);
    terrain.fillStyle = packed ? '#d4e5f4' : '#fcfeff';
    terrain.fillRect(x, y, CELL, Math.min(h, 2 + i % 2));
    terrain.fillRect(x + i % 3, y - 1, 2, 1);
    terrain.fillStyle = '#91b2d1';
    terrain.fillRect(x, STRIP - 1, CELL, 1);
    if (i % 3 && h > 5) terrain.fillRect(x + i % 4, STRIP - 3, 1, 1);
  }
  ctx.drawImage(terrain.canvas, 0, STRIP - 14);
  for (const p of bank.powder) {
    ctx.fillStyle = p.color ?? '#fff';
    ctx.fillRect(Math.round(p.x), STRIP - Math.round(p.y), p.size ?? 2, p.size ?? 2);
  }
  ctx.restore();
}

function lights(ctx, width, time) {
  ctx.clearRect(0, 0, width, 28);
  const spans = Math.max(1, Math.round(width / 230));
  const drop = x => 2 + 11 * Math.abs(Math.sin(Math.PI * spans * x / width));
  ctx.strokeStyle = '#607980ba';
  ctx.beginPath();
  ctx.moveTo(0, 2);
  const span = width / spans;
  for (let i = 0; i < spans; i++) {
    ctx.bezierCurveTo((i + .32) * span, 16.7, (i + .68) * span, 16.7, (i + 1) * span, 2);
  }
  ctx.stroke();
  for (let i = 0; i < spans * 7; i++) {
    const x = Math.round((i + .5) * width / (spans * 7)), y = Math.round(drop(x));
    ctx.fillStyle = '#273740aa';
    ctx.fillRect(x - 1, y, 3, 3);
    const hue = (i * 137 + 14 * time) % 360;
    ctx.fillStyle = 'hsl(' + hue + ' 86% 74%)';
    ctx.globalAlpha = .11;
    ctx.beginPath(); ctx.arc(x, y+5, 6, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = .68 + .18 * Math.sin(time * 1.5 + i);
    ctx.fillRect(x - 2, y + 3, 5, 4);
    ctx.fillRect(x - 1, y + 7, 3, 1);
    ctx.fillStyle = '#fff';
    ctx.fillRect(x - 1, y + 3, 2, 2);
    ctx.globalAlpha = 1;
  }
}

function strip(id, left, top, width, height) {
  let canvas = document.getElementById(id);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = id;
    document.getElementById('mascot-layer').after(canvas);
  }
  canvas.width = width;
  canvas.height = height;
  Object.assign(canvas.style, { left: left + 'px', top: top + 'px' });
  return canvas.getContext('2d');
}

export class Winter {
  constructor({ work, height }) {
    const width = work.maxX - work.minX;
    this.left = work.minX;
    this.top = height - work.maxY;
    this.bottom = height - work.minY;
    this.bank = new Snowbank(width);
    // Cache the granular edge separately from moving snowballs and powder.
    this.terrain = new OffscreenCanvas(width, 14).getContext('2d');
    this.terrain.translate(0, 14 - STRIP);
    this.painted = new Uint8Array(this.bank.depth.length);
    this.ground = strip('snow', this.left, this.bottom - STRIP, width, STRIP);
    this.wire = strip('lights', this.left, this.top, width, 28);
    this.flakes = [];
    this.nextFlurry = this.nextLight = this.nextStep = 0;
  }

  dispose() {
    this.ground.canvas.remove();
    this.wire.canvas.remove();
  }

  update(now, cursor, contacts) {
    const bank = this.bank;
    if (now >= this.nextLight) {
      lights(this.wire, bank.width, now);
      this.nextLight = now + .2;
    }
    const dt = Math.min(.05, now - (this.last ?? now));
    this.last = now;
    if (cursor) bank.roll(cursor.x - this.left, cursor.y);
    else bank.pointer = undefined;
    bank.contacts.forEach((_, id) => {
      if (!contacts.some(c => c.id === id)) bank.contacts.delete(id);
    });
    for (const { id, x, y, radius } of contacts) bank.press(id, x - this.left, y, radius);
    bank.step(dt);
    if (bank.left < bank.right) paintBank(this.ground, bank, this.terrain, this.painted);

    if (now >= this.nextFlurry) {
      this.until = now + rand(12, 21);
      this.nextFlurry = this.until + rand(30, 65);
    }
    const limit = Math.min(90, Math.ceil(bank.width / 26));
    if (now < this.until && this.flakes.length < limit && now >= (this.spawn ?? 0)) {
      this.spawn = now + .09;
      this.flakes.push({ x: rand(0, bank.width), y: 0, speed: rand(49, 104), phase: rand(0, 6), size: rand(1.4, 3.5) });
    }
    for (let i = this.flakes.length - 1; i >= 0; i--) {
      const f = this.flakes[i];
      f.y += dt * f.speed;
      f.x += dt * (16 * Math.sin(now * .8) + 22 * Math.sin(f.phase + f.y * .024));
      if (f.x < 0 || f.x >= bank.width) {
        this.flakes.splice(i, 1);
        continue;
      }
      const cell = Math.round(f.x / CELL);
      if (f.y >= this.bottom - this.top - bank.depth[cell]) {
        if (bank.depth[cell] < bank.base[cell]) {
          bank.depth[cell]++;
          bank.mark(cell * CELL, CELL);
        }
        this.flakes.splice(i, 1);
      }
    }
  }

  drawFlakes(ctx, dirty) {
    ctx.fillStyle = '#faffffca';
    for (const f of this.flakes) {
      const x = Math.round(f.x + this.left), y = Math.round(f.y + this.top);
      ctx.fillRect(x, y, f.size, f.size);
      if (f.size > 3) {
        ctx.fillRect(x - 1, y + 1, 5, 1);
        ctx.fillRect(x + 1, y - 1, 1, 5);
      }
      dirty.push({ x: x - 1, y: y - 1, w: 6, h: 6 });
    }
  }
}
