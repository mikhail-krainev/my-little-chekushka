// Renderer entry: one transparent full-screen layer that holds the mascot, its speech bubble, broken glass, smoke and burns.
// The main process keeps the window click-through; this module asks it to catch the mouse only over the mascot.
import { setWinterEnabled, winterEnabled } from './winter-art.mjs';
import { nextSnowLine } from './snow-dive.mjs';
import { SnowDragSamples, mascotHitShape } from './snow-projectile.mjs';
import { Winter } from './winter.mjs';
import { loadBaba, drawDelivery } from './delivery.mjs';
import { loadFog, drawFog, fogBounce, drawCourse } from './fog-draw.mjs';
import { Bubble } from './bubble.mjs';
import { MascotController } from './controller.mjs';
import { describeEvent } from './events.mjs';
import { Wheel } from './wheel.mjs';
import { MicButton } from './mic.mjs';
import { Config, LegRows, MascotRig, RefMap, Side } from './geometry.mjs';
import { SLOT_REACH } from './play.mjs';
import { beginYUp, bodyPoint, drawMascot, loadSprites } from './renderer.mjs';
import { SearchBar } from './searchbar.mjs';
import { Sfx } from './sfx.mjs';
import { ShatterWorld } from './shatter.mjs';
import { isWorthAnswering, replyTopic } from './replies.mjs';
import { PhrasePlayer, randomPhrase } from './talk.mjs';
import { BurstCounter, ChatterClock, ReturnWatch, TRIGGER_PHRASES, TriggerGate, classifySystemEvent } from './triggers.mjs';
import { HeldDrag } from './held-drag.mjs';
import { drawSmokes, drawWorld, GlassPaintGate } from './shatter-draw.mjs';

const MAX_FRAME_STEP = 1 / 30;
/** The caption stays up a little after the clip ends. */
const PHRASE_BUBBLE_TAIL = 0.6;
/** This many deletions within the window count as a clean-out. */
const MASS_DELETE = { count: 5, window: 10 };
/** This many clicks within the window count as pestering. */
const CLICK_SPAM = { count: 4, window: 2.5 };
/** The user counts as away after the cursor stands still this long. */
const AWAY_SECONDS = 180;
/** The greeting waits for the mascot to appear. */
const GREETING_DELAY_MS = 2000;
/** While the microphone is on it stays deaf this long past the end of his own phrase (echo from the speakers). */
const SELF_ECHO_TAIL = 0.8;
/** What the bubble says while the microphone gets ready or fails. */
const MIC_CAPTIONS = {
  downloading: () => 'Бурмалжу...',
  loading: () => 'Прочищаю уши…',
  listening: () => 'Слушаю. Говори!',
};
const MIC_CAPTION_SECONDS = { downloading: 30, loading: 60, listening: 2.5, error: 6 };
const DIRTY_MARGIN = 48;

const api = window.mellstroy;
const clock = () => performance.now() / 1000;
const mainCanvas = document.getElementById('mascot-layer');
const glassCanvas = document.getElementById('glass-layer');
const smokeCanvas = document.getElementById('smoke-layer');
const mainCtx = mainCanvas.getContext('2d');
const glassCtx = glassCanvas.getContext('2d');
const smokeCtx = smokeCanvas.getContext('2d');

let screen = null;                 // { width, height, dpr, work: {minX, minY, maxX, maxY} }, y up
let world = null;
let winter = null;
let controller = null;
let cursor = { x: 0, y: 0 };       // y up
let ignoring = true;
let buttonHover = null;
let snowHover = '';
const lastSnowLine = {};
let nextSnowLineAt = 0;
let glassPaint = new GlassPaintGate();
let lastSplat = null;
let smokeWasActive = false;
let dirty = [];                    // rects (y down) painted on the mascot layer last frame

