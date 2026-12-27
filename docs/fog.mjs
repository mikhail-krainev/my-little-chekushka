const towers = document.querySelector('.towers');
const canvas = towers.querySelector('canvas');
const context = canvas.getContext('2d');
const framesPerSecond = 15;
const visibleCycleFraction = .31; // End of the scenery fade in style.css.

// Coordinates follow the 1672 × 941 artwork. Each roof run ends at a parapet.
const roofs = [
  // Start x, y, end x, y, visible height
  [19, 249, 62, 263, 68], [113, 339, 158, 358, 55], [192, 410, 241, 432, 46],
  [387, 311, 414, 292, 33], [453, 252, 479, 257, 42], [532, 315, 578, 318, 32],
  [632, 339, 670, 352, 52], [705, 333, 728, 325, 37], [941, 344, 967, 346, 35],
  [1015, 355, 1055, 339, 50], [1081, 325, 1111, 323, 39], [1210, 283, 1235, 276, 37],
  [1281, 309, 1316, 327, 42], [1375, 567, 1416, 550, 57], [1456, 470, 1475, 461, 52],
  [1514, 316, 1553, 291, 54], [1593, 270, 1641, 242, 75],
  [303, 567, 363, 585, 88], [404, 596, 430, 603, 60], [489, 622, 548, 637, 98],
  [583, 646, 648, 662, 69], [1039, 727, 1073, 717, 68], [1185, 796, 1239, 804, 82],
];

// Leave the roof edges and foreground railings visible in front of moving figures.
const parapets = new Path2D(
  'M 0 0 H 1672 V 222 L 1510 312 V 462 L 1470 449 L 1436 463 V 537 ' +
  'L 1331 573 V 324 L 1250 287 V 265 L 1198 279 V 324 L 1143 350 V 331 ' +
  'L 1094 311 L 998 356 L 954 332 L 849 385 L 718 314 L 675 350 ' +
  'L 499 291 V 255 L 458 239 L 380 310 L 305 456 L 186 402 V 365 ' +
  'L 96 325 V 270 L 0 236 Z ' +
  'M 264 465 H 700 V 673 L 264 558 Z ' +
  'M 980 596 H 1300 V 800 L 1148 780 V 719 L 1060 705 L 980 734 Z'
);
const railings = new Path2D(
  'M 267 544 L 443 592 L 652 645 M 310 555 V 569 M 351 567 V 580 ' +
  'M 462 595 V 611 M 521 608 V 628 M 562 619 V 639 M 610 631 V 651'
);

const windows = [
  // Window center, sill, height
  [32, 448, 43], [134, 508, 35], [220, 532, 29], [80, 558, 42],
  [115, 654, 47], [202, 699, 35], [63, 746, 58], [96, 861, 54],
  [299, 615, 27], [375, 700, 31], [455, 711, 30], [546, 743, 28],
  [312, 749, 35], [413, 823, 42], [494, 846, 36], [599, 866, 37],
  [450, 422, 24], [564, 458, 24], [626, 506, 26], [1054, 475, 24],
  [1130, 514, 25], [1211, 435, 23], [1266, 568, 24], [1386, 695, 27],
  [1427, 772, 34], [1532, 618, 39], [1594, 589, 40], [1647, 509, 36],
  [1550, 695, 39], [1632, 750, 49], [1579, 882, 53], [1653, 400, 39],
  [670, 419, 30], [1009, 440, 31], [655, 556, 29], [1027, 575, 32],
];

