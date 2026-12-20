'use strict';

const ACTIONS = [
  { label: 'Сесть на пол', kind: 'sit' },
  { label: 'Спать', kind: 'sleep' },
  { label: 'Разминка и растяжка', kind: 'stretch' },
  { label: 'Выпить чекушку (0,2 л)', kind: 'vodka' },
  { label: 'Выпить пиво (0,5 л)', kind: 'beer' },
  { label: 'Плюнуть в экран', kind: 'spit' },
  { label: 'Покурить сигарету', kind: 'smoke' },
  { label: 'Покурить кальян', kind: 'hookah' },
  { label: 'Съесть бургер', kind: 'burger' },
  { label: 'Съесть пиццу', kind: 'pizza' },
  { label: 'Крутить собак', kind: 'slots' },
  { label: 'Спасательный круг', kind: 'float' },
  { label: 'Баба чай', kind: 'tea' },
  { label: 'Фогость', kind: 'fog' },
  { label: 'Сказать фразу', kind: 'say' },
  { label: 'Подвинуть папку', kind: 'pushFolder', setting: 'moveFolders' },
  { label: 'Выкинуть курсор', kind: 'throwCursor', setting: 'throwCursor' },
  { label: 'Крутить собак онлайн', kind: 'search', setting: 'searchPrank' },
];


const SWITCHES = [
  { label: 'Заглядывать в открытые папки', setting: 'peekFolders' },
  { label: 'Двигать папки на рабочем столе', setting: 'moveFolders' },
  { label: 'Выкидывать курсор', setting: 'throwCursor' },
  { label: 'Искать «крутить собак онлайн»', setting: 'searchPrank' },
  { label: 'Драться с курсором', setting: 'fightCursor' },
  { label: 'Звуки действий', setting: 'soundEffects' },
];

// Resolve again on selection so stale or forged IDs cannot bypass a disabled action.
function menuItems(settings, desktopFolders, updates) {
  const actions = ACTIONS.filter(a => a.kind !== 'pushFolder' || desktopFolders).map(a => ({
    id: a.kind, label: a.label, disabled: Boolean(a.setting && !settings.get(a.setting)),
  }));
  const options = SWITCHES.filter(s => s.setting !== 'moveFolders' || desktopFolders).map(s => ({
    id: 'toggle-' + s.setting, label: s.label, setting: s.setting, checked: settings.get(s.setting),
  }));
  options.push({ id: 'reset', label: 'Вернуть папки на место', disabled: !desktopFolders?.hasMoved });
  if (updates) {
    const version = updates.availableVersion;
    options.push(version
      ? { id: 'install', label: 'Установить версию ' + version, disabled: updates.isBusy }
      : { id: 'check', label: 'Проверить обновления', disabled: updates.isBusy });
  }
  return { actions, options };
}

module.exports = { ACTIONS, menuItems };
