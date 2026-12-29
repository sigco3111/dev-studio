import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { LightPass, MotionPass } from './fx.js';
import { Air } from './air.js';
import { U } from './core.js';
import { loadRoom } from './room.js';
import { loadPeople, addClips, damp, wrap } from './people.js';
import { Sim, rosterLooks, STATE } from './sim.js';
import { Live } from './live.js';
import { officeFeed, hasFeed, pretendFeed } from './feed.js';
import { Screens } from './screens.js';
import { free } from './nav.js';
import { cast, face, keyOf, known as isLook } from './cast.js';
import { Who } from './who.js';
import { startWork } from './work.js';
import { Alerts } from './alerts.js';
import { Control } from './control.js';
import { You } from './you.js';
import { startUsage, tokensOf, short } from './usage.js';
import { Things, HIFI } from './fun/things.js';
import { Fun } from './fun/fun.js';
import { FunUI } from './fun/ui.js';
import { Sound } from './fun/sound.js';
import { BeanDrop } from './fun/arcade.js';
import { getJSON } from './core.js';
import { Body } from './robot/body.js';
import { Gear } from './robot/gear.js';
import { Coffee } from './robot/coffee.js';
import { Tray } from './robot/tray.js';
import { Simulated } from './robot/fleet.js';
import { roleName } from './roles.js';

const $ = (i) => document.getElementById(i),
  T = window.__test || {},
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TOTAL = +document.body.dataset.bytes;
let got = 0;
const progress = (n) => {
  got += n;
  const p = Math.min(1, got / TOTAL);
  $('bar').style.width = p * 100 + '%';
  $('mb').textContent = `${(Math.min(got, TOTAL) / 1e6).toFixed(0)} of ${(TOTAL / 1e6).toFixed(0)} MB`;
};

