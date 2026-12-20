import test from 'node:test';
import assert from 'node:assert/strict';
import { drawActionIcon } from '../src/action-icons.mjs';
import { menuItems } from '../ui/menu.js';
import { placement, targetAt, titleLines } from '../src/wheel.mjs';

test('wheel labels keep the volume together and leave room for disabled hints', () => {
  const measure = text => text.length * 9;
  for (const volume of ['(0,5 л)', '(0,2 л)']) {
    const lines = titleLines('Выпить пиво ' + volume, measure);
    assert.equal(lines.length, 2);
    assert.ok(lines[1].endsWith(volume));
  }
  assert.deepEqual(titleLines('Действия', measure), ['Действия']);
  assert.deepEqual(titleLines('Заглядывать в открытые папки', measure), ['Заглядывать в', 'открытые папки']);
});

test('wheel exposes the action catalog and respects settings, folders and update state', () => {
  const settings = { get: key => key === 'soundEffects' };
  const { actions, options } = menuItems(settings, { hasMoved: true }, { availableVersion: '2', isBusy: true });
  assert.equal(new Set(actions.map(a => a.id)).size, 18);
  assert.equal(actions.find(a => a.id === 'tea').label, 'Баба чай');
  assert.equal(actions.find(a => a.id === 'fog').label, 'Фогость');
  assert.deepEqual(actions.filter(a => a.disabled).map(a => a.id), ['pushFolder', 'throwCursor', 'search']);
  assert.equal(options.filter(o => o.setting).length, 6);
  assert.equal(options.find(o => o.id === 'toggle-soundEffects').checked, true);
  assert.equal(options.find(o => o.id === 'reset').disabled, false);
  assert.equal(options.find(o => o.id === 'install').disabled, true);
  const local = menuItems(settings, null, null);
  assert.equal(local.actions.length, 17);
  assert.equal(local.options.length, 6);
  assert.ok(local.options.find(o => o.id === 'reset').disabled);
});

test('each petal is selectable even near work area edges and on small displays', () => {
  for (const width of [320, 1280]) {
    const work = { minX: 10, maxX: width, minY: 40, maxY: 680 };
    for (const x of [10, width - 30]) for (const y of [40, 650]) {
      const c = placement({ x, y, w: 30, h: 30 }, work, 700);
      const r = 166 * c.scale;
      assert.ok(c.x - r >= 10 && c.x + r <= width && c.y - r >= 20 && c.y + r <= 660);
      for (const n of [6, 7, 8, 15, 16, 17, 18]) {
        for (let i = 0; i < n; i++) {
          const a = i * Math.PI * 2 / n;
          assert.equal(targetAt(c, { x: c.x + .75 * r * Math.sin(a), y: c.y - .75 * r * Math.cos(a) }, n), i);
        }
        assert.equal(targetAt(c, { x: c.x, y: c.y + 43 * c.scale }, n), 'page');
        assert.equal(targetAt(c, { x: c.x, y: c.y - 50 * c.scale }, n), 'close');
        assert.equal(targetAt(c, { x: c.x + 180, y: c.y }, n), null);
      }
    }
  }
});

test('settings use pixel artwork and share matching action sprites', t => {
  const original = globalThis.OffscreenCanvas;
  t.after(() => {
    if (original === undefined) delete globalThis.OffscreenCanvas;
    else globalThis.OffscreenCanvas = original;
  });
  globalThis.OffscreenCanvas = class {
    pixels = 0;
    getContext() { return { scale() {}, fillRect: () => this.pixels++ }; }
  };
  const sprites = new Map();
  const draw = id => drawActionIcon({ drawImage: sprite => sprites.set(id, sprite) }, id, false);
  for (const availableVersion of [null, '2']) {
    const { options } = menuItems({ get: () => true }, { hasMoved: true }, { availableVersion });
    for (const { id } of options) {
      draw(id);
      assert.ok(sprites.get(id).pixels > 0, id);
    }
  }
  for (const [setting, action] of [['moveFolders', 'pushFolder'], ['throwCursor', 'throwCursor'], ['searchPrank', 'search']]) {
    draw(action);
    assert.equal(sprites.get('toggle-' + setting), sprites.get(action));
  }
});
