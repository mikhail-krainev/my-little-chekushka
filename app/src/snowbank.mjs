// Snowbank local coordinates: pixels, y upwards from the usable desktop floor.
import { clamp, rand } from './geometry.mjs';
import { THROW_MIN, THROW_MAX, THROW_GRAVITY, MAX_FLIGHTS, sweepSnowball } from './snow-projectile.mjs';

export const CELL = 4, STRIP = 188, FLOOR = 5;
const MAX_FIGURES = 5, MAX_POWDER = 48, ROLL_BAND = 16, MAX_RADIUS = 24;
const margin = s => s.layers[0].r + 9;
export const crown = s => s.layers.at(-1).y + s.layers.at(-1).r;
export const figureScale = s => Math.min(1, s.life / 3);
const ballY = r => FLOOR + r;
const radius = travel => Math.min(MAX_RADIUS, 5 + travel / 16);
const within = (a, b, r) => a * a + b * b <= r * r;
const debrisRadius = p => Math.max(7, (p.size ?? 2)*1.55+2);

export class Snowbank {
  constructor(width,height=STRIP) {
    this.width = width;
    this.height=height;
    this.flying=[];
    this.base = Float32Array.from({ length: Math.ceil(width / CELL) + 1 }, (_, i) =>
      Math.round(8 + 1.7 * Math.sin(i * .15) + 1.4 * Math.sin(i * .053) + .8 * Math.sin(i * 2.71)));
    this.depth = this.base.slice();
    this.tracks = new Map();
    this.contacts = new Map();
    this.powder = [];
    this.men = []; // parked balls and completed figures; a figure retains its actual rolled layers
    this.ball = this.held = null;
    this.time = 0;
    this.left = 0;
    this.right = width;
    this.nextVisit = 0;
  }

  mark(x, r) {
    this.left = Math.min(this.left, Math.floor(x-r));
    this.right = Math.max(this.right, Math.ceil(x+r+1));
  }

  covered(x) {
    for (const [id, at] of this.contacts)
      if (id !== 'cursor' && Math.abs(at.x - x) <= at.radius) return true;
    return false;
  }

  hit(x, y) {
    if (x < 0 || x > this.width || y <= this.depth[Math.round(x/CELL)] || y > STRIP) return;
    const b = this.ball;
    if (b && within(x-b.x, y-ballY(b.r), b.r)) return b;
    for (let i=this.men.length-1; i>=0; i--) {
      const s = this.men[i], dx = x-s.x, h = FLOOR + (y-FLOOR)/figureScale(s);
      if (s.layers.some(l => within(dx, h-l.y, l.r))) return s;
      if (s.layers.length < 2) continue;
      const top = s.layers.at(-1), u = dx/top.r, v = (h-top.y)/top.r;
      if ((Math.abs(u) <= .94 && v >= .73 && v <= .98) ||
          (Math.abs(u) <= .63 && v >= .98 && v <= 1.48) ||
          within(u-.34, v-1.51, .22) ||
          (u >= -1.16 && u <= -.36 && v >= -.12 && v <= .08)) return s;
    }
  }

  clearRoll() { this.pointer = undefined; this.park(); }

  park() {
    const b = this.ball;
    if (!b) return;
    this.mark(b.x,b.r+3);
    this.ball = null;
    if (b.travel < 16) return;
    const s = { x:b.x, layers:[{r:b.r, y:ballY(b.r), angle:b.angle}], life:90 };
    this.insert(s);
    return s;
  }

  insert(s) {
    if (this.men.length >= MAX_FIGURES) {
      const old = this.men.find(v=>v.layers.length===1) ?? this.men[0];
      this.men.splice(this.men.indexOf(old),1);
      this.mark(old.x,margin(old));
    }
    this.men.push(s);
    this.mark(s.x,margin(s));
  }

