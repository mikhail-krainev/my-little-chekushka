// Which meme phrase answers which thing the user does. Pure logic, no DOM: the app feeds it events and clock times.

/** Every key in a trigger has the same chance on each draw. A click uses the entire catalog. */
export const TRIGGER_PHRASES = {
  // the system (files and apps)
  // «Пошла валютная возня»
  folderCreated: ['vozna', 'nu_voznya', 'normaldy'],
  // «Бабки рулятся…», «Пять миллионов долларов за три грёбаных часа!»
  fileDownloaded: ['babki', 'millionov', 'maks_summa', 'nihuya', 'vozna'],
  // «…И ведь нормалды!», «Красавчик… охуенно», «Да, да, именно это!»
  screenshot: ['normaldy', 'krasavchik', 'imenno', 'nihuya', 'podozritelno'],
  // «Нихуя себе. И вправду потужненько», «Ну нахуй! Такого не бывает!»
  fileCreated: ['nihuya', 'ne_byvaet', 'nu_voznya', 'o_blyat'],
  // «Бабок, сука, больше нет. Блядь»
  fileDeleted: ['babok', 'pohuy', 'o_blyat', 'pizdec'],
  // «Суд! Милиция! Помогите!», «Пизда мне. Меня нашла полиция…»
  massDelete: ['miliciya', 'policiya', 'polnaya', 'zhestko'],
  // «Только ставки: футбол, хуйбол…», «Надо пять левов на Баликина!»
  browserLaunched: ['stavki', 'levov', 'nu_voznya', 'kashiki'],
  // «Привет, ты тут? Я тут. Привет, спишь?»
  messengerLaunched: ['ty_tut', 'na_svyazi', 'habibi', 'druzhit'],
  // «…как это комментировать», «Что нужно делать?», «Давай завтра…»
  codeLaunched: ['kommentirovat', 'chto_delat', 'zavtra', 'monitor', 'specnaz', 'poebat'],
  // «Быстрее!», «Баба, быстрее!»
  appLaunched: ['bystree', 'baba_bystree', 'nu_voznya', 'specnaz'],
  // «Да похуй, ну и ладно»
  appQuit: ['pohuy', 'zavtra', 'vse_budet'],
  // «Живой», «Нормально всё?», «Здорово, жирный!»,
  // «Толстый-то тут?», «Чё кислый такой?»: after a long pause
  userBack: ['zhivoy', 'normalno', 'zhirny', 'tolstyy', 'kislyy', 'ty_tut', 'habibi', 'na_svyazi', 'druzhit'],
  // «Привет, дорогие зрители…», «Ребята, всем привет!», «На связи, птенцы»
  appStart: ['privet', 'rebyata', 'na_svyazi', 'ty_tut', 'habibi', 'pavlov', 'zhirny', 'tolstyy'],
  // what the user does to the mascot
  pickedUp: ['no'],                     // «НО!» — the short initial pickup shout; complaints follow every 3–5 seconds.
  dragComplaint: ['no', 'zaebal', 'eblan', 'ne_govori', 'stop', 'psihopat', 'dolboeb', 'pochemu', 'normalno'],
  // «А! А! А! Бля!»
  thrown: ['aaa', 'blyat_nahuy', 'miliciya'],
  // «Не говори таких слов при мне, блядь», «Блядь, нахуй!»
  hitWall: ['ne_govori', 'blyat_nahuy', 'zhestko', 'pizdec', 'o_blyat'],
  grabbedCursor: ['tancuem', 'druzhit', 'dai_ego', 'tsupa', 'habibi'],   // «Танцуем все!», «Дружить не хочешь?», «Дай его!»,
                                        // «Иди сюда, малыш!», «Хабиби!»
  // «Молчать, блядь», «Воды, блядь, нахуй! И нахуй кофе!»
  wokenUp: ['molchat', 'vody_kofe', 'normalno', 'o_blyat', 'pochemu'],
  // «Блин, ты чё, еблан?», «…один ебаный клик», «Я что, на долбоёба похож?»
  clickSpam: ['eblan', 'klik', 'dolboeb', 'zaebal', 'psihopat', 'pochemu', 'normalno', 'molchat', 'ne_govori', 'degradaciya'],
  // «Выход» chosen: «НО!», «Почему ты, блядь…», «Блядь, дай!»
  quitAttempt: ['no', 'pochemu', 'dai_dai', 'zavtra', 'druzhit'],
  // the runaway «Выйти» button (quit/): trolling the user each time it slips away, then giving in
  quitTaunt: [
    'klik', 'degradaciya', 'eblan', 'dolboeb', 'kto_luchshiy', 'tsupa', 'normaldy', 'bystree', 'kislyy', 'zhirny',
    'tolstyy', 'specnaz', 'ne_volnuysya', 'tancuem', 'zavtra', 'sverchki', 'habibi', 'baba_bystree',
  ],                                    // «…один ебаный клик», «Седьмая стадия деградации», «Ты чё, еблан?», «Цупа-цупа…
                                        // иди сюда, малыш», «Кто лучший? Да я знаю», «Работай, спецназ!», «Чё кислый?»
  // «Да похуй, ну и ладно»: the button gets tired and can be caught
  quitGiveUp: ['pohuy', 'zavtra', 'vse_budet'],
  // the mascot's own floor actions
  // «Сядь, дура толстая!»
  sit: ['dura', 'pohuy', 'zavtra', 'poebat'],
  // «Ох, баёшечки, баёшечки…»
  sleep: ['bayu', 'zavtra', 'angel', 'molchat'],
  // «День шестой… будем идти вперёд», «Жара ебаная!»
  stretch: ['den_shestoy', 'zhara', 'zhestko', 'bystree', 'specnaz', 'sinyaki', 'klik'],
  // «Блядь, это жёстко!» after the first drag
  smoke: ['zhestko', 'zhizn', 'monitor', 'zavtra', 'normaldy', 'zaebal'],
  // «…Мне как-то поебать вообще» after the first pull
  hookah: ['poebat', 'vse_budet', 'habibi', 'angel', 'normaldy'],
  spit: ['harchek'],                    // the real hawk and «тьфу», said as the scene starts so it lands on the release
  // after vodka or beer, kept down
  drunk: [
    'baba', 'baba_dyrka', 'polnaya', 'baba_suka', 'ne_zhri', 'krasny', 'shcheki', 'vody_kofe',
    'zhara', 'tancuem', 'habibi', 'normaldy', 'kashiki', 'zhestko', 'gey', 'ne_govori', 'stop',
  ],
  // bragging about the burger: «…сладкая конфетка», a full happy
  // face, «Кто лучший? Да я знаю»
  burger: ['detka', 'tolstaya_morda', 'kto_luchshiy', 'ne_zhri', 'olivie', 'normaldy'],
  // the plastic pizza: «Что это за хуйня? Фу», «…попробуй говно на вкус»
  pizza: ['fu', 'pochemu', 'nasri', 'govno_vonyaet', 'ne_zhri', 'pizdec', 'o_blyat'],
  slotsWin: ['vozna', 'babki', 'nihuya', 'nu_voznya'],
  slotsWinAgain: ['nihuya', 'babki', 'vozna', 'zhestko'],
  slotsLoss: ['pizdec', 'o_blyat', 'blyat_nahuy', 'no', 'eblan'],
  slotsBroke: ['babok', 'pizdec', 'pohuy'],
  slotsSmash: ['aaa', 'miliciya', 'blyat_nahuy', 'pizdec', 'pyos', 'korova'],
  floatOn: ['bystree', 'zhara', 'tancuem', 'habibi', 'tolstyy'],
  // «Да это пиздец!», «Он с другой дырки вылез», «Говно воняет»
  vomit: ['pizdec', 'drugaya_dyrka', 'govno_vonyaet', 'fu', 'zhestko', 'blyat_nahuy', 'kashiki'],
  // desktop pranks
  // peeks into a folder window: «Это он!», «О, блядь», a suspicious stare
  folderPeek: ['eto_on', 'o_blyat', 'podozritelno', 'ne_byvaet', 'nihuya'],
  // chases the folder the user is dragging: «Дай его!», «Дай, блядь!»
  folderDragged: ['dai_ego', 'dai_dai', 'bystree', 'tsupa'],
  // pushes a folder icon: «Ну, пошла возня»
  folderPush: ['nu_voznya', 'vozna', 'specnaz', 'bystree'],
  // boxes the cursor: «Работай, спецназ! Работай, спецназ!»
  cursorFight: ['specnaz', 'psihopat', 'bystree'],
  // folders put back: «Не волнуйся, маленький…», «Всё будет хорошо»
  foldersReset: ['ne_volnuysya', 'vse_budet', 'normaldy', 'imenno'],
  // flings the cursor: «…пёс моя паршивая», «…корова ебаная!»
  cursorThrown: ['pyos', 'korova', 'pohuy', 'blyat_nahuy'],
  // knocked off the search bar: «Заебал, урод ты заморский!»
  searchAngry: ['zaebal', 'zhizn', 'pizdec', 'polnaya'],
  // Spontaneous lines during free movement share the same timer as idle chatter.
  run: ['bystree', 'baba_bystree', 'specnaz', 'tolstyy', 'tsupa', 'zhara', 'eto_on', 'dai_ego'],
  jump: ['parashyut', 'o_blyat', 'zhestko', 'habibi'],
  // Standalone lines. Keep synchronized sounds such as the spit in their own scenes.
  chatter: [
    'angel', 'palaich', 'klyuch', 'tualet', 'monitor', 'bandera', 'pantera', 'kashiki', 'parashyut',
    'shut_master', 'kak_chlen', 'poroshki', 'pavlov', 'olivie', 'tiktoker', 'maks_summa', 'nastya', 'degradaciya',
    'sinyaki', 'gey', 'dron', 'lyahov', 'sverchki', 'mama_ptica', 'muzhika',
    'normalno', 'ty_tut', 'na_svyazi', 'kto_luchshiy', 'druzhit', 'ne_volnuysya', 'vse_budet', 'habibi',
    'den_shestoy', 'zhara', 'specnaz', 'zavtra', 'poebat', 'chto_delat', 'kommentirovat', 'zhizn',
    'levov', 'stavki', 'millionov', 'babki', 'vozna', 'babok', 'nu_voznya', 'tancuem', 'tsupa',
    'normaldy', 'zhivoy', 'krasny', 'vody_kofe', 'tolstyy', 'kislyy', 'krasavchik', 'detka',
    'policiya', 'podozritelno', 'shcheki', 'psihopat', 'dolboeb', 'zhestko', 'dai_dai', 'ne_byvaet', 'imenno', 'klik',
  ],
};

