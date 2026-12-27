import { rand } from './geometry.mjs';
import { Snowbank, CELL, STRIP, FLOOR, crown, figureScale } from './snowbank.mjs';
export { Snowbank } from './snowbank.mjs';

// Palette-cut little globes, lit from the same upper left as the drift. Cache one
// sprite per rounded radius; only their two blue ice flecks rotate while rolling.
const globes = new Map();
function globe(r) {
  r = Math.round(r);
  if (globes.has(r)) return globes.get(r);
  const c = new OffscreenCanvas(2*r+1, 2*r+1), g = c.getContext('2d');
  const colors=['#7899b8','#9ab9d4','#b9d4e9','#d6e9f6','#eaf6ff','#fbfeff'];
  for (let j=-r;j<=r;j++) for (let i=-r;i<=r;i++) {
    const d=(i*i+j*j)/(r*r);
    if(d>1) continue;
    const light=(-.41*i-.6*j)/r + .69*Math.sqrt(1-d);
    let shade=d>.94?1:Math.floor((light+.47)*4.05);
    if((i*17+j*29)%23===0 && d<.84) shade++;
    g.fillStyle=colors[Math.max(0,Math.min(5,shade))]; g.fillRect(i+r,j+r,1,1);
  }
  globes.set(r,c);
  return c;
}

function drawBall(ctx,x,y,l) {
  const r=Math.round(l.r);
  ctx.drawImage(globe(r),Math.round(x)-r,Math.round(y)-r);
  for(let i=0;i<3;i++) {
    const a=l.angle+i*2.37, px=Math.round(x+Math.sin(a)*r*.67), py=Math.round(y+Math.cos(a)*r*.51);
    ctx.fillStyle=i?'#b8d3e7':'#fff'; ctx.fillRect(px,py,i?2:3,1);
  }
}

function figure(ctx,s) {
  ctx.save();
  ctx.translate(s.x,STRIP-FLOOR);
  ctx.scale(1,figureScale(s));
  for(const l of s.layers) drawBall(ctx,0,FLOOR-l.y,l);
  if(s.layers.length>=2) {
    const l=s.layers.at(-1), r=l.r, h=FLOOR-l.y;
    ctx.translate(0,h);
    const rect=(x,y,w,b,color)=>{
      ctx.fillStyle=color;
      ctx.fillRect(Math.round(x*r),Math.round(y*r),Math.max(1,Math.round(w*r)),Math.max(1,Math.round(b*r)));
    };
    // Folded red wool cap, frosted brim and pompom. Faces remain legible on tiny heads.
    rect(-.63,-1.48,1.26,.53,'#9a2845'); rect(-.48,-1.48,.72,.48,'#d24855');
    rect(-.94,-.98,1.88,.25,'#993147'); rect(-.85,-.98,1.65,.12,'#fa9a91');
    drawBall(ctx,.34*r,-1.51*r,{r:Math.max(2,r*.22),angle:0});
    rect(-.84,.55,1.69,.25,'#a72b44'); rect(-.73,.53,1.44,.12,'#df5661');
    rect(.4,.7,.27,.73,'#b6354a'); rect(.39,1.21,.29,.13,'#f38c80');
    rect(-.47,-.35,.18,.21,'#33455b'); rect(.14,-.35,.18,.21,'#33455b');
    rect(-.55,-.09,.37,.21,'#db7135'); rect(-1.16,-.08,.75,.13,'#f7a849');
    for(const a of [-.19,.12,.38]) rect(a,.19-Math.abs(a)*.19,.13,.13,'#52677a');
    const body=s.layers.at(-2);
    for(const f of [.02,.56]) rect(-.07,(l.y-body.y+body.r*f)/r,.19,.19,'#4d627a');
  }
  ctx.restore();
}

