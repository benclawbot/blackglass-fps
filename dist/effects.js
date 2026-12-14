// Original ambient + impact art for Blackglass. All time values are in seconds.
// The rigid fragments are cosmetic: game state and panel removal belong to the caller.
export function createEffects(T, scene) {
  const small = globalThis.matchMedia?.('(pointer: coarse)')?.matches ||
    (globalThis.navigator?.deviceMemory || 8) <= 4;
  const rand = Math.random, range = (a,b) => a + (b-a)*rand();
  const V = T.Vector3, Color = T.Color, up = new V(0,1,0);
  const n = new V(), pos = new V(), size = new V(), center = new V(), rhs = new V();
  const box = new T.Box3(), basis = new T.Quaternion(), base = new Color();
  const group = new T.Group();
  group.name = 'Blackglass • transient effects';
  scene.add(group);
  const audio = makeSound();
  let disposed = false;

  // Contiguous pools. New effects recycle the oldest slots, regardless of burst size.
  function pool(max, init) {
    const slots = Array.from({length:max}, () => ({age:0, life:0, ...init()}));
    let cursor = 0;
    return {slots, take() {
      const item = slots[cursor];
      cursor = (cursor+1)%max;
      item.age = 0;
      return item;
    }};
  }
  const chips = pool(small ? 148 : 300, () => ({
    p:new V(), v:new V(), spin:new V(), dims:new V(), rot:new T.Euler(), tint:new Color()
  }));
  const dust = pool(small ? 56 : 98, () => ({p:new V(),v:new V(),tint:new Color()}));
  const sparks = pool(small ? 80 : 156, () => ({p:new V(),v:new V(),tint:new Color()}));
  const beams = pool(5, () => ({p:new V(),v:new V(),tint:new Color()}));

  // A faceted, split-edge flake with a darker raw fracture around the perimeter.
  function chipGeometry() {
    const rim = [[-.52,-.22],[-.2,-.46],[.44,-.39],[.51,.23],[.18,.51],[-.43,.32]];
    const a = rim.map(([x,y],i) => [x,y,[.38,.47,.30,.45,.51,.34][i]]);
    const b = rim.map(([x,y],i) => [x*.84+.045,y*.86-.05,[-.45,-.29,-.49,-.36,-.42,-.37][i]]);
    const vertices = [], colors = [];
    function tri(p,q,r,shade) {
      vertices.push(...p,...q,...r);
      for(let k=0;k<3;k++) colors.push(shade,shade,shade);
    }
    for(let i=0;i<6;i++) {
      const j=(i+1)%6;
      tri([0,0,.54], a[i],a[j],i%2 ? .96 : .90);
      tri([.08,-.08,-.52], b[j],b[i],.83);
      tri(a[j],a[i],b[i], .6+i*.04);
      tri(a[j],b[i],b[j], .76-i*.03);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
    return g;
  }
  const chunks = new T.InstancedMesh(chipGeometry(),
    new T.MeshLambertMaterial({vertexColors:true, emissive:0x0b0907}), chips.slots.length);
  chunks.name = 'Detached cladding';
  chunks.receiveShadow = !small;
  chunks.frustumCulled = false;
  chunks.raycast = () => {};
  chunks.instanceMatrix.setUsage(T.DynamicDrawUsage);
  chunks.count = 0;
  chunks.visible = false;
  group.add(chunks);
  const stamp = new T.Object3D();

  // Streaks and dust use view-space billboards rather than GL points: no tiny
  // hardware point-size limit when walking up to a disintegrating panel.
  const billVert = `
    attribute vec3 iCenter, iAxis;
    attribute vec4 iTint, iParams;
    varying vec2 vUv;
    varying vec4 vTint;
    void main() {
      vUv = uv;
      vTint = iTint;
      vec4 p = modelViewMatrix * vec4(iCenter,1.);
      vec2 q = position.xy;
      if(iParams.w > 2.5) {
        p = modelViewMatrix * vec4(iCenter.x+q.x*iParams.x,.008,iCenter.z-q.y*iParams.y,1.);
      } else if(iParams.w > 1.5) {
        vec4 b = modelViewMatrix * vec4(iAxis,1.);
        float nearZ = -.048;
        if(p.z>nearZ && b.z>nearZ) {
          gl_Position = vec4(2.,2.,2.,1.);
          return;
        }
        if(p.z>nearZ) p=mix(p,b,(nearZ-p.z)/(b.z-p.z));
        if(b.z>nearZ) b=mix(b,p,(nearZ-b.z)/(p.z-b.z));
        vec2 line = b.xy/-b.z - p.xy/-p.z;
        vec2 dir = line/max(.00001,length(line));
        p = mix(p,b,uv.x);
        p.xy += vec2(-dir.y,dir.x)*q.y*(iParams.x-.0015*p.z);
      } else {
        vec2 dir = vec2(cos(iParams.z),sin(iParams.z));
        if(iParams.w>.5) {
          vec3 v=mat3(modelViewMatrix)*iAxis;
          vec2 xy=v.xy-p.xy*v.z/min(-.05,p.z);
          dir=xy/max(.00001,length(xy));
        }
        p.xy += mat2(dir,vec2(-dir.y,dir.x))*(q*iParams.xy);
        vTint.a *= smoothstep(.09,.6,-p.z);
      }
      gl_Position = projectionMatrix*p;
    }`;
  const billFrag = `
    varying vec2 vUv;
    varying vec4 vTint;
    #ifdef DUST
      uniform sampler2D cloud;
    #endif
    void main() {
      vec2 q = vUv*2.-1.;
      vec3 rgb = vTint.rgb;
      float a;
      #ifdef DUST
        vec4 detail = texture2D(cloud,vUv);
        a = detail.a;
        rgb *= .70+.52*detail.r;
      #elif defined(TRACE)
        float f = max(0.,1.-abs(q.y));
        a = (.13*f*f+.78*pow(f,13.))*(.43+.57*smoothstep(0.,.05,vUv.x));
      #elif defined(CONTACT)
        rgb = vec3(.004,.003,.003);
        a = pow(max(0.,1.-dot(q,q)),2.);
      #else
        float t = max(0.,1.-dot(q,q));
        a = .26*t*t + .74*t*t*t*t*t*t;
      #endif
      gl_FragColor = vec4(rgb,vTint.a*a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const cloudTex = makeCloud(T);
  function ribbon(kind, store) {
    const g = new T.InstancedBufferGeometry();
    g.setIndex([0,1,2,2,1,3]);
    g.setAttribute('position',new T.Float32BufferAttribute(
      [-.5,-.5,0,.5,-.5,0,-.5,.5,0,.5,.5,0],3));
    g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));
    const at = (name,num) => {
      const a = new T.InstancedBufferAttribute(new Float32Array(store.slots.length*num),num);
      a.setUsage(T.DynamicDrawUsage);
      g.setAttribute(name,a);
      return a;
    };
    const p=at('iCenter',3), v=at('iAxis',3), t=at('iTint',4), s=at('iParams',4);
    const material = new T.ShaderMaterial({
      uniforms:{cloud:{value:cloudTex}}, defines:{[kind]:1},
      transparent:true, depthWrite:false,
      blending: kind==='DUST'||kind==='CONTACT' ? T.NormalBlending : T.AdditiveBlending,
      vertexShader:billVert,fragmentShader:billFrag
    });
    const obj = new T.Mesh(g,material);
    obj.name = 'FX / '+kind;
    obj.renderOrder = kind==='CONTACT' ? 1 : kind==='DUST' ? 2 : 3;
    obj.raycast = () => {};
    obj.visible = false;
    obj.frustumCulled = false;
    group.add(obj);
    let count=0;
    return {
      write(x,width,height,rotation,mode,alpha) {
        const i = count++;
        p.setXYZ(i,x.p.x,x.p.y,x.p.z);
        v.setXYZ(i,x.v.x,x.v.y,x.v.z);
        t.setXYZW(i,x.tint.r,x.tint.g,x.tint.b,alpha);
        s.setXYZW(i,width,height,rotation,mode);
      },
      flush(){
        obj.visible = count>0;
        g.instanceCount = count;
        if(count) p.needsUpdate=v.needsUpdate=t.needsUpdate=s.needsUpdate=true;
        count=0;
      }
    };
  }
  const footprints=ribbon('CONTACT',chips);
  const haze=ribbon('DUST',dust), glints=ribbon('EMBER',sparks), lines=ribbon('TRACE',beams);

  const tintDust = new Color(0xaba599), tintLight = new Color(0xffe1a0);
  function surface(normal) {
    n.copy(normal || up);
    if(n.lengthSq()<.001) n.copy(up); else n.normalize();
  }
  function toss(x,force) {
    x.p.copy(pos);
    x.v.set(range(-1.5,1.5),range(-.4,2.2),range(-1.5,1.5))
      .addScaledVector(n,range(.3,2.8)).multiplyScalar(force);
  }
  function chip(radius) {
    const c=chips.take();
    toss(c,range(.6,1.35));
    c.life=range(2.7,5.6);
    c.tint.copy(base).multiplyScalar(range(.57,1.22));
    c.rot.set(range(0,6),range(0,6),range(0,6));
    c.spin.set(range(-10,10),range(-14,14),range(-8,8));
    c.dims.set(radius, radius*range(.5,1.16), radius*range(.18,.52));
    c.ground = Math.min(c.p.y,.012+c.dims.z*.45);
    c.rest = false; c.touched=false;
    return c;
  }
  function puff(radius) {
    const x=dust.take();
    toss(x,.48);
    x.life = range(.64,1.55);
    x.tint.copy(base).lerp(tintDust,.78).multiplyScalar(range(.7,1.15));
    x.radius=radius;
    x.spin=range(-.53,.53); x.rot=range(0,6.28);
  }
  function flash(color,count) {
    for(let i=0;i<=count;i++){
      const x=sparks.take();
      toss(x,i===0 ? 0 : range(.9,2.4));
      x.life = i===0 ? .105 : range(.12,.46);
      x.tint.set(color).lerp(tintLight,i===0 ? .12 : rand()*.65).multiplyScalar(2);
      x.width = i===0 ? .65 : range(.07,.22);
      x.flare = i===0;
    }
  }
  function breakPanel(mesh,normal) {
    if(disposed || !mesh) return;
    mesh.updateWorldMatrix(true,false);
    // Work in local space, then transform the samples. Slanted modules still
    // leave chips on the actual surface, not the corners of an inflated AABB.
    const geo=mesh.geometry;
    if(geo) {
      if(!geo.boundingBox) geo.computeBoundingBox();
      box.copy(geo.boundingBox);
    } else box.setFromObject(mesh);
    if(box.isEmpty()) return;
    box.getCenter(center); box.getSize(size);
    if(geo) {
      mesh.matrixWorld.decompose(pos,basis,rhs);
      size.multiply(rhs);
      center.applyMatrix4(mesh.matrixWorld);
    } else basis.identity();
    const material=Array.isArray(mesh.material)?mesh.material[0]:mesh.material;
    base.copy(material?.color||tintDust).lerp(tintDust,.25);
    const glass=material?.roughness<.45;
    // Textured white materials take their apparent value from the surface map.
    if(material?.map) {
      base.multiplyScalar(glass? .15:.33);
      if(glass) base.lerp(new Color(0x485e66),.45);
    }
    const scale=Math.min(1.45, Math.max(.42,size.length()*.42));
    surface(normal);
    const count=Math.floor((small?11:17)*scale)+7;
    for(let i=0;i<count;i++){
      pos.set(rand()-.5,rand()-.5,rand()-.5).multiply(size)
        .applyQuaternion(basis).add(center).addScaledVector(n,.02);
      const piece = chip(scale * (i%4===0 ? range(.25,.50) : range(.035,.21)));
      if(glass) { piece.dims.z*=.21; piece.dims.y*=.58; }
      if(i%(glass?6:3)===0) puff(range(.55,1.34)*scale);
    }
    pos.copy(center);
    flash(0xf79d5b,small?5:10);
    audio.cue('break');
    if(glass) audio.cue('glass');
  }
  function impact(point,normal,color=0xffb06a) {
    if(disposed||!point) return;
    surface(normal);
    pos.copy(point).addScaledVector(n,.032);
    base.copy(tintDust);
    for(let i=0;i<4;i++) chip(range(.025,.092));
    puff(.54); puff(.29);
    flash(color, small?5:9);
    audio.cue('impact');
  }
  function pulse(origin,target) {
    if(disposed||!origin||!target) return;
    const p=beams.take();
    p.p.copy(origin);
    p.v.copy(target);
    p.tint.set(0x99d8ff).multiplyScalar(1.6);
    p.life=.105;
    audio.cue('pulse');
  }
  function update(dt) {
    if(disposed) return;
    dt=Math.min(.09,Math.max(0,Number(dt)||0));
    const drag=Math.exp(-2.7*dt), sparkDrag=Math.exp(-2*dt);
    let count=0;
    for(const c of chips.slots) {
      if(c.age>=c.life || (c.age+=dt)>=c.life) continue;
      if(!c.rest){
        c.v.y-=10*dt;
        c.p.addScaledVector(c.v,dt);
        c.rot.x+=c.spin.x*dt; c.rot.y+=c.spin.y*dt; c.rot.z+=c.spin.z*dt;
        if(c.p.y<=c.ground && c.v.y<0){
          c.p.y=c.ground;
          if(!c.touched && c.dims.x>.27 && c.v.y < -3) {
            c.touched=true;
            n.copy(up); pos.copy(c.p); base.copy(c.tint);
            puff(.23+c.dims.x*.58);
          }
          c.v.y*=-.28; c.v.x*=.56; c.v.z*=.56; c.spin.multiplyScalar(.44);
          if(c.v.y<.54) {
            c.rest=true;
            c.rot.set(Math.PI/2,0,c.rot.z);
          }
        }
      }
      stamp.position.copy(c.p);
      stamp.rotation.copy(c.rot);
      stamp.scale.copy(c.dims).multiplyScalar(Math.min(1,(c.life-c.age)*2.5));
      stamp.updateMatrix();
      const clearance=Math.max(0,c.p.y-c.ground);
      if(clearance<.52 && c.dims.x>.068 && Math.abs(c.p.x)<36 && Math.abs(c.p.z)<36){
        const span=stamp.scale.x*1.58+clearance*.45;
        footprints.write(c,span,span*.86,0,3,.58*(1-clearance/.52));
      }
      chunks.setMatrixAt(count,stamp.matrix);
      chunks.setColorAt(count++,c.tint);
    }
    chunks.count=count;
    chunks.visible=count>0;
    if(count) chunks.instanceMatrix.needsUpdate=chunks.instanceColor.needsUpdate=true;
    for(const x of dust.slots) {
      if(x.age>=x.life || (x.age+=dt)>=x.life) continue;
      x.v.multiplyScalar(drag);
      x.p.addScaledVector(x.v,dt);
      x.p.y+=.17*dt;
      const u=x.age/x.life, w=x.radius*(.42+1.84*Math.sqrt(u));
      haze.write(x,w,w*.93,x.rot+x.spin*x.age,0,.56*(1-u)*(1-u));
    }
    for(const x of sparks.slots) {
      if(x.age>=x.life || (x.age+=dt)>=x.life) continue;
      const f=1-x.age/x.life;
      if(x.flare) {
        glints.write(x,x.width*(1.2-f*.74),x.width*.7,0,0,f*f);
      } else {
        x.v.multiplyScalar(sparkDrag); x.v.y-=6*dt;
        x.p.addScaledVector(x.v,dt);
        glints.write(x,x.width*f+.025,.018+.015*f,0,1,f);
      }
    }
    for(const p of beams.slots) {
      if(p.age>=p.life || (p.age+=dt)>=p.life) continue;
      lines.write(p,.053,0,0,2,.87*(1-p.age/p.life));
    }
    footprints.flush(); haze.flush(); glints.flush(); lines.flush();
  }
  function reset() {
    for(const pool of [chips,dust,sparks,beams]) for(const x of pool.slots) x.life=0;
    update(0);
    audio.clear();
  }
  function dispose() {
    if(disposed) return;
    disposed=true;
    scene.remove(group);
    for(const o of group.children){
      o.dispose?.();
      o.geometry.dispose();
      o.material.dispose();
    }
    cloudTex.dispose();
    audio.dispose();
  }
  return {breakPanel,impact,pulse,update,reset,dispose,
    cue:audio.cue,unlock:audio.unlock,setMuted:audio.setMuted};
}

// Four octaves of value noise, baked once. Both channels vary across a puff so
// overlapping clouds retain internal highlights rather than reading as soft discs.
function makeCloud(T) {
  const N=96, bytes=new Uint8Array(4*N*N);
  const grid=Float32Array.from({length:64*64},Math.random);
  const s=x=>x*x*(3-2*x);
  function noise(x,y){
    const X=Math.floor(x),Y=Math.floor(y),i=X+Y*64;
    const u=s(x-X),v=s(y-Y);
    return (grid[i]*(1-u)+grid[i+1]*u)*(1-v)+(grid[i+64]*(1-u)+grid[i+65]*u)*v;
  }
  for(let j=0;j<N;j++) for(let i=0;i<N;i++){
    const x=i/N,y=j/N,k=(i+j*N)*4;
    const n=noise(x*5,y*5)*.47+noise(x*11,y*11)*.3+
            noise(x*23,y*23)*.15+noise(x*53,y*53)*.08;
    const edge = Math.max(0,1-Math.hypot(x-.5,y-.5)*2);
    bytes[k]=bytes[k+1]=bytes[k+2]=Math.floor(n*255);
    bytes[k+3]=Math.min(255,Math.floor(500*n*edge*Math.min(1,edge*4)));
  }
  const tex = new T.DataTexture(bytes,N,N,T.RGBAFormat);
  tex.minFilter=T.LinearMipmapLinearFilter; tex.magFilter=T.LinearFilter;
  tex.generateMipmaps=true;
  tex.needsUpdate=true;
  return tex;
}

// Synthesis only. Short resonators, band-limited grit and an industrial wind
// bed. No AudioContext or sound is started until the user's Sound gesture.
function makeSound() {
  let ctx, master, bus, noise, muted=false, dead=false;
  const sources = new Set(), beds = new Set(), gate=new Map();
  const rand=(a,b)=>a+Math.random()*(b-a);
  function setMuted(value) {
    muted=!!value;
    if(master) master.gain.setTargetAtTime(muted?0:.73,ctx.currentTime,.014);
    if(muted) clear();
  }
  function clear() {
    for(const src of sources){
      try{src.stop();}catch{}
    }
    sources.clear();
    gate.clear();
  }
  function dispose() {
    dead=true;
    clear();
    for(const src of beds) {
      try{src.stop();}catch{}
    }
    beds.clear();
    if(ctx) ctx.close().catch(()=>{});
    ctx=master=bus=noise=null;
  }
  function init() {
    const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Context) return false;
    ctx = new Context({latencyHint:'interactive'});
    master=ctx.createGain(); master.gain.value=0;
    bus=ctx.createDynamicsCompressor();
    bus.threshold.value=-17;
    bus.ratio.value=4;
    bus.attack.value=.002;
    bus.release.value=.14;
    bus.knee.value=12;
    bus.connect(master); master.connect(ctx.destination);
    const rate=ctx.sampleRate;
    noise=ctx.createBuffer(1,Math.ceil(rate*2.4),rate);
    const samples=noise.getChannelData(0);
    for(let i=0;i<samples.length;i++) samples[i]=rand(-1,1);
    // A wide non-tonal bed, with slow, differently phased gusts in each ear.
    const bed=ctx.createBuffer(2,Math.ceil(rate*5.5),rate);
    for(let c=0;c<2;c++){
      const data=bed.getChannelData(c);
      let dark=0,bright=0;
      for(let i=0;i<data.length;i++){
        const f=i/data.length,t=f*Math.PI*2;
        const x=rand(-1,1);
        dark+=.024*(x-dark);
        bright+=.1*(x-bright);
        const gust=.80+.14*Math.cos(t+c*.38)+.06*Math.sin(t*3+c);
        data[i]=(dark*.105+bright*.021)*gust*Math.min(1,f*100,(1-f)*100);
      }
    }
    const air=ctx.createBufferSource(); air.buffer=bed; air.loop=true;
    air.connect(bus); air.start(); beds.add(air);
    // A pair of quiet, beating tones imply a distant mechanical installation.
    for(const hz of [55,55.41]){
      const osc=ctx.createOscillator(), gain=ctx.createGain();
      osc.frequency.value=hz; gain.gain.value=.007;
      osc.connect(gain); gain.connect(bus); osc.start(); beds.add(osc);
    }
    setMuted(muted);
    return true;
  }
  async function unlock(){
    if(dead) return false;
    try{
      if(!ctx&&!init()) return false;
      if(ctx.state!=='running') await ctx.resume();
      return ctx.state==='running';
    }catch{
      // A failed unlock must never block entry into the game.
      return false;
    }
  }
  // Sound events may arrive in huge batches. Avoid allocating one set of audio
  // nodes per panel, and do not accumulate a queue while the context is asleep.
  function cue(type){
    if(muted||dead||!ctx||ctx.state!=='running'||sources.size>=34) return;
    const now=ctx.currentTime;
    if(now<(gate.get(type)??-1))return;
    gate.set(type,now+({break:.10,glass:.14,step:.18,hurt:.16,reload:.22,impact:.042}[type]||.038));
    function voice(kind,f0,f1,vol,duration,delay=0,attack=.003) {
      if(sources.size>=40) return;
      const start=now+delay, end=start+duration;
      const env=ctx.createGain();
      env.gain.setValueAtTime(.00001,start);
      env.gain.linearRampToValueAtTime(vol,start+attack);
      env.gain.exponentialRampToValueAtTime(.00001,end);
      env.connect(bus);
      let src,filter;
      if(kind==='noise'||kind==='low'){
        src=ctx.createBufferSource(); src.buffer=noise;
        filter=ctx.createBiquadFilter();
        filter.type=kind==='low'?'lowpass':'bandpass';
        filter.Q.value=kind==='low'? .82:1.25;
        filter.frequency.setValueAtTime(f0,start);
        filter.frequency.exponentialRampToValueAtTime(f1,end);
        src.connect(filter); filter.connect(env);
      }else{
        src=ctx.createOscillator();src.type=kind;
        src.frequency.setValueAtTime(f0,start);
        src.frequency.exponentialRampToValueAtTime(f1,end);
        src.connect(env);
      }
      sources.add(src);
      src.onended=()=>{
        src.disconnect(); filter?.disconnect(); env.disconnect(); sources.delete(src);
      };
      if(filter) src.start(start,rand(0,.85)); else src.start(start);
      src.stop(end+.01);
    }
    switch(type){
      case 'pulse':
        voice('sine',rand(204,253),53,.28,.27);
        voice('triangle',rand(655,738),116,.10,.16);
        voice('noise',3600,540,.21,.19);
        voice('sine',1100,370,.022,.21,.035);
        break;
      case 'break':
        voice('low',580,82,.73,.99,0,.024);
        voice('sine',94,35,.21,.58,.018,.025);
        voice('noise',2620,620,.23,.38);
        for(let i=0;i<7;i++){
          const f=rand(450,3150);
          voice('noise',f,f*.6,rand(.085,.24),rand(.06,.27),i*.064+rand(.01,.046));
        }
        break;
      case 'glass':
        for(let i=0;i<3;i++){
          const f=rand(2060,3900);
          voice('sine',f,f*.985,.032,.39+i*.085,.037+i*.094);
        }
        break;
      case 'impact':
        voice('noise',rand(1800,3800),450,.23,.17,.008);
        voice('triangle',rand(356,425),143,.05,.09,.006);
        break;
      case 'hit':
        voice('sine',1090,825,.1,.14);
        voice('sine',1530,1090,.039,.08,.021);
        break;
      case 'hurt':
        voice('low',1250,90,.46,.54);
        voice('triangle',132,46,.18,.36);
        break;
      case 'step':
        voice('low',310,127,.41,.18);
        voice('noise',rand(940,1360),500,.048,.155,.023);
        break;
      case 'reload':
        voice('noise',640,3200,.12,.32);
        voice('sine',176,660,.052,.56,0,.15);
        voice('triangle',1280,440,.059,.115,.42);
        break;
      case 'win':
      case 'pickup':
        (type==='win'?[330,495,659,989]:[495,742]).forEach((f,i)=>{
          voice('sine',f,f*1.003,.103,.66,i*.097,.014);
        });
        break;
      case 'lose':
        voice('sine',175,40,.24,1.13,0,.023);
        voice('triangle',224,77,.074,.91,.093,.033);
        break;
      case 'empty':
        voice('triangle',159,117,.075,.086);
        break;
    }
  }
  return {unlock,cue,setMuted,clear,dispose};
}