/** Triggers held back by a cooldown (seconds since the last phrase of the same group): a burst of files, or the
 *  mascot's own actions one after another, should not turn into a stream of talk. */
export const COOLDOWNS = {
  system: { seconds: 8, triggers: new Set([
    'folderCreated', 'fileDownloaded', 'screenshot', 'fileCreated', 'fileDeleted', 'massDelete',
    'browserLaunched', 'messengerLaunched', 'codeLaunched', 'appLaunched', 'appQuit',
  ]) },
  action: { seconds: 6, triggers: new Set(['sit', 'sleep', 'stretch', 'smoke', 'hookah', 'spit', 'drunk', 'vomit', 'burger', 'pizza']) },
};

// App names: macOS bundle names and Windows process names.
const BROWSERS = /chrome|chromium|safari|firefox|edge|msedge|opera|brave|vivaldi|yandex|^browser$|^arc$|orion|tor browser/i;
const MESSENGERS = /telegram|whatsapp|discord|viber|slack|signal|^messages$|teams|skype|vk messenger|zoom/i;
const CODE_TOOLS = /^code$|visual studio|cursor|xcode|terminal|iterm|warp|powershell|^cmd$|windowsterminal|idea|webstorm|pycharm|goland|clion|rider|android studio|sublime|zed|nova|fleet/i;
const SCREENSHOT = /^(screenshot|screen shot|снимок экрана|снимок|скриншот|screen recording|запись экрана)/i;

