// Run from app/: ./node_modules/.bin/electron scripts/snow-smoke.cjs
// Hidden production renderer, original preload and assets. No real cursor, folder or microphone access.
'use strict';
const {app,BrowserWindow,ipcMain}=require('electron');
const {mkdtempSync}=require('node:fs');
const os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
app.setPath('userData',mkdtempSync(path.join(os.tmpdir(),'chekushka-snow-smoke-')));
app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required');
app.commandLine.appendSwitch('mute-audio');
app.dock?.hide();
const screen={width:900,height:600,dpr:1,work:{x:0,y:0,width:900,height:600},cursor:{x:35,y:300}};
const settings={winter:true,subtitles:true,soundEffects:false};
ipcMain.handle('screen:get',()=>screen);ipcMain.handle('settings:get',()=>settings);ipcMain.handle('menu:get',()=>[]);
const issues=[];
ipcMain.on('app:error',(_,s)=>issues.push(s));
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const timeout=setTimeout(()=>{console.error('smoke test timed out',issues);app.exit(1);},30000);
app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,width:900,height:600,webPreferences:{
    contextIsolation:true,sandbox:true,backgroundThrottling:false,preload:path.join(root,'preload.js')}});
  const wc=win.webContents;
  wc.on('console-message',event=>{if(event.level==='error') issues.push(event.message);});
  await win.loadFile(path.join(root,'src/index.html'));
  const js=s=>wc.executeJavaScript(s);
  await js("window.__snowSmokeErrors=[];window.addEventListener('error',e=>window.__snowSmokeErrors.push(e.message));window.addEventListener('unhandledrejection',e=>window.__snowSmokeErrors.push(String(e.reason)));");
  const frames=()=>js('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  for(let j=0;j<140 && !(await js('!!document.querySelector("#snow")'));j++) await pause(50);
  assert.ok(await js('!!document.querySelector("#snow")'),issues.join('\n'));
  const cursor=async(x,y)=>{wc.send('cursor',{x,y});await frames();};
  const input=async(type,x,y)=>{await js(`window.dispatchEvent(new MouseEvent('${type}',{clientX:${x},clientY:${600-y},button:0,bubbles:true}))`);await frames();};
  const roll=async(start,end)=>{await cursor(start,6);for(let x=start+24;x<end;x+=24)await cursor(x,6);await cursor(end,6);await cursor(end,85);};
  const move=async(fx,fy,tx,ty)=>{await cursor(fx,fy);await input('mousedown',fx,fy);await cursor(tx,ty);await input('mouseup',tx,ty);};
  const alpha=(x,y)=>js(`(()=>{const c=document.querySelector('#snow');return c.getContext('2d').getImageData(${x},c.height-${y},1,1).data[3]})()`);
  await roll(40,312);
  assert.ok(await alpha(312,44));assert.equal(await alpha(312,55),0,'large ball must not auto-become a figure');
  await roll(400,524);assert.ok(await alpha(524,26));assert.equal(await alpha(524,37),0);
  await move(524,19,312,59);assert.ok(await alpha(312,62),'second tier should visibly stack');
  await roll(692,748);await move(748,13,312,78);
  assert.ok(await alpha(312,81),'third tier should visibly stack');
  await cursor(312,78);await input('mousedown',312,78);await input('mouseup',312,78);
  await pause(1100);await frames();assert.equal(await alpha(312,62),0,'clicked man should be gone after the powder settles');
  wc.send('settings',{...settings,winter:false});await frames();assert.ok(await js('!document.querySelector("#snow")'));
  wc.send('settings',settings);await frames();assert.ok(await js('!!document.querySelector("#snow")'));
  assert.deepEqual(await js('window.__snowSmokeErrors'),[]);assert.deepEqual(issues,[]);console.log('PASS: real index.html and preload: roll unequal balls, drag-stack three tiers, click to crumble, toggle off/on.');
  clearTimeout(timeout);app.exit(0);
}).catch(e=>{console.error(e,issues);app.exit(1);});