  roll(x,y) {
    if (this.held) { this.moveHeld(x,y); return; }
    if (y<0 || y>ROLL_BAND || x<0 || x>this.width) { this.clearRoll(); return; }
    const last = this.pointer;
    this.pointer = x;
    if (last === undefined || last === x) return;
    if (Math.abs(x-last)>110) { this.park(); return; } // a cursor warp is not packing
    const b = this.ball ?? { x:clamp(last,5,this.width-5), travel:0, angle:0, r:5 };
    const nextX = clamp(x, b.r, this.width-b.r);
    // On meeting a parked ball stop, do not create coincident, unpickable objects.
    if (this.men.some(s=>Math.abs(s.x-nextX) < s.layers[0].r+b.r+2)) { this.park(); return; }
    const dx = nextX-b.x;
    if (!dx) return;
    this.mark(b.x,b.r+3);
    b.travel += Math.abs(dx);
    b.r = radius(b.travel);
    b.angle += dx/b.r;
    b.x = clamp(nextX,b.r,this.width-b.r);
    b.lastMove = this.time;
    this.ball = b;
    this.mark(b.x,b.r+3);
    for (let j=0; j<Math.abs(dx); j+=CELL) this.press('cursor', b.x-dx+Math.sign(dx)*j,1,7);
  }

  grab(x,y) {
    let s = this.hit(x,y);
    if (!s) return false;
    if (s === this.ball) s = this.park();
    if (!s || s.layers.length !== 1) return false;
    this.pointer = undefined;
    const l = s.layers[0];
    this.men.splice(this.men.indexOf(s),1);
    this.held = { source:s, x:s.x, y:l.y, r:l.r, angle:l.angle, dx:s.x-x, dy:l.y-y, target:null };
    this.mark(s.x,margin(s));
    return true;
  }

  moveHeld(x,y) {
    const h=this.held;
    if (!h) return;
    const nx=clamp(x+h.dx,h.r,this.width-h.r), ny=clamp(y+h.dy,ballY(h.r),Math.max(ballY(h.r),this.height-h.r));
    if (nx===h.x && ny===h.y) return;
    const previous=h.target;
    h.x=nx; h.y=ny;
    h.target = this.men.find(s=>s.layers.length<3 && s.life>3 && h.r<s.layers.at(-1).r-.4
      && Math.abs(s.x-nx)<=Math.max(13,s.layers.at(-1).r)
      && Math.abs(ny-(crown(s)+.68*h.r))<=Math.max(18,h.r+8));
    if(previous!==h.target){
      if(previous)this.mark(previous.x,margin(previous));
      if(h.target)this.mark(h.target.x,margin(h.target));
    }
  }

  drop(x,y,cancel=false,velocity={x:0,y:0}) {
    const h=this.held;
    if (!h) return null;
    this.moveHeld(x,y);
    this.held=null;
    if(h.target)this.mark(h.target.x,margin(h.target));
    if (!cancel && h.target && this.men.includes(h.target) && y<STRIP+8) {
      const s=h.target;
      s.layers.push({ r:h.r, y:crown(s)+.68*h.r, angle:h.angle });
      s.life=90;
      s.settled=this.time;
      s.visitAt=this.time+rand(8,12);
      this.mark(s.x,margin(s));
      this.dust(s.x, s.layers.at(-1).y-h.r*.6, 5, 0, false);
      return s.layers.length===2?'built':'crowned';
    }
    // A fast release throws, unless a valid stack has already snapped.
    const speed=Math.hypot(velocity.x,velocity.y);
    if(!cancel && Number.isFinite(speed) && speed>=THROW_MIN && this.flying.length<MAX_FLIGHTS){
      const gain=Math.min(speed,THROW_MAX)/speed;
      this.flying.push({x:h.x,y:h.y,r:h.r,angle:h.angle,vx:velocity.x*gain,vy:velocity.y*gain,
        grounded:false,source:h.source,bounces:0});
      this.pointer=undefined;
      return 'thrown';
    }
    // Slow release and cancellation preserve the parked-ball gesture.
    if (!cancel && y>=0 && y<this.height+8 && !this.men.some(s=>Math.abs(s.x-h.x)<s.layers[0].r+h.r+2)) h.source.x=h.x;
    h.source.life=90;
    this.insert(h.source);
    this.pointer=undefined;
    return null;
  }