function paintDebris(ctx,p,baseY=STRIP,offsetX=0) {
  if (!p.kind) {
    ctx.fillStyle=p.color??'#fff';
    ctx.fillRect(Math.round(p.x+offsetX),baseY-Math.round(p.y),Math.round(p.size??2),Math.round(p.size??2));
    return;
  }
  ctx.save();
  ctx.translate(Math.round(p.x+offsetX),baseY-Math.round(p.y));
  ctx.rotate(p.angle);
  ctx.globalAlpha=Math.min(1,p.life*5);
  const s=Math.round(p.size), k=Math.max(1,Math.round(s*.24));
  if(p.kind==='hat') {
    ctx.fillStyle='#8e2a43';ctx.fillRect(-s,-k,s*2,k*2);ctx.fillRect(-s*.62,-s,s*1.24,s-k);
    ctx.fillStyle='#da505a';ctx.fillRect(-s*.52,-s,s*.65,s-k);
    ctx.fillStyle='#f9a79f';ctx.fillRect(-s+1,-k,s*2-2,1);
    ctx.fillStyle='#b4d1e7';ctx.fillRect(s*.18,-s-k,k*2,k*2);
    ctx.fillStyle='#f8fdff';ctx.fillRect(s*.18,-s-k,k,k);
  }else if(p.kind==='scarf') {
    ctx.fillStyle='#9a344a';ctx.fillRect(-s,-k,s*2,k*2);ctx.fillRect(s-k,-k,k,s);
    ctx.fillStyle='#e26867';ctx.fillRect(-s,-k,s*2,1);
    ctx.fillStyle='#f2a79c';ctx.fillRect(s-k,s-k,k,1);
  }else{
    // Cut facets rather than identical circles, with a blue under-edge.
    ctx.fillStyle='#91b6d4';ctx.fillRect(-s*.55,-s*.22,s*1.1,s*.66);
    ctx.fillStyle='#c7def0';ctx.fillRect(-s*.32,-s*.52,s*.74,s*.84);
    ctx.fillStyle='#f6fcff';ctx.fillRect(-s*.44,-s*.39,s*.76,s*.53);
    ctx.fillStyle='#fff';ctx.fillRect(-s*.28,-s*.39,Math.max(1,k),1);
  }
  ctx.restore();
}

function paintBank(ctx, bank, terrain, painted) {
  const left = Math.max(0, bank.left), right = Math.min(bank.width, bank.right);
  bank.left = bank.width;
  bank.right = 0;
  if (left >= right) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, 0, right - left, STRIP);
  ctx.clip();
  ctx.clearRect(left, 0, right - left, STRIP);
  ctx.imageSmoothingEnabled=false;
  for (const m of bank.men) {
    const r=m.layers[0].r+8;
    if(m.x+r>=left && m.x-r<=right) figure(ctx,m);
  }
  const b=bank.ball;
  if(b) drawBall(ctx,b.x,STRIP-FLOOR-b.r,b);
  const h=bank.held;
  if(h) {
    if(h.target) {
      const cy=STRIP-crown(h.target)-.68*h.r;
      ctx.save(); ctx.strokeStyle='#82bace'; ctx.lineWidth=2; ctx.setLineDash([3,3]);
      ctx.beginPath(); ctx.arc(h.target.x,cy,h.r+1,0,Math.PI*2); ctx.stroke(); ctx.restore();
    }
  }
  // Stepped, grainy edge with darker compressed patches.
  for (let i = Math.floor(left / CELL); i * CELL < right; i++) {
    const x = i * CELL, h = bank.depth[i], y = STRIP - h;
    if (painted[i] === h) continue;
    painted[i] = h;
    terrain.clearRect(x, STRIP - 14, CELL, 14);
    const packed = h < bank.base[i];
    terrain.fillStyle = packed ? '#acc7de' : '#d9ebfc';
    terrain.fillRect(x, y, CELL, h);
    terrain.fillStyle = packed ? '#d4e5f4' : '#fcfeff';
    terrain.fillRect(x, y, CELL, Math.min(h, 2 + i % 2));
    terrain.fillRect(x + i % 3, y - 1, 2, 1);
    terrain.fillStyle = '#91b2d1';
    terrain.fillRect(x, STRIP - 1, CELL, 1);
    if (i % 3 && h > 5) terrain.fillRect(x + i % 4, STRIP - 3, 1, 1);
  }
  ctx.drawImage(terrain.canvas, 0, STRIP - 14);
  for (const p of bank.powder) if(!p.air)paintDebris(ctx,p);
  ctx.restore();
}

function lights(ctx, width, time) {
  ctx.clearRect(0, 0, width, 28);
  const spans = Math.max(1, Math.round(width / 230));
  const drop = x => 2 + 11 * Math.abs(Math.sin(Math.PI * spans * x / width));
  ctx.strokeStyle = '#607980ba';
  ctx.beginPath();
  ctx.moveTo(0, 2);
  const span = width / spans;
  for (let i = 0; i < spans; i++) {
    ctx.bezierCurveTo((i + .32) * span, 16.7, (i + .68) * span, 16.7, (i + 1) * span, 2);
  }
  ctx.stroke();
  for (let i = 0; i < spans * 7; i++) {
    const x = Math.round((i + .5) * width / (spans * 7)), y = Math.round(drop(x));
    ctx.fillStyle = '#273740aa';
    ctx.fillRect(x - 1, y, 3, 3);
    const hue = (i * 137 + 14 * time) % 360;
    ctx.fillStyle = 'hsl(' + hue + ' 86% 74%)';
    ctx.globalAlpha = .11;
    ctx.beginPath(); ctx.arc(x, y+5, 6, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = .68 + .18 * Math.sin(time * 1.5 + i);
    ctx.fillRect(x - 2, y + 3, 5, 4);
    ctx.fillRect(x - 1, y + 7, 3, 1);
    ctx.fillStyle = '#fff';
    ctx.fillRect(x - 1, y + 3, 2, 2);
    ctx.globalAlpha = 1;
  }
}

function strip(id, left, top, width, height) {
  let canvas = document.getElementById(id);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = id;
    document.getElementById('mascot-layer').after(canvas);
  }
  canvas.width = width;
  canvas.height = height;
  Object.assign(canvas.style, { left: left + 'px', top: top + 'px' });
  return canvas.getContext('2d');
}

