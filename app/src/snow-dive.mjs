// Headfirst winter stunt: run, leap, plough through the snow, belly slide, get up.
// Geometry is logical sprite units until converted to desktop pixels by planDive.
import { Config, MascotRig, RefMap, LegRows, Side, clamp, lerp } from './geometry.mjs';
import { bump, ease, seg, swing } from './motion.mjs';
import { newPose, newFoot } from './pose.mjs';
import { bodyPoint, handPoint } from './renderer.mjs';
import { walk } from './animator.mjs';

export const SNOW_LAUNCH=1.02, SNOW_HIT=1.30, SNOW_SLIDE_END=2.13, SNOW_GETUP=2.42, SNOW_END=3.32;
const S=Config.spriteScale, CENTRE=60;
const bodyPivot={x:60,y:80};

// Outline of the opaque bottle sprite in reference-image coordinates. The
// silhouette, not the tall unrotated sprite rectangle, determines clearance.
const bodyOutline=[
  [60,182],[73,179],[74,151],[87,142],[93,123],[94,33],[91,24],
  [28,24],[27,33],[28,122],[35,142],[46,151],[47,179],
].map(([x,y])=>({x,y}));
// Santa hat (part of the visible head), bottle cap and upper face.
const capOutline=[[42,168],[45,183],[57,192],[72,190],[84,178],[91,171],
  [76,165],[73,159],[90,126],[30,126],[38,147],[46,158]].map(([x,y])=>({x,y}));
const bonnet=capOutline.slice(0,7);
const headOutline=[...capOutline,...bodyOutline.slice(0,5),...bodyOutline.slice(-3)];
const hull=[...bodyOutline,...bonnet];

function limbPoints(p) {
  const pts=[];
  for(const side of Side.both){
    const {ankle,roll}=MascotRig.solveLeg(side,p.feet[side]);
    const c=Math.cos(roll),s=Math.sin(roll);
    const sole=(RefMap.groundY-LegRows.ankle)*RefMap.scale;
    // Shoe crop is rigid; include heel, toe and sole instead of the ankle alone.
    for(const [x,y] of [[-12,-sole],[12,-sole],[-11,5],[11,5]]) pts.push({x:ankle.x+x*c-y*s,y:ankle.y+x*s+y*c});
    const a=MascotRig.solveArm(side,p.hands[side]);
    for(const q of [a.shoulder,a.elbow,MascotRig.grip(side,p.hands[side],p.elbowBend[side])])
      for(const [dx,dy] of [[-5,0],[5,0],[0,-5],[0,5]])pts.push({x:q.x+dx,y:q.y+dy});
  }
  return pts;
}
export function diveBounds(p) {
  const pts=[...hull,...limbPoints(p)].map(q=>bodyPoint(p,q));
  return {minX:Math.min(...pts.map(q=>q.x)),maxX:Math.max(...pts.map(q=>q.x)),
    minY:Math.min(...pts.map(q=>q.y)),maxY:Math.max(...pts.map(q=>q.y))};
}

