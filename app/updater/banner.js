'use strict';
// The update banner: a small card in the top-right corner of the main display, above every window.
const path = require('node:path');

const WIDTH = 360;
const HEIGHT = 130;                // until the page reports its own height
const MIN_HEIGHT = 60;
const MAX_HEIGHT = 300;
const MARGIN = 16;
const ACTIONS = new Set(['install', 'later', 'openPage']);

class UpdateBanner {
  /** @param onAction (action) => void for 'install' | 'later' | 'openPage' */
  constructor(onAction, { BrowserWindow, ipcMain, screen } = require('electron')) {
    this.BrowserWindow = BrowserWindow;
    this.screen = screen;
    this.onAction = onAction;
    this.window = null;
    this.state = null;
    this.height = HEIGHT;
    ipcMain.on('update-banner:action', (event, action) => {
      if (!this.window || event.sender !== this.window.webContents || !ACTIONS.has(action)) return;
      this.onAction(action);
    });
    ipcMain.on('update-banner:fit', (event, height) => {
      if (!this.window || event.sender !== this.window.webContents || !Number.isFinite(height)) return;
      this.height = Math.round(Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, height)));
      this.#place();
    });
    ipcMain.handle('update-banner:state', (event) => (this.window && event.sender === this.window.webContents ? this.state : null));
  }

  show(state) {
    this.state = state;
    if (!this.window) this.#create();
    else this.window.webContents.send('update-banner:state', state);
    if (this.window.isVisible()) return;
    this.#place();
    if (!this.window.webContents.isLoading()) this.window.showInactive();
  }

  hide() {
    const win = this.window;
    this.window = null;
    win?.destroy(); // Hidden WebContents would otherwise retain a renderer until the mascot quits.
  }

  #create() {
    this.height = HEIGHT;
    const win = this.window = new this.BrowserWindow({
      width: WIDTH, height: HEIGHT, show: false, frame: false, transparent: true, resizable: false, movable: false,
      minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false,
      backgroundColor: '#00000000',
      webPreferences: { preload: path.join(__dirname, 'banner-preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
    });
    win.setAlwaysOnTop(true, 'pop-up-menu');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (event) => event.preventDefault());
    win.once('ready-to-show', () => {
      if (this.window === win) { this.#place(); win.showInactive(); }
    });
    win.on('closed', () => { if (this.window === win) this.window = null; });
    win.loadFile(path.join(__dirname, 'banner.html')).catch(err => {
      // A dismissal during navigation aborts the obsolete load; genuine errors still need reporting.
      if (this.window === win) console.error('update banner failed to load:', err.message);
    });
  }

  #place() {
    const area = this.screen.getPrimaryDisplay().workArea;
    this.window.setBounds({ x: area.x + area.width - WIDTH - MARGIN, y: area.y + MARGIN, width: WIDTH, height: this.height });
  }
}

module.exports = { UpdateBanner };
