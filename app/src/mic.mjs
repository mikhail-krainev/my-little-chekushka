import { snowCap, winterEnabled } from './winter-art.mjs';
import { pixels } from './action-icons.mjs';

// The four buttons share one hover transition, independent of listening.

const SIZE = 30;                    // px, a round button
const GAP = 6;                      // from the mascot's visible frame
const HIDE_DELAY = 0.5;              // seconds to cross the gap between the mascot and buttons
const FADE_IN = 0.14;
const FADE_OUT = 0.2;
const BUTTON_STEP = SIZE + 10;       // leave space for the listening pulse
const COLORS = {
  off: { fill: '#f4efe6', ink: '#33333d' },
  downloading: { fill: '#f0d49a', ink: '#3a2a08' },
  loading: { fill: '#f0d49a', ink: '#3a2a08' },
  listening: { fill: '#e0533f', ink: '#ffffff' },
  error: { fill: '#8e8a84', ink: '#ffffff' },
};
const HOVER = { fill: '#ffd48a', ink: COLORS.off.ink };
const ACTIVE_HOVER = { fill: '#b83729', ink: COLORS.listening.ink };

export function buttonColors(state, hovered) {
  if (hovered) return state === 'listening' ? ACTIVE_HOVER : HOVER;
  return COLORS[state] ?? COLORS.off;
}

const OUTLINE = 'rgb(51,51,61)';

export class MicButton {
  constructor(clock) {
    this.clock = clock;
    this.status = { state: 'off' };
    this.hovered = false;
    this.showAt = -Infinity;
    this.hideAt = -Infinity;
  }

  get isOn() { return ['downloading', 'loading', 'listening'].includes(this.status.state); }
  get isListening() { return this.status.state === 'listening'; }
  get isVisible() { return this.hovered || this.clock() < this.hideAt + FADE_OUT; }

  get opacity() {
    const now = this.clock();
    const t = Math.max(0, Math.min(1, (now - this.showAt) / FADE_IN, 1 - (now - this.hideAt) / FADE_OUT));
    return t * t * (3 - 2 * t);
  }

  setHovered(hovered) {
    if (hovered === this.hovered) return;
    const now = this.clock();
    if (hovered) {
      // Reverse a fade in progress without jumping to full opacity.
      const faded = Math.max(0, Math.min(1, (now - this.hideAt) / FADE_OUT));
      this.showAt = Math.max(this.showAt, now - (1 - faded) * FADE_IN);
      this.hideAt = Infinity;
    } else {
      this.hideAt = now + HIDE_DELAY;
    }
    this.hovered = hovered;
  }

  setStatus(status) {
    this.status = status;
  }

  /** The button's rect in y-up screen space next to the mascot's `frame`, kept inside the work area. */
  rect(frame, work) {
    let x = frame.x + frame.w + GAP;
    if (x + SIZE > work.maxX) x = frame.x - GAP - SIZE;
    const columnHeight = SIZE + 3 * BUTTON_STEP;
    const bottom = Math.max(work.minY + 13, frame.y + (frame.h - columnHeight) / 2);
    const y = Math.min(bottom + 2 * BUTTON_STEP, work.maxY - SIZE - BUTTON_STEP);
    return { x, y, w: SIZE, h: SIZE };
  }

  menuRect(mic) {
    return { ...mic, y: mic.y + BUTTON_STEP };
  }

  subtitleRect(mic) {
    return { ...mic, y: mic.y - BUTTON_STEP };
  }

  winterRect(mic) {
    return { ...mic, y: mic.y - 2 * BUTTON_STEP };
  }

  drawControls(ctx, mic, height, dpr, subtitles, hover) {
    const menu = this.menuRect(mic), sub = this.subtitleRect(mic);
    const top = height - menu.y - SIZE;
    const pad = 10; // include the listening pulse
    const bounds = { x: mic.x - pad, y: top - pad, w: SIZE + 2 * pad, h: SIZE + 3 * BUTTON_STEP + 2 * pad };
    const opacity = this.opacity;
    let target = ctx;
    // Fade the finished artwork once. Per-stroke alpha makes overlapping lines linger.
    if (opacity < 1) {
      const w = Math.ceil(bounds.w * dpr), h = Math.ceil(bounds.h * dpr);
      this.layer ??= new OffscreenCanvas(w, h);
      if (this.layer.width !== w) this.layer.width = w;
      if (this.layer.height !== h) this.layer.height = h;
      target = this.layer.getContext('2d');
      target.resetTransform();
      target.clearRect(0, 0, w, h);
      target.setTransform(dpr, 0, 0, dpr, -bounds.x * dpr, -bounds.y * dpr);
    }
    drawButton(target, menu.x, top, 'menu', 'off', hover === 'menu');
    this.draw(target, mic.x, height - mic.y - SIZE, hover === 'mic');
    drawButton(target, sub.x, height - sub.y - SIZE, 'subtitles', subtitles ? 'listening' : 'off', hover === 'subtitles');
    drawButton(target, mic.x, height - this.winterRect(mic).y - SIZE, 'winter',
      winterEnabled ? 'listening' : 'off', hover === 'winter');
    if (target !== ctx) {
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.drawImage(this.layer, bounds.x, bounds.y, this.layer.width / dpr, this.layer.height / dpr);
      ctx.restore();
    }
    return bounds;
  }