export class Winter {
  constructor({ work, height }) {
    const width = work.maxX - work.minX;
    this.left = work.minX;
    this.top = height - work.maxY;
    this.bottom = height - work.minY;
    this.bank = new Snowbank(width,work.maxY-work.minY);
    // Cache the granular edge separately from moving snowballs and powder.
    this.terrain = new OffscreenCanvas(width, 14).getContext('2d');
    this.terrain.translate(0, 14 - STRIP);
    this.painted = new Uint8Array(this.bank.depth.length);
    this.ground = strip('snow', this.left, this.bottom - STRIP, width, STRIP);
    this.wire = strip('lights', this.left, this.top, width, 28);
    this.flakes = [];
    this.nextFlurry = this.nextLight = 0;
  }

  dispose() {
    this.ground.canvas.remove();
    this.wire.canvas.remove();
  }

  update(now, cursor, contacts,target) {
    const bank = this.bank;
    if (now >= this.nextLight) {
      lights(this.wire, bank.width, now);
      this.nextLight = now + .2;
    }
    const dt = Math.min(.05, now - (this.last ?? now));
    this.last = now;
    if (cursor) bank.roll(cursor.x - this.left, cursor.y);
    else if (!bank.held) bank.clearRoll();
    bank.contacts.forEach((_, id) => {
      if (!contacts.some(c => c.id === id)) bank.contacts.delete(id);
    });
    for (const { id, x, y, radius } of contacts) bank.press(id, x - this.left, y, radius);
    bank.step(dt,target);
    if (bank.left < bank.right) paintBank(this.ground, bank, this.terrain, this.painted);

    if (now >= this.nextFlurry) {
      this.until = now + rand(12, 21);
      this.nextFlurry = this.until + rand(30, 65);
    }
    const limit = Math.min(90, Math.ceil(bank.width / 26));
    if (now < this.until && this.flakes.length < limit && now >= (this.spawn ?? 0)) {
      this.spawn = now + .09;
      this.flakes.push({ x: rand(0, bank.width), y: 0, speed: rand(49, 104), phase: rand(0, 6), size: rand(1.4, 3.5) });
    }
    for (let i = this.flakes.length - 1; i >= 0; i--) {
      const f = this.flakes[i];
      f.y += dt * f.speed;
      f.x += dt * (16 * Math.sin(now * .8) + 22 * Math.sin(f.phase + f.y * .024));
      if (f.x < 0 || f.x >= bank.width) {
        this.flakes.splice(i, 1);
        continue;
      }
      const cell = Math.round(f.x / CELL);
      if (f.y >= this.bottom - this.top - bank.depth[cell]) {
        if (bank.depth[cell] < bank.base[cell] && !bank.covered(cell * CELL)) {
          bank.depth[cell]++;
          bank.mark(cell * CELL, CELL);
        }
        this.flakes.splice(i, 1);
      }
    }
  }

  // Reuse the existing retina-aware mascot layer and its small dirty rects.
  // The tall flight path needs no extra full-screen surface.
  drawAir(ctx,dirty) {
    const draw=b=>{
      const x=b.x+this.left,y=this.bottom-b.y,r=Math.ceil(b.r)+4;
      drawBall(ctx,x,y,b);
      dirty.push({x:x-r,y:y-r,w:2*r+1,h:2*r+1});
    };
    for(const b of this.bank.flying)draw(b);
    if(this.bank.held)draw(this.bank.held);
    for(const p of this.bank.powder)if(p.air){
      paintDebris(ctx,p,this.bottom,this.left);
      const x=p.x+this.left,y=this.bottom-p.y,r=Math.ceil(p.size*1.55)+4;
      dirty.push({x:x-r,y:y-r,w:2*r+1,h:2*r+1});
    }
  }
  drawFlakes(ctx, dirty) {
    ctx.fillStyle = '#faffffca';
    for (const f of this.flakes) {
      const x = Math.round(f.x + this.left), y = Math.round(f.y + this.top);
      ctx.fillRect(x, y, f.size, f.size);
      if (f.size > 3) {
        ctx.fillRect(x - 1, y + 1, 5, 1);
        ctx.fillRect(x + 1, y - 1, 1, 5);
      }
      dirty.push({ x: x - 1, y: y - 1, w: 6, h: 6 });
    }
  }
}