function bellyPose(t,dir,face,angle){
  const p=newPose(face), lower=Side.fromSign(dir), upper=Side.other(lower);
  p.pivot=bodyPivot;
  // In flight the hands stay behind the cap, with shoes trailing; neither arm
  // can become the contacting point. Slide with hands tucked and elbows bent.
  const fly=seg(t,SNOW_LAUNCH,SNOW_HIT);
  const flat=ease(seg(t,SNOW_HIT,SNOW_HIT+.23));
  const push=ease(seg(t,SNOW_GETUP,SNOW_GETUP+.32))*(1-ease(seg(t,SNOW_GETUP+.36,SNOW_END-.12)));
  const rise=ease(seg(t,SNOW_GETUP+.17,SNOW_END-.12));
  const tilt=t<SNOW_HIT?lerp(.17,angle,ease(fly)):lerp(angle,Math.PI/2,flat);
  p.tilt=-dir*tilt*(1-rise);
  p.squash=.03*Math.sin(Math.PI*fly)+.055*bump(t,SNOW_HIT,SNOW_HIT+.20)+.13*push;
  // Point both arms back along the bottle during the dive; tuck the lower
  // hand in, then unfold it into an obvious brace as the torso comes up.
  const armBack=-.16, tuck=-.45;
  p.hands[lower]=swing(lower,lerp(lerp(armBack,tuck,flat),1.08,push));
  p.elbowBend[lower]=dir*lerp(.18,-.28,push);
  p.hands[upper]=swing(upper,lerp(.32,lerp(.06,.9,push),flat));
  p.elbowBend[upper]=-dir*.42*(1-rise);
  p.hands[lower].x=lerp(p.hands[lower].x,MascotRig.restHand[lower].x,rise);
  p.hands[lower].y=lerp(p.hands[lower].y,MascotRig.restHand[lower].y,rise);
  p.hands[upper].x=lerp(p.hands[upper].x,MascotRig.restHand[upper].x,rise);
  p.hands[upper].y=lerp(p.hands[upper].y,MascotRig.restHand[upper].y,rise);
  p.elbowBend[lower]*=(1-rise);
  for(const side of Side.both) {
    const sign=Side.sign(side), trail=t<SNOW_HIT?fly:1-rise;
    p.feet[side]=newFoot(-sign*3*trail,5*trail+9*push,-.12*trail);
  }
  // Keep the actual rotated silhouette above the desktop at every angle.
  // A short arcing lift during the dive, then the belly contacts the snow.
  const lift=t<SNOW_HIT?15*Math.sin(Math.PI*fly):0;
  const gap=3*(1-rise)*ease(seg(t,SNOW_LAUNCH,SNOW_LAUNCH+.12));
  p.shift.y=gap+lift-diveBounds(p).minY;
  if(t>=SNOW_END-.12) {
    // Blend the conservative shoe-envelope clearance to the regular idle sole.
    p.shift.y*=1-ease(seg(t,SNOW_END-.12,SNOW_END));
  }
  p.effects.airborne=t<SNOW_HIT;
  p.face.eyesClosed=t>=SNOW_HIT && t<SNOW_HIT+.13;
  return p;
}

// Integrate a brief acceleration to cruising speed. Match the visual foot
// cycle to the very same distance used by the scene's horizontal trajectory.
function runProgress(t) {
  const k=seg(t,.07,SNOW_LAUNCH), ramp=.28;
  return (k<ramp?k*k/(2*ramp):k-ramp/2)/(1-ramp/2);
}
export function snowDivePose(t,dir,face,angle=Math.PI/2,distance=170) {
  if(t<SNOW_LAUNCH){
    const running=walk(runProgress(t)*distance*.073,dir,true,face);
    // coiled stance before acceleration, and a forward-reaching last stride.
    const ready=1-ease(seg(t,.0,.20));
    running.squash+=.12*ready;running.shift.y*=1-ready;
    running.tilt*=1-.5*ready;
    const take=ease(seg(t,SNOW_LAUNCH-.13,SNOW_LAUNCH));
    if(take>0) {
      const lead=bellyPose(SNOW_LAUNCH,dir,face,angle);
      // Blend the last running stride into the launch without a pose cut.
      running.pivot={x:lerp(running.pivot.x,lead.pivot.x,take),y:lerp(running.pivot.y,lead.pivot.y,take)};
      running.tilt=lerp(running.tilt,lead.tilt,take);
      running.squash=lerp(running.squash,lead.squash,take);
      running.shift.x=lerp(running.shift.x,lead.shift.x,take);
      running.shift.y=lerp(running.shift.y,lead.shift.y,take);
      for(const s of Side.both){
        running.hands[s]={x:lerp(running.hands[s].x,lead.hands[s].x,take),y:lerp(running.hands[s].y,lead.hands[s].y,take)};
        running.elbowBend[s]=lerp(running.elbowBend[s],lead.elbowBend[s],take);
        running.feet[s]=newFoot(lerp(running.feet[s].offset.x,lead.feet[s].offset.x,take),
          lerp(running.feet[s].offset.y,lead.feet[s].offset.y,take),lerp(running.feet[s].toeUp,lead.feet[s].toeUp,take));
      }
    }
    // During the sprint and the interpolated takeoff, keep the lowest
    // articulated shoe/body edge at or above the floor as well.
    running.shift.y+=Math.max(0,-diveBounds(running).minY+.4);
    return running;
  }
  return bellyPose(t,dir,face,angle);
}

