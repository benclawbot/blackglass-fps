import * as T from './vendor/three.module.js';
import {HDRLoader} from './vendor/HDRLoader.js';
import {buildWorld} from './world.js';
import {createMovement} from './move.js';
import {createEffects} from './effects.js';
import * as Rules from './round.js';
import {chapters,difficulties,loadProgress,grade,completeChapter,stepGoal} from './campaign.js';

const by=x=>document.getElementById(x),canvas=by('view'),title=by('title'),copy=by('copy'),overlay=by('overlay'),hud=by('hud'),root=by('game');
let store=null;try{store=window.localStorage;}catch{}
const progress=loadProgress(store);
const coarse=matchMedia('(pointer:coarse)').matches;
if(coarse)by('help').textContent='Drag left to move · Drag right to look · Use Pulse and Recharge';
if(matchMedia('(prefers-reduced-motion: reduce)').matches)by('motion').checked=false;
function showFallback(e){
  document.body.classList.add('fallback');
  const play=by('play');
  play.textContent='Retry';play.disabled=false;play.onclick=()=>location.reload();
  by('help').textContent=e?.message||'Try a WebGL 2 browser.';
}

// Keep the renderer's clock attached, but leave a clean menu frame alone.
function createDisplayBudget(initialScale){
  let dirty=true, scale=initialScale, elapsed=0, frames=0, smoothWindows=0;
  return {
    get scale(){return scale;},
    invalidate(){dirty=true;},
    pause(){dirty=true;elapsed=frames=smoothWindows=0;},
    needsFrame(active,hidden){return !hidden&&(active||dirty);},
    painted(){dirty=false;},
    sample(ms){
      if(ms>=250){elapsed=frames=smoothWindows=0;return false;}
      elapsed+=ms;frames++;
      if(elapsed<=1600)return false;
      const average=elapsed/frames, previous=scale;
      elapsed=frames=0;
      if(average>38){
        scale=Math.max(.58,scale*.87);
        smoothWindows=0;
      }else if(average<28&&scale<initialScale){
        // Wait for three stable windows before each upward step.
        if(++smoothWindows===3){
          scale=Math.min(initialScale,scale/.87);
          if(initialScale-scale<1e-6)scale=initialScale;
          smoothWindows=0;
        }
      }else smoothWindows=0;
      return scale!==previous;
    }
  };
}

