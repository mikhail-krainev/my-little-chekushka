'use strict';
// Watches files in Desktop / Documents / Downloads and the apps that are running.
// Calls `onEvent({ type, name, folder?, isDirectory? })` with type fileCreated | fileDeleted | appLaunched | appQuit;
// file events also say which watched folder (Desktop, Documents, Downloads) they happened in.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');

const FILE_DEBOUNCE_MS = 1500;
const APP_POLL_MS = 4000;
const WATCHED_FOLDERS = ['Desktop', 'Documents', 'Downloads'];
const IGNORED_SUFFIXES = ['.crdownload', '.download', '.part', '.tmp', '.swp'];

class SystemWatcher {
  constructor(onEvent, listApps = listUserApps) {
    this.listApps = listApps;
    this.onEvent = onEvent;
    this.watchers = [];
    this.lastSeen = new Map();
    this.knownApps = null;
    this.pollTimer = null;
    this.generation = 0;
    this.polling = false;
  }

  start() {
    if (this.pollTimer !== null) return;
    this.#watchFolders();
    this.pollTimer = setInterval(() => {
      this.#expire(performance.now()); // Release a finished burst even if no more file events arrive.
      this.#pollApps();
    }, APP_POLL_MS);
    this.#pollApps();
  }

  stop() {
    this.generation++;
    this.knownApps = null;
    this.lastSeen.clear();
    this.watchers.forEach((w) => w.close());
    this.watchers = [];
    clearInterval(this.pollTimer);
    this.pollTimer = null;
  }

  #watchFolders() {
    const generation = this.generation;
    for (const name of WATCHED_FOLDERS) {
      const folder = path.join(os.homedir(), name);
      if (!fs.existsSync(folder)) continue;
      try {
        // Recursive watching is native on macOS and Windows, which are the platforms we ship.
        const watcher = fs.watch(folder, { recursive: true }, (_type, file) => {
          if (file && generation === this.generation) this.#onFsChange(path.join(folder, file), name);
        });
        watcher.on('error', (err) => console.error(`watch ${folder} failed:`, err.message));
        this.watchers.push(watcher);
      } catch (err) {
        console.error(`cannot watch ${folder}:`, err.message);
      }
    }
  }

  #onFsChange(fullPath, folder) {
    const name = path.basename(fullPath);
    if (name.startsWith('.') || name.startsWith('~$') || IGNORED_SUFFIXES.some((s) => name.endsWith(s))) return;
    const now = performance.now();
    this.#expire(now);
    if (this.lastSeen.has(fullPath)) return;
    this.lastSeen.set(fullPath, now);
    // fs.watch only says "something changed": existence tells created from deleted.
    const generation = this.generation;
    fs.stat(fullPath, (err, stats) => {
      if (generation !== this.generation) return;
      this.onEvent(err ? { type: 'fileDeleted', name, folder }
        : { type: 'fileCreated', name, folder, isDirectory: stats.isDirectory() });
    });
  }

  #expire(now) {
    // Insertion order is timestamp order. Each expired entry is visited and removed just once.
    for (const [key, seen] of this.lastSeen) {
      if (now - seen < FILE_DEBOUNCE_MS) break;
      this.lastSeen.delete(key);
    }
  }

  #pollApps() {
    if (this.polling) return;
    this.polling = true;
    const generation = this.generation;
    this.listApps((err, apps) => {
      this.polling = false;
      if (generation !== this.generation) return;
      if (err) return;
      if (this.knownApps) {
        for (const app of apps) if (!this.knownApps.has(app)) this.onEvent({ type: 'appLaunched', name: app });
        for (const app of this.knownApps) if (!apps.has(app)) this.onEvent({ type: 'appQuit', name: app });
      }
      this.knownApps = apps;
    });
  }
}

/** Names of the apps the user can see: .app bundles on macOS, processes with a window on Windows. */
function listUserApps(callback) {
  const done = (err, out, parse) => (err ? callback(err) : callback(null, parse(out)));
  if (process.platform === 'darwin') {
    execFile('ps', ['-axo', 'comm='], { maxBuffer: 8 * 1024 * 1024 }, (err, out) => done(err, out, (text) => {
      const apps = new Set();
      for (const line of text.split('\n')) {
        const m = line.match(/\/([^/]+)\.app\/Contents\/MacOS\//);
        if (m && !line.includes('.app/Contents/Frameworks') && !line.includes('Helper')) apps.add(m[1]);
      }
      return apps;
    }));
  } else if (process.platform === 'win32') {
    const script = '(Get-Process | Where-Object { $_.MainWindowTitle } | Select-Object -ExpandProperty ProcessName) -join "`n"';
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, timeout: 10_000 }, (err, out) => done(err, out, (text) => (
      new Set(text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean))
    )));
  } else {
    callback(new Error('unsupported platform'));
  }
}

module.exports = { SystemWatcher };
