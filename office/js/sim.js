// People in the room: walking, sitting, standing and simple errands (Office), and the invented day of the demo (Sim).
// live.js puts real agents in the same room.
import * as THREE from 'three';
import { Person, damp, wrap } from './people.js';
import { cast } from './cast.js';
import { route, free, blockDisc } from './nav.js';
import { solder, stop as leaveBench, SPOT as BENCHSPOT } from './robot/bench.js';
import { PROBE, TABLE as LABTABLE } from './robot/lab.js';

const R = Math.random,
  U = (a, b) => a + R() * (b - a),
  pick = (a) => a[Math.floor(R() * a.length)];
export const ROSTER = [
  {
    name: 'Mira',
    role: 'Research',
    av: 'Female_Adult_09',
    desk: 0,
    tasks: [
      ['Compare vector databases', 'reading docs'],
      ['Summarise user interviews', 'tagging quotes'],
    ],
  },
  {
    name: 'Idris',
    role: 'Backend',
    av: 'Male_Adult_12',
    desk: 1,
    tasks: [
      ['Add retry logic to the job queue', 'editing queue.ts'],
      ['Speed up the search endpoint', 'profiling queries'],
    ],
  },
  {
    name: 'Hana',
    role: 'Frontend',
    av: 'Female_Adult_14',
    desk: 2,
    tasks: [
      ['Rebuild the settings screen', 'editing Settings.tsx'],
      ['Fix focus order in the menu', 'running the browser'],
    ],
  },
  {
    name: 'Tom',
    role: 'Embedded software',
    job: 'embedded',
    av: 'Male_Adult_08',
    desk: 3,
    tasks: [
      ['Fix the motor controller timeout', 'stepping through the firmware'],
      ['Bring up the new sensor board', 'flashing the dev board'],
    ],
  },
  {
    name: 'Lena',
    role: 'Design',
    av: 'Female_Adult_05',
    desk: 4,
    tasks: [
      ['Draw the empty states', 'exporting frames'],
      ['Tidy the icon set', 'comparing versions'],
    ],
  },
  {
    name: 'Omar',
    role: 'Fleet management',
    job: 'fleet',
    av: 'Male_Adult_02',
    desk: 5,
    tasks: [
      ['Plan the robots\' charging times', 'comparing battery curves'],
      ['Look into a blocked route', 'replaying the robot\'s path'],
    ],
  },
  {
    name: 'Priya',
    role: 'Review',
    av: 'Female_Adult_15',
    desk: 6,
    tasks: [
      ['Review the job queue change', 'reading the diff'],
      ['Check the release notes', 'leaving comments'],
    ],
  },
  {
    name: 'Ben',
    role: 'Electronics',
    job: 'electronics',
    av: 'Male_Adult_14',
    desk: 7,
    tasks: [
      ['Design the battery monitor board', 'routing the power traces'],
      ['Find the noise on the sensor line', 'comparing scope captures'],
    ],
  },
  {
    name: 'Noor',
    role: 'Documentation',
    av: 'Female_Adult_06',
    desk: null,
    tasks: [
      ['Write the quick-start guide', 'drafting section 3'],
      ['Update the API reference', 'checking examples'],
    ],
  },
  {
    name: 'Theo',
    role: 'Planning',
    av: 'Business_Male_06',
    desk: null,
    tasks: [
      ['Plan the next release', 'ordering the backlog'],
      ['Split the import project', 'writing tickets'],
    ],
  },
];
const ASK = {
  Omar: { q: 'The new charging plan works in the simulation. Should both robots use it?', yes: 'Use it', no: 'Not yet' },
  Idris: { q: 'This change edits a shared table. Should I run the migration?', yes: 'Run it', no: 'Hold off' },
  Ben: { q: 'The board layout is ready. Should I order five samples?', yes: 'Order them', no: 'Wait' },
};
export const STATE = {
  work: ['Working', '#1f8f6b'],
  think: ['Thinking', '#3b7dd8'],
  walk: ['On the move', '#7a8a8c'],
  meet: ['In a meeting', '#8a63c9'],
  talk: ['Talking', '#8a63c9'],
  rest: ['Idle', '#9aa5a5'],
  need: ['Needs you', '#e07b00'],
  failed: ['Stopped by an error', '#c23b2e'],
  quiet: ['No news', '#87908f'],
  off: ['Off duty', '#e7a977'], // not an agent: see fun/fun.js
};
export const PLACES = {
  // standing spots: x, y (plan), facing direction
  coffee: [
    [7.2, 10.0, 0, 1],
    [7.9, 9.55, 0.2, 1],
  ],
  island: [
    [10.5, 8.7, -1, 0],
    [8.2, 9.5, 0.1, -1],
    [9.5, 9.5, 0, -1],
  ],
  shelf: [
    [12.9, 10.28, 0, 1],
    [14.6, 10.28, 0, 1],
    [15.2, 10.2, -0.4, 1],
  ],
  board: [
    [16.85, 7.0, 1, 0.1],
    [16.9, 8.15, 1, -0.1],
  ],
  fleet: [
    [7.0, 8.55, -1, -0.1],
    [6.95, 7.55, -1, 0.35],
  ],
  bench: [BENCHSPOT],
  probe: [PROBE],
  window: [
    [6.3, 0.75, 0, -1],
    [11, 0.75, 0, -1],
  ],
};
export const yawOf = (fx, fy) => Math.atan2(fx, -fy); // plan direction -> three.js yaw