function boot(){
const budget=createDisplayBudget(coarse?.92:1.12);
const context=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'default'});
if(!context)return showFallback(new Error('The cover is shown because this browser could not start WebGL 2.'));
const renderer=new T.WebGLRenderer({canvas,context,alpha:false});
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.16;
renderer.outputColorSpace=T.SRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
const sc=new T.Scene();sc.fog=new T.FogExp2(0x8d7971,.017);sc.background=new T.Color(0xa5948c);
const sky=new T.Mesh(new T.SphereGeometry(100,24,12),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
fragmentShader:`varying vec3 v;void main(){vec3 d=normalize(v);
float u=smoothstep(-.09,.72,d.y);vec3 c=mix(vec3(.83,.54,.39),vec3(.24,.33,.43),u);
float s=max(0.,dot(d,normalize(vec3(-.77,.31,-.65))));c+=vec3(.88,.55,.29)*pow(s,18.)*1.15+vec3(.99,.80,.57)*pow(s,1300.)*3.;
float f=sin(19.*d.z+3.*sin(11.*d.x))+sin(11.*d.y+6.*d.x); c=mix(c,vec3(.57,.46,.42),smoothstep(.85,1.9,f)*.20*smoothstep(.05,.32,d.y));
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));
sc.add(sky);
new HDRLoader().load('./env/industrial-sunset.hdr',map=>{
  map.mapping=T.EquirectangularReflectionMapping;
  sc.environment=map;sc.environmentIntensity=.45;
  sc.background=map;sc.backgroundRotation.y=1.3;
  sky.visible=false;budget.invalidate();
},undefined,()=>{});
const hemi=new T.HemisphereLight(0xc6d9f3,0x5c4b40,1.52);sc.add(hemi);
const sun=new T.DirectionalLight(0xffc697,3.45);sun.position.set(-32,20,-27);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-37,right:37,top:35,bottom:-35,near:1,far:130});sun.shadow.camera.updateProjectionMatrix();
sun.shadow.mapSize.set(coarse?1024:2048,coarse?1024:2048);sun.shadow.normalBias=.04;sun.shadow.bias=-.00016;sc.add(sun);
const camera=new T.PerspectiveCamera(67,1,.08,160);sc.add(camera);
const kit=new T.Group();camera.add(kit);kit.position.set(.24,-.24,-.56);
const colors=[new T.MeshStandardMaterial({color:0x343739,metalness:.65,roughness:.48}),new T.MeshStandardMaterial({color:0x1a1a18,roughness:.9}),new T.MeshStandardMaterial({color:0x615245,roughness:.89}),new T.MeshStandardMaterial({color:0xeac499,emissive:0x9a5a36,emissiveIntensity:.4})];
function shell(w,h,d,x,y,z,i){const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),colors[i]);mesh.position.set(x,y,z);kit.add(mesh);return mesh;}
shell(.15,.105,.33,0,0,.005,0);shell(.14,.058,.135,0,-.005,-.214,0);
shell(.106,.023,.21,0,.061,.026,1);shell(.076,.025,.059,0,.078,-.024,1);
shell(.069,.005,.038,0,.091,-.022,3);shell(.04,.031,.11,0,-.005,-.273,1);
for(let i=0;i<5;i++)shell(.008,.02,.011,.077,-.008,-.07+i*.032,1);
shell(.115,.095,.2,.016,-.092,.132,1).rotation.x=-.2;
shell(.184,.15,.30,.063,-.166,.233,2).rotation.x=-.22;kit.visible=false;
const world=buildWorld(T,sc),fx=createEffects(T,sc);
let state=Rules.newRound(),run=false,started=false,wait=0,cool=0,flash=0,timer=0,last=performance.now(),panelsBroken=0,statusTimer=0;
const cast=new T.Raycaster(),lead=new T.Vector2(),hitPoint=new T.Vector3(),up=new T.Vector3(0,1,0);
const solid=world.solid||[],layers=world.panels||[],panelBox=new Map(),buildings=new Map(),pending=[];
for(const mesh of layers){
  mesh.userData.startHp=Math.max(1,Number(mesh.userData.hp)||2);mesh.userData.hp=mesh.userData.startHp;
  const id=mesh.userData.building; if(id!=null){const g=buildings.get(id)||{members:[],broken:0,triggered:false};g.members.push(mesh);buildings.set(id,g);}
  mesh.updateMatrixWorld(true);panelBox.set(mesh,new T.Box3().setFromObject(mesh));
}
const collidable=[...panelBox.values()];let activeBoxes=solid.concat(collidable);
const regather=()=>{activeBoxes=solid.concat(layers.filter(x=>!x.userData.open).map(x=>panelBox.get(x)));renderer.shadowMap.needsUpdate=true;};
let stage=0,held=0,chapter=0,diff='field',shotCount=0,hitCount=0,mission=null,step=null;
const stageItems=[],baseSpawn=world.spawn.clone();
let restartRequested=false,heldFire=null;
const pads=new T.Group();const exit=new T.Mesh(new T.RingGeometry(2.2,2.38,48),new T.MeshBasicMaterial({color:0xf3bd7e,side:T.DoubleSide,transparent:true,opacity:.85}));
exit.rotation.x=-Math.PI/2;exit.position.y=.04;pads.add(exit);pads.position.set(0,.02,28);sc.add(pads);pads.visible=false;
function drone(i,x,z){
  const g=new T.Group();const body=new T.Mesh(new T.IcosahedronGeometry(.39,1),new T.MeshStandardMaterial({color:0x484d54,metalness:.72,roughness:.36,flatShading:true}));g.add(body);body.castShadow=true;
  const band=new T.Mesh(new T.TorusGeometry(.49,.025,8,28),new T.MeshStandardMaterial({color:0x6e5552,metalness:.66,roughness:.42}));band.rotation.x=Math.PI/2;g.add(band);
  const lamp=new T.Mesh(new T.SphereGeometry(.117,12,8),new T.MeshStandardMaterial({color:0xe88d6f,emissive:0xff542f,emissiveIntensity:2}));lamp.position.z=.363;g.add(lamp);
  g.position.set(x,1.4,z);sc.add(g);const d={group:g,body,band,lamp,x,z,i,hp:3,phase:i*1.7,shot:2+i*.46};for(const ob of [body,band,lamp])ob.userData.drone=d;return d;
}
const drones=Array.from({length:8},(_,i)=>drone(i,0,0));
const blocks=()=>activeBoxes;
const move=createMovement(T,{camera,canvas,solids:blocks,spawn:()=>baseSpawn,fire,reload});
move.setMotion?.(by('motion').checked);
const coords=()=>move.feet||camera.position;
const lastFeet=new T.Vector3();let footDistance=0;
function notice(s){by('notice').textContent=s;statusTimer=2.8;}
function picker(){
  const select=by('chapter'),curr=select.value;
  select.replaceChildren(...chapters.map((m,i)=>{
    const o=document.createElement('option');o.value=String(i);o.disabled=i>progress.unlocked;
    const best=progress.bests[i+':'+by('difficulty').value];o.textContent=m.title+(best?' · '+best.rank: i>progress.unlocked?' · Locked':'');return o;
  }));
  select.value=curr!==''&&Number(curr)<=progress.unlocked?curr:String(progress.unlocked);
}
function briefing(){
  const sandbox=by('mode').value==='sandbox',id=Number(by('chapter').value)||0;
  by('chapter-label').hidden=by('difficulty-label').hidden=sandbox;
  if(!run&&!state.result){title.textContent='BLACKGLASS';copy.textContent=sandbox?'Explore five halls and open paths through the walls. No patrols or timer.':chapters[id].note;}
}
function targetMesh(pos,type){
  const color=type==='recover'?0x8cbcc9:0xffb872;
  const geometry=type==='recover'?new T.BoxGeometry(.33,.31,.27):new T.OctahedronGeometry(.30,0);
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.7,metalness:.55,roughness:.28}));
  mesh.position.set(pos[0],type==='recover'?.42:1.23,pos[1]);mesh.userData.objective=type;sc.add(mesh);stageItems.push(mesh);
}
function marker(p){return {x:p[0],z:p[1]};}
function positions(){
  const p=coords();
  if(!step)return [marker(mission?.exit||[0,28])];
  if(step.type==='hold')return [marker(step.at)];
  if(step.type==='clear')return drones.filter(d=>d.group.visible).map(d=>d.group.position);
  return stageItems.filter(m=>m.visible).map(m=>m.position);
}
function stats(){
  by('health').value=state.health;by('ammo').textContent=wait?'CHARGING':String(state.charge).padStart(2,'0')+' / 12';
  by('breaks').textContent=String(state.breaks).padStart(3,'0');
  by('objective').textContent=state.mode==='sandbox'?'FREE BREAK · No active targets':stepGoal(step,step?.type==='clear'?drones.filter(d=>d.group.visible).length:stageItems.filter(m=>m.visible).length,held);
  const p=coords(), current=state.mode==='sandbox'?[]:positions(), nearest=current.reduce((a,b)=>!a||Math.hypot(b.x-p.x,b.z-p.z)<Math.hypot(a.x-p.x,a.z-p.z)?b:a,null);
  const heading=nearest?Math.atan2(nearest.x-p.x,-(nearest.z-p.z)):0;
  const compass=['N','NE','E','SE','S','SW','W','NW'][Math.round((heading+2*Math.PI)/(Math.PI/4))%8];
  by('navigation').textContent=nearest?compass+' · '+Math.round(Math.hypot(p.x-nearest.x,p.z-nearest.z))+' m to '+(!step?'extraction':step.type==='hold'?'uplink':step.type==='clear'?'nearest hostile':'nearest objective'):'';
  const s=Math.floor(state.elapsed);by('clock').textContent=String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
}
function prepareStage(i){
  for(const m of stageItems.splice(0)){sc.remove(m);m.geometry.dispose();m.material.dispose();}
  stage=i;held=0;step=mission?.steps?.[i]||null;
  for(const d of drones)d.group.visible=false;
  if(!step){
    state.remaining=0;
    if(mission){pads.position.set(mission.exit[0],.02,mission.exit[1]);exit.material.color.setHex(0xf3bd7e);pads.visible=true;notice('EXTRACTION OPEN');}
    stats();return;
  }
  state.remaining=1;
  if(step.type==='hold'){pads.position.set(step.at[0],.02,step.at[1]);exit.material.color.setHex(0x8db8d4);pads.visible=true;}
  else pads.visible=false;
  if(step.type==='recover'||step.type==='relay')for(const p of step.positions)targetMesh(p,step.type);
  const spawns=step.type==='clear'||step.type==='hold'?step.positions:step.patrol||[];
  for(let n=0;n<spawns.length;n++){
    const d=drones[n];[d.x,d.z]=spawns[n];d.group.position.set(d.x,1.48,d.z);
    d.chief=!!step.boss&&n===0;d.shield=d.chief;d.lamp.material.emissive.setHex(d.chief?0x588dcd:0xff542f);d.hp=difficulties[diff].health+(d.chief?6:0);d.shot=1.65+n*.35;
    d.group.scale.setScalar(d.chief?1.65:1);d.group.visible=true;
  }
  if(i>0)notice('OBJECTIVE UPDATED');
  stats();
}
function missionTick(dt,p){
  if(!mission)return;
  if(!step){
    if(Math.hypot(p.x-mission.exit[0],p.z-mission.exit[1])<2.14)Rules.extract(state);
  } else if(step.type==='clear'){
    if(!drones.some(d=>d.group.visible))prepareStage(stage+1);
  } else if(step.type==='hold'){
    if(Math.hypot(p.x-step.at[0],p.z-step.at[1])<2.14){
      held+=dt;if(held>=step.seconds)prepareStage(stage+1);
    }
  } else {
    for(const item of stageItems){
      if(!item.visible)continue;
      item.rotation.y+=dt*.65;item.position.y=(step.type==='recover'?.42:1.23)+.07*Math.sin(timer*2+item.position.z);
      if(step.type==='recover'&&Math.hypot(p.x-item.position.x,p.z-item.position.z)<1.08){
        item.visible=false;fx.cue('pickup');notice('RECORDER SECURED');
      }
    }
    if(stageItems.every(item=>!item.visible))prepareStage(stage+1);
  }
}
function detach(mesh,normal,chain=false){
  if(mesh.userData.open)return;
  mesh.userData.open=true;fx.breakPanel(mesh,normal);mesh.visible=false;state.breaks++;panelsBroken++;
  const group=buildings.get(mesh.userData.building);if(group){
    group.broken++;
    if(!chain&&!group.triggered&&group.members.length>=4&&group.broken>=Math.ceil(group.members.length*.44)){
      group.triggered=true;const next=group.members.filter(m=>!m.userData.open);
      next.forEach((piece,i)=>pending.push({piece,at:timer+.09*i+.18}));notice('SECTION CASCADE');
    }
  }
  regather();
}
function fire(){
  if(!run||cool>0||wait>0)return;
  if(!Rules.pulse(state)){reload();return;}
  shotCount++;cool=.17;camera.updateMatrixWorld();cast.setFromCamera(lead,camera);cast.far=80;
  const targets=layers.filter(x=>!x.userData.open).concat(stageItems.filter(x=>x.visible&&x.userData.objective==='relay'));
  const p=coords();
  for(const d of drones)if(d.group.visible)targets.push(d.body,d.band,d.lamp);
  const match=cast.intersectObjects(targets,false)[0];
  let dist=match?.distance??65,solidHit=false;
  if(cast.ray.direction.y<-.001){const floor=-cast.ray.origin.y/cast.ray.direction.y;if(floor>.06&&floor<dist){dist=floor;solidHit=true;}}
  // Fixed map objects block the pulse as well as movement.
  for(const box of solid){const at=cast.ray.intersectBox(box,hitPoint);if(at){const ds=at.distanceTo(camera.position);if(ds>.06&&ds<dist){dist=ds;solidHit=true;}}}
  const end=cast.ray.at(dist,new T.Vector3());
  const origin=new T.Vector3(.17,-.20,-.47).applyMatrix4(camera.matrixWorld);
  fx.pulse(origin,end);if(match&&match.distance<=dist+.001){
    const normal=match.face?match.face.normal.clone().transformDirection(match.object.matrixWorld):up;
    const d=match.object.userData.drone;
    if(d){
      if(d.chief&&d.shield){fx.impact(match.point,normal,0x9cbcdf);notice('WARDEN SHIELDED · Wait for the amber core');}
      else{hitCount++;fx.impact(match.point,normal,0xff9677);fx.cue('hit');if(--d.hp===0)d.group.visible=false;}
    }
    else if(match.object.userData.objective==='relay'){hitCount++;match.object.visible=false;fx.impact(match.point,normal,0xf5c184);fx.cue('pickup');notice('RELAY OFFLINE');}
    else{const m=match.object;fx.impact(match.point,normal,0xe8c5a3);if(Rules.fracture(m.userData))detach(m,normal);}
  }else if(solidHit)fx.impact(end,up,0xe8c5a3);
  stats();
}
function reload(){if(!run||wait||state.charge===12)return;wait=.74;fx.cue('reload');stats();}
function newRun(){
  state=Rules.newRound(by('mode').value);pending.length=0;timer=0;wait=cool=flash=0;panelsBroken=0;
  chapter=Math.max(0,Math.min(progress.unlocked,Number(by('chapter').value)||0));diff=by('difficulty').value;
  if(!Object.hasOwn(difficulties,diff))diff='field';
  mission=state.mode==='sandbox'?null:chapters[chapter];shotCount=hitCount=0;
  const light=[
    [0xffc697,3.45,1.52,.86,0x8d7971],
    [0xffddbe,2.45,1.7,.78,0x877f7a],
    [0xffac72,4.1,1.28,.87,0x927369],
    [0xa9bfe4,2.3,1.44,.56,0x637281],
    [0xffb586,3.7,1.40,.80,0x967a71],
    [0x9ab9ef,2.12,1.6,.52,0x626e87]
  ][mission?chapter:0];
  sun.color.setHex(light[0]);sun.intensity=light[1];hemi.intensity=light[2];sc.backgroundIntensity=light[3];sc.fog.color.setHex(light[4]);
  const origin=mission?.start||[0,23];baseSpawn.set(origin[0],0,origin[1]);baseSpawn.yaw=origin[1]<0?Math.PI:0;
  for(const mesh of layers){mesh.userData.hp=mesh.userData.startHp;mesh.userData.open=false;mesh.visible=true;}
  for(const g of buildings.values()){g.broken=0;g.triggered=false;}
  pads.visible=false;fx.reset();move.reset();lastFeet.copy(coords());footDistance=0;regather();notice('');prepareStage(0);
}
function stop(result=''){
  if(!run)return;run=false;budget.pause();heldFire=null;move.stop();root.classList.remove('playing');overlay.hidden=false;
  title.textContent=result==='won'?'RANGE CLEAR':result==='lost'?'SIGNAL LOST':'PAUSED';
  if(result==='won'){
    const mark=grade({seconds:state.elapsed,health:state.health,shots:shotCount,hits:hitCount,breaks:state.breaks},chapter,diff);
    const saved=completeChapter(progress,chapter,diff,mark,store);picker();
    copy.textContent=(chapter===chapters.length-1?'Campaign complete. ':'')+'Rank '+mark.rank+' · '+mark.score+' points · '+mark.seconds+' s · '+mark.accuracy+'% accuracy on objectives and drones.'+(saved?'':' Progress is available for this session only.');
  }else copy.textContent=result==='lost'?'The signal went dark. Restart the chapter or lower the difficulty.':'The district stays as you left it.';
  by('play').textContent=result?'Play selected chapter':'Resume';
  by('next').hidden=!(result==='won'&&chapter+1<chapters.length);
  by('restart').hidden=!!result;
  by('mode').disabled=by('chapter').disabled=by('difficulty').disabled=!result;
  if(result){fx.cue(result==='won'?'win':'lose');setTimeout(()=>{if(!run)fx.setMuted?.(true);},750);}
  else fx.setMuted?.(true);
}
function start(){
  if(!started||state.result||restartRequested){newRun();started=true;restartRequested=false;}
  by('mode').disabled=by('chapter').disabled=by('difficulty').disabled=false;
  by('next').hidden=by('restart').hidden=true;
  fx.setMuted?.(!by('sound').checked);
  if(by('sound').checked)fx.unlock();
  overlay.hidden=true;hud.hidden=false;root.classList.add('playing');run=true;last=performance.now();move.start();
}
const canSee=new T.Ray();const tgt=new T.Vector3();
function enemies(dt){
  const p=coords();
  for(const d of drones){
    if(!d.group.visible)continue;
    const a=timer*.61+d.phase;
    if(d.chief){d.shield=(timer%3.8)<1.8;d.lamp.material.emissive.setHex(d.shield?0x588dcd:0xff542f);}
    d.group.position.set(d.x+Math.sin(a)*.88,1.48+Math.sin(a*1.4)*.27,d.z+Math.cos(a)*1.1);
    tgt.set(p.x,1.46,p.z);d.group.lookAt(tgt);
    const distance=d.group.position.distanceTo(tgt);
    if(d.shot>0)d.shot-=dt;
    if(d.shot<=0&&distance<11){
      canSee.origin.copy(d.group.position);canSee.direction.subVectors(tgt,d.group.position).normalize();
      let open=true;
      for(const b of activeBoxes){const q=canSee.intersectBox(b,hitPoint);if(q&&q.distanceTo(d.group.position)<distance-.3){open=false;break;}}
      d.shot=difficulties[diff].gap+(.18*d.i);
      if(open){fx.pulse(d.group.position.clone(),tgt.clone());Rules.hurt(state,difficulties[diff].damage+(d.chief?3:0));flash=.7;fx.cue('hurt');}
    }
  }
}
let locked=false;document.addEventListener('pointerlockchange',()=>{const now=document.pointerLockElement===canvas;if(locked&&!now&&run)stop();locked=now;});
function size(){
  budget.invalidate();
  const rect=canvas.getBoundingClientRect();
  const max=Math.max(rect.width,rect.height,1),scale=Math.min(budget.scale,1570/max);
  renderer.setSize(Math.max(1,rect.width*scale),Math.max(1,rect.height*scale),false);
  camera.aspect=rect.width/Math.max(1,rect.height);camera.fov=camera.aspect<.9?71:64;camera.updateProjectionMatrix();
}
window.addEventListener('resize',size);size();picker();briefing();newRun();renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
by('play').disabled=false;by('play').textContent='Enter the district';by('play').onclick=start;by('pause').onclick=()=>stop();
by('recharge').onclick=reload;
const fireKey=by('fire');
fireKey.addEventListener('pointerdown',e=>{
  if(!run||e.button!==0||heldFire!==null)return;
  e.preventDefault();heldFire=e.pointerId;fireKey.setPointerCapture?.(e.pointerId);fire();
});
for(const name of ['pointerup','pointercancel','lostpointercapture'])fireKey.addEventListener(name,e=>{
  if(heldFire===e.pointerId)heldFire=null;
});
fireKey.addEventListener('click',e=>{if(e.detail===0)fire();});
by('motion').onchange=e=>move.setMotion?.(e.target.checked);
by('sound').onchange=e=>{fx.setMuted?.(!e.target.checked);if(e.target.checked)fx.unlock();};
by('next').onclick=()=>{by('chapter').value=String(chapter+1);start();};
by('restart').onclick=()=>{restartRequested=true;start();};
by('mode').onchange=()=>{started=false;by('play').textContent='Enter the district';briefing();};
by('chapter').onchange=()=>{started=false;briefing();};
by('difficulty').onchange=()=>{started=false;picker();briefing();};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&run)stop();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&run)stop();else if(!document.hidden)budget.invalidate();});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();renderer.setAnimationLoop(null);stop();showFallback(new Error('The graphics context was lost. Reload to try again.'));});
let lastTick=-1;
renderer.setAnimationLoop(ms=>{
  const frameMs=Math.max(1,ms-last),dt=Math.min(.043,frameMs*.001);last=ms;
  if(!budget.needsFrame(run,document.hidden))return;
  if(run&&budget.sample(frameMs))size();
  if(run){
    timer+=dt;state.elapsed+=dt;cool=Math.max(0,cool-dt);
    if(wait>0){wait=Math.max(0,wait-dt);if(!wait){Rules.recharge(state);stats();}}
    if(heldFire!==null)fire();
    move.update(dt);enemies(dt);
    const p=coords();
    footDistance+=p.distanceTo(lastFeet);lastFeet.copy(p);if(footDistance>.71){footDistance%=.71;fx.cue('step');}missionTick(dt,p);
    for(let i=pending.length-1;i>=0;i--)if(timer>=pending[i].at){detach(pending[i].piece,up,true);pending.splice(i,1);}
    if(statusTimer>0&&(statusTimer-=dt)<=0)by('notice').textContent='';
    if(Math.floor(timer*5)!==lastTick){stats();lastTick=Math.floor(timer*5);}
    if(state.result)stop(state.result);
  }
  flash*=Math.exp(-dt*7);by('damage').style.opacity=String(flash);fx.update(dt);
  kit.visible=run;
  kit.position.z=-.56+cool*.18;
  kit.position.y=-.25-(wait>0?.17*Math.sin(wait/.74*Math.PI):0)+(by('motion').checked?Math.sin(timer*2.1)*.005:0);
  sky.position.copy(camera.position);renderer.render(sc,camera);budget.painted();
});
}
try{boot();}catch(e){console.error(e);showFallback(e);}
