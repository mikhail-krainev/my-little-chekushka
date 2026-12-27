// Capture uses actual pointer samples. Animation callbacks never fabricate motion or release velocity.
import { Config } from './geometry.mjs';

export class HeldDrag {
  constructor(handlers) {
    this.handlers = handlers;
    this.down = this.dragging = false;
    this.samples = [];
  }

  press(point, time) {
    this.down = true;
    this.dragging = false;
    this.start = this.point = point;
    this.pressedAt = this.lastTime = time;
    this.samples = [{ point, time }];
  }

  sample(point, time) {
    if (!this.down || time < this.lastTime) return false;
    this.lastTime = time;
    if (this.point.x === point.x && this.point.y === point.y) return true;
    this.point = point;
    this.#trim(time);
    this.samples.push({ point, time });
    if (!this.dragging && Math.hypot(point.x - this.start.x, point.y - this.start.y) > Config.dragThreshold) {
      this.dragging = true;
      this.handlers.begin(this.start);
    }
    if (this.dragging) this.handlers.move(point);
    return true;
  }

  #trim(time) {
    while (this.samples.length && time - this.samples[0].time > Config.velocityWindow) this.samples.shift();
  }

  release(time) {
    if (!this.down || time < this.pressedAt) return;
    this.down = false;
    if (!this.dragging) { this.handlers.click(); return; }
    this.dragging = false;
    this.#trim(time);
    const first = this.samples[0], last = this.samples.at(-1);
    const dt = first && last.time - first.time;
    this.handlers.end(dt > .01
      ? { x: (last.point.x - first.point.x) / dt, y: (last.point.y - first.point.y) / dt }
      : { x: 0, y: 0 });
  }
}