// Sample the original face once, keeping the silhouette separate from its black backdrop.
function makeSprite(photo) {
  const sprite = document.createElement('canvas');
  sprite.width = 52;
  sprite.height = 60;
  const brush = sprite.getContext('2d');
  brush.scale(.1, .1);
  brush.translate(50, 0);
  brush.clip(new Path2D(
    'M 95 108 Q 92 44 185 15 Q 311 15 316 115 L 303 183 ' +
    'Q 273 242 290 300 L 275 348 Q 277 381 348 402 ' +
    'Q 460 430 470 600 H -50 Q -46 439 76 404 L 145 380 ' +
    'L 141 338 Q 99 296 105 205 Z'
  ));
  brush.fillRect(-50, 0, 520, 600);
  brush.drawImage(photo, 0, 0, 420, 420);

  // Map luminance to the blue-grey range of the towers. The neck falls into shadow.
  const pixels = brush.getImageData(0, 0, sprite.width, sprite.height);
  const { data } = pixels;
  for (let i = 0; i < data.length; i += 4) {
    const row = Math.floor(i / 4 / sprite.width);
    const light = (data[i] + 2 * data[i + 1] + data[i + 2]) / 4;
    const value = light * .69 * Math.min(1, Math.max(0, (42 - row) / 18));
    data[i] = 15 + value * .88;
    data[i + 1] = 21 + value * .97;
    data[i + 2] = 32 + value;
  }
  brush.putImageData(pixels, 0, 0);
  return sprite;
}

const photo = new Image();
photo.src = './backgrounds/fog.png';
const spriteReady = photo.decode().then(() => makeSprite(photo)).catch(() => {
  console.warn('Не удалось подготовить изображение Фога.');
  return null;
});
let fog;

function drawFog(x, sill, height, rise, lean, slope, inWindow = false) {
  const scale = height / (inWindow ? 38 : 48);
  const width = inWindow ? height * .64 : height * 2;
  context.save();
  context.translate(Math.round(x), Math.round(sill));
  context.transform(1, slope, 0, 1, 0, 0);
  context.beginPath();
  context.rect(-width / 2, -height, width, height);
  context.clip();
  context.transform(1, -slope, 0, 1, 0, 0);
  context.rotate(lean);
  // Distant figures recede into the mist. Recessed windows receive less skylight.
  context.globalAlpha = Math.min(.95, height / 105 + .21) * (inWindow ? .8 : 1);
  context.drawImage(fog, -26 * scale, -height * rise, 52 * scale, 60 * scale);
  context.restore();
}

function drawCrowd(time) {
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.save();
  context.clip(parapets);
  roofs.forEach(([x, y, endX, endY, height], index) => {
    const phase = time * (.56 + (index % 4) * .12) + index * 2.4;
    const progress = (1 + Math.sin(phase)) / 2;
    const stride = Math.cos(phase);
    const rise = .95 + .05 * Math.sin(progress * 28) - .22 * Math.max(0, -Math.sin(phase * 2));
    drawFog(x + (endX - x) * progress, y + (endY - y) * progress,
      height, rise, stride * .13, (endY - y) / (endX - x));
  });
  context.globalCompositeOperation = 'destination-out';
  context.lineWidth = 3;
  context.stroke(railings);
  context.restore();

  windows.forEach(([x, y, height], index) => {
    const phase = time * (.85 + (index % 5) * .16) + index * 3.8;
    const rise = Math.min(1, Math.max(0, .76 + .83 * Math.sin(phase)));
    if (!rise) return;
    const lean = Math.sin(phase * 1.6) * .22;
    drawFog(x, y, height, rise, lean, x < canvas.width / 2 ? .18 : -.2, true);
  });
}

// Sample the backdrop animation itself so hidden scenes cost no drawing time.
async function animateCrowd() {
  const [animation] = towers.getAnimations();
  if (!animation || !context) return;
  fog = await spriteReady;
  if (!fog) return;
  let previousFrame = -1;
  function tick() {
    const { progress, duration } = animation.effect.getComputedTiming();
    if (progress === null || progress >= visibleCycleFraction) return;
    const frame = Math.floor(progress * duration * framesPerSecond / 1000);
    if (frame !== previousFrame) {
      drawCrowd(frame / framesPerSecond);
      previousFrame = frame;
    }
    requestAnimationFrame(tick);
  }
  tick();
}

towers.addEventListener('animationstart', animateCrowd);
towers.addEventListener('animationiteration', animateCrowd);
