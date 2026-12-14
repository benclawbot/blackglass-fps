// BLACKGLASS  |  Range 04, tidal power yard. Locally authored geometry and material plates.
// +Z is south. The five shells share one district grid; the street is not a skybox.
export function buildWorld(T,scene) {
  const solid=[],panels=[],spawn=new T.Vector3(0,0,23),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const pi=Math.PI,unit=2.8,lift=2.9;
  let seed=406851;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const sheet=(w,h=w)=>{
    const canvas=document.createElement('canvas'); canvas.width=w;canvas.height=h;
    return canvas.getContext('2d',{willReadFrequently:true});
  };
  function tex(c,linear=false) {
    const map=new T.CanvasTexture(c.canvas);
    if(!linear) map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    return map;
  }
  function rect(c,color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h);}
  function stroke(c,color,width,...v){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(v[0],v[1]);
    for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);c.stroke();
  }
  function text(c,str,color,x,y,size,max,align='left'){
    c.fillStyle=color;c.font='900 '+size+'px Arial, sans-serif';c.textAlign=align;
    c.fillText(str,x,y,max);
  }
  function fade(c,x,y,x1,y1,...stops){
    const g=c.createLinearGradient(x,y,x1,y1);
    stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g;
  }
  function scratch(c,count,scale=1){
    const {width:w,height:h}=c.canvas;
    for(let i=0;i<count;i++){
      const x=rnd()*w,z=rnd()*h;
      rect(c,i%3?'rgba(18,23,24,.15)':'rgba(251,226,196,.21)',x,z,(.55+rnd()**3*7)*scale,(.5+rnd()*1.2)*scale);
    }
  }
  // A seamless multiscale grain field: aggregate, chipped paint and separate puddle mask.
  const N=512,li=sheet(N),pixels=li.createImageData(N,N);
  const layers=[4,8,16,32,64,128,256].map(n=>{
    const a=Float32Array.from({length:n*n},rnd);
    return function(x,y){
      const u=x*n/N,v=y*n/N,i=u|0,j=v|0,ii=(i+1)%n,jj=(j+1)%n;
      let s=u-i,t=v-j;s=s*s*(3-2*s);t=t*t*(3-2*t);
      return (a[i+j*n]*(1-s)+a[ii+j*n]*s)*(1-t)+(a[i+jj*n]*(1-s)+a[ii+jj*n]*s)*t;
    };
  });
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const p=(x+y*N)*4;
    const a=layers[0](x,y),b=layers[1](x,y),d=layers[2](x,y),h=layers[3](x,y),e=layers[4](x,y),f=layers[5](x,y),g=layers[6](x,y);
    pixels.data[p]=22+21*h+22*e+39*f+59*g+97*rnd();
    pixels.data[p+1]=255*(.36*b+.24*d+.15*h+.11*e+.08*f+.06*rnd());
    pixels.data[p+2]=255*(.46*a+.24*b+.14*d+.08*h+.05*e+.03*f);pixels.data[p+3]=255;
  }
  li.putImageData(pixels,0,0);
  const grit=tex(li,true);grit.wrapS=grit.wrapT=T.RepeatWrapping;
  const buildings=[
    [-17.4,11.5,6,5,2,'01','PUMP HALL','#ad442b'],
    [ 17.4,11.5,6,5,3,'02','ROTORS','#376477'],
    [-17.4,-11.5,6,5,3,'03','SUBSTATION','#bd7639'],
    [ 17.4,-11.5,6,5,2,'04','FLOW LAB','#ab3c27'],
    [0,-27.6,6,4,3,'05','CONTROL','#396078']
  ];
  // District-wide, non-repeating road markings and contact layers, sampled over the grit.
  function deck(){
    const n=2048,c=sheet(n);c.translate(n/2,n/2);c.scale(n/72,n/72);
    rect(c,'#60605b',-36,-36,72,72);
    for(let i=0;i<3200;i++){
      const x=rnd()*72-36,z=rnd()*72-36,r=.1+rnd()**2*2;
      const blot=c.createRadialGradient(x,z,0,x,z,r);
      blot.addColorStop(0,i%2?'#151b2221':'#a8977817');blot.addColorStop(1,'#4d515200');
      rect(c,blot,x-r,z-r,r*2,r*2);
    }
    for(let a=-36;a<37;a+=6){
      stroke(c,'#282f3199',.045,a,-36,a,36);
      stroke(c,'#cfb49344',.033,a+.045,-36,a+.045,36);
      stroke(c,'#22282680',.042,-36,a,36,a);
    }
    for(let i=0;i<185;i++){
      let x=rnd()*72-36,z=rnd()*72-36,dx=rnd()-.5,dz=rnd()-.5;
      const path=[x,z];
      for(let k=0;k<4+rnd()*9;k++){x+=dx*.53+(rnd()-.5)*.31;z+=dz*.57+(rnd()-.5)*.26;path.push(x,z);}
      stroke(c,'#1a2023a8',.017+rnd()*.025,...path);
    }
    // Traffic lane, loading bays, grooved storm grates, painted curb chevrons.
    rect(c,'#20262a44',-4.84,-35.9,9.68,71.8);
    for(const s of [-1,1]){
      for(const x of [s*4.5,s*4.72])rect(c,'#d7b16aba',x-.037,-20.2,.075,52);
      for(let z=-18;z<30;z+=6){
        const x=s*5.18;rect(c,'#232726',x-.27,z-.54,.54,1.08);
        for(let j=-.47;j<.53;j+=.125)rect(c,'#676562',x-.22,z+j,.44,.042);
      }
      for(const start of [-18.5,4.5]){
        for(let j=0;j<8;j++)stroke(c,'#e8bc6199',.115,s*7.65,start+j*1.84,s*8.5,start+j*1.84+.86);
        rect(c,'#f3e1b582',s*7.65-.05,start,.1,14);
      }
      for(const z of [-21,-3,3,21]){
        rect(c,'#c5b198ad',s*20-14,z-.054,28,.108);
        for(let j=0;j<8;j++)rect(c,'#d6ab6089',s*(9.3+j*2.2),z-.2,.2,.4);
      }
      for(let j=0;j<18;j++){
        const off=s*(.9+rnd()*2.5),z=-21+rnd()*39;
        for(let u=0;u<4;u++){
          c.beginPath();c.moveTo(off+.044*u,z);c.bezierCurveTo(off-.1+.044*u,z+2,off+.044*u,z+5,off+s*rnd()*.59+.044*u,z+8+rnd());
          c.lineWidth=.034;c.strokeStyle='#14171635';c.stroke();
        }
      }
    }
    for(let z=-18;z<25;z+=3)if(z!==18)rect(c,'#ede9c096',-.055,z,.11,1.4);
    for(const z of [-4,4])for(let i=0;i<10;i++)rect(c,'#e5d9bd83',i*.88-4.2,z-.28,.52,.56);
    for(const z of [17.8,-15.4,27.1]){
      c.save();c.translate(0,z);c.scale(.012,.021);
      rect(c,'#464746',-106,-93,212,133);text(c,'04','#dfd7b6ba',0,25,134,180,'center');c.restore();
    }
    for(const [x,z,b,l] of buildings){
      const w=b*unit,d=l*unit;
      c.save();c.translate(x,z);
      rect(c,'#595652',-w/2,-d/2,w,d);
      for(let j=-w/2;j<w/2;j+=unit)rect(c,'#d9b3659b',j,-d/2,.046,d);
      rect(c,'#29262466',-w/2,-d/2,w,d);
      for(const s of [-1,1]){
        const a=s*w/2,h=s*d/2;
        for(let i=1;i<9;i++){
          const r=i*.11;
          rect(c,'#080f160d',a-r,-d/2-r,r*2,d+2*r);
          rect(c,'#080f160d',-w/2-r,h-r,w+2*r,r*2);
        }
      }
      c.restore();
    }
    // Smooth pools beneath the fixed light brackets.
    for(const x of [-8.5,8.5])for(const z of [-17,5.8,17]){
      const g=c.createRadialGradient(x,z,0,x,z,2.95);g.addColorStop(0,'#ecc4808e');g.addColorStop(1,'#ab9a7800');
      rect(c,g,x-3,z-3,6,6);
    }
    c.setTransform(1,0,0,1,0,0);scratch(c,14000);
    const road=new T.MeshStandardMaterial({map:tex(c),metalness:.085,roughness:.81});
    road.onBeforeCompile=shader=>{
      shader.uniforms.gritMap={value:grit};
      shader.vertexShader='varying vec3 lotPos;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nlotPos=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader='varying vec3 lotPos; uniform sampler2D gritMap;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 aggregate = texture2D(gritMap,lotPos.xz*vec2(.166,.207)).rgb;
        vec3 patches = texture2D(gritMap,lotPos.xz*vec2(.048,.079)).rgb;
        float film = smoothstep(.56,.608,patches.b+.105*(aggregate.g-.5)+.06*(patches.g-.5));
        diffuseColor.rgb *= (.32+1.06*aggregate.r+.25*aggregate.g+.18*patches.g)*(1.-.40*film);
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor = mix(.52+.42*aggregate.r,.216+.09*aggregate.g,film);
      `)
      .replace('#include <opaque_fragment>',`
        // Local, view-dependent sky reflection. A street-side silhouette attenuates the horizon.
        vec3 skyRay = reflect(normalize(lotPos-cameraPosition),normalize(vec3(.08*(aggregate.g-.5),1.,.06*(aggregate.r-.5))));
        vec2 edgeHit = abs(lotPos.xz+skyRay.xz*min(50.,6.5/max(.045,skyRay.y)));
        float roof = (1.-smoothstep(25.,27.,edgeHit.x))*smoothstep(8.,10.,edgeHit.x)*smoothstep(4.,6.,edgeHit.y)*(1.-smoothstep(18.,20.,edgeHit.y));
        float fresnel = .065+.44*pow(1.-clamp(skyRay.y,0.,1.),3.);
        vec3 tint = mix(vec3(.53,.47,.43),vec3(.20,.34,.51),smoothstep(.06,.84,skyRay.y));
        outgoingLight+=tint*(1.-.81*roof)*fresnel*(film*.81+.045);
        #include <opaque_fragment>
      `);
    };
    const apron=new T.Mesh(new T.PlaneGeometry(72,72),road);apron.name='Range 04 · tidal apron';
    apron.rotation.x=-pi/2;apron.receiveShadow=true;scene.add(apron);
  }
  deck();

  // Everything fixed is batched by geometry and material. Breakaway meshes stay independent.
  const batch=new Map(),cube=new T.BoxGeometry(),pole=new T.CylinderGeometry(1,1,1,12),tube=new T.CylinderGeometry(1,1,1,7);
  const steel=new T.MeshStandardMaterial({roughness:.58,metalness:.34});
  const cement=new T.MeshStandardMaterial({roughness:.9,metalness:.04});
  const glow=new T.MeshBasicMaterial({toneMapped:false});
  const strong=0x3c4347,dark=0x1e262c,rust=0x934329,alum=0x919390,gold=0xd19340;
  const dummy=new T.Object3D(),Y=V(0,1,0);
  function put(geometry,mat,color,shadow=true){
    const key=geometry.id+':'+mat.id+':'+shadow;
    if(!batch.has(key))batch.set(key,{geometry,mat,shadow,items:[]});
    dummy.updateMatrix();batch.get(key).items.push([dummy.matrix.clone(),color]);
  }
  function block(x,y,z,w,h,d){
    solid.push(new T.Box3(V(x-w/2,y-h/2,z-d/2),V(x+w/2,y+h/2,z+d/2)));
  }
  function box(x,y,z,w,h,d,color,mat=steel,physical=false,angle=0,shadow=true){
    dummy.position.set(x,y,z);dummy.rotation.set(0,angle,0);dummy.scale.set(w,h,d);
    put(cube,mat,color,shadow&&mat!==glow);
    if(physical)block(x,y,z,w,h,d);
  }
  function line(a,b,r,color,mat=steel){
    const end=b.clone().sub(a);dummy.position.copy(a).lerp(b,.5);dummy.scale.set(r,end.length(),r);
    dummy.quaternion.setFromUnitVectors(Y,end.normalize());put(r>.07?pole:tube,mat,color,r>.045&&mat!==glow);
  }
  function cable(a,b,dip,r=.019){
    let p=a;
    for(let i=1;i<=12;i++){
      const t=i/12,q=a.clone().lerp(b,t);q.y-=4*dip*t*(1-t);line(p,q,r,0x171b20);p=q;
    }
  }
  function plate(c,roughness=.76,metalness=.08,emissive=0){
    const map=tex(c),m=new T.MeshStandardMaterial({map,roughness,metalness});
    if(emissive){m.emissiveMap=map;m.emissive.set(0xffffff);m.emissiveIntensity=emissive;}
    return m;
  }
  function grime(c,n){
    const w=c.canvas.width,h=c.canvas.height;
    for(let j=0;j<n;j++){
      const x=rnd()*w,y=rnd()**4*h,dx=1+rnd()**3*14,dz=rnd()**2*h*.95;
      rect(c,fade(c,0,y,0,y+dz,'rgba(33,21,11,'+(.018+rnd()*.14)+')','#47382c00'),x,y,dx,dz);
    }
    scratch(c,Math.round(w*h/83));
  }
  function panelArt(bg,accent,kind,code){
    const c=sheet(512);
    rect(c,bg,0,0,512,512);
    if(kind==='glass'){
      const sky=fade(c,0,49,0,393,'#192532','#304350','#677073','#32434b','#182125');
      rect(c,'#151e21',13,24,486,410);rect(c,sky,20,31,472,396);
      for(let i=0;i<3;i++)for(let j=0;j<4;j++){
        const x=20+j*118,y=31+i*132;
        if(rnd()<.18)rect(c,'#c5b18640',x,y,118,132);
        if(rnd()<.35)rect(c,'#10151c3b',x,y,118,132);
        if(rnd()<.18)rect(c,'#ffdb979a',x+4,y+14,103,7);
        rect(c,'#101a1e',x-3,y,7,132);rect(c,'#586066',x+4,y,2,132);
        rect(c,'#111a21',x,y,118,8);rect(c,'#697276',x,y+7,118,2);
      }
      rect(c,accent,0,445,512,38);
    }else if(kind==='concrete'){
      for(let k=0;k<1800;k++){
        const x=rnd()*512,y=rnd()*512,w=rnd()*42;
        rect(c,k%3?'#2925250b':'#d8c9ac12',x,y,w,rnd()*14);
      }
      for(let k=0;k<4;k++)rect(c,'#30343577',0,k*128,512,2);
      for(let x=35;x<=480;x+=147)for(let y=37;y<=480;y+=218){
        c.fillStyle='#3f4040a8';c.beginPath();c.arc(x,y,3.4,0,pi*2);c.fill();
        rect(c,'#d8d5c499',x-2,y+4,5,1.5);
      }
      rect(c,accent,0,312,512,35);rect(c,'#d7c08d',0,349,512,4);
      for(let q=0;q<14;q++)rect(c,'#171a1b73',10+q*7,450,rnd()*5,17);
    }else if(kind==='shutter'){
      for(let j=0;j<512;j+=23)rect(c,fade(c,0,j,0,j+23,'#191d20aa','#e6dacc46','#13181c42','#16191a9c'),0,j,512,23);
      rect(c,accent,0,295,512,45);
      for(let k=-1;k<13;k++)stroke(c,'#191d1cc2',18,46*k,297,46*k-27,340);
      rect(c,'#333332',210,435,92,15);rect(c,'#ded5bf',212,435,88,4);
    }else{
      for(let x=0;x<512;x+=32){
        rect(c,fade(c,x,0,x+18,0,'#3a3a3d45','#eee5d154','#0d151f30','#080e1664'),x,0,18,512);
      }
      if(kind==='number'){
        rect(c,accent,15,11,482,490);text(c,code,'#f4ebd5',245,337,330,402,'center');
        rect(c,'#eadfcd',49,372,406,5);text(c,'TIDAL  //  RANGE', '#efe7da',52,432,42,406);
      }else{
        rect(c,accent,0,295,512,41);rect(c,'#e4dcc3',0,340,512,5);
        text(c,'BG / 04', '#e4ddd3b9',27,319,20,110);
      }
    }
    rect(c,fade(c,0,0,0,70,'#18171265','#14151800'),0,0,512,70);
    rect(c,fade(c,0,390,0,512,'#271b1400','#1f262857'),0,390,512,122);
    rect(c,'#0f1419a0',0,0,512,5);rect(c,'#0f1419a0',0,0,5,512);
    rect(c,'#d0b48e55',5,0,2,512);rect(c,'#0a1317a6',0,507,512,5);
    for(const x of [16,496])for(const y of [14,255,493]){rect(c,'#1e2225',x-3,y-3,7,7);rect(c,'#b3a690',x-2,y-3,5,3);}
    grime(c,125);
    return plate(c,kind==='glass'?.32:.74,kind==='glass'?.33:.1,kind==='glass'?.21:.035);
  }
  const smoked=panelArt('#626462','#98856f','glass'),shutter=panelArt('#7d807d','#c1893d','shutter');
  const gray=panelArt('#93918a','#a47343','concrete');
  const panelGeo=[new T.BoxGeometry(unit-.013,lift-.014,.23),new T.BoxGeometry(.23,lift-.014,unit-.013)];
  function panel(x,y,z,side,mat,id,hp){
    const ob=new T.Mesh(panelGeo[side],mat);
    ob.position.set(x,y,z);ob.castShadow=ob.receiveShadow=true;
    ob.userData={hp,building:id};ob.name='Breakaway / '+id;
    panels.push(ob);scene.add(ob);
  }
  function zoneSign(id,title,accent){
    const c=sheet(768,144);
    rect(c,'#272e32',0,0,768,144);rect(c,accent,4,4,145,136);
    text(c,id,'#f6f0e4',76,108,99,123,'center');
    text(c,title,'#f4e8d1',176,89,76,553);
    rect(c,'#bdbdb0',178,104,545,2);
    text(c,'TIDAL POWER AUTHORITY     /     RANGE 04', '#c6c6b9',178,127,16,526);
    grime(c,46);return plate(c,.56,.12,.28);
  }
  function shed(x,z,nx,nz,n,id,title,accent){
    const w=nx*unit,d=nz*unit,height=n*lift,sign=zoneSign(id,title,accent);
    const paint=new T.Color(accent),s=x===0?1:-Math.sign(x);
    const clad=panelArt(id==='02'||id==='05'?'#78888b':'#aba092',accent,'metal');
    const cementPlate=panelArt('#92928a',accent,'concrete');
    const number=panelArt('#877b68',accent,'number',id);
    // The clear routes through each shell are permanent gaps, not invisible doors.
    for(const side of [-1,1]){
      for(let j=0;j<n;j++)for(let i=0;i<nx;i++){
        if(j===0&&((x!==0&&i===2)||(x===0&&i===1)||(side===-1&&i===4)))continue;
        const mat=j===0?(i===3?shutter:i%3?cementPlate:clad):
          j===1&&i===(x>0?0:5)?number:j===1&&i>0&&i<5?smoked:j===2&&i===2?smoked:clad;
        panel(x-w/2+(i+.5)*unit,(j+.5)*lift,z+side*d/2,0,mat,id+':'+(side>0?'S':'N'),mat===smoked?1:j?1:2);
      }
      for(let j=0;j<n;j++)for(let i=0;i<nz;i++){
        if(!j&&((side===s&&(
          id==='01'&&(i===3||i===4)||id==='02'&&(i===0||i===1)||
          id==='03'&&(i===1||i===2)||id==='04'&&(i===3||i===4)||id==='05'&&i===1
        ))||(side!==s&&i===2)))continue;
        const mat=j===0?(i%3===0?shutter:i%2?cementPlate:clad):
          j===1&&i===2?number:j===1||j===2&&i%3?smoked:clad;
        panel(x+side*w/2,(j+.5)*lift,z-d/2+(i+.5)*unit,1,mat,id+':'+(side>0?'E':'W'),mat===smoked?1:j?1:2);
      }
      // Steel skeleton and shallow external service ledges.
      for(const end of [-1,1]){
        const X=x+end*w/2,Z=z+side*d/2;
        box(X,height/2,Z,.31,height,.31,strong,steel,true);
        box(X,.41,Z,.42,.82,.42,0x736e62,cement,true);
        box(X,.69,Z,.43,.1,.43,gold);
        line(V(X+end*.23,.05,Z),V(X+end*.23,height,Z),.082,0x716c62);
        for(let y=.92;y<height;y+=2.1)line(V(X+end*.23,y,Z),V(X+end*.23,y+.085,Z),.112,dark);
      }
      for(let j=1;j<=n;j++){
        const y=lift*j;
        box(x,y,z+side*d/2,w+.46,.16,.36,strong,steel,true);
        box(x+side*w/2,y,z,.36,.16,d+.46,strong,steel,true);
        box(x,y+.075,z+side*(d/2+.176),w+.43,.046,.036,alum);
        box(x+side*(w/2+.176),y+.075,z,.036,.046,d+.43,alum);
      }
      for(let j=-2;j<=2;j++){
        const X=x+unit*j,Z=z+side*(d/2+.08);
        line(V(X,lift-.09,Z),V(X,lift+.12,Z),.081,dark);
      }
      // Reinforced light strips under the roof, visible through panel gaps.
      box(x+side*w*.26,height-.38,z,.18,.08,d-.87,0xffd7a6,glow);
      box(x+side*w*.26,height-.29,z,.31,.12,d-.63,dark);
    }
    box(x,height+.06,z,w+.6,.24,d+.6,0x514e47,cement,true);
    box(x,height+.24,z,w+.85,.17,d+.85,strong);
    box(x,height+.342,z,w+.73,.047,d+.73,alum);
    // Hanging section signs attach to the permanent edge beam, not to a floating wall.
    box(x,3.14,z+d/2+.284,5.12,.96,.178,0xffffff,sign);
    box(x,3.68,z+d/2+.46,5.45,.08,.82,dark);
    box(x,3.61,z+d/2+.74,4.98,.042,.056,0xffd29c,glow);
    if(x!==0){
      box(x+s*(w/2+.31),3.23,z,5.05,.946,.163,0xffffff,sign,false,s*pi/2);
      box(x+s*(w/2+.48),3.76,z,.78,.08,5.38,strong);
      box(x+s*(w/2+.77),3.70,z,.062,.044,5,0xffdfb6,glow);
    }
    // Rooftop ducts, ventilation grilles and a distinct beacon for each shell.
    for(let i=0;i<3;i++){
      const X=x-4+i*3.88,Z=z-1.2-rnd()*1.4,h=.89+rnd()*.94;
      box(X,height+.34+h/2,Z,3,h,2.22,0x848984);
      box(X,height+.41+h,Z,3.14,.14,2.35,dark);
      box(X,height+.39+h/2,Z+1.124,2.64,h*.76,.06,dark);
      for(let j=0;j<7;j++)box(X,height+.43+h*(.11+.1*j),Z+1.158,2.61,.046,.13,0x83837b);
      line(V(X+1.17,height+.72,Z),V(X+1.17,height+.72,z+3),.21,paint);
    }
    const u=x-s*5.9,v=z+2.2;
    line(V(u,height+.34,v),V(u,height+4.8,v),.064,strong);
    line(V(u,height+3.5,v),V(u,height+5.8,v),.032,alum);
    line(V(u,height+5.68,v),V(u,height+5.86,v),.081,0xff6542,glow);
    for(const t of [-1,1])line(V(u+t*1.7,height+.35,v),V(u,height+3.17,v),.018,strong);
    // The interiors have usable floor area, warm pools and hard silhouettes.
    for(const k of [-1,1]){
      const X=x+k*4.8,Z=z-k*1.42;
      box(X,.652,Z,2.06,1.304,1.56,0x565b58,steel,true);
      for(const r of [-1,1])box(X+r*.896,.68,Z,.09,1.40,1.63,dark);
      for(let i=0;i<5;i++)box(X,.21+.22*i,Z,2.1,.04,1.59,0x767b74);
      box(X,.93,Z+.812,.96,.19,.042,paint);
      box(X-.2,.93,Z+.834,.43,.04,.018,0xddd8c8);
    }
  }
  buildings.forEach(b=>shed(...b));

  // Retaining wall, stepped perimeter and district beyond the playable volume.
  for(const s of [-1,1]){
    box(0,1.6,s*35.85,72,3.2,.46,0x696a65,cement,true);
    box(s*35.85,1.6,0,.46,3.2,72,0x696a65,cement,true);
    for(let i=-34;i<=34;i+=4){
      box(i,1.84,s*35.54,.19,3.68,.28,strong);
      box(s*35.54,1.84,i,.28,3.68,.19,strong);
    }
    for(const y of [.36,2.53,3.22,3.48,3.66]){
      box(0,y,s*35.57,72,.058,.071,y<3?gold:dark);
      box(s*35.57,y,0,.071,.058,72,y<3?gold:dark);
    }
    for(let i=0;i<14;i++){
      const t=-54+i*8.2,h=3+rnd()**2*17,w=5+rnd()*8,back=39+rnd()*16;
      const color=[0x525e65,0x827d71,0x7e8081,0x3a464d][i%4];
      box(t,h/2,s*back,w,h,6,color,cement,false,0,false);
      box(s*back,h/2,-t,6,h,w,color,cement,false,0,false);
      for(let j=4;j<h-.8;j+=2.6){
        box(t,j,s*(back-3.05),w*.86,1,.12,0x35444c,steel,false,0,false);
        box(s*(back-3.05),j,-t,.12,1,w*.86,0x35444c,steel,false,0,false);
      }
    }
  }
  // Maintenance crossing and supply trunk, framing the view down the central avenue.
  function crossing(z,y){
    for(const s of [-1,1]){
      const x=s*6.86;
      for(const e of [-1,1]){
        box(x,y/2,z+e*.79,.24,y,.24,strong,steel,true);
        box(x,.49,z+e*.79,.46,.98,.46,0x8e8373,cement,true);
        for(let j=0;j<3;j++)box(x,.28+j*.27,z+e*.79,.47,.121,.47,j===1?gold:dark);
      }
      box(x,y,z,.53,.3,2.49,0x4f595c);
      for(let j=0;j<4;j++)line(V(x,y*j/4,z+(j%2?1:-1)*.79),V(x,y*(j+1)/4,z-(j%2?1:-1)*.79),.053,alum);
    }
    box(0,y,z,18.5,.18,2.18,strong,steel,true);
    for(const e of [-1,1]){
      const Z=z+e*1.04;
      for(const h of [y,y+.85,y+1.43])box(0,h,Z,18.5,.102,.10,0x76624a);
      for(let j=0;j<12;j++){
        const x=-9.24+1.54*j;
        line(V(x,y,Z),V(x,y+1.43,Z),.053,strong);
        line(V(x,y+(j%2?0:1.4),Z),V(x+1.54,y+(j%2?1.4:0),Z),.063,0x736858);
      }
      line(V(-9.28,y+.5,z+e*.43),V(9.28,y+.5,z+e*.43),.322,e>0?rust:alum);
      for(let x=-8;x<=8;x+=2)line(V(x-.05,y+.5,z+e*.43),V(x+.05,y+.5,z+e*.43),.37,strong);
    }
    const c=sheet(768,144);
    rect(c,'#1d2c35',0,0,768,144);rect(c,'#c8582e',0,0,163,144);
    text(c,'04','#fff3df',81,111,113,137,'center');
    text(c,'CONTROL YARD','#eeeada',192,93,65,511);
    stroke(c,'#f9e5b8',8,711,75,735,51,759,75);stroke(c,'#f9e5b8',8,735,54,735,102);grime(c,50);
    box(0,y+.61,z+1.15,5.5,1.03,.128,0xffffff,plate(c,.67,.09,.23));
    box(0,y-.13,z+.91,3.57,.11,.20,0xffd395,glow);
  }
  crossing(5.1,4.92);
  for(const s of [-1,1]){
    const x=6.85*s;
    for(const z of [-19,-2.6,20]){
      line(V(x,0,z),V(x,6.3,z),.089,strong);block(x,3.1,z,.21,6.2,.21);
      line(V(x,5.84,z),V(x-s*.72,6.14,z),.065,strong);
      line(V(x-s*.72,6.14,z),V(x-s*1.74,6.14,z),.064,strong);
      box(x-s*1.7,6.08,z,1.08,.117,.42,dark);
      box(x-s*1.7,6.006,z,.89,.05,.358,0xffdfac,glow);
      for(let i=0;i<3;i++)line(V(x,.6+i*.34,z),V(x,.77+i*.34,z),.104,i%2?dark:gold);
    }
    for(let j=0;j<3;j++){
      const a=x+j*.12;
      cable(V(a,6.2,20),V(a,6.19,5.1),.57+j*.19);
      cable(V(a,6.19,5.1),V(a,6.2,-2.6),.35+j*.15);
      cable(V(a,6.2,-2.6),V(a,6.2,-19),.94+j*.15);
    }
    for(let j=0;j<3;j++){
      const x=s*(19+j*4.02),z=-28.35+(j%2)*3,h=10+j*2.95;
      line(V(x,0,z),V(x,h,z),1.78,0x7f817c);block(x,h/2,z,3.48,h,3.48);
      for(const y of [.31,h*.24,h*.51,h*.71,h-.22])line(V(x,y,z),V(x,y+.18,z),1.84,strong);
      line(V(x,h-.96,z),V(x,h-.39,z),1.81,rust);
      line(V(x,h,z),V(x,h+.56,z),1.41,strong);
      line(V(x,h+.56,z),V(x,h+.79,z),.195,0xff6135,glow);
    }
  }
  for(const {geometry,mat,shadow,items} of batch.values()){
    const group=new T.InstancedMesh(geometry,mat,items.length);
    items.forEach(([matrix,col],i)=>{group.setMatrixAt(i,matrix);group.setColorAt(i,col?.isColor?col:new T.Color(col));});
    group.name='Range 04 · fixtures';group.castShadow=shadow;group.receiveShadow=mat!==glow;
    group.computeBoundingSphere();scene.add(group);
  }
  return {solid,panels,spawn,ground:scene.getObjectByName('Range 04 · tidal apron')};
}
