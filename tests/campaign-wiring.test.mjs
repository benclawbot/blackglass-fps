import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import * as Three from '../dist/vendor/three.module.js';import * as R from '../dist/round.js';import * as C from '../dist/campaign.js';
const no=()=>{};
const main=fs.readFileSync(new URL('../dist/game.js',import.meta.url),'utf8').replace(/^import .*$/gm,'').replace('renderer.setAnimationLoop(ms=>{','globalThis.inspect={ missionTick, start, stop, drones,stageItems, coords,fire,get state(){return state},get step(){return step},get mission(){return mission},get held(){return held}};renderer.setAnimationLoop(ms=>{');
function fake(){
 const els=new Map();const node=()=>({listeners:new Map(),style:{},classList:{add:no,remove:no},addEventListener(k,fn){const a=this.listeners.get(k)||[];a.push(fn);this.listeners.set(k,a);},emit(k,e){for(const fn of this.listeners.get(k)||[])fn(e);},replaceChildren:no,getBoundingClientRect:()=>({width:640,height:480}),getContext:()=>({}),value:''});
 const names=[...fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8').matchAll(/id="([^"]+)"/g)].map(x=>x[1]);names.forEach(x=>els.set(x,node()));
 els.get('mode').value='mission';els.get('difficulty').value='field';
 const doc={getElementById:id=>els.get(id),addEventListener:no,createElement:node};
 let tick;let value=JSON.stringify({unlocked:5,bests:{}});const storage={getItem:()=>value,setItem:(k,v)=>value=v};
 const runtime={T:{...Three,WebGLRenderer:class{shadowMap={};setSize(){}setAnimationLoop(fn){tick=fn;}render(){}}},
  Rules:R,...C,buildWorld:()=>({solid:[],panels:[],spawn:new Three.Vector3(0,0,23)}),
  createEffects:()=>({pulse:no,impact:no,cue:no,reset:no,update:no,setMuted:no}),
  createMovement:(_T,{spawn})=>({feet:new Three.Vector3(),reset(){this.feet.copy(spawn());},start:no,stop:no,update:no,setMotion:no}),
  HDRLoader:class{load(){}},document:doc,window:{localStorage:storage,addEventListener:no},performance,matchMedia:()=>({matches:false}),setTimeout:no,console};
 vm.runInNewContext(main,runtime,{filename:'game.js'});return {els,h:runtime.inspect,storage,tick:ms=>tick(ms)};
}
test('Actual controller walks the finale through relay, hold, Warden and extraction',()=>{
 const {els,h,storage}=fake();
 assert.equal(els.get('play').disabled,false);
 els.get('chapter').value='5';h.start();
 assert.equal(h.step.type,'relay');assert.equal(h.stageItems.length,1);
 h.stageItems[0].visible=false;h.missionTick(.02,h.coords());
 assert.equal(h.step.type,'hold');h.missionTick(2,{x:10,z:10});assert.equal(h.held,0);
 const point={x:h.step.at[0],z:h.step.at[1]};h.missionTick(h.step.seconds,point);
 assert.equal(h.step.type,'clear');assert.ok(h.drones.some(d=>d.group.visible&&d.chief&&d.hp>3));
 for(const d of h.drones)d.group.visible=false;
 h.missionTick(.02,point);assert.equal(h.step,null);assert.equal(h.state.result,'');
 h.missionTick(.02,{x:h.mission.exit[0],z:h.mission.exit[1]});assert.equal(h.state.result,'won');
 h.stop('won');assert.ok(C.loadProgress(storage).bests['5:field']);
});
test('Campaign recovery transitions only after contact; sandbox remains free play',()=>{
 const {els,h}=fake();els.get('chapter').value='1';h.start();
 assert.equal(h.step.type,'recover');h.missionTick(.03,{x:17,z:17});assert.ok(h.stageItems.every(a=>a.visible));
 for(const item of [...h.stageItems])h.missionTick(.02,item.position);
 assert.equal(h.step,null);h.stop();els.get('mode').value='sandbox';els.get('mode').onchange();h.start();
 assert.equal(h.state.mode,'sandbox');assert.ok(h.drones.every(d=>!d.group.visible));
});

test('Mobile Pulse owns a single pointer and stops firing on cancellation',()=>{
 const {els,h,tick}=fake(),b=els.get('fire');
 h.start();
 b.emit('pointerdown',{button:0,pointerId:1,preventDefault:no});
 assert.equal(h.state.charge,11);
 b.emit('pointerdown',{button:0,pointerId:2,preventDefault:no});
 assert.equal(h.state.charge,11);
 const start=performance.now();
 for(let i=1;i<=14;i++)tick(start+i*24);
 assert.ok(h.state.charge<11);
 b.emit('pointercancel',{pointerId:1}); const left=h.state.charge;
 for(let i=15;i<=30;i++)tick(start+i*24);
 assert.equal(h.state.charge,left);
});
