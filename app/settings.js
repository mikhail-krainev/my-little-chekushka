'use strict';
// The action wheel stores user preferences in the app's userData folder.
const fs = require('node:fs');
const path = require('node:path');

/** On both macOS and Windows, all five pranks and action sounds start enabled. Saved choices take precedence. */
const DEFAULTS = Object.freeze({
  peekFolders: true,     // peeks into a folder window the user opens
  moveFolders: true,     // pushes folder icons around the desktop
  throwCursor: true,     // grabs the cursor and flings it away
  searchPrank: true,     // opens a search bar and tries to type «крутить собак онлайн»
  fightCursor: true,     // sometimes boxes the cursor away when it comes over him
  winter: true,          // holiday decorations and snow physics
  subtitles: false,      // spoken lines only; microphone status stays visible
  soundEffects: true,    // quiet sound effects for everything he does
});

class Settings {
  constructor(dir) {
    this.file = path.join(dir, 'settings.json');
    this.values = { ...DEFAULTS, ...this.#read() };
  }

  get(name) { return this.values[name]; }

  all() { return { ...this.values }; }

  set(name, value) {
    if (!(name in DEFAULTS)) throw new Error(`unknown setting: ${name}`);
    this.values = { ...this.values, [name]: Boolean(value) };
    this.#write();
  }

  #read() {
    try {
      const parsed = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      // Only known boolean switches survive a hand-edited or stale file.
      return Object.fromEntries(Object.entries(parsed).filter(([k, v]) => k in DEFAULTS && typeof v === 'boolean'));
    } catch (err) {
      if (err.code !== 'ENOENT') console.error(`settings: cannot read ${this.file}, using defaults:`, err.message);
      return {};
    }
  }

  #write() {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file, JSON.stringify(this.values, null, 2));
    } catch (err) {
      console.error(`settings: cannot save ${this.file}:`, err.message);
    }
  }
}

module.exports = { Settings, SETTING_NAMES: Object.keys(DEFAULTS) };