/** Names a system event `{ type, name, folder?, isDirectory? }` (from watcher.js) as a trigger, or null. */
export function classifySystemEvent({ type, name = '', folder, isDirectory }) {
  switch (type) {
    case 'fileCreated':
      if (isDirectory) return 'folderCreated';
      if (SCREENSHOT.test(name)) return 'screenshot';
      return folder === 'Downloads' ? 'fileDownloaded' : 'fileCreated';
    case 'fileDeleted': return 'fileDeleted';
    case 'appLaunched':
      if (BROWSERS.test(name)) return 'browserLaunched';
      if (MESSENGERS.test(name)) return 'messengerLaunched';
      if (CODE_TOOLS.test(name)) return 'codeLaunched';
      return 'appLaunched';
    case 'appQuit': return 'appQuit';
    default: return null;
  }
}

/** True once `count` hits land within `window` seconds; then it starts counting afresh. */
export class BurstCounter {
  constructor(count, window) {
    this.count = count;
    this.window = window;
    this.times = [];
  }

  hit(now) {
    this.times = [...this.times.filter((t) => now - t < this.window), now];
    if (this.times.length < this.count) return false;
    this.times = [];
    return true;
  }
}

/** Notices the user coming back: the cursor moves after standing still for `idleSeconds`. */
export class ReturnWatch {
  constructor(idleSeconds) {
    this.idleSeconds = idleSeconds;
    this.last = null;            // { x, y }
    this.stillSince = null;
  }

