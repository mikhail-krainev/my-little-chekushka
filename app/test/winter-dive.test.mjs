import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MascotController } from '../src/controller.mjs';
import { Config } from '../src/geometry.mjs';
import { SNOW_LINES, SNOW_LAUNCH, SNOW_HIT, SNOW_SLIDE_END, SNOW_GETUP, SNOW_END,
  nextSnowLine, planDive, divePosition, diveBounds, snowDivePose, headContactX } from '../src/snow-dive.mjs';
import { Snowbank } from '../src/winter.mjs';
import { PHRASE_CLIPS } from '../src/phrase-clips.mjs';

const known=new Set(PHRASE_CLIPS.map(c=>c.key));
test('each winter context uses several distinct existing voice clips and avoids an immediate repeat',()=>{
  for (const [event,keys] of Object.entries(SNOW_LINES)) {
    assert.ok(new Set(keys).size>=3 && keys.every(k=>known.has(k)));
    for (const key of keys) for (const roll of [0,.5,.999]) assert.notEqual(nextSnowLine(event,key,()=>roll),key);
  }
});
const work={minX:40,minY:36,maxX:1040,maxY:736};
function venue(x,hz=144) {
  let t=0;
  const trail=[],c=new MascotController({clock:()=>t,getCursor:()=>({x:10,y:300}),
    getScreen:()=>({work}),overlay:{snowTrail:(x,dir)=>trail.push({x,dir})}});
  c.pos={x,y:work.minY-Config.spritePad};c.state.until=100;
  return {c,trail,step:n=>{for(let i=0;i<n;i++){t+=1/hz;c.tick();}}};
}
function layers(r){return [{r,y:5+r},{r:r*.65,y:5+2*r+r*.65*.68}];}
test('real distance sprint, head impact, friction slide and rise are mirrored and refresh-independent',()=>{
  for(const hz of [60,120,144,240]) for(const dir of [1,-1]) for(const r of [6,12,22,24]){
    const s=layers(r),plan=planDive(540,r,dir,work,s);
    assert.ok(plan);
    const {c,step,trail}=venue(plan.start-Config.spritePad-60*Config.spriteScale,hz),hits=[];
    assert.ok(c.visitSnowman(540,r,()=>true,d=>{
      const center=c.pos.x+Config.spritePad+60*Config.spriteScale;
      hits.push({d,center,t:c.now-c.state.start});
      return true;
    },s));
    step(Math.ceil(hz*3.35));
    assert.equal(hits.length,1);
    const [h]=hits;assert.equal(h.d,dir);
    assert.ok(Math.abs(h.center-plan.hit)<.001);
    assert.ok(h.t>=SNOW_HIT && h.t<SNOW_HIT+1/hz+.0001);
    assert.ok(trail.length>2 && trail.every(q=>q.dir===dir));
    assert.ok(plan.run>=54 && plan.dive>=30 && plan.slide>=7);
    assert.ok(Math.abs(c.pos.x+Config.spritePad+60*Config.spriteScale-divePosition(plan,SNOW_END))<.1);
  }
});
test('head silhouette contacts at cue, never clips belly/floor, and slides only forward while slowing',()=>{
  for(const dir of [1,-1]) for(const r of [6,8,16,24]){
    const s=layers(r),p=planDive(540,r,dir,work,s);
    const contact=snowDivePose(SNOW_HIT,dir,undefined,p.angle,p.run);
    assert.ok(Math.abs(p.hit-headContactX(contact,dir,540,s)-dir*2.7)<.01);
    for(let t=.01;t<SNOW_END-.13;t+=1/120){
      const z=snowDivePose(t,dir,undefined,p.angle,p.run),b=diveBounds(z);
      assert.ok(b.minY>=-.01);
      if(t>SNOW_HIT+.3 && t<SNOW_GETUP) assert.ok(Math.abs(Math.abs(z.tilt)-Math.PI/2)<.02);
      if(t>=SNOW_LAUNCH && t<SNOW_HIT-.025){
        const eligible=headContactX(z,dir,540,s);
        if(Number.isFinite(eligible)) assert.ok((divePosition(p,t)-eligible)*dir<=.1);
      }
    }
    let old=Infinity;
    const incoming=(divePosition(p,SNOW_HIT)-divePosition(p,SNOW_HIT-.001))*dir/.001;
    for(let t=SNOW_HIT;t<SNOW_SLIDE_END-.001;t+=.001){
      const v=(divePosition(p,t+.001)-divePosition(p,t))*dir/.001;
      assert.ok(v>=0 && v<=incoming+.01 && v<=old+.01);old=v;
    }
    assert.ok(Math.abs(snowDivePose(SNOW_END,dir,undefined,p.angle,p.run).tilt)<.01);
  }
});
test('near-edge stunts take available space instead of clipping or stationary running',()=>{
  for(const x of [50,64,80,100,200,900,980,1015,1030])for(const r of [6,12,22]){
    const s=layers(r);
    for(const dir of [1,-1]){
      const p=planDive(x,r,dir,work,s);if(!p)continue;
      assert.ok(p.run>=54 && p.slide>=7);
      for(let t=0;t<=SNOW_END;t+=.01){
        const b=diveBounds(snowDivePose(t,dir,undefined,p.angle,p.run));
        const at=divePosition(p,t);
        assert.ok(at+(b.minX-60)*Config.spriteScale>=work.minX-2);
        assert.ok(at+(b.maxX-60)*Config.spriteScale<=work.maxX+2);
      }
    }
  }
});
test('the impact burst is bounded, directional, varied and settles',()=>{
  for(const dir of [1,-1]){
    const b=new Snowbank(1000),m={x:500,life:90,layers:[{r:22,y:27},{r:13,y:57},{r:8,y:74}]};
    b.men.push(m);assert.ok(b.crumble(m,dir));assert.equal(b.men.length,0);
    assert.ok(b.powder.length<=48);assert.equal(b.powder.filter(p=>p.kind==='chunk').length,18);
    assert.equal(b.powder.filter(p=>p.kind==='hat').length,1);assert.equal(b.powder.filter(p=>p.kind==='scarf').length,1);
    assert.ok(b.powder.every(p=>p.vx*dir>0));assert.ok(b.powder.some(p=>p.vx*dir>200));
    b.slideTrail(500+dir*25,dir);
    for(let i=0;i<300;i++)b.step(1/120);assert.equal(b.powder.length,0);
  }
});
test('a figure destroyed during approach is not hit again and held mascot stays held',()=>{
  const {c,step}=venue(100); let valid=true,calls=0;
  c.visitSnowman(520,18,()=>valid,()=>{calls++;return true;},layers(18));
  valid=false;
  for(let i=0;i<1200 && (c.pendingScene || c.state.scene?.kind==='snowDive');i++) step(1);
  assert.ok(!c.pendingScene && c.state.scene?.kind!=='snowDive');assert.equal(calls,0);
  c.dragBegan({x:c.pos.x,y:c.pos.y});assert.equal(c.visitSnowman(500,18,()=>true,()=>true),false);
  assert.equal(c.state.type,'dragged');
});
