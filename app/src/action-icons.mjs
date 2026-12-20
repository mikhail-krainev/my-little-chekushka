import { drawBaba } from './delivery.mjs';
import * as Props from './props.mjs';
import { drawFloat } from './play-draw.mjs';
import { drawFogHead } from './fog-draw.mjs';

// A deliberately simplified bottle, with a four-pixel cap and a two-tone label.
const colors = {
  v: '#35d379', k: '#292939', b: '#244788', w: '#fffefa', g: '#97a1ae', s: '#d79175',
  h: '#55362e', p: '#ffcb9c', r: '#c63830', y: '#ffbd37', a: '#64cfeb', t: '#3483a1',
};
export function pixels(c, x, y, rows) {
  rows.forEach((row, i) => [...row].forEach((ch, j) => {
    if (!colors[ch]) return;
    c.fillStyle = colors[ch];
    c.fillRect(x + j, y + i, 1, 1);
  }));
}

function mini(c, id) {
  c.save();
  c.scale(2, 2);
  if (id === 'sleep') { c.translate(0, 15); c.rotate(-Math.PI/2); }
  const sit = id === 'sit', up = id === 'stretch';
  const y = sit ? 3 : 1;
  pixels(c, 4, y, [
    '..bbbb..', '..gwwg..', '..bbbb..', '.khhhhk.', 'khhhhswk',
    id === 'sleep' ? 'khppppsk' : 'khpkpksk', 'ksppppsk', 'kgsshhgk',
    'kwwwwwwk', 'kbbbbbbk', 'kwrrwwbk', 'kggwwwgk',
  ]);
  if (up) {
    pixels(c, 0, 3, ['.p............p.', '.ss..........ss.', '..p..........p..', '..kk........kk..', '...k........k...']);
  } else {
    pixels(c, 2, y+7, ['.k........k.', 'kk........kk', 'ss........ss', 'pp........pp']);
  }
  if (sit) pixels(c, 1, 13, ['.ggkk....kkgg.', 'kkkkk....kkkkk', 'gggg......gggg']);
  else pixels(c, 3, 13, ['.kkk..kkk.', '.kkk..kkk.', 'kkk....kkk']);
  c.restore();
  if (id === 'sleep') {
    pixels(c, 17, 0, ['bbbbb','...bb','..bb.','.bb..','bbbbb']);
    pixels(c, 24, 4, ['bbbb','..b.','.b..','bbbb']);
  }
}

const sharedIcons = {
  'toggle-moveFolders': 'pushFolder',
  'toggle-throwCursor': 'throwCursor',
  'toggle-searchPrank': 'search',
};

const pixelArt = {
  say: ['..kkkkkkkkkk.', '.kwwwwwwwwwwk', 'kwwwwwwwwwwwk','kwbbwwbbwwbbk','kwbbwwbbwwbbk','kwwwwwwwwwwwk','.kkkkwwkkkkk.','....kwk......','....kk.......'],
  pushFolder: ['.kkkkk.......','kyyyyykkkkkk.','kyyyyyyyyyyyk','kbbbbbbbbbbbk','kbaaaaaaaaaak','kbaaaaakaaaak','kbaaaaakkaaak','kbaakkkkkkaak','kbaaaaakkaaak','kbaaaaakaaaak','.kkkkkkkkkkk.'],
  throwCursor: ['....k........','....kk.......','..a.kwk......','....kwwk.....','aa..kwwwk....','....kwwwwk...','aaa.kwwwwwk..','....kwwkkkkk.','....kwkkwk...','....kk.kwwk..','.......kkwk..','........kk...'],
  search: ['..kkkkk......','.kwwaaak.....','kwwaaaawk....','kwaaaaawk....','kwaaaaawk....','kwaaaaawk....','.kaaaawk.....','..kkkkkkk....','.......kyk...','........kyk..','.........kk..'],
  spit: ['..a..........','.....ttt...a.','....twwwt....','a..twawaat...','...twaaaat.a.','...taaaaat...','....tataa....','....t.ata....','......at.....','......at.....','......t......'],
  'toggle-peekFolders': [
    '.kkkkk.......', 'kyyyyykkkkkk.', 'kyyyyyyyyyyyk', 'kbbbbbbbbbbbk',
    'kbaaakkkkaaak', 'kbaakwwwwkaak', 'kbakwabkwwkak', 'kbaakwwwwkaak',
    'kbaaakkkkaaak', 'kbaaaaaaaaaak', '.kkkkkkkkkkk.',
  ],
  'toggle-fightCursor': [
    '...kkkkkkk...', '..krwwrrrrk..', '.krwrrrrrrrk.', '.krwrrrrrrrk.',
    '.krrrrrrhrrk.', 'krrhrrrhhhhk.', 'krrrkkkhhhk..', '.krrrhhhhhk..',
    '..kkkkkkkkk..', '..kwwbbwwwk..', '..kggbbgggk..', '..kkkkkkkkk..',
  ],
  'toggle-soundEffects': [
    '......kk....b.', '.....kak..b..b', '....kaak...b.b', '.kkkaatk.b.b.b',
    'kgwkaatk.b.b.b', 'kgwkaatk.b.b.b', 'kggkattk.b.b.b', '.kkkatbk.b.b.b',
    '....ktbk...b.b', '.....kbk..b..b', '......kk....b.',
  ],
  reset: [
    '.kkkkk.......', 'kyyyyykkkkkk.', 'kyyyyyyyyyyyk', 'kbbbbbbbbbbbk',
    'kbaaakaaaaaak', 'kbaakkaaaaaak', 'kbakkkkkkkaak', 'kbaakkaaakaak',
    'kbaaakaaakaak', 'kbaaaaaaaaaak', '.kkkkkkkkkkk.',
  ],
  check: [
    '....bbbb..b..', '..bb....bbb..', '.bb....bbbb..', '.b....bbbbb..',
    '.b..........t', 'b...........t', 'b..........tt', '..ttttt....t.',
    '..tttt....tt.', '..ttt....tt..', '..t..tttt....',
  ],
  install: [
    '.....bbb.....', '.....bab.....', '.....bab.....', '.....bab.....',
    '..bbbaaabbb..', '...bbaaabb...', '....bbabb....', '.....bbb.....',
    'kk.........kk', 'kykkkkkkkkkyk', 'kyyyyyyyyyyyk', 'kkkkkkkkkkkkk',
  ],
};

