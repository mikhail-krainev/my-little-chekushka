import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { test } from 'node:test';
const require = createRequire(import.meta.url);

test('dismissing frees the renderer, ignores stale callbacks and reopens with fresh size/state', () => {
  const windows = [];
  class Window extends EventEmitter {
    constructor() { super(); windows.push(this); this.webContents = Object.assign(new EventEmitter(), {
      isLoading: () => true, setWindowOpenHandler() {}, send() {},
    }); this.shows = 0; }
    setAlwaysOnTop() {} setVisibleOnAllWorkspaces() {} loadFile() { return Promise.resolve(); } isVisible() { return false; }
    setBounds(bounds) { this.bounds = bounds; } showInactive() { this.shows++; }
    destroy() { this.destroyed = true; }
  }
  const ipcMain = new EventEmitter();
  ipcMain.handle = (_topic, fn) => { ipcMain.getState = fn; };
  const screen = { getPrimaryDisplay: () => ({ workArea: { x: 0, y: 0, width: 800, height: 600 } }) };
  const { UpdateBanner } = require('../updater/banner');
  const banner = new UpdateBanner(() => {}, { BrowserWindow: Window, ipcMain, screen });
  banner.show({phase: 'available'});
  const old = windows[0];
  ipcMain.emit('update-banner:fit',{sender: old.webContents},240);
  banner.hide();
  assert.equal(old.destroyed,true);
  banner.hide();
  banner.show({phase: 'upToDate'});
  const next = windows[1];
  old.emit('ready-to-show'); old.emit('closed');
  assert.equal(old.shows,0);
  assert.equal(next.shows,0);
  assert.equal(ipcMain.getState({sender: old.webContents}),null);
  assert.deepEqual(ipcMain.getState({sender: next.webContents}),{phase:'upToDate'});
  next.emit('ready-to-show');
  assert.equal(next.bounds.height,130);
  assert.equal(next.shows,1);
});