const bubble = new Bubble(clock);
const micStatus = new Bubble(clock);
const searchBar = new SearchBar();
const sfx = new Sfx();
let settings = {};                  // prank switches from the main process (settings.js)
const phrases = new PhrasePlayer(clock, '../assets/phrases');
const triggerGate = new TriggerGate();
const chatter = new ChatterClock();
let triggerClips = {};               // trigger → loaded clips
const deletions = new BurstCounter(MASS_DELETE.count, MASS_DELETE.window);
const clicks = new BurstCounter(CLICK_SPAM.count, CLICK_SPAM.window);
const userReturn = new ReturnWatch(AWAY_SECONDS);
const mic = new MicButton(clock);
const wheel = new Wheel(id => api.selectItem(id));
const wheelPoint = () => ({ x: cursor.x, y: screen.height - cursor.y });
const openWheel = () => wheel.show(mic.menuRect(micRect()), screen, wheelPoint());
let voiceHoldUntil = 0;

const mouse = new HeldDrag({
  begin: p => controller.dragBegan(p), move: p => controller.dragMoved(p),
  end: velocity => controller.dragEnded(velocity), click: () => controller.clicked(),
});
mouse.inside = false;
const localPoint = e => ({ x: e.clientX, y: screen.height - e.clientY });
const nativeTime = e => e.timeStamp / 1000;
const globalTime = p => Number.isFinite(p?.at) ? (p.at - performance.timeOrigin) / 1000 : clock();
const snowSamples = new SnowDragSamples();
let nextSnowHitVoiceAt=0;
function capturePoint(point, time) {
  if (winter?.bank.held) {
    if (!snowSamples.sample(point,time)) return;
    winter.bank.moveHeld(point.x - winter.left, point.y - screen.work.minY);
  }
  if (!mouse.down || mouse.sample(point, time)) cursor = point;
}

function applyScreen(info) {
  wheel.close();
  const dpr = Math.min(info.dpr || 1, 2);
  const w = info.work;
  screen = {
    width: info.width, height: info.height, dpr,
    work: { minX: w.x, maxX: w.x + w.width, maxY: info.height - w.y, minY: info.height - (w.y + w.height) },
  };
  for (const c of [mainCanvas, glassCanvas, smokeCanvas]) {
    c.width = Math.round(info.width * dpr); c.height = Math.round(info.height * dpr);
    c.style.width = `${info.width}px`; c.style.height = `${info.height}px`;
  }
  world = newWorld();
  glassPaint = new GlassPaintGate();
  lastSplat = null;
  resetWinter();
  dirty = [];
}

function resetWinter() {
  snowSamples.reset();
  winter?.dispose();
  setWinterEnabled(settings.winter !== false);
  winter = winterEnabled ? new Winter(screen) : null;
}

function newWorld() {
  const w = new ShatterWorld({ floor: screen.work.minY, bounds: { minX: screen.work.minX, maxX: screen.work.maxX } });
  w.onSound = (name, gain) => sfx.play(name, { gain });
  return w;
}

function showBubble(target, text, duration, follow = () => controller.frame) {
  mainCtx.setTransform(1, 0, 0, 1, 0, 0);
  target.show(mainCtx, text, follow, duration);
}

// Hold recognition through playback for both voices.
function say(clip, { always = false, spontaneous = false, fog = false } = {}) {
  if (!clip || (mic.isOn && !always)) return;
  const duration = clip.duration;
  const holdSeconds = duration + SELF_ECHO_TAIL;
  voiceHoldUntil = clock() + holdSeconds;
  if (mic.isListening) api.voiceHold(holdSeconds);
  phrases.play(clip, fog);
  showBubble(bubble, clip.text, duration + PHRASE_BUBBLE_TAIL, fog ? () => {
    const actor = controller.fog;
    return actor ? { x: actor.x - 36, y: actor.y, w: 72, h: 138 } : controller.frame;
  } : undefined);
  chatter.heard(clock() + duration, spontaneous);
}

/** Click or the action wheel: a random phrase from the entire catalog. */
const sayRandom = (always = false) => say(randomPhrase(phrases.clips), { always });