function paint(c, id) {
  if (['sleep', 'sit', 'stretch'].includes(id)) return mini(c, id);
  if (id === 'tea') return drawBaba(c, 0, 2, 32, 27);
  if (id === 'fog') return drawFogHead(c, 6, 0, 20, 32);
  if (id === 'slots') {
    c.scale(2, 2);
    return pixels(c, 0, 0, [
      '...kkkkkkk...', '..kyryryryk..', '.kkkkkkkkkkk..r', '.kryyyyyyyrk.kr',
      '.krkkkkkkkrk.k', '.kwwwkwwwkwwwk', '.krrrkrrrkrrrk', '.kwwrkwwrkwwrk',
      '.kwrwkwrwkwrwk', '.kwwwkwwwkwwwk', '.krkkkkkkkrkkk', '.kryyyyyyyrk',
      '.kkkkkkkkkkk', '.kyykkkkkyyk', '.kkkkkkkkkkk',
    ]);
  }
  if (pixelArt[id]) {
    c.scale(2, 2);
    return pixels(c, 1, 2, pixelArt[id]);
  }
  c.translate(16, 16);
  c.scale(1, -1);
  if (id === 'float') {
    c.rotate(.32);
    drawFloat(c, { inFront: true, x: -60, y: 0, sx: .22, sy: .36, spin: 0, opacity: 1 }, true);
  } else if (id === 'burger') {
    c.translate(0, -8); c.scale(.72, .78); Props.draw(c, { kind: 'burger' });
  } else if (id === 'pizza') {
    c.rotate(-.48); c.translate(0, -13); Props.draw(c, { kind: 'pizzaSlice' });
  } else if (id === 'hookah') {
    c.strokeStyle = '#51372c'; c.lineWidth = 2;
    c.stroke(new Path2D('M-3 2Q5 4 5-6Q6-13 11-7L12 8'));
    c.translate(-5, -15); c.scale(.62, .38); Props.drawHookah(c, { glow: 1 });
  } else if (id === 'smoke') {
    c.strokeStyle = '#87949b'; c.lineWidth = 2;
    c.stroke(new Path2D('M-12-2C-6 2-17 5-10 11M-8 1Q-5 4-8 7'));
    c.rotate(-1.04); c.translate(0, -9); c.scale(1.7, .8);
    Props.draw(c, { kind: 'cigarette', glow: 1 });
  } else {
    c.rotate(.31); c.translate(0, -10); c.scale(.72, id === 'beer' ? .43 : .4);
    Props.draw(c, { kind: id, capOn: true, fill: 1 });
  }
}

const cache = new Map();
export function drawActionIcon(ctx, id, disabled) {
  id = sharedIcons[id] ?? id;
  if (!cache.has(id)) {
    const canvas = new OffscreenCanvas(32, 32);
    paint(canvas.getContext('2d'), id);
    cache.set(id, canvas);
  }
  ctx.imageSmoothingEnabled = false;
  if (disabled) ctx.globalAlpha *= .54;
  ctx.drawImage(cache.get(id), -16, -16);
}
