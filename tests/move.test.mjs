import test from 'node:test';
import assert from 'node:assert/strict';
import {createMovement} from '../dist/move.js';

// Minimal DOM doubles keep controls testable offline, before asset setup.
class Surface extends EventTarget {
  style={}; clientWidth=390; clientHeight=810;
  append(){} setAttribute(){} remove(){}
  getBoundingClientRect(){return {left:0,top:0,width:390,height:810};}
  send(type,data){this.dispatchEvent(Object.assign(new Event(type),data));}
}
class Vector3 { set(x,y,z){Object.assign(this,{x,y,z});} }
function rig() {
  const win=new Surface(), canvas=new Surface(), doc=new Surface(), boxes=[];
  doc.defaultView=win; doc.createElement=()=>new Surface();
  canvas.ownerDocument=doc; canvas.parentElement=new Surface();
  const camera={position:new Vector3(),rotation:new Vector3()}, events=[];
  const m=createMovement({Vector3},{camera,canvas,spawn:[0,0,2],solids:()=>boxes,
    fire:()=>events.push('pulse'),reload:()=>events.push('recharge')});
  const step=()=>{for(let i=0;i<20;i++)m.update(.05);};
  const pointer=(type,pointerId,clientX,clientY,pointerType='touch')=>
    (type==='pointerdown'?canvas:win).send(type,{pointerId,clientX,clientY,pointerType,button:0});
  m.start();
  return {m,boxes,win,canvas,camera,events,step,pointer};
}

test('Cannot tunnel through thin panels but can walk through a fresh gap',()=>{
  const {m,boxes,win,step}=rig();
  boxes.push({min:{x:-2,y:0,z:-.01},max:{x:2,y:2,z:0}});
  win.send('keydown',{code:'KeyW'}); win.send('keydown',{code:'ShiftLeft'});
  step(); assert.ok(Math.abs(m.feet.z-.32)<.001);
  boxes.length=0; step(); assert.ok(m.feet.z<-5);
  for(let i=0;i<8;i++)step();
  assert.equal(m.feet.z,-34);m.dispose();
});

test('Move and look remain independent during a two-finger drag and cancel',()=>{
  const {m,camera,step,pointer}=rig();
  m.setMotion(false);
  pointer('pointerdown',1,80,670);pointer('pointermove',1,80,580);
  pointer('pointerdown',2,275,580);pointer('pointermove',2,380,490);
  pointer('pointerup',2,380,490);step();
  assert.ok(m.feet.x>1 && m.feet.z<0 && camera.rotation.x>0);
  assert.equal(camera.rotation.z,0);
  pointer('pointercancel',1,80,580);step();const z=m.feet.z;
  step();assert.ok(Math.abs(m.feet.z-z)<.0001);m.dispose();
});

test('When pointer lock is denied, dragging aims and clicking pulses exactly once',()=>{
  const {m,camera,canvas,events,win,pointer}=rig();
  canvas.requestPointerLock=()=>{throw new Error('blocked');};
  pointer('pointerdown',1,210,420,'mouse');pointer('pointermove',1,240,420,'mouse');
  pointer('pointerup',1,240,420,'mouse');assert.ok(camera.rotation.y<0);
  pointer('pointerdown',1,210,420,'mouse');pointer('pointerup',1,210,420,'mouse');
  win.send('keydown',{code:'KeyR'});m.stop();win.send('keydown',{code:'Space'});
  assert.deepEqual(events,['pulse','recharge']);m.dispose();
});
