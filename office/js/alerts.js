// Tells you that a session needs you or is finished while you look at something else: a number in the tab's title, and a
// message from the browser if you switched that on. It only points at a session. You never answer in the alert itself.
const KEY = 'agent-office.alerts',
  LONG = 60e3; // a short turn ends while you're still looking
export class Alerts {
  /** open(id) shows a session in the room, say(text) puts a line on the page. */
  constructor({ button, open, say }) {
    Object.assign(this, { button, open, say });
    this.title = document.title;
    this.was = null;
    this.shown = new Map();
    this.on = false;
    try {
      this.on = localStorage.getItem(KEY) === 'on' && globalThis.Notification?.permission === 'granted';
    } catch {
      // without storage they start switched off
    }
    button.onclick = () => this.set(!this.on);
    this.draw();
  }
  draw() {
    this.button.setAttribute('aria-pressed', this.on);
    this.button.title = this.on
      ? 'Alerts are on. Click to turn them off'
      : 'Alert me when a session needs me or is finished';
  }
  async set(on) {
    if (on) {
      if (!globalThis.Notification) return this.say("This browser can't show alerts. The tab's title still counts who needs you.");
      const p = await Notification.requestPermission();
      if (p !== 'granted') return this.say('The browser blocks alerts from this page. You can allow them in its site settings.');
    }
    this.on = on;
    try {
      localStorage.setItem(KEY, on ? 'on' : 'off');
    } catch {
      // see above
    }
    if (!on) for (const id of [...this.shown.keys()]) this.close(id);
    this.draw();
    this.say(on ? "Alerts are on. You'll hear when a session needs you or is finished." : 'Alerts are off.');
  }
  close(id) {
    this.shown.get(id)?.close();
    this.shown.delete(id);
  }
  /** The latest picture from the feed. The first one only sets the start. */
  take(agents) {
    const need = agents.filter((a) => a.state === 'need').length;
    document.title = need ? `(${need}) ${need > 1 ? 'need' : 'needs'} you - ${this.title}` : this.title;
    const now = new Map();
    for (const a of agents) {
      const old = this.was?.get(a.id),
        busy = a.state === 'work' || a.state === 'think' || a.state === 'need' || (a.state === 'idle' && a.helpers > 0),
        start = busy ? (old?.start ?? Date.now()) : null,
        boss = agents.find((x) => x.id === a.parent);
      now.set(a.id, { state: a.state, start });
      if (a.state !== old?.state) this.close(a.id);
      if (!this.was || a.state === old?.state) continue;
      const name = boss ? `${boss.name}, ${a.name}` : a.name;
      if (a.state === 'need') this.tell(a.id, `${name} needs you`, 'Click to see who.');
      else if (a.parent || !old) continue;
      else if (a.state === 'failed') this.tell(a.id, `${name} was stopped by an error`, 'Look at that session.');
      else if (a.state === 'idle' && !busy && !/^Stopped/.test(a.text) && old.start && Date.now() - old.start > LONG)
        this.tell(a.id, `${name} is finished`, "It's waiting for your next message.");
    }
    for (const id of [...this.shown.keys()]) if (!now.has(id)) this.close(id);
    this.was = now;
  }
  tell(id, title, body) {
    if (!this.on || document.hasFocus()) return;
    try {
      const n = new Notification(title, { body, tag: `agent-office ${id}` });
      n.onclick = () => {
        window.focus();
        this.open(id);
        n.close();
      };
      this.shown.set(id, n);
    } catch {
      // some phones allow this only for installed pages
    }
  }
}
