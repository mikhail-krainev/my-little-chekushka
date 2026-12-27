import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SnowDragSamples,mascotHitShape,sweepSnowball,THROW_MIN,MAX_FLIGHTS} from '../src/snow-projectile.mjs';
import {Snowbank} from '../src/snowbank.mjs';
import {MascotController} from '../src/controller.mjs';
import {newPose} from '../src/pose.mjs';
import {Config} from '../src/geometry.mjs';

const shape=(x,y,r=10)=>[[{x:x-r,y:y-r},{x:x+r,y:y-r},{x:x+r,y:y+r},{x:x-r,y:y+r}]];
function ball(bank,x,r=16){
  const s={x,life:90,layers:[{r,y:r+5,angle:0}]};bank.insert(s);
  assert.ok(bank.grab(x,5+r));return s;
}
test('timestamped flick: stale and stationary samples cannot fabricate a throw; recent real motion does',()=>{
  const s=new SnowDragSamples();s.press({x:0,y:0},1);
  s.sample({x:20,y:0},1.02);s.sample({x:48,y:0},1.045);
  assert.equal(s.sample({x:-1000,y:0},1.01),false);
  assert.ok(s.velocity(1.05).x>1000);
  s.sample({x:48,y:0},1.23);assert.deepEqual(s.velocity(1.23),{x:0,y:0});
  s.press({x:0,y:0},2);s.sample({x:8,y:2},2.03);assert.deepEqual(s.velocity(2.03),{x:0,y:0});
  s.press({x:0,y:0},3);s.sample({x:1000,y:1000},3.03);assert.ok(Math.hypot(...Object.values(s.velocity(3.03)))<=1650+.001);
});
test('snap beats a fast release, slow/canceled release parks, and fast release flies at full height',()=>{
  const b=new Snowbank(900,700),base={x:350,life:90,layers:[{r:22,y:27,angle:0}]};
  b.insert(base);ball(b,550,12);
  assert.equal(b.drop(350,57,false,{x:1300,y:0}),'built');
  assert.equal(b.flying.length,0);assert.equal(base.layers.length,2);
  ball(b,700,10);b.moveHeld(640,520);assert.ok(b.held.y>500);
  assert.equal(b.drop(640,520,false,{x:800,y:0}),'thrown');assert.equal(b.flying.length,1);
  const src=ball(b,500,14);b.drop(550,140,true,{x:1500,y:0});assert.equal(src.x,500);
  ball(b,100,14);b.drop(150,170,false,{x:THROW_MIN-1,y:0});assert.equal(b.flying.length,1);
});
test('continuous swept hit cannot skip tiny stationary or moving targets and misses remain misses',()=>{
  const a={x:0,y:100},b={x:1000,y:100};
  assert.ok(Math.abs(sweepSnowball(a,b,5,shape(500,100,3),shape(500,100,3))-.492)<.002);
  const hit=sweepSnowball(a,b,5,shape(750,100,3),shape(250,100,3));assert.ok(hit>.48&&hit<.51);
  assert.equal(sweepSnowball(a,b,5,shape(500,130,3),shape(500,130,3)),null);
  // Rotated actual snow-dive silhouette, not the old tall clickable rectangle.
  const p=newPose();p.tilt=-Math.PI/2;p.pivot={x:60,y:80};p.shift.y=-35;
  const shapes=mascotHitShape({x:300,y:100},p);
  assert.notEqual(sweepSnowball({x:40,y:200},{x:800,y:200},10,shapes,shapes),null);
});
test('flight hits exactly once and shatters at the real impact through all common refresh rates',()=>{
  for(const hz of [30,60,120,144,240,360])for(const dir of [-1,1]){
    const bank=new Snowbank(1000,700),x=dir===1?100:900,release=dir===1?220:780;
    ball(bank,x,16);assert.equal(bank.drop(release,135,false,{x:dir*1600,y:0}),'thrown');
    const target=shape(500,120,20),hits=[];
    for(let i=0;i<hz*3;i++)bank.step(1/hz,{previous:target,current:target,onHit:h=>hits.push(h)});
    assert.equal(hits.length,1);
    assert.ok(Math.abs(hits[0].x-(500-dir*36))<3);
    assert.equal(bank.flying.length,0);assert.equal(bank.powder.length,0);
  }
});
test('misses bounce and roll intact or settle near edge without leaking balls or particles',()=>{
  const b=new Snowbank(760,300);
  for(let i=0;i<5;i++){ball(b,70+i*100,14);b.drop(70+i*100,230,false,{x:i%2?1650:-1650,y:900});}
  assert.ok(b.flying.length<=MAX_FLIGHTS);
  for(let i=0;i<1400;i++){b.step(1/120);assert.ok(b.flying.every(p=>p.x>=p.r-.001&&p.x<=b.width-p.r+.001&&p.y>=p.r+5-.001&&p.y<=b.height-p.r+.001));}
  assert.equal(b.flying.length,0);assert.equal(b.men.length,5);assert.ok(b.men.every(s=>s.layers.length===1));
});
test('impact size and direction produce clear flight and recovery without moving a grabbed mascot',()=>{
  const work={minX:0,minY:0,maxX:1400,maxY:900};
  for(const dir of [-1,1]){
    let now=0;const c=new MascotController({clock:()=>now,getScreen:()=>({work}),getCursor:()=>({x:20,y:500}),overlay:{}});
    c.pos={x:600,y:-Config.spritePad};const x=c.pos.x,y=c.pos.y;
    assert.ok(c.snowballHit({x:600-dir*80,y:90,vx:dir*1200,vy:0,r:24}));
    assert.equal(c.state.type,'air');
    for(let i=0;i<22;i++){now+=1/120;c.tick();}
    assert.ok((c.pos.x-x)*dir>100 && c.pos.y-y>40);
    for(let i=0;i<180&&c.state.type!=='idle';i++){now+=1/120;c.tick();}
    assert.equal(c.state.type,'idle');
    c.dragBegan({x:c.pos.x,y:c.pos.y});assert.equal(c.snowballHit({x:300,y:50,r:16,vx:1300,vy:0}),false);
    assert.equal(c.state.type,'dragged');
  }
});
