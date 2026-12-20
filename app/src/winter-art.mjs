// Pixel art in y-down coordinates. The brim is centred at the attachment point.
let hat;
export let winterEnabled = true;
export function setWinterEnabled(enabled) {
  winterEnabled = enabled;
}
export function santaHat(ctx, x, y, width) {
  if (!winterEnabled) return;
  if (!hat) {
    hat = new OffscreenCanvas(34, 22);
    const c = hat.getContext('2d');
    const palette = { k:'#462536', d:'#911936', r:'#d52139', l:'#fa4948', p:'#ff8270',
      b:'#8296ba', s:'#c1d9f1', w:'#faffff' };
    const rows = [
      '...........kkkkkkkk',
      '.........kkllrrrrrrkk',
      '.......kkllpplrrrrrrrkk',
      '......kllplllrrrrddrrrrkk',
      '.....kllplllrrrrrdddrllrrk',
      '....kllplllrrrrrrrdddkrlrrk',
      '....klllllrrrrrrdrdddkkrllrk',
      '...klllllrrrrrrddrdddk.krlrrk',
      '...kllrlrrrrrrddddrdddk.krlrdk',
      '..kllrrrrrrrddddddrdddk.krrrdk',
      '..kllrrrrrdddddddrddddk..kdddk',
      '..klrrrrddddddddddddddk..kbbbbb',
      '.krrddddddkkkkkkddddddk.bwwwwwwb',
      '.krddkkkkkwwwwwwkkkkddk.bwwwwwwsb',
      '.kkkkwwwwwwwwwwwwwwwkkk.bwwwwwssb',
      'kwwwwwwwwwwwwwwwwwwwwwsk.bwwsssb',
      'kwwwwwwwwwwwwwwwwwwwsssk..bbbbb',
      'kswwwwwssssssssswwwssssk',
      'ksssssbbbbbbbbbbssssssbk',
      '.kbbbk..........kbbbbbk',
    ];
    rows.forEach((row, j) => [...row].forEach((key, i) => {
      if (palette[key]) { c.fillStyle = palette[key]; c.fillRect(i, j, 1, 1); }
    }));
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(x, y);
  ctx.scale(width / 24, width / 24);
  ctx.drawImage(hat, -12, -16);
  ctx.restore();
}

export function snowCap(ctx, x, y, w) {
  if (!winterEnabled) return;
  ctx.fillStyle = '#94aed1';
  ctx.fillRect(x, y, w, 3);
  ctx.fillRect(x + 2, y + 2, 4, 3);
  ctx.fillRect(x + w - 9, y + 2, 3, 2);
  ctx.fillStyle = '#f6fcff';
  ctx.fillRect(x, y - 1, w, 3);
  ctx.fillRect(x + 3, y - 3, w * .46, 3);
  ctx.fillRect(x + w - 9, y - 2, 6, 2);
  ctx.fillRect(x + 2, y + 1, 3, 2);
}
