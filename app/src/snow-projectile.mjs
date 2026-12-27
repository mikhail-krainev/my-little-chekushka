// Snowball gesture and continuous collision in desktop DIP coordinates (y up).
import { clamp, Config, MascotRig, Side } from './geometry.mjs';
import { bodyPoint } from './renderer.mjs';

export const THROW_MIN=360, THROW_MAX=1650, THROW_GRAVITY=720, MAX_FLIGHTS=5;
const WINDOW=.12, RECENT=.075;

export class SnowDragSamples {
  constructor(){this.reset();}
  reset(){this.samples=[];this.last=-Infinity;}
  press(p,t){this.reset();this.sample(p,t);}
  sample(p,t){
    if(!Number.isFinite(t)||t<this.last)return false;
    this.last=t;
    const last=this.samples.at(-1);
    if(!last||p.x!==last.x||p.y!==last.y)this.samples.push({x:p.x,y:p.y,t});
    while(this.samples.length>2 && t-this.samples[1].t>WINDOW)this.samples.shift();
    if(this.samples.length>50)this.samples.shift();
    return true;
  }
  velocity(t){
    const a=this.samples.filter(p=>p.t<=t && t-p.t<=WINDOW);
    const last=a.at(-1),first=a[0];
    if(!first || t-last.t>RECENT || last.t-first.t<.009)return {x:0,y:0};
    const dx=last.x-first.x,dy=last.y-first.y,dt=last.t-first.t;
    const speed=Math.hypot(dx,dy)/dt;
    if(speed<THROW_MIN || Math.hypot(dx,dy)<13)return {x:0,y:0};
    const gain=Math.min(speed,THROW_MAX)/speed;
    return {x:dx/dt*gain,y:dy/dt*gain};
  }
}

const xy=([x,y])=>({x,y});
const bottle=[[60,182],[73,179],[74,151],[87,142],[93,123],[94,33],[91,24],
  [28,24],[27,33],[28,122],[35,142],[46,151],[47,179]].map(xy);
const hat=[[42,168],[45,183],[57,192],[72,190],[84,178],[91,171],[76,165]].map(xy);
function limb(a,b,r){
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,ux=dx/len*r,uy=dy/len*r;
  return [{x:a.x-ux-uy,y:a.y-uy+ux},{x:b.x+ux-uy,y:b.y+uy+ux},
    {x:b.x+ux+uy,y:b.y+uy-ux},{x:a.x-ux+uy,y:a.y-uy-ux}];
}
export function mascotHitShape(pos,pose,origin={x:0,y:0}){
  const shapes=[bottle,hat];
  for(const side of Side.both){
    const arm=MascotRig.solveArm(side,pose.hands[side]),grip=MascotRig.grip(side,pose.hands[side],pose.elbowBend[side]);
    shapes.push(limb(arm.shoulder,arm.elbow,4.5),limb(arm.elbow,grip,4.3));
    const leg=MascotRig.solveLeg(side,pose.feet[side]),c=Math.cos(leg.roll),s=Math.sin(leg.roll);
    shapes.push([[-11,-13],[11,-13],[11,4],[-11,4]].map(([x,y])=>({x:leg.ankle.x+x*c-y*s,y:leg.ankle.y+x*s+y*c})));
  }
  return shapes.map(poly=>poly.map(q=>{
    const p=bodyPoint(pose,q);
    return {x:pos.x+Config.spritePad+p.x*Config.spriteScale-origin.x,
      y:pos.y+Config.spritePad+p.y*Config.spriteScale-origin.y};
  }));
}
const lerp=(a,b,t)=>a+(b-a)*t;
const between=(a,b,t)=>({x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t)});
function distance(p,poly){
  let inside=false,min=Infinity;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[j],b=poly[i],dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy;
    const k=den?clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/den,0,1):0;
    min=Math.min(min,Math.hypot(p.x-a.x-k*dx,p.y-a.y-k*dy));
    if((a.y>p.y)!==(b.y>p.y) && p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }
  return inside?0:min;
}
// Conservative advancement: the point/shape distance is Lipschitz-bounded
// by projectile speed plus the largest moving vertex. We cannot skip a
// collision even for a fast small ball crossing a moving/rotated character.
export function sweepSnowball(a,b,r,oldShapes,newShapes,from=0,to=1){
  let earliest=null;
  for(let n=0;n<newShapes.length;n++){
    const curr=newShapes[n],prev=oldShapes?.[n]??curr;
    const p0=prev.map((q,i)=>between(q,curr[i],from)),p1=prev.map((q,i)=>between(q,curr[i],to));
    const all=[...p0,...p1];
    if(Math.max(a.x,b.x)+r<Math.min(...all.map(p=>p.x))||Math.min(a.x,b.x)-r>Math.max(...all.map(p=>p.x))
      ||Math.max(a.y,b.y)+r<Math.min(...all.map(p=>p.y))||Math.min(a.y,b.y)-r>Math.max(...all.map(p=>p.y)))continue;
    const rate=Math.hypot(b.x-a.x,b.y-a.y)+Math.max(...p0.map((p,i)=>Math.hypot(p.x-p1[i].x,p.y-p1[i].y)));
    let t=0;
    for(let step=0;step<100 && t<=1 && (earliest===null||t<earliest);step++){
      const gap=distance(between(a,b,t),p0.map((p,i)=>between(p,p1[i],t)))-r;
      if(gap<=.04){earliest=t;break;}
      if(rate<=1e-9)break;
      const next=t+gap/rate*.9;
      if(next>1){
        if(distance(b,p1)<=r+.04 && (earliest===null||1<earliest))earliest=1;
        break;
      }
      t=next;
    }
  }
  return earliest;
}