  parkFlight(b) {
    const free=x=>!this.men.some(s=>Math.abs(s.x-x)<b.r+s.layers[0].r+2);
    let x=clamp(b.x,b.r,this.width-b.r);
    if(!free(x)){
      const offsets=[-1,1,-2,2,-3,3,-4,4];
      const spot=offsets.map(d=>clamp(x+d*(b.r*2+5),b.r,this.width-b.r)).find(free);
      if(spot===undefined){this.ballBurst(b,0);return;}
      x=spot;
    }
    const src=b.source;
    src.x=x;src.layers[0].angle=b.angle;src.life=90;
    this.insert(src);
  }

  ballBurst(b,dir) {
    const count=Math.round(7+b.r*.28), dust=Math.round(7+b.r*.34);
    const emit=p=>{
      if(this.powder.length>=MAX_POWDER){
        const old=this.powder.shift();if(!old.air)this.mark(old.x,debrisRadius(old));
      }
      this.powder.push({...p,air:true});
    };
    const speed=Math.hypot(b.vx,b.vy), ux=speed?b.vx/speed:dir,uy=speed?b.vy/speed:0;
    for(let i=0;i<count+dust;i++){
      const chunk=i<count,a=rand(0,Math.PI*2),range=b.r*rand(.12,.64),v=rand(35,Math.min(175,75+speed*.08));
      emit({kind:chunk?'chunk':undefined,x:b.x+Math.cos(a)*range,y:b.y+Math.sin(a)*range,
        vx:ux*v+rand(-100,100),vy:uy*v+rand(-62,155),size:chunk?Math.max(3,b.r*rand(.21,.42)):rand(1.7,3.8),
        angle:a,spin:rand(-10,10),life:chunk?rand(.75,1.25):rand(.38,.75),color:i%3?'#f6fcff':'#b0cbe3'});
    }
  }

  stepFlights(dt,target) {
    if(!dt||!this.flying.length)return;
    for(let i=this.flying.length-1;i>=0;i--){
      const b=this.flying[i];let passed=0,done=false;
      for(let pass=0;pass<5 && passed<dt-1e-7;pass++){
        const d=dt-passed, floor=ballY(b.r), ceiling=Math.max(floor,this.height-b.r);
        const a={x:b.x,y:b.y};
        const dx=b.grounded?b.vx*(1-Math.exp(-2.8*d))/2.8:b.vx*d;
        const end={x:b.x+dx,y:b.grounded?floor:b.y+b.vy*d-.5*THROW_GRAVITY*d*d};
        let k=1,edge='';
        const border=(f,id)=>{if(Number.isFinite(f)&&f>=0&&f<=k){k=f;edge=id;}};
        if(end.x<b.r)border((b.r-a.x)/(end.x-a.x),'left');
        if(end.x>this.width-b.r)border((this.width-b.r-a.x)/(end.x-a.x),'right');
        if(!b.grounded&&end.y<floor)border((floor-a.y)/(end.y-a.y),'floor');
        if(!b.grounded&&end.y>ceiling)border((ceiling-a.y)/(end.y-a.y),'top');
        const q={x:a.x+(end.x-a.x)*k,y:a.y+(end.y-a.y)*k};
        const hit=target?sweepSnowball(a,q,b.r,target.previous,target.current,passed/dt,(passed+d*k)/dt):null;
        if(hit!==null){
          b.x=a.x+(q.x-a.x)*hit;b.y=a.y+(q.y-a.y)*hit;
          b.vy-=b.grounded?0:THROW_GRAVITY*d*k*hit;
          this.ballBurst(b,Math.sign(b.vx));
          target.onHit?.({x:b.x,y:b.y,r:b.r,vx:b.vx,vy:b.vy});
          done=true;break;
        }
        b.x=q.x;b.y=q.y;b.angle+=(b.x-a.x)/b.r;
        const elapsed=d*k;passed+=elapsed;
        if(b.grounded)b.vx*=Math.exp(-2.8*elapsed);
        else b.vy-=THROW_GRAVITY*elapsed;
        if(edge==='left'||edge==='right'){b.vx*=-.42;b.x=edge==='left'?b.r:this.width-b.r;}
        if(edge==='top'){b.vy=-Math.abs(b.vy)*.35;b.y=ceiling;}
        if(edge==='floor'){
          b.y=floor;b.vx*=.75;
          if(b.vy<-135&&b.bounces<2){b.vy*=-.32;b.bounces++;}
          else{b.vy=0;b.grounded=true;}
        }
        if(!edge)break;
      }
      if(done){this.flying.splice(i,1);continue;}
      if(b.grounded&&Math.abs(b.vx)<22){this.flying.splice(i,1);this.parkFlight(b);}
    }
  }