// For each layer's circle find the first horizontal position at which the
// transformed face/cap outline contacts it. Sample edges as well as corners.
function contactX(p,dir,x,layers) {
  let first=dir>0?Infinity:-Infinity;
  const test=q=>{
    const pt=bodyPoint(p,q),h=pt.y*S;
    for(const l of layers){
      const dy=h-l.y;
      if(Math.abs(dy)>l.r)continue;
      const edge=x-dir*Math.sqrt(Math.max(0,l.r*l.r-dy*dy));
      const centre=edge-(pt.x-CENTRE)*S;
      first=dir>0?Math.min(first,centre):Math.max(first,centre);
    }
  };
  for(let i=0;i<headOutline.length;i++) {
    const a=headOutline[i],b=headOutline[(i+1)%headOutline.length];
    for(let k=0;k<=5;k++)test({x:lerp(a.x,b.x,k/5),y:lerp(a.y,b.y,k/5)});
  }
  return first;
}
export function headContactX(p,dir,x,layers){return contactX(p,dir,x,layers)}

// Work in sprite-centre screen coordinates. Allow a shorter genuine sprint
// or slide near an edge; don't attempt the stunt if there is no safe runway.
export function planDive(x,r,dir,work,layers=[{r,y:5+r}]) {
  const angle=lerp(1.80,1.53,clamp((r-5)/19,0,1));
  const impactPose=bellyPose(SNOW_HIT,dir,undefined,angle);
  // A few pixels of head penetration match the actual opaque pixel edge
  // (the outline is deliberately conservative for floor/edge checks).
  const hit=contactX(impactPose,dir,x,layers)+dir*2.7;
  if(!Number.isFinite(hit))return null;
  const b=diveBounds(impactPose);
  if(hit+(b.minX-60)*S<work.minX-1 || hit+(b.maxX-60)*S>work.maxX+1)return null;
  const edge=dir>0?work.maxX:work.minX;
  let maxForward=Infinity;
  for(const t of [SNOW_HIT,SNOW_HIT+.12,SNOW_HIT+.23,1.65,SNOW_SLIDE_END,SNOW_GETUP+.32,SNOW_GETUP+.58,SNOW_END]){
    const z=diveBounds(bellyPose(t,dir,undefined,angle));
    const reach=(dir>0?z.maxX-CENTRE:CENTRE-z.minX)*S;
    maxForward=Math.min(maxForward,(edge-hit)*dir-reach-1);
  }

  const rear=dir>0?work.minX:work.maxX;
  const available=(hit-rear)*dir-60*S-2;
  const dive=clamp(available*.34,30,62),run=clamp(available-dive,0,174);
  // Cubic deceleration has initial velocity 3*distance/duration. Cap the
  // distance by incoming momentum: the crash must never accelerate him.
  const momentum=dive/(SNOW_HIT-SNOW_LAUNCH);
  const slide=clamp(maxForward,0,momentum*(SNOW_SLIDE_END-SNOW_HIT)/3);
  if(run<54 || slide<7)return null;
  const launch=hit-dir*dive,start=launch-dir*run;
  return {dir,angle,start,launch,hit,run,dive,slide,layers,x};
}

// Independent of refresh. The slide loses momentum to friction and reaches
// zero velocity, without a spring-back or an acceleration at impact.
export function divePosition(plan,t) {
  const {start,launch,hit,dir,run,dive,slide}=plan;
  if(t<SNOW_LAUNCH){
    return start+dir*run*runProgress(t);
  }
  if(t<SNOW_HIT){
    const k=seg(t,SNOW_LAUNCH,SNOW_HIT);
    // Position initially advances at launch speed and finishes at contact.
    return launch+dir*dive*k;
  }
  const k=seg(t,SNOW_HIT,SNOW_SLIDE_END);
  return hit+dir*slide*(1-(1-k)**3);
}
export const SNOW_LINES={built:['nihuya','imenno','krasavchik'],
  broken:['normalno','o_blyat','ne_byvaet'],smashed:['zhestko','pohuy','kto_luchshiy'],
  hit:['no','pizdec','eblan','o_blyat','aaa','zaebal','pochemu','normalno','blyat_nahuy','zhestko','dolboeb','molchat']};
export function nextSnowLine(event,last,random=Math.random){
  const pool=SNOW_LINES[event].filter(key=>key!==last);
  return pool[Math.floor(random()*pool.length)];
}
