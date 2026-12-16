import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
const game=read('game.js'), html=read('index.html');
const policySource=game.slice(game.indexOf('function createDisplayBudget('),game.indexOf('function boot('));
const createBudget=vm.runInNewContext(policySource+';createDisplayBudget');

test('paused menu draws once, then only on invalidation or resume',()=>{
  const budget=createBudget(.92);
  let renders=0;
  const tick=(active=false,hidden=false)=>{
    if(!budget.needsFrame(active,hidden))return;
    renders++;budget.painted();
  };
  tick();tick();assert.equal(renders,1);
  tick(true);tick(true);assert.equal(renders,3);
  budget.pause();tick();tick();assert.equal(renders,4);
  budget.invalidate();tick(false,true);assert.equal(renders,4);
  tick();tick();assert.equal(renders,5);
  tick(true);assert.equal(renders,6);
  assert.match(game,/sky\.visible=false;budget\.invalidate\(\)/);
  assert.match(game,/function size\(\)\{\s*budget\.invalidate\(\)/);
  assert.match(game,/if\(!budget\.needsFrame\(run,document\.hidden\)\)return;/);
  assert.match(game,/renderer\.render\(sc,camera\);budget\.painted\(\);/);
});
for(const initial of [.92,1.12])test('resolution recovers gradually to '+initial,()=>{
  const budget=createBudget(initial);
  const window=ms=>{for(let i=0;i<=1600/ms;i++)budget.sample(ms);};
  window(50);window(50);
  const reduced=budget.scale;assert.ok(reduced<initial);
  window(16);window(16);assert.equal(budget.scale,reduced);
  budget.pause();window(16);window(16);assert.equal(budget.scale,reduced);
  window(16);assert.ok(budget.scale>reduced&&budget.scale<initial);
  for(let i=0;i<20;i++)window(16);
  assert.equal(budget.scale,initial);
  for(let i=0;i<20;i++)window(55);
  assert.equal(budget.scale,.58);
  for(let i=0;i<35;i++)window(16);
  assert.equal(budget.scale,initial);
});

function loader(){
  const nodes={play:{disabled:true},'retry-load':{hidden:true},'load-notice':{hidden:true},help:{}};
  const by=id=>nodes[id];
  let resolve,reject,timeout,reloads=0;
  const dependency=new Promise((done,fail)=>{resolve=done;reject=fail;});
  const context={document:{getElementById:by,body:{classList:{add(){}}}},by,
    location:{reload(){reloads++;}},dependency,
    setTimeout(fn){timeout=fn;return 1;},clearTimeout(){timeout=null;}};
  const script=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
  const settled=vm.runInNewContext(script.replace(/import\('\.\/game\.js\?v=\d+'\)/,'dependency'),context);
  return {by,resolve,reject,settled,context,timeout:()=>timeout?.(),reloads:()=>reloads};
}
test('missing import gives setup advice, a working retry and no false WebGL diagnosis',async()=>{
  const ui=loader();
  ui.reject(new Error('Not found'));await ui.settled;ui.timeout();
  assert.match(ui.by('load-notice').textContent,/setup-assets\.sh/);
  assert.doesNotMatch(ui.by('load-notice').textContent,/WebGL/);
  assert.equal(ui.by('retry-load').hidden,false);
  ui.by('retry-load').onclick();assert.equal(ui.reloads(),1);
});
test('a slow import can still become ready without duplicate Play controls',async()=>{
  const ui=loader();ui.timeout();
  assert.equal(ui.by('retry-load').hidden,false);
  assert.equal(ui.by('play').hidden,true);
  ui.resolve();await ui.settled;
  assert.equal(ui.by('retry-load').hidden,true);
  assert.equal(ui.by('load-notice').hidden,true);
  assert.equal(ui.by('play').hidden,false);
});
test('unavailable WebGL provides distinct recovery after successful import',async()=>{
  const ui=loader();
  const boot=game.slice(game.indexOf('function showFallback('),game.indexOf('const renderer=new T.WebGLRenderer'));
  vm.runInNewContext(boot+'};boot();',{...ui.context,coarse:false,canvas:{getContext:()=>null}});
  ui.resolve();await ui.settled;
  assert.match(ui.by('help').textContent,/WebGL 2/);
  assert.equal(ui.by('play').disabled,false);
  ui.by('play').onclick();assert.equal(ui.reloads(),1);
});