/** A phrase that belongs to `trigger`, unless the mascot is talking or its group spoke just now. An action the user
 *  chose from the menu (`requested`) always speaks, cutting off whatever was being said. */
function sayFor(trigger, { requested = false, repeat = false } = {}) {
  const pool = triggerClips[trigger];
  if (!pool) return false;
  if (requested) { triggerGate.force(trigger, clock()); say(randomPhrase(pool)); return true; }
  if (controller.hasScriptedSpeech) return false;
  if (!triggerGate.allow(trigger, clock(), phrases.isTalking, { repeat })) return false;
  say(randomPhrase(pool));
  return true;
}

function onClick() {
  if (controller.isCallingBaba) return;
  if (clicks.hit(clock())) say(randomPhrase(triggerClips.clickSpam ?? [])); else sayRandom();
}

/** A phrase that fits what the user said into the microphone; noise and mumbling get no answer. */
function answer({ text, confidence }) {
  if (controller.isCallingBaba || !mic.isListening || clock() < voiceHoldUntil || phrases.isTalking || !isWorthAnswering(text, confidence)) return;
  const reply = replyTopic(text);
  if (!reply) return;
  const clip = randomPhrase(reply.phrases.map((key) => phrases.clip(key)).filter(Boolean));
  controller.wakeAndStare();
  say(clip, { always: true });
}

function onVoiceState(status) {
  const wasPreparing = mic.status.state === 'downloading' || mic.status.state === 'loading';
  const wasListening = mic.isListening;
  mic.setStatus(status);
  const remainingHold = voiceHoldUntil - clock();
  if (!wasListening && mic.isListening && remainingHold > 0) api.voiceHold(remainingHold);
  const caption = status.state === 'error' ? () => status.error : MIC_CAPTIONS[status.state];
  if (!caption) { if (wasPreparing) micStatus.hide(); return; }   // turned off: drop the progress caption
  showBubble(micStatus, caption(status.progress ?? 0), MIC_CAPTION_SECONDS[status.state]);
}

const micRect = () => mic.rect(controller.frame, screen.work);

function hoveredButton() {
  if (!mic.isVisible) return null;
  const m = micRect();
  if (inside(mic.menuRect(m), cursor)) return 'menu';
  if (inside(m, cursor)) return 'mic';
  if (inside(mic.subtitleRect(m), cursor)) return 'subtitles';
  return inside(mic.winterRect(m), cursor) ? 'winter' : null;
}

/** Something to fill a long silence, never in the middle of a phrase or in his sleep. */
function chatterIfDue() {
  if (!chatter.isDue(clock()) || mic.isOn || phrases.isTalking) return;
  const trigger = controller.chatterTrigger;
  if (trigger && triggerClips[trigger]) say(randomPhrase(triggerClips[trigger]), { spontaneous: true });
}

function clipsByTrigger(clips) {
  const byKey = new Map(clips.map((c) => [c.key, c]));
  return Object.fromEntries(Object.entries(TRIGGER_PHRASES).map(([trigger, keys]) => (
    [trigger, keys.map((k) => byKey.get(k)).filter(Boolean)]
  )).filter(([, pool]) => pool.length > 0));
}

function onSystemEvent(payload) {
  controller.react(describeEvent(payload.type, payload.name));
  const trigger = classifySystemEvent(payload);
  if (!trigger) return;
  sayFor(trigger === 'fileDeleted' && deletions.hit(clock()) ? 'massDelete' : trigger);
}

const inside = (r, p) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