// ---------------------------------------------------------------- renderer
const canvas = $('view');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
} catch (e) {
  $('msg').textContent =
    'This browser could not start 3D graphics. Turn on hardware acceleration, or open the page in Chrome, Edge or Firefox on a computer.';
  throw e;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap; // core.js makes the shadows soft, and fx.js needs to read the plain depth
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.NoToneMapping;
renderer.info.autoReset = false;
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(50, 1, 0.06, 160);
scene.background = new THREE.Color(0.62, 0.62, 0.6);
const composer = new EffectComposer(
  renderer,
  new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: T.samples ?? 4 }),
);
composer.addPass(new RenderPass(scene, camera));
// soft contact shadows where people, chairs and small things touch; only at full quality and inside the room
const ao = new GTAOPass(scene, camera, 256, 256);
ao.updateGtaoMaterial({
  radius: 0.22,
  distanceExponent: 1.4,
  thickness: 0.6,
  scale: 1.15,
  samples: 14,
  distanceFallOff: 0.6,
  screenSpaceRadius: false,
});
ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, radiusExponent: 1.4, rings: 2, samples: 14 });
ao.blendIntensity = 0.72;
ao.enabled = false;
composer.addPass(ao);
{
  const draw = ao.render.bind(ao);
  ao.render = (...x) => {
    const off = [];
    const hide = (o) => {
      if (o?.visible) {
        o.visible = false;
        off.push(o);
      }
    };
    room.panes.forEach(hide);
    hide(room.view);
    hide(sim.blob);
    hide(ring);
    caps.forEach(hide);
    room.thin.forEach(hide);
    air.all.forEach(hide);
    gear?.micro?.forEach(hide);
    for (const a of sim.agents) for (const m of a.p.meshes) if (m.material.alphaTest) hide(m);
    draw(...x);
    off.forEach((o) => {
      o.visible = true;
    });
  };
}
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.05, 0.55, 1.6);
{
  // a glint on metal can be thousands of times brighter than a lamp in one single pixel. It must not glow like one
  const m = bloom.materialHighPassFilter;
  m.fragmentShader = m.fragmentShader.replace('texture2D( tDiffuse, vUv );', 'min( texture2D( tDiffuse, vUv ), vec4( 24.0 ) );');
}
composer.addPass(bloom);
const grade = new ShaderPass(
  new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: null },
      toneMappingExposure: { value: 1.2 },
      time: { value: 0 },
      asp: { value: 1 },
      day: { value: 1 },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float time,asp,day; varying vec2 vUv;
    #include <tonemapping_pars_fragment>
    float h(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
    void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb; vec2 d=(vUv-.5)*vec2(min(asp,1.6),1.); c*=1.-dot(d,d)*.34; c=AgXToneMapping(max(c,0.));
      c=clamp(c,0.,1.); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.16); c=pow(max(c,0.),vec3(1.13))*1.07;
      // shadows a little cooler, lights a little warmer; after dark more of both
      float sh=1.-smoothstep(0.,.45,l), hi=smoothstep(.35,.95,l), k=mix(1.6,1.,day); c+=vec3(-.006,.0005,.010)*sh*k*min(1.,l*9.)+vec3(.014,.004,-.014)*hi*k; c=max(c,0.);
      c=mix(c*12.92, 1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055, step(.0031308,c)); c+=(h(vUv*vec2(1920.,1080.)+fract(time)*61.)-.5)*mix(.024,.012,smoothstep(.05,.8,l)); gl_FragColor=vec4(c,1.); }`,
    toneMapped: false,
  }),
);
grade.renderToScreen = true;
composer.addPass(grade);

// ---------------------------------------------------------------- quality: starts high, steps down only if frames are slow
const Q = { level: T.q ?? 3, auto: T.q === undefined, res: 1, mirror: true, fx: true };
/** What the person chose under Picture. Everything is on until somebody turns it off. */
const LOOK = {
  quality: 'auto',
  shafts: true,
  mirrors: true,
  motion: true,
  air: true,
  soft: true,
  tags: true,
  ambience: true,
  weather: 'clear',
  theme: 'hq',
  realtime: false,
  director: false,
  brand: '',
};
try {
  Object.assign(LOOK, JSON.parse(localStorage.getItem('agent-office.picture')));
} catch {
  // private windows may refuse storage
}
const mir = new THREE.WebGLRenderTarget(8, 8, {
  type: THREE.HalfFloatType,
  generateMipmaps: true,
  minFilter: THREE.LinearMipmapLinearFilter,
});
U.tMir.value = mir.texture;
let you = null; // your own character, see you.js
function size() {
  const cap = [0, 1.0, 1.5, 2.0][Q.level];
  if (air) air.h.value = innerHeight * Q.res * (T.dpr ?? Math.min(devicePixelRatio || 1, cap));
  const w = innerWidth,
    h = innerHeight;
  const pr = (T.dpr ?? Math.min(devicePixelRatio || 1, cap)) * Q.res,
    wantS = T.samples ?? [0, 0, 2, 4][Q.level];
  if (composer.renderTarget1.samples !== wantS) {
    composer.renderTarget1.samples = composer.renderTarget2.samples = wantS;
    composer.renderTarget1.dispose();
    composer.renderTarget2.dispose();
  }
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  composer.setPixelRatio(pr);
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = you?.first ? (w < h ? 78 : 66) : w < h ? 68 : 50;
  camera.updateProjectionMatrix();
  grade.uniforms.asp.value = w / h;
  const maxMir = Q.level > 2 ? 1024 : 768,
    s = Math.min(1, maxMir / Math.max(1, w * pr));
  mir.setSize(Math.max(4, Math.round(w * pr * s)), Math.max(4, Math.round(h * pr * s)));
  Q.mirror = Q.level > 1;
  bloom.enabled = Q.level > 1;
  U.uSoft.value = Q.level > 2 && LOOK.soft ? 1 : 0;
  U.uMirLod.value = 5.0 + Math.log2(Math.max(0.4, mir.width / 1024));
}
addEventListener('resize', size);

// ---------------------------------------------------------------- camera: goals set by input, eased every frame
const cam = { t: new THREE.Vector3(8.2, 1.15, -5.6), az: 0.95, po: 1.36, d: 6.2, k: 3 },
  goal = { t: new THREE.Vector3(8.2, 1.15, -5.6), az: 0.95, po: 1.36, d: 6.2 };
let follow = null,
  tour = 0;
// eye and target in floor-plan metres (x, height, y)
const VIEWS = {
  overview: { e: [10.9, 17.6, -11], t: [10.9, 0, 5.1] },
  desks: { e: [16.5, 1.8, 5.75], t: [9.6, 0.95, 3.5] },
  meeting: { e: [5.0, 1.72, 7.0], t: [2.7, 1.1, 9.5] },
  kitchen: { e: [11.9, 1.75, 7.2], t: [8.1, 1.05, 10.1] },
  lounge: { e: [6.7, 1.6, 4.9], t: [2.1, 0.72, 2.4] },
  board: { e: [13.0, 1.72, 6.75], t: [17.6, 1.35, 7.9] },
  robots: { e: [8.35, 1.62, 7.35], t: [5.75, 1.22, 8.75] },
  lobby: { e: [18.35, 1.66, 5.05], t: [20.35, 1.2, 7.3] },
  lab: { e: [18.42, 1.72, 0.62], t: [20.95, 1.12, 3.6] },
  bench: { e: [18.85, 1.72, 2.75], t: [20.15, 1.16, 4.5] },
  probe: { e: [18.7, 1.62, 0.6], t: [20.15, 1.05, 1.75] },
  hood: { e: [20.55, 1.7, 2.75], t: [22.2, 1.42, 4.4] },
  fleet: { e: [7.35, 1.5, 8.15], t: [5.7, 1.45, 8.15] },
  cctv: { e: [17.45, 3.05, 10.45], t: [9.0, 0.92, 3.3] },
};
function look(e, t, k = 2.4) {
  const d = new THREE.Vector3(e[0] - t[0], e[1] - t[1], -(e[2] - t[2]));
  goal.t.set(t[0], t[1], -t[2]);
  goal.d = d.length();
  goal.po = Math.acos(d.y / goal.d);
  goal.az = cam.az + wrap(Math.atan2(d.x, d.z) - cam.az);
  cam.k = k;
}
function view(n) {
  ui.setFollow(false);
  follow = null;
  tour = 0;
  const v = VIEWS[n];
  let e = v.e;
  if (n === 'overview' && innerWidth < innerHeight) e = [11.4, 26, -15];
  look(e, v.t);
  mark(n);
}
const mark = (n) => {
  document.querySelectorAll('#views button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === n));
  $('cctv').hidden = n !== 'cctv';
};
const keys = {},
  drag = { on: 0, moved: 0 },
  ptr = new Map();
let pinch = 0;
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  ptr.set(e.pointerId, [e.clientX, e.clientY]);
  drag.on = 1;
  drag.moved = 0;
  drag.pan = e.button === 2 || e.shiftKey;
  if (ui.follow) ui.setFollow(false);
  ui.thing(null);
  cam.k = 11;
  tour = 0;
  canvas.focus({ preventScroll: true });
});
canvas.addEventListener('pointermove', (e) => {
  hover.x = e.clientX;
  hover.y = e.clientY;
  if (!ptr.has(e.pointerId)) return;
  const p = ptr.get(e.pointerId),
    dx = e.clientX - p[0],
    dy = e.clientY - p[1];
  ptr.set(e.pointerId, [e.clientX, e.clientY]);
  drag.moved += Math.abs(dx) + Math.abs(dy);
  cam.k = 11;
  if (ptr.size === 2) {
    const [a, b] = [...ptr.values()],
      q = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch) zoom(pinch / q);
    pinch = q;
    pan(dx / 2, dy / 2);
    return;
  }
  if (you.on && you.first) you.turn(dx, dy);
  else if (you.on && drag.pan) return;
  else if (drag.pan) pan(dx, dy);
  else {
    goal.az -= dx * 0.0052;
    goal.po = THREE.MathUtils.clamp(goal.po - dy * 0.0045, 0.18, 1.72);
  }
  if (drag.moved > 6) mark('');
});
const up = (e) => {
  ptr.delete(e.pointerId);
  if (ptr.size < 2) pinch = 0;
  if (!ptr.size) {
    drag.on = 0;
    if (drag.moved < 7 && e.type === 'pointerup') pickAt(e.clientX, e.clientY);
  }
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    if (ui.follow) ui.setFollow(false);
    zoom(Math.exp(THREE.MathUtils.clamp(e.deltaY, -120, 120) * 0.0013));
    cam.k = 9;
    tour = 0;
    mark('');
  },
  { passive: false },
);
const zoom = (f) => {
  if (you.on) {
    you.zoom(f);
    if (you.first) return;
  }
  goal.d = THREE.MathUtils.clamp(goal.d * f, 0.9, 24);
};
const pan = (dx, dy) => {
  if (you.on) return;
  follow = null;
  const s = goal.d * 0.0014,
    a = goal.az;
  goal.t.x += (-dx * Math.cos(a) - dy * Math.sin(a)) * s;
  goal.t.z += (dx * Math.sin(a) - dy * Math.cos(a)) * s;
  bound();
};
const bound = () => {
  goal.t.x = THREE.MathUtils.clamp(goal.t.x, 0.5, 22.4);
  goal.t.z = THREE.MathUtils.clamp(goal.t.z, goal.t.x > 17.5 ? -7.8 : -10.5, -0.5);
  goal.t.y = THREE.MathUtils.clamp(goal.t.y, 0, 2.6);
};
addEventListener('keydown', (e) => {
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.key !== 'Escape') return;
  if (/BUTTON|SUMMARY/.test(e.target.tagName) && e.key !== 'Escape' && !(you.on && /^([a-z]|Arrow.*|Shift)$/i.test(e.key))) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (sim?.fun?.my || document.querySelector('dialog[open]')) return;
  keys[e.key.toLowerCase()] = 1;
  if (you.on && !e.repeat && /^[ev]$/i.test(e.key)) e.key.toLowerCase() === 'e' ? you.use() : you.see(!you.first);
  if (!e.repeat && e.key.toLowerCase() === 'h') {
    LOOK.tags = !LOOK.tags;
    picked();
    ui.say(LOOK.tags ? 'Floating names on' : 'Floating names hidden');
  }
  if (e.key === 'Escape') {
    if (you.on && !sel && $('thing').hidden && $('fun').hidden) return you.leave();
    if (!$('fun').hidden) ui.open(false);
    ui.thing(null);
    select(null);
  }
  if (/^Arrow/.test(e.key)) e.preventDefault();
});
addEventListener('keyup', (e) => {
  delete keys[e.key.toLowerCase()];
});
addEventListener('blur', () => {
  for (const k in keys) delete keys[k];
});
const eye = new THREE.Vector3(),
  LO = new THREE.Vector3(0.35, 0.25, -10.7),
  HI = new THREE.Vector3(17.7, 3.05, -0.45);
// the lab is a room of its own, so the camera stays on the side of the glass it looks at
const LAB0 = new THREE.Vector3(18.3, 0.25, -4.5),
  LAB1 = new THREE.Vector3(22.6, 2.95, -0.45),
  LOB0 = new THREE.Vector3(18.25, 0.25, -7.8),
  LOB1 = new THREE.Vector3(21.1, 2.8, -5.0);
let held = null; // a camera held by a game: { e, t, side }
function moveCamera(dt) {
  if (held) {
    // the way there is eased, then the view stays put and only leans a little with the bat
    held.k = Math.min(1, held.k + dt / 1.1);
    const e = held.k * held.k * (3 - 2 * held.k);
    camera.position.lerpVectors(held.p0, held.e, e).z += held.side * 0.32 * e;
    cam.t.lerpVectors(held.t0, held.t, e);
    camera.lookAt(cam.t);
    camera.updateMatrixWorld();
    return;
  }
  if (you.on && you.camera(dt)) return;
  const f = you.on ? 0 : (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0),
    r = you.on ? 0 : (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  if (f || r) {
    if (ui.follow) ui.setFollow(false);
    follow = null;
    tour = 0;
    cam.k = 8;
    const s = 3.2 * dt,
      a = cam.az;
    goal.t.x += (-Math.sin(a) * f + Math.cos(a) * r) * s;
    goal.t.z += (-Math.cos(a) * f - Math.sin(a) * r) * s;
    bound();
    mark('');
  }
  if (tour && !calm) goal.az += dt * 0.035;
  if (follow) {
    if (follow.robot) goal.t.set(follow.p.pos.x, 1.05, follow.p.pos.z);
    else {
      follow.p.B.Spine2.getWorldPosition(goal.t);
      goal.t.y = follow.seat ? 1.0 : 1.18;
    }
  }
  const k = cam.k;
  cam.t.x = damp(cam.t.x, goal.t.x, k, dt);
  cam.t.y = damp(cam.t.y, goal.t.y, k, dt);
  cam.t.z = damp(cam.t.z, goal.t.z, k, dt);
  cam.az = damp(cam.az, goal.az, k, dt);
  cam.po = damp(cam.po, goal.po, k, dt);
  cam.d = damp(cam.d, goal.d, k, dt);
  eye.set(Math.sin(cam.po) * Math.sin(cam.az), Math.cos(cam.po), Math.sin(cam.po) * Math.cos(cam.az));
  let d = cam.d;
  const east = cam.t.x > 18.1,
    lobby = cam.t.z < -4.82,
    lo = east ? (lobby ? LOB0 : LAB0) : LO,
    hi = east ? (lobby ? LOB1 : LAB1) : HI;
  if (goal.d < 8.2)
    for (const a of ['x', 'y', 'z']) {
      const v = eye[a];
      if (v > 1e-4) d = Math.min(d, Math.max(0.4, (hi[a] - cam.t[a]) / v));
      else if (v < -1e-4) d = Math.min(d, Math.max(0.4, (lo[a] - cam.t[a]) / v));
    }
  cam.sd = cam.sd === undefined ? d : d < cam.sd ? damp(cam.sd, d, 14, dt) : damp(cam.sd, d, 6, dt);
  camera.position.copy(cam.t).addScaledVector(eye, cam.sd);
  camera.lookAt(cam.t);
  camera.updateMatrixWorld();
}

/** Goes to another view. Across the room it cuts through a short dark moment instead of flying through walls and people. */
function cut(e, t) {
  const from = camera.position,
    far = Math.hypot(from.x - e[0], from.z + e[2]);
  follow = null;
  tour = 0;
  mark('');
  const jump = () => {
    look(e, t, 1.5);
    Object.assign(cam, { az: goal.az - (calm ? 0 : 0.06), po: goal.po, d: goal.d, sd: undefined });
    cam.t.copy(goal.t);
    cam.k = 0.25;
  };
  if (far < 2.2 && !calm) return look(e, t, 1.2);
  if (T.manual) return jump();
  document.body.classList.add('cut');
  setTimeout(() => {
    jump();
    document.body.classList.remove('cut');
  }, 260);
}
/** A photo of the room from one place to another, as a small print with a white edge. */
function snap(e, t) {
  const keep = [camera.position.clone(), camera.quaternion.clone(), camera.fov, cam.t.clone()];
  camera.position.set(e[0], e[1], -e[2]);
  cam.t.set(t[0], t[1], -t[2]);
  camera.fov = 2 * Math.atan(Math.tan((27 * Math.PI) / 180) * Math.max(1, 1.5 / camera.aspect)) * (180 / Math.PI) * 0.92;
  camera.updateProjectionMatrix();
  camera.lookAt(cam.t);
  camera.updateMatrixWorld();
  reflect(true);
  ring.visible = false;
  composer.render(0);
  const w = canvas.width,
    h = canvas.height,
    k = Math.min(w / 1.5, h),
    c = document.createElement('canvas');
  c.width = 1200;
  c.height = 860;
  const x = c.getContext('2d');
  x.fillStyle = '#f8f6f0';
  x.fillRect(0, 0, 1200, 860);
  x.drawImage(canvas, (w - k * 1.5) / 2, (h - k) / 2, k * 1.5, k, 36, 36, 1128, 752);
  x.fillStyle = '#4c5452';
  x.font = '500 30px "Instrument Sans", system-ui, sans-serif';
  x.fillText('Off duty', 40, 833);
  x.textAlign = 'right';
  x.fillText(new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }), 1160, 833);
  camera.position.copy(keep[0]);
  camera.quaternion.copy(keep[1]);
  camera.fov = keep[2];
  cam.t.copy(keep[3]);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  ring.visible = !!sel;
  return c;
}

// ---------------------------------------------------------------- floor reflection
const vc = new THREE.PerspectiveCamera(),
  pl = new THREE.Plane(),
  cp = new THREE.Vector4(),
  qv = new THREE.Vector4(),
  bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
function reflect(force = false) {
  const on = Q.mirror && camera.position.y > 0.1 && camera.position.y < 3.4;
  U.uMirOn.value = on ? 1 : 0;
  if (!on) return;
  const step = Q.level > 2 ? 2 : 3;
  if (!force && reflect.ready && fc % step !== 0) return;
  reflect.ready = true;
  const p = camera.position,
    tg = cam.t;
  vc.position.set(p.x, -p.y, p.z);
  vc.up.set(0, 1, 0);
  const f = new THREE.Vector3(tg.x - p.x, -(tg.y - p.y), tg.z - p.z).add(vc.position);
  vc.lookAt(f);
  vc.updateMatrixWorld();
  vc.projectionMatrix.copy(camera.projectionMatrix);
  U.uMirM.value.copy(bias).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
  pl.set(new THREE.Vector3(0, 1, 0), -0.03).applyMatrix4(vc.matrixWorldInverse);
  cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
  const m = vc.projectionMatrix,
    e = m.elements;
  qv.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
  cp.multiplyScalar(2 / cp.dot(qv));
  e[2] = cp.x;
  e[6] = cp.y;
  e[10] = cp.z + 1;
  e[14] = cp.w;
  const off = [];
  const hide = (o) => {
    if (o?.visible) {
      o.visible = false;
      off.push(o);
    }
  };
  hide(room.room.userData.floor);
  hide(sim.blob);
  for (const g of room.panes) hide(g);
  hide(ring);
  air.all.forEach(hide);
  gear?.micro?.forEach(hide);
  renderer.setRenderTarget(mir);
  renderer.clear();
  renderer.render(scene, vc);
  renderer.setRenderTarget(null);
  off.forEach((o) => {
    o.visible = true;
  });
}

// ---------------------------------------------------------------- time of day and reflections of the room
let room,
  sim,
  scr,
  env,
  pm,
  cube,
  cubeCam,
  tod = 1,
  envDirty = 0;
const ring = new THREE.Mesh(
  new THREE.RingGeometry(0.36, 0.395, 64).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x35c7a5, transparent: true, opacity: 0.9, depthWrite: false }),
);
ring.renderOrder = 2;
ring.visible = false;
scene.add(ring);
const clockTod = () => {
  const d = new Date(),
    h = d.getHours() + d.getMinutes() / 60;
  // smooth daylight curve: dark before 5:30 / after 20:30, full brightness 9:30–16:30
  if (h <= 5.5 || h >= 20.5) return 0;
  if (h < 9.5) return (h - 5.5) / 4;
  if (h <= 16.5) return 1;
  return (20.5 - h) / 4;
};
function light(v) {
  // v: 1 = mid-morning, 0 = after dark
  tod = v;
  const w = LOOK.weather || 'clear',
    th = LOOK.theme || 'hq',
    cloud = w === 'rain' ? 0.95 : w === 'overcast' ? 0.65 : 0,
    d = Math.pow(v, 1.7),
    dayMul = th === 'noc' ? 0.42 : th === 'lab' ? 0.94 : 1;
  U.uDay.value = (0.012 + d * 0.988) * (1 - cloud * 0.36) * dayMul;
  U.uDayCol.value.setRGB(1, 1, 1).lerp(new THREE.Color(0.62, 0.78, 1.25), 1 - v);
  if (v > 0.25 && v < 0.8 && cloud < 0.5 && th === 'hq') U.uDayCol.value.multiply(new THREE.Color(1.08, 0.97, 0.86));
  if (cloud > 0) U.uDayCol.value.lerp(new THREE.Color(0.84, 0.91, 1.02), cloud * 0.65);
  if (th === 'noc') U.uDayCol.value.multiply(new THREE.Color(0.76, 0.88, 1.14));
  else if (th === 'lab') U.uDayCol.value.multiply(new THREE.Color(0.93, 1.01, 1.06));
  U.uLamp.value = (1.12 - 0.3 * v + cloud * 0.24) * (th === 'noc' ? 1.18 : th === 'lab' ? 1.08 : 1);
  const s = Math.max(0, (v - 0.22) / 0.78);
  room.sun.intensity = 8.5 * s * s * (w === 'rain' ? 0.14 : w === 'overcast' ? 0.32 : 1) * (th === 'noc' ? 0.22 : th === 'lab' ? 0.82 : 1);
  room.sun.color.setRGB(1, 0.72 + 0.17 * s, 0.44 + 0.3 * s);
  if (th === 'lab') room.sun.color.lerp(new THREE.Color(0.94, 0.98, 1.04), 0.35);
  else if (th === 'noc') room.sun.color.lerp(new THREE.Color(0.75, 0.86, 1.02), 0.45);
  room.view.material.uniforms.day.value = d;
  room.view.material.uniforms.cloud.value = cloud;
  if (room.facade) room.facade.uniforms.rain.value = w === 'rain' ? 1 : 0;
  sound.rainLevel = w === 'rain' ? 1 : 0;
  grade.uniforms.day.value = v * (1 - cloud * 0.35) * (th === 'noc' ? 0.35 : 1);
  grade.uniforms.toneMappingExposure.value = 1.14 + (1 - v) * 0.2 + cloud * 0.08 + (th === 'noc' ? 0.08 : 0);
  for (const m of room.glow) m.emissiveIntensity = m.userData.e * (m.userData.e < 1 ? 1.4 - 0.6 * v : 1) * (th === 'noc' ? 0.85 : 1);
  scr.dm.emissiveIntensity = (0.72 + 0.5 * v) * (th === 'noc' ? 1.38 : th === 'lab' ? 1.16 : 1);
  scr.board.m.material.emissiveIntensity = th === 'noc' ? 1.32 : th === 'lab' ? 1.12 : 1.0;
  scr.meet.m.material.emissiveIntensity = th === 'noc' ? 1.28 : th === 'lab' ? 1.12 : 1.0;
  envDirty = 1;
  scr.light(room.probes);
  room.door?.light(v);
  for (const q of sim.seats) q.lit = 0;
}
function captureEnv() {
  envDirty = 0;
  const old = env,
    h = [...sim.agents.map((a) => a.p.root), body.root, ...gear.cups.map((c) => c.g)].filter((o) => o.visible);
  h.push(...air.all.filter((o) => o.visible));
  h.forEach((o) => {
    o.visible = false;
  });
  room.view.material.uniforms.disc.value = 0; // the sun itself would sparkle in every reflection
  for (const g of room.panes) g.visible = false;
  ring.visible = false;
  const c = ceilHidden;
  showCeil(true);
  const mo = U.uMirOn.value;
  U.uMirOn.value = 0;
  cubeCam.position.copy(U.uEnvPos.value);
  cubeCam.update(renderer, scene);
  env = pm.fromCubemap(cube.texture);
  scene.environment = env.texture;
  old?.dispose();
  room.glass.uniforms.env.value = cube.texture;
  if (room.facade) room.facade.uniforms.env.value = cube.texture;
  U.uMirOn.value = mo;
  if (c) showCeil(false);
  room.view.material.uniforms.disc.value = 1;
  h.forEach((o) => {
    o.visible = true;
  });
  for (const g of room.panes) g.visible = true;
  ring.visible = !!sel;
}
let ceilHidden = false;
function showCeil(on) {
  ceilHidden = !on;
  for (const m of room.ceil) {
    m.material.colorWrite = on;
    m.material.depthWrite = on;
  }
}

// ---------------------------------------------------------------- picking, selection and panels
const hover = { x: -1, y: -1, a: null },
  ray = new THREE.Raycaster(),
  caps = [];
let sel = null;
const WORK = new Set(['coffee', 'robot', 'fleet', 'bench', 'hood', 'probe']); // what can be clicked on a working day too
function hit(x, y) {
  ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
  const h = ray.intersectObjects([...caps, ...things.picks.filter((o) => sim.fun || WORK.has(o.userData.thing))], false)[0];
  hover.thing = h?.object.userData.thing || null;
  return h?.object.userData.a || null;
}
let tapped = 0;
function pickAt(x, y) {
  const a = hit(x, y);
  if (you.on) return you.click(a, hover.thing, ray.ray, x, y);
  if (a) return select(a);
  if (hover.thing) return ui.thing(hover.thing, x, y);
  // two quick clicks on the floor call the robot there
  const now = performance.now(),
    o = ray.ray.origin,
    d = ray.ray.direction;
  if (now - tapped < 420 && d.y < -0.01) {
    const k = -o.y / d.y,
      px = o.x + d.x * k,
      pz = o.z + d.z * k;
    if (px > 0.3 && px < 22.6 && pz < -0.3 && pz > -10.7 && free(px, pz)) sim.tray.call(px, pz);
  }
  tapped = now;
}
function select(a) {
  if (a) {
    ui.setFollow(false);
    ui.open(false);
  }
  sel = a;
  follow = you.on ? null : a;
  ring.visible = !!a;
  document.body.classList.toggle('open', !!a);
  $('panel').hidden = !a;
  if (!a) {
    control.show(null);
    followed();
    return;
  }
  tour = 0;
  if (you.on) {
    // you're walking: the camera stays with you
    panel(true);
    if (innerWidth < 760) document.body.classList.remove('roster');
    return;
  }
  mark('');
  cam.k = 2.6;
  const seated = !!a.seat,
    off = seated ? (a.state === 'meet' || a.home?.kind === 'meet' ? 0.9 : 2.45) : 0.55;
  let best = null;
  for (const s of [1, -1])
    for (const o of [off, off + 0.5, off - 0.5, 1.6]) {
      const az = a.p.yaw + o * s,
        d = seated ? 2.5 : 3.0,
        x = a.p.pos.x + Math.sin(az) * d,
        z = a.p.pos.z + Math.cos(az) * d,
        lab = a.p.pos.x > 18 && a.p.pos.z > -4.8,
        out = lab ? Math.max(0, 18.3 - x, x - 22.5) + Math.max(0, z + 0.6, -4.4 - z) : Math.max(0, 0.5 - x, x - 17.5) + Math.max(0, z + 0.6, -10.5 - z),
        wall = (a.p.pos.x < 5.4 && a.p.pos.z < -6) !== (x < 5.4 && z < -6) ? 2 : 0,
        c = out * 3 + wall + Math.abs(wrap(az - cam.az)) * 0.12 + Math.abs(o - off) * 0.4;
      if (!best || c < best.c) best = { c, az, d };
    }
  goal.az = cam.az + wrap(best.az - cam.az);
  goal.d = best.d;
  goal.po = seated ? 1.18 : 1.36;
  followed();
  $('list')
    .querySelectorAll('button')
    .forEach((b) => b.setAttribute('aria-current', b.dataset.i == a.i));
  panel(true);
  if (innerWidth < 760) document.body.classList.remove('roster');
}
const followed = () => {
  const b = $('follow'),
    on = follow && follow === sel;
  b.setAttribute('aria-pressed', !!on);
  b.textContent = on ? 'Following' : 'Follow';
};
const el = (t, c, x) => {
  const e = document.createElement(t);
  if (c) e.className = c;
  if (x !== undefined) e.textContent = x;
  return e;
};
let last = '';
function panel(force) {
  const a = sel;
  if (!a) return;
  followed();
  $('pface').style.backgroundImage = `url(${face(a.want || a.av)})`;
  $('plook').textContent = a.off ? 'Choose who is here' : 'Change character';
  const c = sim.coffee.status(a);
  $('pcof').hidden = !c.text;
  $('pcofb').disabled = !c.can;
  if ($('pcofb').textContent !== c.text) $('pcofb').textContent = c.text;
  $('offp').hidden = !a.off;
  document.body.classList.toggle('offsel', !!a.off);
  if (a.off) return offPanel(a);
  if (a.real) return livePanel(a);
  const st = STATE[a.state],
    key = a.state + a.task + a.doing + a.log[0]?.t + (a.q ? 1 : 0);
  $('pbar').style.width = Math.round(a.prog * 100) + '%';
  $('ppc').textContent = Math.round(a.prog * 100) + '%';
  if (!force && key === last) return;
  last = key;
  $('pname').textContent = a.name;
  $('prole').textContent = roleName(a.job) || a.role;
  $('pstate').textContent = st[0];
  $('pstate').style.setProperty('--c', st[1]);
  $('ptask').textContent = a.task;
  $('pdoing').textContent = a.doing[0].toUpperCase() + a.doing.slice(1);
  $('ask').hidden = !a.q;
  if (a.q) {
    $('askq').hidden = $('askb').hidden = false;
    $('askq').textContent = a.q.q;
    const [y, n] = $('askb').children;
    y.textContent = a.q.yes;
    n.textContent = a.q.no;
  }
  $('plog').replaceChildren(
    ...a.log.slice(0, 6).map((l) => {
      const li = el('li'),
        s = Math.max(0, Math.round(sim.clock - l.t));
      li.append(el('span', '', l.text), el('time', '', s < 60 ? 'just now' : `${Math.floor(s / 60)} min ago`));
      return li;
    }),
  );
}
/** Someone off duty: a name, what they're enjoying, and what you can ask for. Nothing here comes from a session. */
function offPanel(a) {
  $('pname').textContent = a.name;
  $('prole').textContent = 'Off duty, not a session';
  $('pstate').textContent = a.says || 'Relaxing';
  $('pstate').style.setProperty('--c', STATE.off[1]);
  $('ptt').textContent = `Play table tennis with ${a.name}`;
}
function roster() {
  if (live) header();
  const W = sim.waiting || [];
  $('more').hidden = !W.length;
  if (W.length)
    $('more').textContent =
      `${W.length} more ${W.length > 1 ? 'are' : 'is'} working, but the room is full: ${W.map((x) => `${x.name} (${x.text})`).join(', ')}`;
  const offs = sim.agents.filter((a) => a.off);
  $('offs').hidden = !offs.length;
  $('offh').textContent = `Off duty (${offs.length})`;
  const need = sim.agents.filter(asks).length + (sim.waiting || []).filter((x) => x.state === 'need').length;
  if (need > (roster.wasNeed ?? need) && sound.ambienceOn) sound.fx('need', null, 0.7);
  roster.wasNeed = need;
  $('need').textContent = need ? (need > 1 ? `${need} agents need you` : '1 agent needs you') : 'Nobody is waiting on you';
  $('need').classList.toggle('on', !!need);
  $('rosterb').classList.toggle('on', !!need);
  // who needs you first, then in the order they came, helpers right under their session
  const place = (a) => (a.off ? a.i : (a.order ?? a.i)),
    boss = (a) => sim.ids?.get(a.d?.parent) || a,
    by = (a, b) =>
      (asks(b) ? 1 : 0) - (asks(a) ? 1 : 0) ||
      place(boss(a)) - place(boss(b)) ||
      (boss(a) !== a) - (boss(b) !== b) ||
      place(a) - place(b);
  people($('list'), sim.agents.filter((a) => !a.off).sort(by));
  people($('offlist'), offs.sort(by));
}
function people(L, order) {
  order.forEach((a, i) => {
    const b = a.btn,
      s = STATE[a.state];
    if (L.children[i] !== b.parentNode) L.insertBefore(b.parentNode, L.children[i]);
    if (b._s !== a.state + a.doing + a.name + a.says) {
      b._s = a.state + a.doing + a.name + a.says;
      b.children[1].textContent = a.name;
      b.classList.toggle('sub', !!a.d?.parent);
      b.children[0].style.setProperty('--c', s[1]);
      b.children[2].textContent = a.off
        ? a.says || 'Relaxing'
        : asks(a)
          ? 'Needs you'
          : a.state === 'work' || a.real
            ? a.doing[0].toUpperCase() + a.doing.slice(1)
            : s[0];
      b.classList.toggle('need', asks(a));
    }
  });
}
const asks = (a) => !!a.q || a.state === 'need',
  tv = new THREE.Vector3();
const boxes = [];
function tags() {
  boxes.length = 0;
  const working = sim.agents.some((a) => !a.off);
  for (const a of sim.agents) {
    a.p.B.Head.getWorldPosition(tv);
    a.far = (a === sel ? -9 : asks(a) ? -5 : a === hover.a ? -7 : 0) + tv.distanceTo(camera.position) - (a.shown ? 0.35 : 0);
  }
  for (const a of [...sim.agents].sort((x, y) => x.far - y.far)) {
    a.p.B.Head.getWorldPosition(tv);
    tv.y += a.seat ? 0.27 : 0.29;
    const d = tv.distanceTo(camera.position);
    tv.project(camera);
    const on = tv.z < 1 && Math.abs(tv.x) < 1.05 && Math.abs(tv.y) < 1.05,
      t = a.tag;
    const big = a === sel || a === hover.a || asks(a);
    // people with a session keep their tags; someone off duty shows theirs only up close
    const o = !on
      ? 0
      : big
        ? 1
        : !LOOK.tags
          ? 0
          : a.off && d > (working ? 4.2 : 6.5)
            ? 0
            : d < 7
              ? 1
              : d > 13 && camera.position.y < 3.4
                ? 0.0
                : 0.85;
    const X = ((tv.x + 1) / 2) * innerWidth,
      Y = ((1 - tv.y) / 2) * innerHeight,
      w = (a.tw || 90) / 2 + 2,
      vis = o && (big || !boxes.some((b) => Math.abs(b[0] - X) < b[2] + w && Math.abs(b[1] - Y) < 27));
    a.shown = !!vis;
    t.style.opacity = vis ? o : 0;
    t.style.visibility = vis ? 'visible' : 'hidden';
    if (!vis) continue;
    boxes.push([X, Y, w]);
    t.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-100%)`;
    t.style.zIndex = big ? 5 : 1;
    t.classList.toggle('full', !!big);
    const c = STATE[a.state],
      key = a.state + a.name + (a.off ? a.says : a.real ? a.doing : '');
    if (t._s !== key) {
      t._s = key;
      t.children[1].textContent = a.name;
      t.style.setProperty('--c', c[1]);
      t.children[2].textContent = a.off ? a.says || c[0] : a.real ? a.doing : c[0];
      t.classList.toggle('off', !!a.off);
      t.classList.toggle('need', a.state === 'need');
      a.tw = 0;
    }
    if (!a.tw || a.tb !== big) {
      a.tb = big;
      a.tw = t.offsetWidth;
    }
  }
}

