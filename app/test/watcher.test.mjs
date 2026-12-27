import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SystemWatcher } from '../watcher.js';
import { FolderWindowWatcher } from '../desktop.js';
const flush = () => new Promise(resolve => setImmediate(resolve));

// Exercise the real watcher entry points, but never read someone's folders or list running applications.
function startWatcher(t) {
  const change = [], stats = [], apps = [], events = [];
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 10000 });
  t.mock.method(performance, 'now', () => Date.now());
  t.mock.method(fs, 'existsSync', () => true);
  t.mock.method(fs, 'watch', (_, options, fn) => {
    change.push(fn); return { close() {}, on() {} };
  });
  t.mock.method(fs, 'stat', (file, cb) => stats.push(cb));
  const watcher = new SystemWatcher(ev => events.push(ev), cb => apps.push(cb));
  watcher.start();
  t.after(() => watcher.stop());
  return { watcher, change, stats, apps, events };
}

test('a burst keeps the full debounce window across more than 500 distinct paths', t => {
  const { watcher, change, stats } = startWatcher(t);
  const notify = i => change[0]('change', 'file' + i);
  for (let i = 0; i < 2000; i++) notify(i);
  t.mock.timers.tick(1499);
  for (let i = 0; i < 2000; i++) notify(i);
  assert.equal(stats.length, 2000);
  t.mock.timers.tick(1);
  notify(0);
  assert.equal(stats.length, 2001, 'events are accepted at exactly 1500ms');
  assert.equal(watcher.lastSeen.size, 1, 'the expired burst is released');
});

test('a slow process listing never overlaps another, and restart establishes a fresh baseline', t => {
  const { watcher, apps, events } = startWatcher(t);
  const listing = name => new Set([name]);
  t.mock.timers.tick(4000);
  assert.equal(apps.length, 1);
  watcher.stop();
  watcher.start();
  apps[0](null, listing('Old'));
  t.mock.timers.tick(4000);
  assert.equal(apps.length, 2);
  apps[1](null, listing('New'));
  assert.deepEqual(events, []);
  t.mock.timers.tick(4000);
  apps[2](null, listing('Later'));
  assert.deepEqual(events.map(e => [e.type, e.name]), [['appLaunched','Later'], ['appQuit','New']]);
});

test('file stats and watch callbacks from an old session are ignored after restart', t => {
  const { watcher, change, stats, events } = startWatcher(t);
  change[0]('change', 'file');
  watcher.stop();
  watcher.start();
  stats[0](null, { isDirectory: () => false });
  change[0]('change', 'stale');
  change[3]('change', 'file');
  assert.deepEqual(events, []);
  assert.equal(stats.length, 2);
  stats[1](null, { isDirectory: () => false });
  assert.equal(events[0].name, 'file');
});

test('disabled folder peeking does no OS work; re-enable ignores existing windows and stale replies', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const replies = [], opened = [];
  const w = new FolderWindowWatcher({ listFolderWindows: () => new Promise(resolve => replies.push(resolve)) }, win => opened.push(win.id));
  t.after(() => w.stop());
  w.start();
  replies[0]([{id: 1}]);
  await flush();
  t.mock.timers.tick(1000);
  w.stop();
  t.mock.timers.tick(5000);
  assert.equal(replies.length, 2);
  w.start();
  replies[1]([{id: 2}]);
  await flush();
  t.mock.timers.tick(1000);
  assert.equal(replies.length, 3);
  replies[2]([{id: 3}]);
  await flush();
  assert.deepEqual(opened, []);
  t.mock.timers.tick(1000);
  replies[3]([{id: 3}, {id: 4}]);
  await flush();
  assert.deepEqual(opened, [4]);
});