/** Turns the cursor and the mouse buttons into hover / click / drag / throw. */
function updateMouse() {
  const over = !winter?.bank.held && inside(controller.frame, cursor) && !controller.isHanging && !controller.isChasingFolder;
  if (!wheel.open && over !== mouse.inside) { mouse.inside = over; controller.hoverChanged(over); }

  const nextButton = wheel.open ? null : hoveredButton();
  const snow = !wheel.open && !mouse.down && winter?.bank.hit(cursor.x-winter.left,cursor.y-screen.work.minY);
  const nextSnow = winter?.bank.held ? 'grabbing' : snow ? (snow.layers?.length >= 2 ? 'pointer' : 'grab') : '';
  if (!wheel.open && (buttonHover !== nextButton || snowHover !== nextSnow))
    document.body.style.cursor = nextButton ? 'pointer' : nextSnow;
  snowHover = nextSnow;
  buttonHover = nextButton;
  const overButton = wheel.open ? wheel.update(wheelPoint()) : buttonHover !== null;
  mic.setHovered(over || overButton);
  const wantCapture = mouse.down || over || overButton || !!nextSnow;
  if (wantCapture === ignoring) { ignoring = !wantCapture; api.setIgnoreMouse(ignoring); }
}

function snowVoice(event) {
  const now=clock(),hit=event==='hit';
  if(mic.isOn || (hit?now<nextSnowHitVoiceAt:phrases.isTalking||controller.hasScriptedSpeech||now<nextSnowLineAt))return;
  const key=nextSnowLine(event,lastSnowLine[event]),clip=phrases.clip(key);
  if(!clip)return;
  lastSnowLine[event]=key;
  if(hit)nextSnowHitVoiceAt=now+1.2;
  nextSnowLineAt=now+2;
  say(clip);
}

function releaseSnow(x,y,cancel=false,time=clock(),velocity) {
  if(!winter?.bank.held)return;
  if(!cancel&&!velocity){
    snowSamples.sample({x,y},time);
    velocity=snowSamples.velocity(time);
  }
  const event=winter.bank.drop(x-winter.left,y-screen.work.minY,cancel,velocity??{x:0,y:0});
  snowSamples.reset();
  if(event==='built')snowVoice('built');
  else if(event==='thrown')sfx.play('swish',{gain:.55});
}

function updateWinter(now) {
  const { pos, pose, fog } = controller;
  const { spriteScale: scale, spritePad: pad } = Config;
  const floor = screen.work.minY;
  const contacts = [];
  if (pos.y + pad - floor < 32) {
    for (const id of Side.both) {
      const { ankle, roll } = MascotRig.solveLeg(id, pose.feet[id]);
      const sole = (RefMap.groundY - LegRows.ankle) * RefMap.scale;
      const p = bodyPoint(pose, { x: ankle.x + sole * Math.sin(roll), y: ankle.y - sole * Math.cos(roll) });
      contacts.push({ id, x: pos.x + pad + p.x * scale, y: pos.y + pad + p.y * scale - floor, radius: 11 });
    }
  }
  const guest = pose.effects.delivery;
  if (guest) contacts.push({ id: 'baba', x: pos.x + pad + guest.x * scale,
    y: pos.y + pad + guest.y * scale - floor, radius: 42 });
  if (fog) contacts.push({ id: 'fog', x: fog.x, y: fog.y + fogBounce(fog) - floor, radius: 19 });
  const bank=winter.bank;
  // Keep the preceding transformed pose while holding/flying so even a very
  // fast throw cannot tunnel through a mascot moving in the opposite direction.
  let target;
  if(bank.held || bank.flying.length){
    const shape=mascotHitShape(pos,pose,{x:winter.left,y:floor});
    if(bank.flying.length)target={previous:winter.hitShape??shape,current:shape,onHit:hit=>{
      if(controller.snowballHit({...hit,x:hit.x+winter.left,y:hit.y+floor}))snowVoice('hit');
    }};
    winter.hitShape=shape;
  }else winter.hitShape=null;
  winter.update(now, wheel.open || mouse.down ? null : { x: cursor.x, y: cursor.y - floor }, contacts,target);
  const s=!wheel.open && !mouse.down && bank.visitorTarget();
  if (s) {
    const valid=()=>winter?.bank===bank && bank.men.includes(s);
    if (controller.visitSnowman(s.x+winter.left,s.layers[0].r,valid,dir=>{
      if (!valid() || !bank.crumble(s,dir)) return false;
      snowVoice('smashed');
      return true;
    },s.layers)) bank.nextVisit=bank.time+32;
  }
}

