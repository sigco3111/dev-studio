// The small tray robot on wheels. It wanders from person to person, comes when it is called, and parks on its plate to charge.
import * as THREE from 'three';
import { free, route } from '../nav.js';
import { damp, wrap } from '../people.js';
import { TUNES } from '../fun/sound.js';
import { PAD } from './gear.js';
const R = Math.random,
  U = (a, b) => a + R() * (b - a),
  pick = (a) => a[Math.floor(R() * a.length)];
export class Tray {
  constructor(sim, things, sound) {
    Object.assign(this, { sim, things, sound });
    this.p = things.bot.position;
    Object.assign(this, { yaw: 0, v: 0, path: null, t: 2, hop: 0, spin: 0, blink: 3, clock: 0, battery: 0.71, charging: false, fault: '' });
    this.as = { p: { pos: this.p }, i: -1, spd: 0, seat: null, robot: true };
  }
  get away() {
    return !this.things.bot.visible;
  }
  get job() {
    return this.away
      ? 'Put away'
      : this.charging
        ? 'Charging'
        : this.path
          ? this.for.you
            ? 'Coming to you'
            : this.for.pad
              ? 'Going to its charger'
              : this.for.a
                ? `Bringing snacks to ${this.for.a.name}`
                : 'Doing its round'
          : 'Waiting with snacks';
  }
  call(x, z) {
    this.path = null;
    this.goal = { x, z, you: true };
    this.t = 0;
  }
  pat() {
    this.hop = 1;
    this.spin = 1;
    this.mood = 'love';
    this.moodT = 3;
    this.sound?.fx('robot', this.p);
  }
  /** Whoever has nothing to do and stands or sits still. */
  hosts() {
    const S = this.sim;
    if (S.fun) return S.fun.off().filter((a) => a.there && !['tennis', 'dance', 'film', 'photo'].includes(a.kind));
    return S.agents.filter((a) => a.state === 'rest' || (a.seat?.soft && !a.p.mv));
  }
  errand() {
    if (this.battery < 0.2) return { x: PAD.x, z: -PAD.y, pad: true };
    const L = this.hosts(),
      S = this.sim;
    for (let i = 0; i < 6; i++) {
      const a = pick(L);
      if (!a) break;
      const q = a.p.pos,
        an = R() * 6.28,
        x = q.x + Math.cos(an) * 0.85,
        z = q.z + Math.sin(an) * 0.85;
      if (free(x, z) && !S.agents.some((o) => Math.hypot(o.p.pos.x - x, o.p.pos.z - z) < 0.5)) return { x, z, a };
    }
    const x = U(5.6, 16.5),
      z = -U(4.7, 9.8);
    return free(x, z) ? { x, z } : null;
  }
  update(dt) {
    const S = this.sim,
      F = S.fun,
      g = this.things.bot,
      body = this.things.body,
      p = this.p;
    this.clock += dt;
    g.visible = !F || F.mode !== 'off' || F.off().length > 0 || !!this.goal;
    this.battery = Math.min(1, Math.max(0.03, this.battery + dt * (this.charging ? 0.008 : g.visible ? -0.00012 - 0.0009 * this.v : 0)));
    if (!g.visible || dt <= 0) return;
    this.t -= dt;
    this.moodT = (this.moodT || 0) - dt;
    if (this.charging && !this.goal && this.battery < 0.95) this.t = 1;
    if (!this.path && this.t < 0) {
      const o = this.goal || this.errand();
      this.goal = null;
      if (o) {
        this.path = route(
          p.x,
          p.z,
          o.x,
          o.z,
          S.agents.filter((a) => !a.seat).map((a) => a.p.pos),
        );
        this.k = 1;
        this.for = o;
        this.charging = false;
      }
      this.t = 3;
    }
    let v = 0;
    if (this.path) {
      const q = this.path[this.k],
        dx = q.x - p.x,
        dz = q.z - p.z,
        d = Math.hypot(dx, dz),
        end = this.k === this.path.length - 1,
        e = wrap(Math.atan2(dx, dz) - this.yaw),
        all = S.coffee ? [...S.agents, S.coffee.as] : S.agents,
        // it gives way to people, and to the coffee robot
        near = all.some((a) => {
          const ax = a.p.pos.x - p.x,
            az = a.p.pos.z - p.z,
            r = Math.hypot(ax, az);
          return r < (a.robot ? 0.85 : 0.62) && (a.spd > 0.2 || (ax * dx + az * dz) / (r * d + 1e-6) > 0.6);
        });
      this.yaw += THREE.MathUtils.clamp(e * 4, -2.6, 2.6) * dt;
      v = near ? 0 : (this.for.you ? 1.15 : 0.7) * Math.max(0, 1 - Math.abs(e) * 1.1) * Math.min(1, end ? d / 0.4 + 0.1 : 1);
      this.wait = near ? (this.wait || 0) + dt : 0;
      this.fault = this.wait > 2.5 ? 'Way blocked, waiting' : '';
      if (d < (end ? (this.for.pad ? 0.03 : 0.06) : 0.22)) this.k++;
      if (this.k >= this.path.length || this.wait > 5) {
        const there = this.k >= this.path.length;
        this.path = null;
        this.wait = 0;
        this.fault = '';
        this.t = U(3, 9);
        if (this.for.pad) this.charging = there;
        else if (this.for.you) this.pat();
        else if (this.for.a) {
          this.face1 = this.for.a;
          this.mood = 'happy';
          this.moodT = 2.6;
          if (R() < 0.4) this.sound?.fx('robot', p, 0.5);
        }
      }
    } else if (this.face1) {
      const q = this.face1.p.pos;
      this.yaw += THREE.MathUtils.clamp(wrap(Math.atan2(q.x - p.x, q.z - p.z) - this.yaw) * 4, -2.5, 2.5) * dt;
      if (this.moodT < 0) this.face1 = null;
    }
    if (this.battery < 0.12 && !this.charging) this.fault = 'Battery low';
    this.v = damp(this.v, v, v > this.v ? 3 : 7, dt);
    let nx = p.x + Math.sin(this.yaw) * this.v * dt,
      nz = p.z + Math.cos(this.yaw) * this.v * dt;
    if (!free(nx, nz) && free(p.x, p.z) && this.path) {
      const q = this.path[this.k] || p,
        d = Math.hypot(q.x - p.x, q.z - p.z) || 1;
      nx = p.x + ((q.x - p.x) / d) * this.v * dt;
      nz = p.z + ((q.z - p.z) / d) * this.v * dt;
    }
    p.x = nx;
    p.z = nz;
    this.as.spd = this.v;
    this.hop = Math.max(0, this.hop - dt * 1.7);
    this.spin = Math.max(0, this.spin - dt * 0.9);
    const s = this.spin ? this.spin * this.spin * (3 - 2 * this.spin) : 0,
      tune = F?.tune,
      groove = tune && tune !== 'slow' && !this.path && !F.calm ? Math.sin(((F.clock * TUNES[tune].bpm) / 60) * Math.PI) : 0;
    g.rotation.y = this.yaw + s * Math.PI * 2;
    body.position.y = Math.abs(Math.sin(this.hop * Math.PI * 2)) * 0.05 * this.hop + (this.charging ? 0.006 : 0);
    body.rotation.set((v - this.v) * 0.09, 0, groove * 0.05);
    this.things.bpick.position.set(p.x, 0.3, p.z);
    this.things.bpick.updateMatrixWorld();
    if ((this.blink -= dt) < -0.14) this.blink = U(2, 6);
    const turn = Math.floor(this.clock / 3) % 4;
    this.things.face(
      this.moodT > 0 ? this.mood : this.charging ? 'sleep' : this.path && Math.abs(this.v) > 0.1 ? 'smile' : turn === 1 ? 'left' : turn === 3 ? 'right' : 'smile',
      this.blink < 0 ? 1 : 0,
    );
    if (this.v > 0.02 || !this.lit) {
      S.R.probes.sample(p.x, 0.4, p.z, g.userData.ac);
      this.lit = 1;
    }
  }
}
