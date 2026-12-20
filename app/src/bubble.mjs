import { snowCap, winterEnabled } from './winter-art.mjs';
// Cartoon speech bubble with a tail. Click on the mascot shows a phrase, system events show a short caption.
// Drawn in y-DOWN screen coordinates (plain canvas space); the mascot frame comes in y-up and is converted.
import { Config } from './geometry.mjs';

const FONT = '600 17px Chekushka, system-ui';
const LINE_HEIGHT = 20;
const TAIL_HEIGHT = 9;
const PADDING = { x: 14, y: 8 };
const TEXT_COLOR = 'rgb(33,26,26)';
const OUTLINE_COLOR = 'rgb(51,51,61)';

/** Splits `text` into lines no wider than `maxWidth` (words first, single long words by characters). */
export function wrapText(measure, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (measure(candidate) <= maxWidth) { line = candidate; continue; }
    if (line) lines.push(line);
    line = '';
    let chunk = '';
    for (const ch of word) {
      if (measure(chunk + ch) > maxWidth && chunk) { lines.push(chunk); chunk = ''; }
      chunk += ch;
    }
    line = chunk;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

export class Bubble {
  constructor(clock) {
    this.clock = clock;
    this.visibleUntil = 0;
    this.text = '';
    this.lines = [];
    this.size = { width: 0, height: 0 };
    this.following = null;
  }

  get isVisible() { return this.following !== null && this.clock() < this.visibleUntil; }

  /** `following` returns the mascot's visible rect (y up) every frame, so the bubble moves with it. */
  show(ctx, text, following, duration = Config.bubbleDuration) {
    ctx.font = FONT;
    const measure = (s) => ctx.measureText(s).width;
    this.lines = wrapText(measure, text, Config.bubbleMaxTextWidth);
    const textWidth = Math.max(...this.lines.map(measure));
    this.size = {
      width: Math.max(52, Math.ceil(textWidth) + 2 * PADDING.x + 3),
      height: this.lines.length * LINE_HEIGHT + 2 * PADDING.y + TAIL_HEIGHT + 3,
    };
    this.text = text;
    this.following = following;
    this.visibleUntil = this.clock() + duration;
  }

  hide() { this.following = null; }

  /** Draws the bubble above the mascot (below it when there is no room) with its tail pointing at it. */
  draw(ctx, screen) {
    if (!this.isVisible) { this.following = null; return null; }
    const f = this.following();
    const top = screen.height - (f.y + f.h);                     // mascot rect in y-down space
    const { width: w, height: h } = this.size;
    const work = { left: screen.work.minX, right: screen.work.maxX, top: screen.height - screen.work.maxY, bottom: screen.height - screen.work.minY };
    let x = f.x + f.w / 2 - w / 2, y = top - h - (winterEnabled ? 38 : 2);
    const above = y >= work.top;
    if (!above) y = top + f.h + 2;
    x = Math.max(work.left, Math.min(work.right - w, x));
    y = Math.min(Math.max(work.top, y), work.bottom - h);
    const tailX = f.x + f.w / 2 - x;

    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    this.#paint(ctx, w, h, tailX, above);
    ctx.restore();
    return { x, y, w, h };
  }

  #paint(ctx, w, h, tailX, tailAtBottom) {
    const top = tailAtBottom ? 0 : TAIL_HEIGHT;
    const bottom = top + h - TAIL_HEIGHT;
    const tx = Math.round(Math.min(Math.max(tailX, 18), w - 18));
    const paper = '#fff8ec';

    // Nested stepped silhouettes keep the tail and border continuous on either side.
    for (const inset of [0, 2]) {
      ctx.fillStyle = inset ? paper : OUTLINE_COLOR;
      ctx.fillRect(inset, top + 6, w - inset * 2, bottom - top - 12);
      ctx.fillRect(3 + inset, top + 3 + inset, w - 6 - inset * 2, bottom - top - 6 - inset * 2);
      ctx.fillRect(6 + inset, top + inset, w - 12 - inset * 2, bottom - top - inset * 2);
      for (let i = 0; i < 3; i++) {
        const half = 8 - i * 2 - inset;
        const edge = tailAtBottom ? bottom - inset : top + inset;
        ctx.fillRect(tx - half, edge + (tailAtBottom ? 3 * i : -3 * (i + 1)), half * 2, 3);
      }
    }
    snowCap(ctx, 7, top, Math.min(42, w - 14));
    ctx.font = FONT; ctx.fillStyle = TEXT_COLOR; ctx.textBaseline = 'middle';
    this.lines.forEach((line, i) => ctx.fillText(line, PADDING.x + 2, top + PADDING.y + 2 + (i + .5) * LINE_HEIGHT));
  }
}