function drawMascotLayer() {
  const { dpr, width, height } = screen;
  mainCtx.setTransform(1, 0, 0, 1, 0, 0);
  for (const r of dirty) mainCtx.clearRect(Math.floor(r.x * dpr) - 2, Math.floor(r.y * dpr) - 2, Math.ceil(r.w * dpr) + 4, Math.ceil(r.h * dpr) + 4);
  dirty = [];

  const box = Config.mascotSize;
  const boxRect = { x: controller.pos.x - DIRTY_MARGIN, y: height - controller.pos.y - box.height - DIRTY_MARGIN, w: box.width + 2 * DIRTY_MARGIN, h: box.height + 2 * DIRTY_MARGIN };
  const slots = controller.pose.effects.slots;
  if (slots) {
    const reach = Math.max(0, Math.ceil(SLOT_REACH * Config.spriteScale - boxRect.w / 2)) + 4;
    if (slots.side < 0) boxRect.x -= reach;
    boxRect.w += reach;
  }
  const ring = controller.pose.effects.float;
  if (ring?.detached) {
    const reach = Math.ceil(Math.abs(ring.x) * Config.spriteScale);
    if (ring.x < 0) boxRect.x -= reach;
    boxRect.w += reach;
  }
  dirty.push(boxRect);
  mainCtx.save();
  mainCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  winter?.drawFlakes(mainCtx, dirty);
  mainCtx.restore();
  if (controller.fog) {
    mainCtx.save();
    mainCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawCourse(mainCtx, controller.fog.course, height, dirty);
    dirty.push(drawFog(mainCtx, controller.fog, height));
    mainCtx.restore();
  }

  mainCtx.save();
  beginYUp(mainCtx, height, dpr);
  mainCtx.translate(controller.pos.x + Config.spritePad, controller.pos.y + Config.spritePad);
  mainCtx.scale(Config.spriteScale, Config.spriteScale);
  if (controller.pose.effects.delivery) {
    drawDelivery(mainCtx, controller.pose.effects.delivery, controller.pos, height, dirty);
  }
  drawMascot(mainCtx, controller.pose, phrases.face());
  mainCtx.restore();

  mainCtx.save();
  mainCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  winter?.drawAir(mainCtx,dirty);
  const visible = micStatus.isVisible ? micStatus : settings.subtitles ? bubble : null;
  const rect = visible?.draw(mainCtx, { width, height, work: screen.work });
  mainCtx.restore();
  if (rect) dirty.push({ x: rect.x - 6, y: rect.y - 6, w: rect.w + 12, h: rect.h + 12 });

  if (mic.isVisible && !wheel.open) {
    const m = micRect();
    mainCtx.save();
    mainCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dirty.push(mic.drawControls(mainCtx, m, height, dpr, settings.subtitles, buttonHover));
    mainCtx.restore();
  }

  mainCtx.save();
  mainCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const barRect = searchBar.draw(mainCtx, height, clock());
  mainCtx.restore();
  if (barRect) dirty.push(barRect);
}

function drawGlassLayer() {
  const moving = world.bottles.length || world.shards.length || world.droplets.length
    || world.spits.length || world.burns.length || world.junk.length;
  const active = !!(moving || world.splats.length);
  if (!glassPaint.needsPaint(world)) return;
  glassCtx.setTransform(1, 0, 0, 1, 0, 0);
  if (lastSplat) {
    // Includes satellite drops (2.1 radii) and the longest trail plus its bead.
    const { dpr, height } = screen;
    glassCtx.clearRect(Math.floor((lastSplat.x - 42) * dpr), Math.floor((height - lastSplat.y - 42) * dpr),
      Math.ceil(86 * dpr), Math.ceil(144 * dpr));
  } else {
    glassCtx.clearRect(0, 0, glassCanvas.width, glassCanvas.height);
  }
  lastSplat = !moving && world.splats.length === 1 ? world.splats[0].pos : null;
  if (!active) return;
  glassCtx.save();
  beginYUp(glassCtx, screen.height, screen.dpr);
  drawWorld(glassCtx, world);
  glassCtx.restore();
}

