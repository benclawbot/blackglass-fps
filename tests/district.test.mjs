import test from 'node:test';import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {buildWorld} from '../dist/world.js';
import {chapters} from '../dist/campaign.js';
import {createEffects} from '../dist/effects.js';
const nop=()=>{};
function fakeCanvas(){
 const c={width:128,height:128};
 const ctx=new Proxy({canvas:c,measureText:t=>({width:t.length*8}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createLinearGradient:()=>({addColorStop:nop}),createRadialGradient:()=>({addColorStop:nop})},{get:(o,k)=>k in o?o[k]:nop});
 c.getContext=()=>ctx;return c;
}
test('The real district builds finite collision and independently detachable panels',()=>{
 const prior=globalThis.document;globalThis.document={createElement:fakeCanvas};
 try{
  const scene=new T.Scene(),w=buildWorld(T,scene);scene.updateMatrixWorld(true);
  assert.ok(w.panels.length>30);assert.ok(w.solid.length>12);
  assert.ok(w.solid.every(b=>b.isBox3&&[...b.min.toArray(),...b.max.toArray()].every(Number.isFinite)));
  assert.ok(!w.solid.some(b=>b.containsPoint(w.spawn.clone().add(new T.Vector3(0,1,0)))),'spawn remains clear');
  for(const m of chapters){
    const checks=[m.start,m.exit,...m.steps.flatMap(s=>[...(s.positions||[]),...(s.patrol||[]),...(s.at?[s.at]:[])])];
    const physical=[...w.solid,...w.panels.map(p=>new T.Box3().setFromObject(p))];
    for(const [x,z] of checks)assert.ok(!physical.some(b=>b.containsPoint(new T.Vector3(x,1.48,z))),m.title+' point '+x+','+z);
  }
  const buildings=new Set(w.panels.map(p=>p.userData.building));assert.ok(buildings.size>=3);
  for(const mesh of w.panels){assert.ok(mesh.isMesh&&mesh.userData.hp>=1);assert.ok(new T.Box3().setFromObject(mesh).getSize(new T.Vector3()).length()>0);}
  const effects=createEffects(T,scene),mesh=w.panels[0];
  effects.breakPanel(mesh,new T.Vector3(0,0,1));
  effects.impact(mesh.position,new T.Vector3(0,1,0),0xcbb28e);effects.pulse(w.spawn,mesh.position);
  for(let i=0;i<50;i++) effects.update(1/60);
  effects.reset();effects.dispose();
  console.log('District geometry: '+w.solid.length+' fixed bounds, '+w.panels.length+' breakaway panels, '+buildings.size+' structures');
 } finally{globalThis.document=prior;}
});