  /** Draws in y-down space (`top` already flipped); returns the painted rect for clearing next frame. */
  draw(ctx, x, top, hovered = false) {
    const { state, progress = 0 } = this.status;
    const r = SIZE / 2, cx = x + r, cy = top + r, t = this.clock();
    ctx.save();
    if (state === 'listening') {                     // a ring that breathes while he listens
      const pulse = (Math.sin(t * 5) + 1) / 2;
      ctx.beginPath(); ctx.arc(cx, cy, r + 3 + pulse * 4, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(224,83,63,${0.25 + 0.35 * (1 - pulse)})`; ctx.lineWidth = 3; ctx.stroke();
    }
    drawButton(ctx, x, top, 'mic', state, hovered);
    if (state === 'downloading' || state === 'loading') {
      const sweep = state === 'downloading' ? progress * Math.PI * 2 : Math.PI / 2;
      const start = state === 'downloading' ? -Math.PI / 2 : t * 6;
      ctx.beginPath(); ctx.arc(cx, cy, r - 3, start, start + sweep);
      ctx.strokeStyle = '#b07a12'; ctx.lineWidth = 3; ctx.stroke();
    }
    ctx.restore();
    const pad = 9;
    return { x: x - pad, y: top - pad, w: SIZE + 2 * pad, h: SIZE + 2 * pad };
  }
}

// Two display pixels per cell, matching the wheel's miniature sprites.
const glyphs = {
  menu: [
    'kkkk..kkkk', 'kaak..kyyk', 'kaak..kyyk', 'kkkk..kkkk', '..........',
    '..........', 'kkkk..kkkk', 'krrk..kbbk', 'krrk..kbbk', 'kkkk..kkkk',
  ],
  mic: [
    '...kkkk...', '..kwggak..', '..kaggtk..', '..kaggtk..',
    'k.katttk.k', 'k..kkkk..k', '.k......k.', '..kkkkkk..',
    '....kk....', '..kkkkkk..',
  ],
  winter: [
    '....b....', '..b.b.b..', 'b..bbb..b', '.bb.b.bb.',
    '..bbabb..', '.bb.b.bb.', 'b..bbb..b', '..b.b.b..', '....b....',
  ],
  subtitles: [
    '.kkkkkkkk.', 'kwwwwwwwwk', 'kwaaaaaawk', 'kakakkakak', 'kaaaaaaaak',
    'ktaaaaaatk', '.kkkakkkk.', '..kak.....', '..kk......',
  ],
};
const sprites = new Map();

function drawButton(ctx, x, top, kind, state, hovered) {
  const fill = kind === 'winter' && state === 'listening'
    ? (hovered ? HOVER.fill : '#c4efff') : buttonColors(state, hovered).fill;
  const slash = kind !== 'menu' && (state === 'off' || state === 'error');
  const key = kind + fill + slash;
  if (!sprites.has(key)) {
    const tile = new OffscreenCanvas(16, 16);
    const c = tile.getContext('2d');
    const inset = [5, 3, 2, 1, 1, 0, 0, 0];
    for (let row = 0; row < 16; row++) {
      const i = Math.min(row, 15 - row);
      c.fillStyle = OUTLINE;
      c.fillRect(inset[i], row, 16 - 2 * inset[i], 1);
      if (i === 0) continue;
      const edge = Math.max(inset[i] + 1, inset[i-1]);
      c.fillStyle = fill;
      c.fillRect(edge, row, 16 - 2 * edge, 1);
    }
    const rows = glyphs[kind];
    pixels(c, Math.round((16 - rows[0].length) / 2), Math.round((16 - rows.length) / 2), rows);
    if (slash) {
      for (let i = 3; i <= 12; i++) {
        c.fillStyle = OUTLINE;
        c.fillRect(i, 16 - i, 1, 1);
        c.fillStyle = '#c63830';
        c.fillRect(i, 15 - i, 1, 1);
      }
    }
    sprites.set(key, tile);
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprites.get(key), Math.round(x) - 1, Math.round(top) - 1, 32, 32);
  snowCap(ctx, Math.round(x) + 5, Math.round(top), 20);
  ctx.restore();
}