  /** Feed every cursor sample; returns true on the first move after a long pause. */
  update(cursor, now) {
    const moved = this.last !== null && Math.hypot(cursor.x - this.last.x, cursor.y - this.last.y) > 2;
    this.last = { x: cursor.x, y: cursor.y };
    if (this.stillSince === null) { this.stillSince = now; return false; }
    if (!moved) return false;
    const wasAway = now - this.stillSince >= this.idleSeconds;
    this.stillSince = now;
    return wasAway;
  }
}

/** Triggers that may cut off a phrase in progress (a throw usually comes right after the «НО!» of being picked up). */
export const INTERRUPTING = new Set(['pickedUp', 'thrown', 'folderDragged']);

const groupOf = (trigger) => Object.entries(COOLDOWNS).find(([, g]) => g.triggers.has(trigger))?.[0] ?? null;

/** Decides whether a triggered phrase may start now: not over another phrase (unless it interrupts), and not
 *  during its group's cooldown. */
export class TriggerGate {
  constructor(cooldowns = COOLDOWNS) {
    this.cooldowns = cooldowns;
    this.last = {};
  }

  /** A phrase the user asked for plays regardless; it still restarts its group's cooldown. */
  force(trigger, now) {
    const group = groupOf(trigger);
    if (group !== null) this.last[group] = now;
  }

  allow(trigger, now, isTalking, { repeat = false } = {}) {
    if (isTalking && (repeat || !INTERRUPTING.has(trigger))) return false;
    const group = groupOf(trigger);
    if (group === null) return true;
    if (now - (this.last[group] ?? -Infinity) < this.cooldowns[group].seconds) return false;
    this.last[group] = now;
    return true;
  }
}

/** Seconds between spontaneous lines. Most gaps are 2½–3 minutes, with a short and a long tail. */
export function chatterGap(random = Math.random) {
  const roll = random();
  if (roll < 0.2) return 60 + 90 * roll / 0.2;
  if (roll < 0.9) return 150 + 30 * (roll - 0.2) / 0.7;
  return 180 + 60 * (roll - 0.9) / 0.1;
}

const QUIET_SECONDS = 6;

export class ChatterClock {
  constructor(random = Math.random) {
    this.random = random;
    this.due = null;
  }

  /** Reactions leave a breathing pause without restarting the long interval. */
  heard(end, spontaneous = false) {
    if (spontaneous || this.due === null) this.due = end + chatterGap(this.random);
    else this.due = Math.max(this.due, end + QUIET_SECONDS);
  }

  isDue(now) {
    if (this.due === null) this.heard(now);
    return now >= this.due;
  }
}