// ---------------------------------------------------------------- start
async function start() {
  const now = !T.demo && !/[?&]demo\b/.test(location.search) && (await hasFeed());
  live = !!now;
  day = live ? 'live' : /[?&]demo=work\b/.test(location.search) ? 'work' : 'off';
  document.body.classList.toggle('live', live);
  header();
  startUsage(live);
  startWork(live);
  const all = firstLooks(now || []);
  const [r, l, rb] = await Promise.all([loadRoom(scene, progress), loadPeople(all, progress), getJSON('robot.json', progress)]);
  await addClips(l, 'play.json', progress);
  // pictures of somebody who comes in later go to the graphics card one at a time, so that nothing stutters
  l.warm = async (L) => {
    for (const t of L) {
      await new Promise((ok) => {
        const x = setTimeout(ok, 80); // a hidden page draws no frames
        requestAnimationFrame(() => (clearTimeout(x), ok()));
      });
      renderer.initTexture(t);
    }
  };
  room = r;
  lib = l;
  $('msg').textContent = 'Setting the lights';
  things = new Things(room, scene);
  gear = new Gear(things);
  body = new Body(rb, scene);
  const floating = new THREE.Group();
  scene.add(floating);
  air = new Air(floating, room.probes, room.sun);
  fx = new LightPass(camera, ao, room.sun);
  motion = new MotionPass(camera, ao);
  composer.insertPass(fx, 2);
  composer.insertPass(motion, 3);
  scr = new Screens(room, scene);
  pm = new THREE.PMREMGenerator(renderer);
  cube = new THREE.WebGLCubeRenderTarget(T.cube ?? 256, {
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  cubeCam = new THREE.CubeCamera(0.05, 160, cube);
  const cg = new THREE.CapsuleGeometry(0.3, 1.15, 3, 8),
    cm = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  join = (a) => {
    const c = new THREE.Mesh(cg, cm);
    c.userData.a = a;
    c.layers.set(3);
    scene.add(c);
    caps.push(c);
    a.cap = c;
    const t = el('div', 'tag');
    t.append(el('i'), el('b', '', a.name), el('span', '', ''));
    $('tags').append(t);
    a.tag = t;
    const li = el('li'),
      b = el('button');
    b.type = 'button';
    b.dataset.i = a.i;
    b.append(el('i'), el('b', '', a.name), el('span', '', a.role));
    b.children[0].style.backgroundImage = `url(${face(a.av)})`;
    b.onclick = () => select(a);
    li.append(b);
    $('list').append(li);
    a.btn = b;
  };
  gone = (a) => {
    if (sel === a) {
      select(null);
      if (!you.on) view('desks'); // don't leave the camera staring at the door
    }
    if (hover.a === a) hover.a = null;
    a.cap.removeFromParent();
    caps.splice(caps.indexOf(a.cap), 1);
    a.tag.remove();
    a.btn.parentNode.remove();
  };
  ray.layers.set(3);
  open(day);
  size();
  const initTod = LOOK.realtime ? clockTod() : 1;
  $('tod').value = Math.round(initTod * 100);
  light(initTod);
  sim.update(1 / 60, camera.position);
  renderer.shadowMap.needsUpdate = true;
  captureEnv();
  captureEnv();
  moveCamera(1);
  look(...Object.values(T.view || VIEWS.desks), 1.5);
  if (!T.view) {
    cam.az = goal.az - 0.5;
    cam.po = goal.po - 0.1;
    cam.d = goal.d + 1.5;
    cam.t.copy(goal.t);
  } else {
    Object.assign(cam, { az: goal.az, po: goal.po, d: goal.d, sd: undefined });
    cam.t.copy(goal.t);
  }
  $('msg').textContent = 'Warming up';
  await renderer.compileAsync(scene, camera);
  tour = T.view ? 0 : 1;
  if (live) {
    const first = new Promise((ok) => {
      stopFeed = officeFeed().start({
        onStatus: (x) => {
          if (x !== link) {
            link = x;
            header();
          }
        },
        onData: (d) => {
          offset = Date.now() - d.now;
          alerts.take(d.agents);
          take(d);
          control.take(d.control);
          ok();
        },
      });
    });
    await Promise.race([first, new Promise((ok) => setTimeout(ok, 3000))]);
  } else if (day === 'off') take({ now: Date.now(), events: 1, agents: [] });
  sim.fun?.fill();
  // an office with nobody at work opens on whatever is going on
  if (sim.fun && !T.view && !sim.real.length && sim.fun.off().length) {
    for (let i = 0; i < 40; i++) sim.update(0.05, camera.position);
    if (!calm) ui.setFollow(true);
  }
  window.office = {
    get sim() {
      return sim;
    },
    get fun() {
      return sim.fun;
    },
    ui,
    things,
    gear,
    who,
    alerts,
    control,
    you,
    cast,
    take,
    openDay,
    room,
    scene,
    camera,
    renderer,
    bloom,
    air,
    fx,
    motion,
    LOOK,
    cam,
    goal,
    view,
    look,
    select,
    light,
    Q,
    size,
    frame,
    scr,
    get agents() {
      return sim.agents;
    },
    get sel() {
      return sel;
    },
    U,
  };
  frame(0, true);
  frame(16);
  document.body.classList.add('ready');
  hello();
  if (!T.manual) requestAnimationFrame(loop);
}
let lib,
  air,
  fx,
  motion,
  things,
  gear,
  body,
  join,
  gone,
  day = 'live', // live: real agents; work: the demo's working day; off: the demo off duty
  known = new Map();
/** The looks to load before the office opens: for the sessions that run now, then for whoever is around. */
function firstLooks(agents) {
  const n = innerWidth < 760 ? 7 : 10,
    out = [],
    add = (id) => id && isLook(id) && !out.includes(id) && out.push(id);
  for (const d of agents) add(cast.wanted(keyOf({ d, real: true }), new Set(out)));
  if (!live && (day === 'work' || !cast.crew)) rosterLooks().forEach(add);
  for (const id of cast.order(cast.day)) if (out.length < Math.max(n, Math.min(14, agents.length + 1))) add(id);
  return out;
}
/** Fills the room with people: real agents, the demo's working day, or the demo off duty. */
function open(kind) {
  day = kind;
  sim = kind === 'work' ? new Sim(lib, room, scene) : new Live(lib, room, scene);
  sim.onJoin = join;
  sim.onLeave = gone;
  sim.onEvent = () => {};
  sim.onChange = (a) => {
    a.btn._s = a.tag._s = '';
    if (sel === a) panel(true);
  };
  sim.onLook = (a) => {
    if (a.you) return who.show();
    if (a.off) a.name = a.person = sim.fun.nameOf(a);
    else if (a.person) a.person = sim.fun.nameOf(a);
    a.btn.children[0].style.backgroundImage = `url(${face(a.av)})`;
    a.btn._s = a.tag._s = '';
    if (sel === a) panel(true);
    who.show();
  };
  sim.agents.forEach(join);
  sim.gear = gear;
  sim.sound = sound;
  sim.tray = new Tray(sim, things, sound);
  sim.coffee = new Coffee(sim, body, gear, { on: ui.set.coffee });
  sim.coffee.onServed = (o, c) => sim.fun?.treat(o.who, c);
  sim.coffee.onOrder = (o) => sim.demo && o.by === 'them' && o.who.emit('message.send', 'Ordered a coffee');
  gear.source = new Simulated(sim);
  if (kind === 'work') {
    new BeanDrop().draw(things.acv.getContext('2d'), 240, 200, 'Bean Drop');
    things.act.needsUpdate = true;
  }
  if (kind !== 'work') {
    sim.fun = new Fun(sim, things, sound);
    sim.fun.cam = camera;
    sim.fun.cap = innerWidth < 760 ? 7 : 10;
  }
  ui.attach(sim.fun || null, sim);
  document.body.dataset.day = kind;
  $('dayw').setAttribute('aria-pressed', kind === 'work');
  $('dayo').setAttribute('aria-pressed', kind === 'off');
}
/** The demo's switch between a working day and the office off duty. */
let opening = false;
async function openDay(kind) {
  if (live || kind === day || opening) return;
  opening = true;
  if (kind === 'work') await Promise.all(rosterLooks().map((id) => lib.load(id)));
  opening = false;
  select(null);
  ui.setFollow(false);
  held = null;
  const walking = you.on;
  you.leave();
  sim.fun?.setParty(false);
  pretend?.stop();
  sim.clear();
  U.uMood.value.set(0, U.uMood.value.y, 0);
  sound.play(null);
  open(kind);
  known = new Map();
  if (kind === 'off') {
    take({ now: Date.now(), events: 1, agents: [] });
    sim.fun.fill();
    for (let i = 0; i < 40; i++) sim.update(0.05, camera.position);
    if (!calm) ui.setFollow(true);
  } else view('desks');
  light(tod);
  header();
  if (walking) you.enter();
}
/** The newest picture of the agents, real or pretended. */
function take(d) {
  sim.feed(d);
  // say who is getting up for a new session, unless this is the first look
  if (sim.fun) {
    for (const x of d.agents)
      if (!known.has(x.id) && known.ready && sim.ids.get(x.id)?.person && !x.parent)
        ui.say(`${x.name} has started. ${sim.ids.get(x.id).person} is heading to a desk.`);
    known = new Map(d.agents.map((x) => [x.id, 1]));
    known.ready = true;
  }
  header();
}
let live = false,
  link = 'lost',
  offset = 0,
  stopFeed = null;
const TOOLS = { 'claude-code': 'Claude Code', codex: 'Codex', antigravity: 'Antigravity' };
const sound = new Sound();
let pretend = null;
function header() {
  const n = sim?.stats?.agents?.length || 0,
    h = $('mode'),
    e = $('empty');
  $('dot').className = !live ? 'demo' : link === 'live' ? 'on' : 'off';
  h.textContent = !live
    ? 'Demo with invented agents'
    : link !== 'live'
      ? 'The office program has stopped. Trying again'
      : n
        ? `Live, ${n} agent${n > 1 ? 's' : ''}`
        : sim?.fun && sim.fun.mode !== 'off'
          ? 'Live, no session is running'
          : 'Live, nobody is here yet';
  $('need').hidden = day !== 'work' && !n;
  $('pend').disabled = !n;
  e.hidden = !(live && link === 'live' && !n);
  const s = sim?.stats;
  $('emptyt').textContent =
    sim?.fun && sim.fun.mode !== 'off'
      ? 'Everyone is off duty. Start Claude Code, or send a message in an open session, and someone will head to a desk.'
      : s?.events
        ? "Everyone has gone home. Start Claude Code and they'll come back."
        : "Start Claude Code, or send a message in a session that's open, and someone will walk in.";
  $('hook').hidden = !!s?.events;
}
const ago = (ms) => {
    const s = Math.max(0, ms / 1000);
    return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)} min ago` : `${Math.floor(s / 3600)} h ago`;
  },
  lasted = (ms) => {
    const s = Math.max(0, ms / 1000);
    return s < 60
      ? `${Math.round(s)} s`
      : s < 3600
        ? `${Math.floor(s / 60)} min`
        : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
  };
function livePanel(a) {
  // what a real agent's card says; every word comes from the feed
  const d = a.d,
    st = STATE[a.state],
    now = Date.now() - offset,
    boss = d.parent && sim.stats.agents.find((x) => x.id === d.parent),
    kids = sim.stats.agents.filter((x) => x.parent === d.id),
    used = tokensOf(d.id);
  $('pname').textContent = d.name;
  $('prole').textContent = [
    TOOLS[d.source] || d.role,
    boss ? `helper of ${boss.name}` : d.account !== 'default' ? d.account : '',
    d.provider &&
    !(d.source === 'claude-code' && d.provider === 'Anthropic') &&
    !(d.source === 'codex' && d.provider === 'OpenAI')
      ? d.provider
      : '',
  ]
    .filter(Boolean)
    .join(', ');
  $('pstate').textContent = `${st[0]} for ${lasted(now - d.since)}`;
  $('pstate').style.setProperty('--c', st[1]);
  $('pth').textContent = 'Now';
  $('ptask').textContent = d.text;
  $('pdoing').textContent = d.ask ? `You asked: ${d.ask}` : '';
  $('prog').hidden = !d.tasks;
  if (d.tasks) {
    const v = Math.min(1, d.done / d.tasks);
    $('pbar').style.width = v * 100 + '%';
    $('ppc').textContent = `${d.done} of ${d.tasks}`;
  }
  control.show(live ? d : null);
  if (!live) $('ask').hidden = true;
  const f = [
    ['Role', roleName(d.job)],
    ['Folder', d.project],
    ['Model', d.model],
    ['AI service', d.provider],
    ['Tokens', used && `${short(used.in + used.write)} in, ${short(used.out)} out`],
    ['Steps taken', d.tools],
    ['Failed steps', d.errors],
    ['Helpers', kids.map((k) => k.name).join(', ')],
  ].filter((x) => x[1]);
  $('facts').hidden = false;
  $('facts').replaceChildren(...f.flatMap(([k, v]) => [el('dt', '', k), el('dd', '', String(v))]));
  $('plogh').textContent = 'Recent activity';
  $('plog').replaceChildren(
    ...d.log.slice(0, 8).map((l) => {
      const li = el('li');
      li.append(el('span', '', l.text), el('time', '', ago(now - l.ts)));
      return li;
    }),
  );
}
let prev = 0,
  ft = [],
  fn = 0;
const stats = { fps: 0, ms: 0 };
function loop(now) {
  requestAnimationFrame(loop);
  if (document.hidden) {
    prev = now;
    return;
  }
  const raw = now - (prev || now - 16);
  prev = now;
  tune(raw);
  let r = Math.min(raw, 500);
  while (r > 60) {
    frame(50, false, true);
    r -= 50;
  }
  frame(r);
}
function tune(ms) {
  if (fc < 60) return; // let initial shader & texture uploads settle before judging speed
  ft.push(ms);
  if (ft.length < 40 && !(ft.length > 8 && ft.reduce((a, b) => a + b) > 2200)) return;
  const s = [...ft].sort((a, b) => a - b),
    med = s[s.length >> 1];
  stats.ms = med;
  stats.fps = 1000 / med;
  ft = [];
  $('fps').textContent = `${Math.round(stats.fps)} frames a second, ${['', 'light', 'balanced', 'full'][Q.level]} quality`;
  if (!Q.auto || ++fn < 2) return;
  if (med > 26) {
    // step down gently one notch at a time so crisp Balanced look is preserved whenever possible
    if (Q.fx && Q.level > 2) Q.fx = false;
    else if (Q.level > 2) Q.level = 2;
    else if (sim.fun && sim.fun.cap > 7) sim.fun.cap = 7;
    else if (Q.level > 1 && med > 52) Q.level = 1;
    else if (Q.res > 0.75 && med > 52) Q.res = Math.max(0.75, Q.res - 0.15);
    else {
      $('slow').hidden = med < 90;
      return;
    }
    fn = 0;
    size();
    document.body.classList.toggle('plain', Q.level < 2);
  }
}
let acc = 0,
  tidy = 0,
  fc = 0;
function frame(ms, first, dry) {
  const dt = ms / 1000;
  fc++;
  renderer.info.reset();
  you.update(dt);
  sim.update(first ? 1 / 60 : dt, camera.position);
  ui.update(dt);
  sound.office(dt, camera.position, sim);
  if (sim.fun) sound.update(camera.position, HIFI);
  moveCamera(dt);
  gear.theme = LOOK.theme || 'hq';
  gear.update(dt, sim, camera);
  air.puffs.parent.visible = LOOK.air;
  if (LOOK.air) air.update(dt, camera.position, gear.air(sim));
  if ((tidy += dt) > 20) {
    tidy = 0;
    const used = sim.looks();
    for (const a of sim.agents) used.add(a.av);
    if (sim.fun?.next) used.add(sim.fun.next);
    lib.trim(used);
  }
  room.view.material.uniforms.t.value = calm ? 0 : air.clock = (air.clock || 0) + dt;
  if (room.facade) room.facade.uniforms.time.value = calm ? 0 : air.clock;
  room.setBlinds?.(LOOK.theme === 'noc' ? 1 : LOOK.weather === 'clear' && tod > 0.75 ? 0.22 : 0, dt);
  if (!$('cctv').hidden && fc % 15 === 0) {
    const now = new Date();
    $('cctvt').textContent = `CAM-01 · FL-04 · ${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 8)}`;
  }
  if (LOOK.director && !you.on && !sel && !drag.on && !sim.fun?.my) {
    frame.dirT = (frame.dirT || 0) - dt;
    const urgent = sim.agents.find(asks);
    if (urgent && frame.dirWho !== urgent) {
      frame.dirWho = urgent;
      frame.dirT = 14;
      look([urgent.p.pos.x + 2.4, 1.72, -urgent.p.pos.z + 2.2], [urgent.p.pos.x, 1.15, -urgent.p.pos.z], 1.8);
      mark('');
    } else if (frame.dirT <= 0) {
      frame.dirT = 16;
      const pool = sim.agents.filter((a) => !a.off && (a.state === 'work' || a.state === 'think' || a.state === 'meet'));
      const pickA = pool[(frame.dirN = ((frame.dirN || 0) + 1) % Math.max(1, pool.length))];
      if (pickA) {
        frame.dirWho = pickA;
        const side = pickA.i % 2 ? 2.5 : -2.5;
        look([THREE.MathUtils.clamp(pickA.p.pos.x + side, 1.2, 17.2), 1.75, THREE.MathUtils.clamp(-pickA.p.pos.z + 2.4, 1.2, 9.8)], [pickA.p.pos.x, 1.05, -pickA.p.pos.z], 1.3);
        mark('');
      }
    }
  }
  if (LOOK.realtime && fc % 120 === 0) {
    const ct = clockTod();
    if (Math.abs(ct - tod) > 0.01) {
      $('tod').value = Math.round(ct * 100);
      light(ct);
    }
  }
  scr.theme = LOOK.theme || 'hq';
  scr.update(first ? 1 : dt, sim);
  const hi = camera.position.y > 3.3 || camera.position.z > -0.3;
  if (hi !== ceilHidden) showCeil(!hi);
  scene.background.setRGB(0.6 * tod + 0.05, 0.6 * tod + 0.055, 0.59 * tod + 0.07);
  for (const a of sim.agents) {
    a.cap.position.set(a.p.pos.x, a.seat ? 0.7 : 0.88, a.p.pos.z);
    a.cap.updateMatrixWorld();
  }
  if (sel) {
    ring.position.set(sel.p.pos.x, 0.022, sel.p.pos.z);
    ring.material.color.set(asks(sel) ? 0xf09020 : 0x35c7a5);
  }
  const sunOn = room.sun.intensity > 0.05,
    shEvery = Q.level > 2 ? 2 : Q.level > 1 ? 3 : 4;
  if (first || (sunOn && fc % shEvery === 0)) renderer.shadowMap.needsUpdate = true;
  if (envDirty && performance.now() - (captureEnv.t || 0) > 140) {
    captureEnv.t = performance.now();
    captureEnv();
  }
  if (!dry) {
    const near = Q.level > 2 && !ceilHidden,
      fine = near && Q.fx;
    ao.enabled = Q.ao !== false && near;
    fx.haze = LOOK.shafts ? 1 : 0;
    fx.mirror = LOOK.mirrors ? 1 : 0;
    fx.time = calm ? 0 : air.clock;
    fx.enabled = ao.enabled && fine && (LOOK.shafts || LOOK.mirrors);
    motion.check(dt, ao.enabled && fine && LOOK.motion && !calm);
    reflect(first);
    grade.uniforms.time.value = calm ? 0 : (performance.now() / 1000) % 10;
    composer.render(dt);
  }
  acc += ms;
  tags();
  if (acc > 240 || first) {
    acc = 0;
    roster();
    panel();
    if (hover.x >= 0 && !drag.on) {
      hover.a = hit(hover.x, hover.y);
      if (sim.fun?.my) hover.a = hover.thing = null;
      canvas.style.cursor = hover.a || hover.thing ? 'pointer' : 'grab';
      const h = $('hint'),
        o = you.on && !hover.a && !hover.thing && !sim.fun?.my ? you.hover(ray.ray) : null;
      if (you.on && !hover.a && !hover.thing) canvas.style.cursor = o ? 'pointer' : 'default';
      h.hidden = (!hover.thing && !o?.name) || !$('thing').hidden;
      if (!h.hidden) {
        h.textContent = hover.thing ? ui.label(hover.thing) : o.name;
        h.style.transform = `translate(${hover.x + 14}px,${hover.y + 16}px)`;
      }
    }
  }
}
const ui = new FunUI(
  {
    look: (...a) => you?.on || look(...a),
    cut: (...a) => you?.on || cut(...a),
    snap,
    you: () => you,
    select: (a) => select(a),
    calm,
    coarse: matchMedia('(pointer: coarse)').matches,
    day: () => tod,
    setDay: (v) => {
      $('tod').value = Math.round(v * 100);
      light(v);
    },
    view: (n) => you?.on || view(n),
    followRobot: () => {
      select(null);
      follow = sim.coffee.as;
      goal.d = Math.min(goal.d, 3.6);
      goal.po = 1.3;
      cam.k = 2.6;
      mark('');
    },
    spot: () => ({ x: THREE.MathUtils.clamp(cam.t.x, 0.6, 17.4), z: THREE.MathUtils.clamp(cam.t.z, -10.4, -0.6) }),
    hold: (e, t, side) => {
      held ??= {
        k: calm ? 1 : 0,
        p0: camera.position.clone(),
        t0: cam.t.clone(),
        e: new THREE.Vector3(...e),
        t: new THREE.Vector3(...t),
        side: 0,
      };
      held.side = damp(held.side, side, 5, 1 / 60);
    },
    release: () => {
      if (!held) return;
      held = null;
      const d = camera.position.clone().sub(cam.t);
      cam.d = cam.sd = d.length();
      cam.po = Math.acos(d.y / cam.d);
      cam.az = Math.atan2(d.x, d.z);
    },
  },
  sound,
);
for (const [id, w] of [
  ['pwave', 'wave'],
  ['pcheer', 'cheer'],
  ['pdance', 'dance'],
])
  $(id).onclick = () => sel?.off && sim.fun.ask(sel, w);
$('pcofb').onclick = () => {
  if (sel && sim.coffee.order(sel)) panel(true);
};
$('plook').onclick = () => sel && who.open(sel.off ? null : sel);
$('people').onclick = () => who.open(null);
$('ptt').onclick = () => sel?.off && ui.tennis(sel);
$('offset').onclick = () => ui.open(true);
$('offh').onclick = () => {
  const on = $('offs').classList.toggle('shut');
  $('offh').setAttribute('aria-expanded', !on);
};
$('dayw').onclick = () => openDay('work');
$('dayo').onclick = () => openDay('off');
$('pstart').onclick = () => {
  if (day !== 'off') return;
  if (!pretend || pretend.over) pretend = pretendFeed(take);
  pretend.add();
};
$('pend').onclick = () => pretend?.end();
document.querySelectorAll('#views button').forEach((b) => (b.onclick = () => view(b.dataset.v)));
$('close').onclick = () => select(null);
$('follow').onclick = () => {
  follow = follow ? null : sel;
  followed();
};
[...$('askb').children].forEach(
  (b) =>
    (b.onclick = () => {
      if (sel) {
        sim.answer(sel, b.textContent);
        $('ask').hidden = true;
      }
    }),
);
$('need').onclick = () => {
  const a = sim.agents.filter(asks),
    b = a[(a.indexOf(sel) + 1) % a.length];
  if (b) select(b);
};
$('rosterb').onclick = () => document.body.classList.toggle('roster');
$('tod').oninput = (e) => {
  if (LOOK.realtime) {
    LOOK.realtime = false;
    picked();
  }
  light(+e.target.value / 100);
};
$('about').onclick = () => $('info').showModal();
$('pic').onclick = () => {
  picture(); // Automatic may have stepped down since
  $('picd').showModal();
};
$('picx').onclick = () => $('picd').close();
/** Applies the choices under Picture. */
function picture(fresh) {
  if (fresh && T.q === undefined) {
    Q.auto = LOOK.quality === 'auto';
    Q.level = { light: 1, balanced: 2 }[LOOK.quality] || 3;
    Q.res = 1;
    Q.fx = true;
    ft = [];
    fn = 0;
  }
  for (const b of $('picq').children) b.setAttribute('aria-pressed', b.dataset.q === LOOK.quality);
  for (const b of $('picw').children) b.setAttribute('aria-pressed', b.dataset.w === (LOOK.weather || 'clear'));
  for (const b of $('picf').children) b.setAttribute('aria-pressed', b.dataset.f === (LOOK.theme || 'hq'));
  for (const b of $('pico').querySelectorAll('input')) {
    b.checked = LOOK[b.name];
    b.disabled = Q.level < 3 && !['air', 'tags', 'ambience', 'realtime', 'director'].includes(b.name);
  }
  if ($('picbrand').value !== (LOOK.brand || '')) $('picbrand').value = LOOK.brand || '';
  const brand = (LOOK.brand || '').trim() || 'Agent office';
  document.querySelector('#side header h2').textContent = brand;
  sound.ambienceOn = LOOK.ambience !== false;
  if (room && sim) {
    const v = LOOK.realtime ? clockTod() : tod;
    if (LOOK.realtime) $('tod').value = Math.round(v * 100);
    light(v);
    room.door?.setBrand?.(brand);
    scr.brand = brand;
    scr.theme = gear.theme = LOOK.theme || 'hq';
    scr.redrawAll(sim);
    gear.drawWorldClocks?.();
  }
  document.body.classList.toggle('plain', Q.level < 2);
  size();
}
const who = new Who(() => sim);
you = new You({ sim: () => sim, cam, goal, camera, keys, ui, select, who, calm, coarse: matchMedia('(pointer: coarse)').matches, size, sound });
who.yours = () => you.set.look;
who.onYou = (id) => {
  you.set.look = id;
  you.save();
};
cast.onChange = () => sim && who.show();
const picked = (fresh) => {
  picture(fresh);
  try {
    localStorage.setItem('agent-office.picture', JSON.stringify(LOOK));
  } catch {
    // see LOOK
  }
};
$('picq').onclick = (e) => {
  if (!e.target.dataset.q) return;
  LOOK.quality = e.target.dataset.q;
  picked(true);
};
$('picw').onclick = (e) => {
  if (!e.target.dataset.w) return;
  LOOK.weather = e.target.dataset.w;
  picked();
};
$('picf').onclick = (e) => {
  if (!e.target.dataset.f) return;
  LOOK.theme = e.target.dataset.f;
  picked();
};
$('picbrand').oninput = (e) => {
  LOOK.brand = e.target.value;
  picked();
};
$('pico').onchange = (e) => {
  LOOK[e.target.name] = e.target.checked;
  picked();
};
picture(true);
const control = new Control({ say: (t) => ui.say(t) });
control.onChange = () => sel && panel(true);
const alerts = new Alerts({
  button: $('alert'),
  open: (id) => sim?.ids?.get(id) && select(sim.ids.get(id)),
  say: (t) => ui.say(t),
});
/** Says once what this is for. About shows it again. */
function hello() {
  if (window.__test) return;
  try {
    if (localStorage.getItem('agent-office.hello')) return;
    localStorage.setItem('agent-office.hello', '1');
  } catch {
    // then it shows each time
  }
  $('hello').showModal();
}
$('why').onclick = () => {
  $('info').close();
  $('hello').showModal();
};
$('hellox').onclick = () => $('hello').close();
$('helloa').onclick = () => {
  $('hello').close();
  if (!alerts.on) alerts.set(true);
};
$('infox').onclick = () => $('info').close();
start().catch((e) => {
  console.error(e);
  $('msg').textContent = 'The office could not load. Reload the page to try again.';
});