function drawSmokeLayer() {
  const active = world.smokes.length > 0;
  if (!active && !smokeWasActive) return;
  smokeWasActive = active;
  smokeCtx.setTransform(1, 0, 0, 1, 0, 0);
  smokeCtx.clearRect(0, 0, smokeCanvas.width, smokeCanvas.height);
  if (!active) return;
  smokeCtx.save();
  beginYUp(smokeCtx, screen.height, screen.dpr);
  drawSmokes(smokeCtx, world);
  smokeCtx.restore();
}

let last = clock();
function frame() {
  requestAnimationFrame(frame);
  if (!screen || !controller) return;
  const now = clock();
  const dt = Math.min(now - last, MAX_FRAME_STEP);
  last = now;
  controller.tick();
  if (phrases.current?.fog && !controller.fog) {
    phrases.stop();
    bubble.hide();
  }
  updateMouse();
  chatterIfDue();
  world.step(dt);
  if (winter) updateWinter(now);
  drawMascotLayer(); // Even breathing, sleep and snow follow the native display callbacks.
  drawGlassLayer();
  drawSmokeLayer();
}

async function start() {
  await Promise.all([
    loadSprites('../assets/sprites'), loadFog('../assets/sprites'), loadBaba('../assets/sprites'),
    document.fonts.load('600 17px Chekushka').catch(error => console.warn('Using system font', error)),
  ]);
  const clips = await phrases.load();
  triggerClips = clipsByTrigger(clips);
  wheel.menu = await api.getMenu();
  api.onMenu(menu => { wheel.menu = menu; if (wheel.open) wheel.update(wheelPoint(), true); });
  settings = await api.getSettings();
  sfx.enabled = settings.soundEffects !== false;
  const info = await api.getScreen();
  applyScreen(info);
  cursor = info.cursor;
  controller = new MascotController({
    clock,
    getScreen: () => screen,
    getCursor: () => cursor,
    allows: (name) => settings[name] === true,
    listFolders: () => api.listFolders(),
    moveFolder: (name, point) => api.moveFolder(name, point),
    throwCursor: (request) => api.throwCursor(request),
    wobbleCursor: request => { if (settings.fightCursor !== false) api.wobbleCursor(request); },
    nudgeCursor: (request) => api.nudgeCursor(request),
    deliveryVoice: key => say(phrases.clip(key), { always: true }),
    chaseVoice: (keys, fog) => say(randomPhrase(keys.map(key => phrases.clip(key)).filter(Boolean)), { fog, always: true }),
    sfx: (name, gain) => sfx.play(name, { gain }),
    overlay: {
      search: {
        open: (rect) => searchBar.open(rect, clock()),
        type: (text) => searchBar.setText(text, clock()),
        zap: () => searchBar.zap(clock()),
      },
      throwBottle: (kind, origin, velocity, angle) => { world.throwBottle(kind, origin, velocity, angle); },
      toss: (kind, origin, velocity) => { world.toss(kind, origin, velocity); },
      spit: (origin, target) => { world.launchSpit(origin, target); },
      smoke: (origin, opts) => world.puffSmoke(origin, opts),
      snowTrail: (x,dir) => winter?.bank.slideTrail(x-winter.left,dir),
      burn: (at) => { world.burn(at); },
    },
  });
  controller.onClick = onClick;
  controller.onEvent = sayFor;

  api.onCursor((p) => {                    // main already sends y up
    capturePoint(p, globalTime(p));
    if (userReturn.update(p, clock())) sayFor('userBack');
  });
  api.onScreen((next) => { applyScreen(next); controller.pos = { ...controller.pos }; });
  api.onSystemEvent(onSystemEvent);
  api.onTrigger((kind) => {
    if (kind === 'say') sayRandom(true);
    else if (kind === 'foldersReset') sayFor('foldersReset', { requested: true });
    else controller.trigger(kind);
  });
  api.onSettings((next) => {
    settings = next;
    sfx.enabled = next.soundEffects !== false;
    if (winterEnabled !== (next.winter !== false)) resetWinter();
  });
  api.onFolderDrag((point) => controller.folderDragged(point));
  let leftDown = false;
  api.onLeftButton(packet => {
    const down = packet.down ?? packet;
    if (!down && mouse.down) {
      const t = globalTime(packet);
      if (Number.isFinite(packet.x)) capturePoint(packet, t);
      mouse.release(t);
    }
    if (!down && leftDown && winter?.bank.held) {
      // Prefer the exact DOM release coordinates; global state is the fallback outside the window.
      const held=winter.bank.held, time=globalTime(packet);
      const point=Number.isFinite(packet.x)?{x:packet.x,y:packet.y}:{...cursor};
      snowSamples.sample(point,time);
      const velocity=snowSamples.velocity(time);
      setTimeout(()=>{ if(winter?.bank.held===held)releaseSnow(point.x,point.y,false,time,velocity); },32);
    }
    if (down && !leftDown && wheel.open && ignoring) wheel.close();
    leftDown = down;
  });
  api.onVoiceState(onVoiceState);
  api.onVoiceHeard(answer);
  api.onSayPhrase((key) => say(phrases.clip(key), { always: true }));   // the quit window's taunts
  api.onFolderOpened((rect) => controller.peekInto(rect));
  window.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (wheel.open) wheel.close();
    else if (!mouse.down && inside(controller.frame, cursor)) openWheel();
  });
  window.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    cursor = localPoint(e);
    if (wheel.open) { wheel.click({ x: e.clientX, y: e.clientY }); return; }
    const button = hoveredButton();
    if (button === 'menu') { openWheel(); return; }
    if (button === 'mic') { api.toggleVoice(); return; }
    if (button === 'winter') { api.toggleWinter(); return; }
    if (button === 'subtitles') { api.toggleSubtitles(); return; }
    if (winter) {
      const x=e.clientX-winter.left,y=winter.bottom-e.clientY;
      if (winter.bank.breakAt(x,y)) { snowVoice('broken'); return; }
      if (winter.bank.grab(x,y)) { snowSamples.press(cursor,nativeTime(e)); return; }
    }
    if (!inside(controller.frame, cursor)) return;
    mouse.press(cursor, nativeTime(e));
  });
  window.addEventListener('pointermove', e => {
    if ((!mouse.down && !winter?.bank.held) || e.pointerType !== 'mouse') return;
    for (const sample of e.getCoalescedEvents?.() ?? []) capturePoint(localPoint(sample), nativeTime(sample));
    capturePoint(localPoint(e), nativeTime(e));
  });
  window.addEventListener('mousemove', e => {
    if (winter?.bank.held) capturePoint(localPoint(e), nativeTime(e));
  });
  window.addEventListener('mouseup', e => {
    if (e.button!==0) return;
    releaseSnow(e.clientX,screen.height-e.clientY,false,nativeTime(e));
    if (mouse.down) {
      capturePoint(localPoint(e), nativeTime(e));
      mouse.release(nativeTime(e));
    }
  });
  window.addEventListener('blur', () => { releaseSnow(cursor.x,cursor.y,true); mouse.release(clock()); });
  requestAnimationFrame(frame);
  setTimeout(() => sayFor('appStart'), GREETING_DELAY_MS);
}

start().catch((err) => { console.error('Mellstroy failed to start', err); api.reportError(String(err?.stack ?? err)); });
