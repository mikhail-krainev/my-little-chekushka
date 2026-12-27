import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Snowbank } from '../src/winter.mjs';

test('ground contact compresses snow, kicks powder and leaves a recovering print', () => {
  const b = new Snowbank(400);
  b.press('boot', 200, 30, 11);
  assert.deepEqual(b.depth, b.base);
  b.press('boot', 200, 0, 11);
  assert.ok(b.powder.length > 0);
  b.press('boot', 200, 15, 11);
  const print = b.depth[50];
  assert.ok(print < b.base[50] - 1);
  for (let i = 0; i < 240; i++) b.step(1/30);
  assert.ok(b.depth[50] > print + 1);
  assert.equal(b.powder.length, 0);
});

function loose(b,start,end,step=8) {
  b.roll(start,5);
  for(let x=start+step;x<end;x+=step) b.roll(x,5);
  b.roll(end,5); b.roll(end,90);
  return b.men.at(-1);
}
function stack(b,small,base) {
  const r=small.layers[0].r, top=base.layers.at(-1);
  assert.ok(b.grab(small.x,5+r));
  b.moveHeld(base.x,top.y+top.r+.68*r);
  return b.drop(base.x,top.y+top.r+.68*r);
}
function build(b) {
  const base=loose(b,40,312), mid=loose(b,410,534), head=loose(b,665,721);
  assert.equal(stack(b,mid,base),'built');
  assert.equal(stack(b,head,base),'crowned');
  return base;
}
test('distance grows actual material; rolling alone never fabricates a finished man', () => {
  const b=new Snowbank(900);
  const base=build(b);
  assert.deepEqual(base.layers.map(l=>l.r),[22,12.75,8.5]);
  assert.equal(b.men.length,1);
  for(let i=0;i<1840;i++) b.step(.05);
  assert.equal(b.men.length,0);
});
test('wrong size, distant drop, cancelled grab and cursor warp do not create stacks', () => {
  const b=new Snowbank(900);
  b.roll(15,4); b.roll(350,4); assert.equal(b.ball,null);
  const small=loose(b,400,462), big=loose(b,80,250);
  assert.equal(stack(b,big,small),null);
  assert.equal(b.men.length,2);
  const oldX=small.x;
  assert.ok(b.grab(oldX,small.layers[0].y));
  b.moveHeld(big.x,44); b.drop(big.x,44,true);
  assert.equal(small.x,oldX);
  for(const s of b.men) assert.equal(s.layers.length,1);
});
test('frame rate does not affect the outcome of an equal cursor gesture', () => {
  for (const hz of [30,60,120,144,165,240]) {
    const b=new Snowbank(1000);
    for(let i=0;i<=hz;i++) { b.roll(80+256*i/hz,6); b.step(1/hz); }
    assert.equal(Math.round(b.ball.r*1000),21000);
  }
});
test('edge crossings and long sessions keep particles and snow depth bounded', () => {
  const b = new Snowbank(1024);
  for (let i = 0; i < 3000; i++) {
    const x = (i * 13 % 1150) - 60;
    b.roll(x, 5);
    b.press('baba', x, 2, 42);
    b.press('fog', 1024 - x, 0, 19);
    b.step(.05);
    assert.ok(b.powder.length <= 48 && b.men.length <= 5);
    assert.ok(b.depth.every(h => h >= 1 && h <= 17));
  }
});

test('a planted boot emits no repeated puffs or waves and the strip can sleep', () => {
  const b = new Snowbank(500);
  b.press('left', 130, 0, 11);
  const footprint = b.depth.slice();
  for (let i = 0; i < 450; i++) {
    b.left = b.width;
    b.right = 0;
    b.press('left', 130 + Math.sin(i), 0, 11);
    b.step(1/30);
  }
  assert.deepEqual(b.depth, footprint);
  assert.equal(b.powder.length, 0);
  assert.ok(b.left >= b.right);
});

test('actual figure silhouette responds (including brim), excluded snow and empty space never capture', () => {
  const b=new Snowbank(900), s=build(b), l=s.layers.at(-1);
  assert.equal(b.hit(s.x+.85*l.r,l.y+.87*l.r),s);
  assert.equal(b.hit(s.x+40,l.y),undefined);
  assert.equal(b.hit(s.x,2),undefined);
  assert.ok(b.breakAt(s.x,l.y));
  assert.equal(b.breakAt(s.x,l.y),false);
  assert.equal(b.men.length,0); assert.ok(b.powder.length>=16);
  for(let i=0;i<120;i++) b.step(1/60);
  assert.equal(b.powder.length,0);
});
test('fresh creations get a grace period; while arranging a third ball the visitor waits', () => {
  const b=new Snowbank(900),s=build(b);
  assert.equal(b.visitorTarget(),undefined); b.step(13); assert.equal(b.visitorTarget(),s);
  const extra=loose(b,800,840);
  b.grab(extra.x,extra.layers[0].y); assert.equal(b.visitorTarget(),undefined);
  b.drop(extra.x,extra.layers[0].y,true); assert.equal(b.visitorTarget(),s);
});