export class Agent {
  constructor(o, i, sim) {
    Object.assign(this, o);
    this.i = i;
    this.sim = sim;
    this.p = new Person(sim.lib, o.av, sim.scene, sim.R.probes);
    this.log = [];
    this.state = 'work';
    this.task = o.tasks[0][0];
    this.doing = o.tasks[0][1];
    this.prog = U(0.15, 0.7);
    this.tn = 0;
    this.q = null;
    this.spd = 0;
    this.radius = 0.3;
  }
  set(state, doing) {
    this.state = state;
    if (doing) this.doing = doing;
  }
  emit(type, text) {
    this.log.unshift({ t: this.sim.clock, type, text });
    if (this.log.length > 14) this.log.pop();
    this.sim.onEvent?.(this, type, text);
  }
  nextTask() {
    this.tn++;
    const t = this.tasks[this.tn % this.tasks.length];
    this.emit('task.done', `Finished: ${this.task}`);
    this.task = t[0];
    this.doing = t[1];
    this.prog = 0.04;
    this.emit('task.start', `Started: ${t[0]}`);
  }
}

const GLOW = new THREE.Vector3(0.5, 0.62, 0.66);
export class Office {
  constructor(lib, room, scene) {
    this.lib = lib;
    this.R = room;
    this.scene = scene;
    this.clock = 0;
    this.speed = 1;
    this.pausedNeed = 0;
    this.out = 0;
    this.seats = room.layout.seats.map((s) => {
      const back = s.kind === 'desk' ? 0.03 : 0.02,
        x = s.p[0] - s.f[0] * back,
        y = s.p[1] - s.f[1] * back,
        ch = room.makeChair(s.kind === 'desk' ? null : [0.42, 0.4, 0.37]);
      const o = { ...s, x, z: -y, yaw: yawOf(s.f[0], s.f[1]), chair: ch, slide: 1, slideT: 1, off: U(-0.5, 0.5), who: null };
      if (s.kind === 'desk') {
        const c = Math.cos(s.rz),
          k = Math.sin(s.rz),
          w = (a, b) => [s.origin[0] + a * c - b * k, s.origin[1] + a * k + b * c],
          q = w(-0.02, 0.17),
          sc = w(0, 0.56);
        o.keys = {
          p: new THREE.Vector3(q[0], 0.7405, -q[1]),
          fwd: new THREE.Vector3(s.f[0], 0, -s.f[1]),
          right: new THREE.Vector3(s.f[1], 0, s.f[0]),
        };
        o.screen = new THREE.Vector3(sc[0], 1.08, -sc[1]);
      }
      blockDisc(x - s.f[0] * 0.1, -(y - s.f[1] * 0.1), 0.28);
      return o;
    });
    this.sofas = [
      { x: 0.98, y: 2.35, f: [1, 0], h: 0 },
      { x: 4.5, y: 3.43, f: [-0.93, 0.34] },
      { x: 12.98, y: 9.3, f: [0.33, -0.94] },
    ].map((s) => ({ ...s, z: -s.y, yaw: yawOf(...s.f), who: null }));
    this.agents = [];
    this.busy = {};
    this.gear = this.coffee = this.tray = null; // benches and cups, the coffee robot, the tray robot: see robot/
    this.shadows();
  }
  /** Takes the people, chairs and loose things out of the room again, for a switch to another kind of day. */
  clear() {
    this.coffee?.end();
    this.gear?.noKits();
    for (const a of [...this.agents]) this.drop(a);
    for (const s of this.seats) {
      s.chair.removeFromParent();
      s.laptop?.removeFromParent();
    }
    this.blob.removeFromParent();
  }
  /** Everybody with a body: the people, and you if you walk around (you.js). Nothing that counts agents may use this. */
  get all() {
    return this.you ? [...this.agents, this.you] : this.agents;
  }
  /** Looks that somebody has, or is about to get. */
  looks(but = null) {
    return new Set(this.all.filter((a) => a !== but).map((a) => a.want || a.av));
  }
  /** Gives somebody another look. It changes as soon as it's loaded and nothing is in the way. */
  look(a, id) {
    a.want = id === a.av ? null : id;
    if (a.want)
      this.lib.load(id).then((ok) => {
        if (!ok && a.want === id) a.want = null;
      });
  }
  change(a) {
    if (!this.lib.has(a.want) || !a.p.can(a.want)) return;
    a.av = a.want;
    a.want = null;
    a.p.wear(a.av);
    this.onLook?.(a);
  }
  drop(a) {
    this.hold(a, null);
    a.p.hook = null;
    a.p.root.removeFromParent();
    a.p.mixer.stopAllAction();
    for (const m of a.p.meshes) {
      m.material.dispose();
      m.skeleton?.dispose();
    }
    if (a.you) return;
    this.agents.splice(this.agents.indexOf(a), 1);
    this.onLeave?.(a);
  }
  // ---- building blocks; each is a generator that yields once per frame and receives dt
  *wait(s) {
    let t = 0;
    while (t < s) t += yield;
  }
  *walk(a, x, z, yaw = null) {
    const p = a.p;
    a.set('walk');
    const still = () =>
      (this.bodies || this.agents)
        .filter((o) => o !== a && !o.seat && o.spd < 0.15 && Math.hypot(o.p.pos.x - x, o.p.pos.z - z) > 0.5)
        .map((o) => o.p.pos);
    let pts = route(p.pos.x, p.pos.z, x, z, still()),
      k = 1,
      plan = 0,
      dt = yield,
      stuck = 0,
      slow = 0;
    const top = (p.g === 'm' ? 1.18 : 1.2) * (a.hurry || 1),
      clip = 'walk',
      ref = p.C[clip].speed;
    let started = false,
      px = p.pos.x,
      pz = p.pos.z,
      hold = 0,
      pass = 0;
    p.lookT = 0;
    p.ikT = 0;
    p.talking = false;
    for (;;) {
      // aim a little ahead along the path so corners are rounded
      let ax = pts[k].x,
        az = pts[k].z,
        d = Math.hypot(ax - p.pos.x, az - p.pos.z);
      while (k < pts.length - 1 && d < 0.32) {
        k++;
        ax = pts[k].x;
        az = pts[k].z;
        d = Math.hypot(ax - p.pos.x, az - p.pos.z);
      }
      const last = k === pts.length - 1,
        want = Math.atan2(ax - p.pos.x, az - p.pos.z),
        err = wrap(want - p.yaw);
      if (last && (d < 0.05 || (d < 0.45 && (slow += a.spd < 0.2 ? dt : -dt) > 1.6))) break;
      // keep to the right and slow down when somebody is in front
      let block = 1,
        side = 0;
      for (const o of this.bodies || this.agents)
        if (o !== a) {
          const dx = o.p.pos.x - p.pos.x,
            dz = o.p.pos.z - p.pos.z,
            r = Math.hypot(dx, dz);
          if (r < 1.25 && !o.seat) {
            const f = (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / r;
            if (f > 0.3) {
              side -= (1.25 - r) * 1.1;
              if (o.robot && a.hurry > 1) side *= 0.5; // no robot holds up somebody on the way to a session
              else if (r < 0.62) block = Math.min(block, o.i < a.i ? 0.12 : 0.7);
            }
          }
        }
      // two people who keep giving way to each other: after a moment one simply goes on
      if (Math.hypot(p.pos.x - px, p.pos.z - pz) > 0.3) {
        px = p.pos.x;
        pz = p.pos.z;
        hold = 0;
      } else if ((hold += dt) > 1.8) {
        hold = 0;
        pass = 1.8;
      }
      if ((pass -= dt) > 0) {
        block = 1;
        side *= 0.25;
      }
      let v = top * Math.min(1, last ? d / 0.55 + 0.12 : 1) * Math.max(0.12, 1 - Math.abs(err) * 0.85) * block;
      a.spd = damp(a.spd, v, v > a.spd ? 3.2 : 6, dt);
      p.setYaw(
        p.yaw + THREE.MathUtils.clamp(wrap(err + side), -3.4 * dt, 3.4 * dt) * Math.min(1, 0.25 + Math.abs(err) * 1.6 + 0.5),
      );
      let nx = p.pos.x + Math.sin(p.yaw) * a.spd * dt,
        nz = p.pos.z + Math.cos(p.yaw) * a.spd * dt;
      if (!free(nx, nz) && free(p.pos.x, p.pos.z)) {
        nx = p.pos.x + ((ax - p.pos.x) / d) * a.spd * dt;
        nz = p.pos.z + ((az - p.pos.z) / d) * a.spd * dt;
      }
      // around the coffee robot, not through it
      const c = this.coffee?.g.pos,
        rc = c ? Math.hypot(nx - c.x, nz - c.z) : 9;
      if (rc < 0.46 && rc > 0.01 && !(last && d < 0.45)) {
        const e = Math.min(0.46 - rc, 0.5 * dt) / rc,
          // sideways too, so that nobody pushes straight against it
          s = (nx - c.x) * Math.cos(p.yaw) - (nz - c.z) * Math.sin(p.yaw) < 0 ? -1 : 1,
          ox = nx + (nx - c.x) * e + Math.cos(p.yaw) * s * 0.35 * dt,
          oz = nz + (nz - c.z) * e - Math.sin(p.yaw) * s * 0.35 * dt;
        if (free(ox, oz)) [nx, nz] = [ox, oz];
      }
      const mix = last ? Math.max(0, 1 - d / 0.5) : 0;
      p.pos.x = nx + (ax - nx) * mix * Math.min(1, 5 * dt);
      p.pos.z = nz + (az - nz) * mix * Math.min(1, 5 * dt);
      if (a.spd > 0.1 || !started) {
        p.play(clip, { fade: 0.28, rate: Math.max(0.55, a.spd / ref) });
        started = true;
      }
      stuck += dt;
      if (stuck > 40) {
        p.pos.x = x;
        p.pos.z = z;
        break;
      }
      if ((plan += dt) > 1.4 && !last) {
        plan = 0;
        if ((this.bodies || this.agents).some((o) => o !== a && !o.seat && Math.hypot(o.p.pos.x - p.pos.x, o.p.pos.z - p.pos.z) < 2.4)) {
          pts = route(p.pos.x, p.pos.z, x, z, still());
          k = 1;
        }
      }
      dt = yield;
    }
    a.spd = 0;
    if (yaw !== null) yield* this.face(a, yaw);
    else p.play('idle', { fade: 0.3 });
  }
  *face(a, yaw) {
    const p = a.p;
    let e = wrap(yaw - p.yaw);
    if (Math.abs(e) > 0.5) p.play('walk', { fade: 0.2, rate: 0.6 });
    else p.play('idle', { fade: 0.3 });
    let dt = yield,
      w = 0;
    for (;;) {
      e = wrap(yaw - p.yaw);
      if (Math.abs(e) < 0.015) break;
      w = damp(w, THREE.MathUtils.clamp(e * 4, -2.6, 2.6), 10, dt);
      p.setYaw(p.yaw + w * dt);
      if (Math.abs(e) < 0.35) p.play('idle', { fade: 0.35 });
      dt = yield;
    }
    p.setYaw(yaw);
  }
  *settle(a, s) {
    let t = 0;
    const p = a.p,
      x = p.pos.x,
      z = p.pos.z,
      y = p.yaw;
    while (t < 1) {
      t = Math.min(1, t + (yield) / 0.22);
      const e = t * t * (3 - 2 * t);
      p.pos.x = x + (s.x - x) * e;
      p.pos.z = z + (s.z - z) * e;
      p.setYaw(y + wrap(s.yaw - y) * e);
    }
  }
  *sit(a, s) {
    s.who = a;
    const p = a.p,
      L = p.startFor('sitDownL', s.x, s.z, s.yaw),
      Q = p.startFor('sitDownR', s.x, s.z, s.yaw),
      ok = (q) => free(q.x, q.z) && !(this.bodies || this.agents).some((o) => o !== a && Math.hypot(o.p.pos.x - q.x, o.p.pos.z - q.z) < 0.5);
    const dl = Math.hypot(L.x - p.pos.x, L.z - p.pos.z) + (ok(L) ? 0 : 50),
      dr = Math.hypot(Q.x - p.pos.x, Q.z - p.pos.z) + (ok(Q) ? 0 : 50),
      left = dl <= dr,
      st = left ? L : Q;
    yield* this.walk(a, st.x, st.z, st.yaw);
    yield* this.settle(a, st);
    p.move(left ? 'sitDownL' : 'sitDownR', 1.25);
    while (p.mv) {
      if (p.mv.k > 0.52) s.slideT = 0;
      yield;
    }
    p.pos.x = s.x;
    p.pos.z = s.z;
    p.setYaw(s.yaw);
    a.seat = s;
    s.slideT = 0;
    p.keys = s.keys;
    p.play('sit', { fade: 0.3 });
    yield* this.wait(0.3);
  }
  *stand(a) {
    const s = a.seat,
      p = a.p;
    if (!s) return;
    p.ikT = 0;
    p.lookT = 0;
    p.talking = false;
    if (s.soft) {
      p.move('sofaUp', 1.2);
      while (p.mv) yield;
    } else {
      yield* this.wait(0.25);
      const l = this.standSide(a, s);
      s.slideT = 0.8;
      p.move(l, 1.3);
      while (p.mv) yield;
      s.slideT = 1;
    }
    if (s.who === a) s.who = null; // a session may have taken it in the meantime
    a.seat = null;
    if (a.state === 'walk') a.set('think', 'planning the next step');
    p.play('idle', { fade: 0.25 });
    yield* this.wait(0.15);
  }
  standSide(a, s) {
    const c = Math.cos(s.yaw),
      k = Math.sin(s.yaw),
      e = (n) => {
        const q = a.p.C[n].end,
          x = q[0] / 100,
          z = q[1] / 100;
        return [s.x + x * c + z * k, s.z - x * k + z * c];
      },
      L = e('standUpL'),
      Q = e('standUpR'),
      bad = ([x, z]) =>
        (free(x, z) ? 0 : 1) + ((this.bodies || this.agents).some((o) => o !== a && Math.hypot(o.p.pos.x - x, o.p.pos.z - z) < 0.55) ? 2 : 0);
    return bad(L) <= bad(Q) ? 'standUpL' : 'standUpR';
  }
  *lounge(a, s) {
    s.who = a;
    s.soft = true;
    const p = a.p,
      st = p.startFor('sofaDown', s.x, s.z, s.yaw);
    yield* this.walk(a, st.x, st.z, st.yaw);
    yield* this.settle(a, st);
    p.move('sofaDown', 1.15);
    while (p.mv) yield;
    a.seat = s;
    p.play('sofa2', { fade: 0.4 });
  }
  hold(a, what) {
    if (a.prop) {
      a.prop.removeFromParent();
      a.prop = null;
    }
    if (!what) return;
    const m = this.props(what);
    a.p.B.R_Hand.add(m);
    a.prop = m;
  }
  props(k) {
    this.pg ??= {
      mug: (() => {
        const g = new THREE.LatheGeometry(
          [
            [0, 0],
            [3.4, 0],
            [3.9, 0.6],
            [4, 9],
            [3.7, 9],
            [3.5, 1],
            [0, 1],
          ].map((p) => new THREE.Vector2(...p)),
          20,
        );
        return g;
      })(),
      phone: new THREE.BoxGeometry(7.2, 14.5, 0.8),
    };
    const m = new THREE.Mesh(
      this.pg[k],
      new THREE.MeshStandardMaterial({
        color: k === 'mug' ? pick([0xd9d5cb, 0x31595c, 0xb0603a]) : 0x111214,
        roughness: k === 'mug' ? 0.3 : 0.2,
        envMapIntensity: 0.8,
      }),
    );
    m.castShadow = true;
    if (k === 'mug') {
      m.position.set(9.5, 3.2, 0);
      m.rotation.set(Math.PI / 2, 0, 0);
      m.position.z = -4;
    } else {
      m.position.set(10, 3.4, 0);
      m.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    }
    return m;
  }
  spot(kind) {
    const L = PLACES[kind].filter((_, i) => !this.busy[kind + i]);
    if (!L.length) return null;
    const s = pick(L),
      i = PLACES[kind].indexOf(s);
    this.busy[kind + i] = true;
    return { x: s[0], z: -s[1], yaw: yawOf(s[2], s[3]), key: kind + i };
  }
  // ---- soft contact shadows under feet and chairs
  shadows() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'),
      g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0, 'rgba(0,0,0,.9)');
    g.addColorStop(0.45, 'rgba(0,0,0,.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c),
      n = 28 * 3 + this.seats.length;
    this.blob = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: t,
        color: 0,
        transparent: true,
        depthWrite: false,
        opacity: 0.62,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
      n,
    );
    this.blob.frustumCulled = false;
    this.blob.renderOrder = 1;
    this.scene.add(this.blob);
  }
  update(dt, cam) {
    this.camPos = cam;
    dt *= this.speed;
    this.clock += dt;
    // everybody who takes up room on the floor
    this.bodies = [...this.all];
    for (const r of [this.tray, this.coffee]) if (r && !r.away) this.bodies.push(r.as);
    if (dt > 0) {
      this.tray?.update(dt);
      this.coffee?.update(dt);
      step(this, 'meeting', dt);
      for (const a of [...this.all]) {
        step(a, a.over ? 'over' : 'run', dt);
      }
    }
    for (const a of this.all) if (a.want) this.change(a);
    const M = new THREE.Matrix4(),
      v = new THREE.Vector3();
    let n = 0;
    for (const s of this.seats) {
      s.slide = damp(s.slide, s.slideT, 5, dt);
      const k = s.slide * (s.kind === 'desk' ? 0.22 : 0.1),
        c = Math.cos(s.yaw),
        i = Math.sin(s.yaw);
      s.chair.position.set(s.x - i * (k + 0.03), 0, s.z - c * (k + 0.03));
      s.chair.rotation.y = s.yaw + Math.PI + s.off * (s.slideT > 0.5 ? s.slide : 0) * 0.9;
      if (!s.lit || s.slide !== s.slideT) {
        this.R.probes.sample(s.x, 0.6, s.z, s.chair.userData.ac);
        s.lit = 1;
      }
      this.blob.setMatrixAt(n++, M.makeScale(0.72, 1, 0.72).setPosition(s.chair.position.x, 0.0165, s.chair.position.z));
    }
    for (const a of this.all) {
      const p = a.p,
        near = p.pos.distanceTo(cam) < 9;
      p.update(dt);
      p.post(dt, near);
      p.light();
      if (a.glow) p.ac[5].add(GLOW); // the light of a screen in front of the face
      else if (a.seat?.kind === 'desk' && !a.off && a.state !== 'rest') p.ac[5].addScaledVector(GLOW, 0.42);
      const lum = 1;
      for (const f of ['L_Foot', 'R_Foot']) {
        p.B[f].getWorldPosition(v);
        const h = Math.max(0, v.y - 0.09);
        const s = 0.34 + h * 0.8;
        v.x += Math.sin(p.yaw) * 0.06;
        v.z += Math.cos(p.yaw) * 0.06;
        this.blob.setMatrixAt(n++, M.makeScale(s * lum, 1, s * lum).setPosition(v.x, 0.0185, v.z));
      }
      this.blob.setMatrixAt(n++, M.makeScale(a.seat ? 0.01 : 0.8, 1, a.seat ? 0.01 : 0.8).setPosition(p.pos.x, 0.0175, p.pos.z));
    }
    const c = this.coffee;
    if (c) {
      for (const f of Object.values(c.g.feet)) this.blob.setMatrixAt(n++, M.makeScale(0.32 + f.lift, 1, 0.32 + f.lift).setPosition(f.x + Math.sin(f.yaw) * 0.06, 0.0185, f.z + Math.cos(f.yaw) * 0.06));
      this.blob.setMatrixAt(n++, M.makeScale(0.8, 1, 0.8).setPosition(c.g.pos.x, 0.0175, c.g.pos.z));
    }
    this.blob.count = n;
    this.blob.instanceMatrix.needsUpdate = true;
  }
}
// ---- the demo: ten invented agents with invented work
/** The looks of the demo's ten people, with your choices in place. Nobody appears twice. */
export function rosterLooks() {
  const out = ROSTER.map((r) => cast.wanted('demo:' + r.name)),
    left = ROSTER.map((r) => r.av).filter((x) => !out.includes(x));
  return out.map((x, i) => x || (left.includes(ROSTER[i].av) ? left.splice(left.indexOf(ROSTER[i].av), 1)[0] : null)).map((x) => x || left.shift());
}
export class Sim extends Office {
  constructor(lib, room, scene) {
    super(lib, room, scene);
    this.demo = true;
    const av = rosterLooks();
    this.agents = ROSTER.map((o, i) => new Agent({ ...o, usual: o.av, av: lib.has(av[i]) ? av[i] : Object.keys(lib.avatars)[0] }, i, this));
    for (const a of this.agents) a.run = this.brain(a);
    this.place();
    this.meeting = this.meetings();
  }
  // ---- starting positions: the office is already mid-morning when you arrive
  place() {
    const A = (n) => this.agents.find((a) => a.name === n),
      sitIn = (a, s) => {
        s.who = a;
        a.seat = s;
        s.slide = s.slideT = 0;
        a.p.pos.set(s.x, 0, s.z);
        a.p.setYaw(s.yaw);
        a.p.play('sit', { at: R(), fade: 0 });
        a.p.keys = s.keys;
      };
    for (const n of ['Mira', 'Idris', 'Lena', 'Priya', 'Omar']) sitIn(A(n), this.seats[A(n).desk]);
    sitIn(A('Hana'), this.seats[8]);
    sitIn(A('Tom'), this.seats[13]);
    for (const n of ['Hana', 'Tom', 'Theo']) A(n).set('meet', 'joining the meeting');
    const t = A('Theo');
    t.p.pos.set(4.12, 0, -10.2);
    t.p.setYaw(yawOf(-0.35, -1));
    t.p.play('present', { at: 0.1, fade: 0 });
    A('Omar').first = true; // shows the fleet screen early
    const n = A('Noor');
    n.p.pos.set(12.9, 0, -10.2);
    n.p.setYaw(yawOf(0, 1));
    n.p.play('think', { at: 0.3, fade: 0 });
    const b = A('Ben');
    b.p.pos.set(BENCHSPOT[0], 0, -BENCHSPOT[1]);
    b.p.setYaw(yawOf(BENCHSPOT[2], BENCHSPOT[3]));
    b.p.play('idle', { at: 0.2, fade: 0 });
    for (const a of this.agents) {
      a.emit('task.start', `Started: ${a.task}`);
      a.emit('tool.start', cap(a.doing));
    }
  }
  // ---- what each agent does with its day
  *deskWork(a, secs) {
    const p = a.p,
      s = a.seat;
    let left = secs;
    p.look.copy(s.screen);
    p.lookT = 0.55;
    while (left > 0 && !a.inMeet) {
      const mode = R();
      if (mode < 0.68) {
        a.set('work', a.tasks[a.tn % 2][1]);
        p.play('sit', { fade: 0.5 });
        p.ikT = 1;
        p.typing = true;
        p.mouse = R() < 0.3;
        const t = U(7, 14);
        let e = 0;
        a.emit('tool.start', cap(a.doing));
        while (e < t) {
          const dt = yield;
          e += dt;
          a.prog = Math.min(1, a.prog + dt * 0.006);
          if (R() < dt * 0.25) {
            const dual = [0, 3, 5, 6].includes(s.id),
              side = dual ? pick([-0.32, -0.26, 0.26, 0.32]) : U(-0.28, 0.28);
            p.look.copy(s.screen).addScaledVector(s.keys.right, side);
            p.look.y += U(-0.08, 0.08);
          }
          if (R() < dt * 0.12) p.mouse = !p.mouse;
        }
        left -= t;
      } else {
        a.set('think', 'planning the next step');
        p.ikT = 0;
        p.typing = false;
        const c = pick(['sitThink', 'sitFace', 'sitLook']);
        p.play(c, { fade: 0.6 });
        p.lookT = c === 'sitLook' ? 0 : 0.35;
        a.emit('model.thinking', 'Thinking');
        const t = p.C[c].dur * 0.97;
        yield* this.wait(t);
        left -= t;
        p.lookT = 0.55;
      }
      if (a.prog >= 1) a.nextTask();
      p.typing = false;
    }
  }
  *errand(a) {
    const own = { electronics: ['bench', 'bench', 'bench', 'probe'], embedded: ['probe', 'probe', 'bench'], fleet: ['fleet', 'fleet', 'fleet', 'fleet'] }[a.job] || [],
      kind = a.first ? own[0] : pick(['coffee', 'shelf', 'board', 'visit', 'coffee', 'shelf', 'window', ...own]);
    a.first = false;
    const p = a.p;
    if (kind === 'visit') {
      const o = pick(this.agents.filter((x) => x !== a && x.seat?.keys && x.state === 'work' && !x.guest && !x.inMeet));
      if (!o) return;
      const s = o.seat,
        side = [1, -1]
          .map((k) => ({
            x: s.x + s.keys.right.x * 0.98 * k - s.keys.fwd.x * 0.2,
            z: s.z + s.keys.right.z * 0.98 * k - s.keys.fwd.z * 0.2,
          }))
          .filter((q) => free(q.x, q.z) && !this.agents.some((b) => Math.hypot(b.p.pos.x - q.x, b.p.pos.z - q.z) < 0.5))[0];
      if (!side) return;
      o.guest = a;
      a.emit('message.send', `Going over to ${o.name}`);
      yield* this.stand(a);
      yield* this.walk(a, side.x, side.z, Math.atan2(s.x - side.x, s.z - side.z));
      if (!o.seat || o.seat !== s) {
        o.guest = null;
        a.set('think', 'planning the next step');
        return;
      }
      a.set('talk', `talking with ${o.name}`);
      a.emit('message.send', `Handing notes to ${o.name}`);
      o.emit('message.receive', `Got notes from ${a.name}`);
      let t = 0;
      p.play(pick(['talk', 'talk2']), { at: R() * 0.5 });
      p.talking = true;
      while (t < 13) {
        t += yield;
        o.p.B.Head.getWorldPosition(p.look);
        p.lookT = 0.7;
      }
      p.talking = false;
      p.play('listen', { at: R() * 0.4 });
      yield* this.wait(5);
      o.guest = null;
      p.lookT = 0;
      return;
    }
    const s = this.spot(kind);
    if (!s) return;
    a.emit(
      'tool.start',
      {
        coffee: 'Taking a short break',
        shelf: 'Looking something up',
        board: 'Checking the task board',
        bench: 'Working in the electronics lab',
        probe: 'Checking signals in the lab',
        fleet: 'Checking the robots on the fleet screen',
        window: 'Taking a short break',
      }[kind],
    );
    yield* this.stand(a);
    yield* this.walk(a, s.x, s.z, s.yaw);
    if (kind === 'coffee') {
      a.set('rest', 'getting coffee');
      p.play('idle2', { fade: 0.4 });
      yield* this.wait(6);
      this.busy[s.key] = false;
      const i = this.spot('island') || this.spot('window');
      this.hold(a, 'mug');
      if (i) {
        yield* this.walk(a, i.x, i.z, i.yaw);
        a.set('rest', 'coffee break');
        p.play('drink', { fade: 0.5, at: R() * 0.5 });
        yield* this.wait(U(9, 15));
        this.busy[i.key] = false;
      }
      this.hold(a, null);
      return;
    }
    if (kind === 'shelf') {
      a.set('work', 'looking something up');
      p.play('think', { fade: 0.5 });
      yield* this.wait(U(9, 13));
    }
    if (kind === 'bench') {
      a.set('work', a.job === 'embedded' ? 'soldering a debug connector' : 'soldering a sensor board');
      const end = this.clock + U(28, 50);
      try {
        yield* solder(this, a, () => this.clock > end);
      } finally {
        leaveBench(this, a);
      }
      yield* this.wait(0.5);
    }
    if (kind === 'probe') {
      a.set('work', a.job === 'embedded' ? 'reading the logic analyser' : 'measuring a signal');
      p.look.set(LABTABLE.x - 0.46, 1.08, -LABTABLE.y);
      p.lookT = 0.7;
      p.play('look', { fade: 0.5 });
      yield* this.wait(5);
      p.play('think', { fade: 0.5 });
      yield* this.wait(U(12, 22));
      p.lookT = 0;
    }
    if (kind === 'fleet') {
      a.set('work', 'checking the robots');
      p.look.set(5.75, 1.45, -8.15);
      p.lookT = 0.5;
      p.play('look', { fade: 0.5 });
      yield* this.wait(5);
      p.play('think', { fade: 0.5 });
      yield* this.wait(U(10, 18));
      p.lookT = 0;
    }
    if (kind === 'board') {
      a.set('work', 'checking the task board');
      p.play('look', { fade: 0.5 });
      yield* this.wait(4);
      p.play('think', { fade: 0.5 });
      yield* this.wait(8);
    }
    if (kind === 'window') {
      a.set('rest', 'taking a break');
      p.play('phone', { fade: 0.5, at: R() * 0.5 });
      this.hold(a, 'phone');
      yield* this.wait(U(10, 15));
      this.hold(a, null);
    }
    this.busy[s.key] = false;
  }
  *needInput(a) {
    const q = ASK[a.name];
    a.prog = Math.max(a.prog, 0.6);
    yield* this.stand(a);
    const s = this.seats[a.desk],
      back = s.keys.fwd.clone().multiplyScalar(-1.0),
      side = s.keys.right.clone().multiplyScalar(-0.55);
    yield* this.walk(a, s.x + back.x + side.x, s.z + back.z + side.z, null);
    a.q = { ...q, answer: null };
    a.set('need', 'waiting for your answer');
    a.emit('input.needed', q.q);
    let t = 0,
      w = 0;
    const p = a.p;
    p.play('wait', { at: 0.05 });
    while (!a.q.answer) {
      const dt = yield;
      t += dt;
      w -= dt;
      const c = this.camPos,
        want = Math.atan2(c.x - p.pos.x, c.z - p.pos.z),
        e = wrap(want - p.yaw);
      if (Math.abs(e) > 0.5) a.turn = true;
      if (Math.abs(e) < 0.08) a.turn = false;
      if (a.turn) p.setYaw(p.yaw + THREE.MathUtils.clamp(e * 2.2, -1.6, 1.6) * dt);
      p.look.copy(c);
      p.lookT = 0.8;
      if (w < 0) {
        p.play('wave', { loop: false, fade: 0.3 });
        w = 14;
      } else if (p.cur === 'wave' && w < 14 - p.C.wave.dur) p.play('wait', { fade: 0.4 });
    }
    a.emit('input.given', `You answered: ${a.q.answer}`);
    const yes = a.q.answer === q.yes;
    a.q = null;
    p.lookT = 0;
    p.play('nod', { fade: 0.3 });
    a.set('think', yes ? 'carrying on' : 'holding, moving to other work');
    yield* this.wait(1.8);
    if (!yes) a.nextTask();
  }
  *brain(a) {
    yield* this.wait(a.i * 0.13);
    const again = a.begun;
    a.begun = true;
    if (!again && ['Theo', 'Hana', 'Tom'].includes(a.name)) a.inMeet = true;
    if (!again && a.name === 'Ben') {
      a.set('work', 'soldering a sensor board');
      this.busy.bench0 = true;
      yield* solder(this, a, () => this.clock > 40);
      leaveBench(this, a);
      this.busy.bench0 = false;
    }
    if (!again && a.name === 'Noor') {
      a.set('work', 'looking something up');
      this.busy.shelf0 = true;
      yield* this.wait(9);
      this.busy.shelf0 = false;
    }
    let first = !again && a.name === 'Omar';
    for (;;) {
      while (a.guest && a.seat) {
        a.p.ikT = 0;
        a.p.play('sit');
        yield;
      }
      while (a.inMeet) {
        a.ready = true;
        if (a.state === 'walk') {
          a.set('rest', 'about to join a meeting');
          if (!a.seat) a.p.play('idle', { fade: 0.3 });
        }
        yield;
      }
      a.ready = false;
      if (a.desk === null) {
        yield* this.roam(a);
        continue;
      }
      const s = this.seats[a.desk];
      if (a.seat !== s) {
        yield* this.stand(a);
        yield* this.sit(a, s);
      }
      yield* this.deskWork(a, first ? 9 : U(18, 46));
      if (a.inMeet || a.guest) continue;
      if (ASK[a.name] && !this.agents.some((o) => o.q || o.asking) && (first || R() < 0.4)) {
        first = false;
        a.asking = true;
        yield* this.needInput(a);
        a.asking = false;
        continue;
      }
      if (this.out < 3 && !a.guest) {
        this.out++;
        yield* this.errand(a);
        this.out--;
      }
    }
  }
  *roam(a) {
    const p = a.p,
      k = R(),
      s = pick(this.sofas.filter((x) => !x.who));
    if (k < 0.55 && s) {
      yield* this.lounge(a, s);
      a.set('work', a.tasks[a.tn % 2][1]);
      a.emit('tool.start', cap(a.doing));
      let t = 0;
      const T = U(22, 40);
      while (t < T && !a.inMeet) {
        const dt = yield;
        t += dt;
        a.prog = Math.min(1, a.prog + dt * 0.007);
        if (a.prog >= 1) a.nextTask();
      }
      yield* this.stand(a);
    } else {
      this.out++;
      const x = p.pos.x,
        z = p.pos.z;
      yield* this.errand(a);
      this.out--;
      if (Math.hypot(p.pos.x - x, p.pos.z - z) < 0.1) {
        a.set('rest', 'between tasks');
        yield* this.wait(1);
      }
    }
  }
  *meetings() {
    const A = (n) => this.agents.find((a) => a.name === n),
      sets = [
        ['Theo', 'Hana', 'Tom'],
        ['Noor', 'Lena', 'Ben'],
        ['Theo', 'Mira', 'Priya'],
      ],
      topics = ['Release 2.4 plan', 'Quick-start guide review', 'Search quality'];
    let n = 0;
    const host = function* (S, a, topic) {
      const p = a.p;
      if (a.seat) yield* S.stand(a);
      if (Math.hypot(p.pos.x - 4.12, p.pos.z + 10.2) > 0.3) {
        while (S.agents.some((o) => o !== a && Math.hypot(o.p.pos.x - 4.12, o.p.pos.z + 10.2) < 0.6)) yield;
        yield* S.walk(a, 4.12, -10.2, yawOf(-0.35, -1));
      }
      a.set('meet', `presenting: ${topic}`);
      p.talking = true;
      for (;;) {
        p.play(pick(['present', 'talk', 'talk2']), { fade: 0.6, at: R() * 0.5 });
        yield* S.wait(U(8, 14));
      }
    };
    const guest = function* (S, a, seat) {
      const p = a.p;
      if (a.seat !== seat) {
        if (a.seat) yield* S.stand(a);
        yield* S.sit(a, seat);
      }
      a.set('meet', 'listening');
      p.ikT = 0;
      p.lookT = 0.6;
      p.look.set(4.1, 1.6, -10.2);
      for (;;) {
        p.play(pick(['sit', 'sitThink', 'sit', 'sitFace']), { fade: 0.6, at: R() * 0.4 });
        yield* S.wait(U(5, 10));
      }
    };
    for (;;) {
      const g = sets[n % 3].map(A),
        topic = topics[n % 3];
      this.topic = topic;
      this.topicN = n % 3;
      for (const a of g) a.inMeet = true;
      while (g.some((a) => !a.ready)) yield;
      const runs = [host(this, g[0], topic), guest(this, g[1], this.seats[8]), guest(this, g[2], this.seats[13])];
      g.forEach((a, i) => {
        a.over = runs[i];
        a.emit('meeting.join', `Joined: ${topic}`);
      });
      yield* this.wait(n ? 62 : 55);
      for (const a of g) {
        while (a.p.mv || a.state === 'walk') yield;
        a.over = null;
        a.ready = false;
        a.p.talking = false;
        a.p.lookT = 0;
        a.inMeet = false;
        a.emit('meeting.leave', `Left: ${topic}`);
        a.run = this.brain2(a);
        yield* this.wait(2.2);
      }
      yield* this.wait(45);
      n++;
    }
  }
  *brain2(a) {
    if (a.desk === null && a.seat) yield* this.stand(a);
    yield* this.brain(a);
  }
  answer(a, text) {
    if (a.q) a.q.answer = text;
  }
}
function step(o, k, dt) {
  const g = o[k];
  if (!g) return;
  if (!g.started) {
    g.started = true;
    g.next();
  } else g.next(dt);
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);