  visitorTarget() {
    if (this.held || this.time<this.nextVisit) return;
    return this.men.find(s=>s.layers.length>=2 && s.life>4 && this.time>=s.visitAt);
  }

  breakAt(x,y) {
    const s=this.hit(x,y);
    return !!s?.layers && s.layers.length>=2 && this.crumble(s,0);
  }

  dust(x,y,n,dir,accessories) {
    for (let i=0;i<n;i++) {
      if (this.powder.length>=MAX_POWDER) {
        const old=this.powder.shift(); this.mark(old.x,debrisRadius(old));
      }
      this.powder.push({x:x+rand(-4,4), y, vx:dir*rand(22,80)+rand(-63,63), vy:rand(28,100),
        size:i%4+2, color:accessories && i<2?'#ad3146':accessories && i===2?'#f69942':i%3?'#f6fcff':'#a8c6e1'});
    }
  }

  // At the head-first collision cue the balls splinter into chunky, tumbling ice, a fast
  // asymmetric plume of fine snow, plus the identifiable hat and scarf.
  // Clicks still use the gentler original crumble.
  burst(s,dir) {
    const emit=p=>{
      if (this.powder.length>=MAX_POWDER) {
        const old=this.powder.shift();this.mark(old.x,debrisRadius(old));
      }
      this.powder.push(p);
      this.mark(p.x,debrisRadius(p));
    };
    const top=s.layers.at(-1);
    for (const [index,l] of s.layers.entries()) {
      const y=FLOOR+(l.y-FLOOR)*figureScale(s);
      const baseSpeed=118+index*36;
      for (let i=0;i<6;i++) {
        const a=rand(0,Math.PI*2), dist=l.r*rand(.2,.62);
        emit({kind:'chunk',x:s.x+Math.cos(a)*dist,y:y+Math.sin(a)*dist,
          vx:dir*(baseSpeed+rand(18,140)),vy:rand(36,137)+index*12,
          size:Math.max(3,l.r*rand(.2,.36)),angle:a,spin:dir*rand(4,10)*(i%2?1:-1),life:1.32});
      }
      for(let i=0;i<7;i++) {
        emit({x:s.x+rand(-l.r*.52,l.r*.52),y:y+rand(-l.r*.6,l.r*.62),
          vx:dir*(baseSpeed+rand(-75,145)),vy:rand(8,123),size:rand(1.8,3.6),
          color:i%3?'#f6fcff':'#b0cae1',life:.82});
      }
    }
    const head=FLOOR+(top.y-FLOOR)*figureScale(s);
    emit({kind:'hat',x:s.x,y:head+top.r*1.13,vx:dir*rand(120,178),vy:rand(100,134),
      size:Math.max(4,top.r*.8),angle:0,spin:-dir*7,life:1.45});
    emit({kind:'scarf',x:s.x+top.r*.35,y:head-top.r*.6,vx:dir*rand(160,226),vy:rand(50,102),
      size:Math.max(3,top.r*.48),angle:0,spin:dir*10,life:1.18});
  }

