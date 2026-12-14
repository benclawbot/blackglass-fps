// BLACKGLASS · first-person locomotion. Units: metres, radians, seconds.
export function createMovement(THREE, {camera, canvas, solids = () => [], spawn, fire, reload}) {
  const doc = canvas.ownerDocument;
  const win = doc.defaultView;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
  const radius = .32, boundary = 34, eye = 1.62;
  const feet = new THREE.Vector3();
  const keys = new Set();
  const controls = new Set(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight',
    'ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyR']);
  let active = false, yaw = 0, pitch = 0, vx = 0, vz = 0;
  let phase = 0, sway = 0, lean = 0, move = null, view = null;
  let motion = !win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const coarse = win.matchMedia?.('(pointer: coarse)').matches;
  const oldTouch = canvas.style.touchAction;
  canvas.style.touchAction = 'none';

  // A floating movement pad follows the first left-hand contact. It never
  // intercepts a second finger on the view or on a HUD control.
  const base = doc.createElement('div');
  const knob = doc.createElement('div');
  base.setAttribute('aria-hidden','true');
  base.style.cssText = 'position:absolute;z-index:3;pointer-events:none;display:none;box-sizing:border-box;transform:translate(-50%,-50%);border-radius:50%;border:1px solid #ffe7c07a;box-shadow:inset 0 0 0 5px #0002;background:#0a0d1050';
  knob.style.cssText = 'position:absolute;left:50%;top:50%;margin:-15px;border-radius:50%;width:28px;height:28px;border:1px solid #ffe7c0bb;background:#f1d9bb36;will-change:transform';
  base.append(knob);
  canvas.parentElement.append(base);
  const padSize = () => clamp(Math.min(canvas.clientWidth,canvas.clientHeight)*.113,36,56);
  function showPad() {
    const r = move?.r ?? padSize();
    base.style.display = active && (coarse || move) ? 'block' : 'none';
    base.style.opacity = move ? '1' : '.54';
    base.style.width = base.style.height = (2*r+24)+'px';
    base.style.left = move ? move.x+'px' : 'max(84px, calc(env(safe-area-inset-left) + 76px))';
    base.style.top = move ? move.y+'px' : 'calc(100% - max(139px, env(safe-area-inset-bottom) + 129px))';
    knob.style.transform = 'translate(0,0)';
  }
  const detach = [];
  function on(el, type, fn) {
    el.addEventListener(type, fn);
    detach.push(() => el.removeEventListener(type, fn));
  }
  function reflect() {
    const amplitude = motion ? sway : 0;
    camera.position.set(feet.x, feet.y+eye+.014*Math.sin(phase*2)*amplitude, feet.z);
    camera.rotation.set(pitch, yaw, motion ? lean+.0035*amplitude*Math.sin(phase) : 0, 'YXZ');
  }
  function look(dx, dz, sensitivity) {
    yaw = (yaw - dx*sensitivity) % (Math.PI*2);
    pitch = clamp(pitch - dz*sensitivity, -1.38, 1.38);
    reflect(); // The next pulse sees this input even between render ticks.
  }
  function clearInput() {
    keys.clear();
    const oldMove = move, oldView = view;
    move = view = null;
    for (const p of [oldMove,oldView]) {
      if (p && canvas.hasPointerCapture?.(p.id)) canvas.releasePointerCapture(p.id);
    }
    vx = vz = sway = lean = 0;
    showPad();
  }
  function reset() {
    clearInput();
    const s = (typeof spawn === 'function' ? spawn() : spawn) || {};
    feet.set(clamp(s.x ?? s[0] ?? 0, -boundary,boundary), s.y ?? s[1] ?? 0,
      clamp(s.z ?? s[2] ?? 23, -boundary,boundary));
    yaw = s.yaw ?? 0;
    pitch = clamp(s.pitch ?? 0, -1.38, 1.38);
    phase = 0;
    reflect();
  }
  function lock() {
    if (!canvas.requestPointerLock || doc.pointerLockElement) return;
    // Sandboxed iframes can reject synchronously or asynchronously. Drag
    // aiming remains functional with either kind of rejection.
    try { canvas.requestPointerLock()?.catch?.(() => {}); } catch {}
  }
  function start() {
    if (active) return;
    active = true;
    showPad();
    if (win.matchMedia?.('(pointer: fine)').matches) lock();
  }
  function stop() {
    active = false;
    clearInput();
    if (doc.pointerLockElement === canvas) doc.exitPointerLock?.();
  }
  on(doc,'pointerlockchange',() => {
    if (doc.pointerLockElement === canvas && !active) doc.exitPointerLock?.();
    if (doc.pointerLockElement !== canvas) clearInput();
  });
  on(win, 'blur', clearInput);
  on(win, 'resize', clearInput);
  on(doc,'visibilitychange', () => { if (doc.hidden) clearInput(); });
  on(win,'keydown', e => {
    if (!active || !controls.has(e.code) || e.altKey || e.ctrlKey || e.metaKey ||
        e.target?.isContentEditable || /^(SELECT|INPUT|TEXTAREA)$/.test(e.target?.tagName)) return;
    if (e.code === 'Space' && e.target?.tagName === 'BUTTON' && e.target.offsetParent) return;
    e.preventDefault();
    if (e.repeat || keys.has(e.code)) return;
    keys.add(e.code);
    if (e.code === 'Space') fire?.();
    if (e.code === 'KeyR') reload?.();
  });
  on(win,'keyup', e => keys.delete(e.code));
  on(canvas,'contextmenu', e => { if (active) e.preventDefault(); });
  on(doc,'mousemove', e => {
    if (active && doc.pointerLockElement === canvas && (e.movementX || e.movementY)) {
      look(e.movementX || 0, e.movementY || 0, .00224);
    }
  });
  on(canvas, 'pointerdown', e => {
    if (!active || e.button !== 0) return;
    e.preventDefault();
    const mouse = e.pointerType === 'mouse';
    if (mouse && doc.pointerLockElement === canvas) { fire?.(); return; }
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX-rect.left, y = e.clientY-rect.top;
    if (!mouse && x < rect.width*.45) {
      if (move) return;
      move = {id:e.pointerId, x,y, r:padSize(), dx:0,dy:0};
      showPad();
    } else {
      if (view) return;
      view = {id:e.pointerId, x:e.clientX,y:e.clientY, mouse, travel:0,
        sens:mouse ? .004 : clamp(2.3/Math.min(rect.width,rect.height),.0033,.007)};
    }
    try { canvas.setPointerCapture(e.pointerId); } catch {}
  });
  on(win, 'pointermove', e => {
    if (!active || doc.pointerLockElement === canvas) return;
    if (e.pointerId === move?.id) {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX-rect.left-move.x, y = e.clientY-rect.top-move.y;
      const d = Math.hypot(x,y);
      const rate = clamp((d-4)/(move.r-4),0,1) / Math.max(d,1);
      move.dx = x*rate; move.dy = y*rate;
      knob.style.transform = 'translate('+(move.dx*move.r)+'px,'+(move.dy*move.r)+'px)';
    } else if (e.pointerId === view?.id) {
      const x = e.clientX-view.x, y = e.clientY-view.y;
      view.x = e.clientX; view.y = e.clientY;
      view.travel += Math.hypot(x,y);
      look(x,y,view.sens);
    }
  });
  function release(e) {
    if (move?.id === e.pointerId) { move = null; showPad(); }
    if (view?.id === e.pointerId) {
      const tap = active && view.mouse && view.travel < 5 && e.type === 'pointerup';
      view = null;
      if (tap) { lock(); fire?.(); }
    }
  }
  on(win,'pointerup',release);
  on(win,'pointercancel',release);
  on(canvas,'lostpointercapture',release);

  // Horizontal capsule slice against the CURRENT list, not a cached level
  // collider: gaps in broken walls become traversable on the very next tick.
  function resolve(boxes) {
    for (let pass=0;pass<3;pass++) {
      let pushed = false;
      for (let i=0;i<boxes.length;i++) {
        const b = boxes[i];
        if (!b) continue;
        const a = b.min, c = b.max;
        if (c.y <= feet.y+.16 || a.y >= feet.y+1.78 ||
            feet.x+radius<=a.x || feet.x-radius>=c.x ||
            feet.z+radius<=a.z || feet.z-radius>=c.z) continue;
        const dx = feet.x-clamp(feet.x,a.x,c.x), dz = feet.z-clamp(feet.z,a.z,c.z);
        const d2 = dx*dx + dz*dz;
        if (d2 >= radius*radius-1e-10) continue;
        let nx=0,nz=0,depth=radius;
        if (d2>1e-12) {
          const d=Math.sqrt(d2);
          nx=dx/d; nz=dz/d; depth-=d;
        } else {
          // A moving collider can appear around a stationary player.
          const left=feet.x-a.x, right=c.x-feet.x, back=feet.z-a.z, front=c.z-feet.z;
          const min=Math.min(left,right,back,front);
          if (min===left) nx=-1;
          else if (min===right) nx=1;
          else if (min===back) nz=-1;
          else nz=1;
          depth+=min;
        }
        feet.x+=nx*depth; feet.z+=nz*depth;
        const into=Math.min(0,vx*nx+vz*nz);
        vx-=into*nx; vz-=into*nz;
        pushed=true;
      }
      feet.x=clamp(feet.x,-boundary,boundary);
      feet.z=clamp(feet.z,-boundary,boundary);
      if (!pushed) break;
    }
  }
  function update(dt) {
    if (!active || !Number.isFinite(dt) || dt<=0) return;
    dt = Math.min(dt,.1);
    const held = k => keys.has(k) ? 1 : 0;
    const x = held('KeyD')-held('KeyA')+(move?.dx ?? 0);
    const f = Math.max(held('KeyW'),held('ArrowUp'))-Math.max(held('KeyS'),held('ArrowDown'))-(move?.dy ?? 0);
    yaw += (held('ArrowLeft')-held('ArrowRight'))*dt*1.9;
    const pace = held('ShiftLeft') || held('ShiftRight') ? 6.2 : 4.35;
    const scale = pace/Math.max(1,Math.hypot(x,f));
    const sn=Math.sin(yaw), cs=Math.cos(yaw);
    const gain = 1-Math.exp(-(f||x ? 17:24)*dt);
    vx += ((cs*x-sn*f)*scale-vx)*gain;
    vz += ((-sn*x-cs*f)*scale-vz)*gain;
    const ox=feet.x, oz=feet.z, boxes=solids() ?? [];
    const steps=Math.max(1,Math.ceil(Math.hypot(vx,vz)*dt/(radius*.65)));
    for (let n=0;n<steps;n++) {
      feet.x+=vx*dt/steps; feet.z+=vz*dt/steps;
      resolve(boxes);
    }
    const distance=Math.min(pace*dt,Math.hypot(feet.x-ox,feet.z-oz));
    phase=(phase+distance*2.75) % (Math.PI*2);
    const damping=1-Math.exp(-10*dt);
    sway+=(Math.min(1,distance/(4.35*dt))-sway)*damping;
    lean+=(-.009*clamp((cs*vx-sn*vz)/4.35,-1,1)-lean)*damping;
    reflect();
  }
  reset();
  return {
    feet, get active(){return active;}, update, reset, start, stop,
    setMotion(enabled){ motion=!!enabled; reflect(); },
    dispose(){
      stop();
      for (const off of detach) off();
      base.remove(); canvas.style.touchAction=oldTouch;
    }
  };
}
