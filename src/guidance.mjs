import {Quaternion, Euler, Vector3} from './vendor/three.module.min.js';

const radians = Math.PI / 180;
const clamp = x => Math.max(-1, Math.min(x, 1));
export function orientation({alpha,beta,gamma}, angle) {
  if (![beta,gamma].every(Number.isFinite)) return null;
  return new Quaternion().setFromEuler(new Euler(beta*radians,(alpha||0)*radians,-gamma*radians,'YXZ'))
    .multiply(new Quaternion(-Math.SQRT1_2,0,0,Math.SQRT1_2))
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,1), -angle*radians));
}

export class Guidance {
  target = 0;
  height = 0;
  pointer = null;
  rebase() {
    this.neutral = null;
    this.offset = this.target;
  }
  steer(y, rect) {
    this.target = clamp(1 - 2*(y-rect.top)/rect.height);
  }
  sample(q) {
    if (!q || this.pointer !== null) return;
    if (!this.neutral) {
      this.rebase();
      this.neutral = q.clone().invert();
    }
    const normal = new Vector3(0,0,1).applyQuaternion(this.neutral.clone().multiply(q));
    const pitch = Math.atan2(normal.y,normal.z)/radians;
    const delta = Math.sign(pitch)*Math.max(0,Math.abs(pitch)-2.5)/17.5;
    this.target = clamp(this.offset + delta);
  }
  update(dt) {
    this.height += (this.target-this.height)*(-Math.expm1(-6*dt));
    return this.height;
  }
}

export function controls(canvas, button, say) {
  const g = new Guidance();
  const move = e => {
    if (g.pointer === e.pointerId) g.steer(e.clientY,canvas.getBoundingClientRect());
  };
  canvas.onpointerdown = e => {
    if (g.pointer !== null || e.button !== 0) return;
    g.pointer = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    move(e);
  };
  canvas.onpointermove = move;
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if (g.pointer !== e.pointerId) return;
    g.pointer = null;
    g.rebase();
  };
  canvas.onkeydown = e => {
    if (['ArrowUp','ArrowDown','Home'].includes(e.key)) {
      e.preventDefault();
      g.target = e.key==='Home' ? 0 : clamp(g.target+(e.key==='ArrowUp'?.2:-.2));
      g.rebase();
    }
  };
  const sensor = window.DeviceOrientationEvent;
  if (!sensor || !isSecureContext) return g;
  const angle = () => screen.orientation?.angle ?? window.orientation ?? 0;
  let basis = angle(), settle = 0;
  function rotate() {
    basis = angle();
    settle = performance.now()+300;
    g.rebase();
  }
  screen.orientation?.addEventListener('change',rotate);
  window.addEventListener('orientationchange',rotate);
  function listen() {
    button.hidden = true;
    const timeout = setTimeout(()=>say('No tilt signal. Drag to steer.'),4000);
    window.addEventListener('deviceorientation',e=>{
      if (angle()!==basis) rotate();
      if (performance.now()<settle) return;
      const q = orientation(e,basis);
      if (!q) return;
      clearTimeout(timeout);
      g.sample(q);
      button.hidden = false;
    });
    button.textContent = 'Recenter';
    button.onclick = () => { g.target = 0; g.rebase(); };
  }
  if (!sensor.requestPermission) listen();
  else {
    button.hidden = false;
    button.onclick = async () => {
      try {
        if (await sensor.requestPermission()==='granted') return listen();
      } catch {}
      button.hidden = true;
      say('Tilt unavailable. Drag to steer.');
    };
  }
  return g;
}