  slideTrail(x,dir) {
    // Small puffs ejected back from the sliding belly; reuse the existing
    // bounded powder system instead of adding a full-screen particle surface.
    this.press('slide',x,1,15);
    if(this.powder.length<MAX_POWDER) this.powder.push({x:x-dir*8,y:8,vx:-dir*rand(35,80),vy:rand(25,52),size:rand(2,4),life:.4,color:'#f7fcff'});
    this.mark(x,20);
  }

  crumble(s,dir) {
    const i=this.men.indexOf(s);
    if (i<0 || s.layers.length<2) return false;
    this.men.splice(i,1);
    this.mark(s.x,margin(s));
    if (dir) this.burst(s,dir);
    else for (const l of s.layers) this.dust(s.x,FLOOR+(l.y-FLOOR)*figureScale(s),8,dir,l===s.layers.at(-1));
    return true;
  }

  press(id,x,y,radius) {
    if (y>4 || x < -radius || x>this.width+radius) { this.contacts.delete(id); return; }
    const last=this.contacts.get(id), boot=id==='left'||id==='right';
    if (last && Math.abs(last.x-x)<(boot?42:CELL)) return;
    const centre=Math.round(x/CELL), r=Math.ceil(radius/CELL);
    this.contacts.set(id,{x:centre*CELL,radius:r*CELL});
    let loose=0;
    for (let i=Math.max(0,centre-r); i<=Math.min(this.depth.length-1,centre+r); i++) {
      const inset=Math.abs(i-centre), packed=Math.max(2,this.base[i]-(inset===r?1:inset===r-1?3:4));
      loose+=Math.max(0,this.depth[i]-packed);
      this.depth[i]=Math.min(this.depth[i],packed);
      this.tracks.set(i,this.time+4+(i%5)*.17);
    }
    if (!loose) return;
    this.mark(x,radius+CELL*2);
    if (loose<6 || id==='cursor') return;
    for (const sign of [-1,1]) {
      if (this.powder.length>=MAX_POWDER) break;
      this.powder.push({x:x+sign*radius,y:7,vx:sign*rand(9,29),vy:rand(28,48)});
    }
  }

  step(dt,target) {
    this.time+=dt;
    this.stepFlights(dt,target);
    if (this.tracks.size && this.time >= (this.nextFill??0)) {
      this.nextFill=this.time+.25;
      for (const [i,due] of this.tracks) {
        if (due>this.time || this.covered(i*CELL)) continue;
        this.depth[i]+=Math.sign(this.base[i]-this.depth[i]);
        this.mark(i*CELL,CELL);
        if (this.depth[i]===this.base[i]) this.tracks.delete(i); else this.tracks.set(i,this.time+.75);
      }
    }
    for (let i=this.powder.length-1;i>=0;i--) {
      const p=this.powder[i],reach=debrisRadius(p); if(!p.air)this.mark(p.x,reach);
      if (p.life!==undefined) p.life-=dt;
      p.vy-=(p.kind?430:280)*dt;
      p.x+=p.vx*dt; p.y+=p.vy*dt;
      if (p.kind) {
        p.angle+=p.spin*dt;
        if (p.y < p.size*.45+4 && !p.bounced) {
          p.y=p.size*.45+4; p.vy=Math.max(0,-p.vy*.29);
          p.vx*=.34; p.spin*=.45; p.bounced=true;
        }
      }
      if(!p.air)this.mark(p.x,reach);
      if (p.y<4 || p.life<=0 || p.x < -reach || p.x > this.width+reach) this.powder.splice(i,1);
    }
    if (this.ball && this.time-this.ball.lastMove>=1.5) this.park();
    for (let i=this.men.length-1;i>=0;i--) {
      const s=this.men[i]; s.life-=dt;
      if (s.life<=3) this.mark(s.x,margin(s));
      if (s.life<=0) this.men.splice(i,1);
    }
  }
}
