import { santaHat } from './winter-art.mjs';
let head;
export async function loadFog(baseUrl) {
  head = new Image();
  head.src = baseUrl + '/fog.png';
  await head.decode();
}

export function drawFogHead(ctx, x, y, w, h) {
  ctx.drawImage(head, x, y, w, h);
}

// Pixel steel, bright caps and black/yellow hazard stripes.
export function drawCourse(ctx, course, height, dirty) {
  const { floor, wall, dir, ladder, ledge, opposite, rail, railWidth, ceiling, gate, gateWidth } = course;
  const steel = (x, y, w, h, hazard = false) => {
    x = Math.round(x); y = Math.round(height - y);
    w = Math.round(w); h = Math.round(h);
    ctx.fillStyle = '#242331'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = hazard ? '#e39035' : '#687185'; ctx.fillRect(x+2, y+2, w-4, h-4);
    ctx.fillStyle = hazard ? '#ffdb80' : '#dce4ef'; ctx.fillRect(x+2, y+2, w-4, 2);
    if (hazard) {
      ctx.fillStyle = '#302d38';
      for (let i = 4; i < w-12; i += 15) {
        ctx.fillRect(x+i+4, y+3, 6, 4); ctx.fillRect(x+i, y+7, 6, 4);
      }
    }
  };
  const rect = (x, y, w, h) => dirty.push({ x: x-4, y: height-y-4, w: w+8, h: h+8 });
  ctx.save();
  if (course.climb) {
    ctx.globalAlpha = course.climb;
    const top = floor + wall + 92;
    for (const sign of [-1, 1]) steel(ladder + sign*34 - 4, top, 8, wall + 92);
    for (let y = top; y > floor+8; y -= 26) steel(ladder-34, y, 68, 7);
    rect(ladder-40, top, 80, wall+92);
    const start = dir > 0 ? ladder + 38 : ledge - 51;
    const length = Math.abs(ledge - ladder) + 13;
    steel(start, floor+wall, length, 14, true);
    rect(start, floor+wall, length, 14);
  }
  if (course.overhead) {
    ctx.globalAlpha = course.overhead;
    const left = rail - railWidth/2;
    for (const x of [left+6, left+railWidth-14]) steel(x, ceiling, 8, 66);
    steel(left, ceiling-57, railWidth, 10);
    for (const x of [left-2, left+railWidth-14]) steel(x, ceiling-54, 16, 16, true);
    rect(left-2, ceiling, railWidth+4, 70);
  }
  if (course.tunnel) {
    ctx.globalAlpha = course.tunnel;
    const left = gate-gateWidth/2;
    steel(left+6, floor+159, gateWidth-12, 41);
    steel(left, floor+124, gateWidth, 15, true);
    for (let x = left+14; x < left+gateWidth-12; x += 13) steel(x, floor+150, 7, 21);
    rect(left, floor+159, gateWidth, 51);
  }
  if (course.platform) {
    ctx.globalAlpha = course.platform;
    const left = opposite - (dir > 0 ? 51 : 84);
    steel(left, floor+wall, 135, 14, true);
    for (const dx of [7, 115]) steel(left+dx, floor+wall-14, 12, 15);
    rect(left, floor+wall, 135, 29);
  }
  ctx.restore();
}

export function fogBounce({ moving, duck, t }) {
  return moving * (1 - duck) * Math.abs(Math.sin(t * 15)) * 14;
}

export function drawFog(ctx, fog, height) {
  const { x, y, t, moving, facing, duck } = fog;
  const phase = t * 15;
  const bounce = fogBounce(fog);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(height - y - 69 - bounce + 20 * duck));
  ctx.rotate(facing * (moving * (.14 + .07 * Math.cos(phase)) + duck * 1.36));
  drawFogHead(ctx, -42, -69, 84, 138);
  santaHat(ctx, 0, -52, 74);
  ctx.restore();
  return { x: x - 128, y: height - y - 216, w: 256, h: 300 };
}
