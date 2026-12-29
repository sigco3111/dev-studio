// Answering and writing to a session from the page. It only works for sessions connected with --control, and only after you opened
// the link that the office printed at its start: the key in that link stays in this tab. See server/control.mjs.
const $ = (i) => document.getElementById(i),
  KEY = 'agent-office.key',
  WAIT = 700; // buttons that let something happen can't be hit by a click meant for something else
const el = (t, c, x) => {
  const e = document.createElement(t);
  if (c) e.className = c;
  if (x !== undefined) e.textContent = x;
  return e;
};
const button = (text, fn, main) => {
  const b = el('button', main ? 'btn main' : 'btn', text);
  b.type = 'button';
  b.onclick = fn;
  return b;
};
/** The whole request in readable lines. Nothing is left out: you should see what you allow. */
export function request(tool, input) {
  const i = input || {},
    rest = { ...i },
    use = (k) => {
      const v = rest[k];
      delete rest[k];
      return v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v, null, 2);
    },
    out = [];
  let title = `Use ${tool.replace(/^mcp__(.+?)__/, '$1: ').replace(/_/g, ' ')}?`;
  const add = (label, text) => text && out.push([label, text]);
  if (tool === 'Bash' || tool === 'PowerShell') {
    title = 'Run this command?';
    add('', use('command'));
    add('Claude says it does this', use('description'));
  } else if (tool === 'Write') {
    title = 'Write this file?';
    add('File', use('file_path'));
    add('Text', use('content'));
  } else if (tool === 'Edit') {
    title = 'Change this file?';
    add('File', use('file_path'));
    add('Remove', use('old_string'));
    add('Put in', use('new_string'));
  } else if (tool === 'WebFetch') {
    title = 'Open this page?';
    add('', use('url'));
    add('To find out', use('prompt'));
  } else if (tool === 'ExitPlanMode') {
    title = 'Go ahead with this plan?';
    add('', use('plan'));
  }
  for (const k of Object.keys(rest)) add(k.replace(/_/g, ' '), use(k));
  return { title, parts: out };
}
export class Control {
  constructor({ say }) {
    this.say_ = say;
    this.key = null;
    const m = /[#&]key=([0-9a-f]{20,})/.exec(location.hash);
    try {
      if (m) {
        sessionStorage.setItem(KEY, m[1]);
        history.replaceState(null, '', location.pathname + location.search); // not in the history, not on a screenshot
      }
      this.key = m?.[1] || sessionStorage.getItem(KEY);
    } catch {
      this.key = m?.[1] || null;
    }
    this.asks = [];
    this.open = new Set();
    this.rev = '|';
    this.shown = null;
    this.drafts = new Map(); // what you have typed for a session and not sent
    this.saybox();
  }
  /** Some session can be answered from the page, though maybe not from this one. */
  get there() {
    return this.rev !== '|';
  }
  /** rev changes whenever a question or a waiting session does. */
  async take(rev) {
    if (rev === undefined || rev === this.rev) return;
    this.rev = rev;
    if (!this.key) return this.onChange?.();
    await this.load();
  }
  async load() {
    try {
      const r = await fetch('api/control', { headers: { 'x-office-key': this.key }, cache: 'no-store' });
      if (r.status === 401) {
        // the office has started again and made a new key
        this.key = null;
        try {
          sessionStorage.removeItem(KEY);
        } catch {
          // it was only in memory
        }
        this.asks = [];
        this.open = new Set();
      } else if (r.ok) {
        const j = await r.json();
        this.asks = j.asks;
        this.open = new Set(j.open);
      }
    } catch {
      return; // the office has stopped; its next message brings everything up to date
    }
    this.onChange?.();
  }
  async send(what, body) {
    try {
      const r = await fetch(`api/control/${what}`, {
        method: 'POST',
        headers: { 'x-office-key': this.key, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (r.ok) return true;
      const j = await r.json().catch(() => ({}));
      this.say_(j.error || 'That did not work.');
    } catch {
      this.say_('The office program has stopped, so nothing was sent.');
    }
    this.load();
    return false;
  }
  saybox() {
    const f = $('say'),
      t = $('sayt');
    f.onsubmit = async (e) => {
      e.preventDefault();
      const id = this.who,
        text = t.value;
      if (!id || !text.trim() || $('saygo').disabled) return;
      $('saygo').disabled = true;
      const ok = await this.send('say', { session: id, text });
      if (ok) {
        this.drafts.delete(id);
        if (this.who === id) t.value = '';
        this.say_(`Sent to ${this.name}.`);
      }
      this.onChange?.();
    };
    t.oninput = () => this.who && this.drafts.set(this.who, t.value);
    t.onkeydown = (e) => {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
      e.preventDefault();
      f.requestSubmit();
    };
  }
  /** Brings the panel of one session up to date. d: null when nobody is chosen or it isn't a real session. */
  show(d) {
    const box = $('askc'),
      f = $('say');
    if (!d) {
      f.hidden = box.hidden = true;
      this.who = this.shown = null;
      box.replaceChildren();
      return;
    }
    const ask = this.key && this.asks.find((a) => a.agent === d.id);
    $('ask').hidden = !d.need && !ask;
    $('askb').hidden = true;
    $('askq').hidden = !!ask;
    box.hidden = !ask;
    if (!ask) {
      this.shown = null;
      box.replaceChildren();
      $('askq').textContent = this.key
        ? 'This one can only be answered where the session is running.'
        : this.there
          ? 'Answer it where this session is running. To answer here, open the link the office printed when it started.'
          : d.source === 'claude-code'
            ? 'Answer it where this session is running. Want to answer here? Run connect with --control, then start the office again.'
            : 'Answer it where this session is running.';
    } else if (this.shown !== ask.id) this.draw(ask, box);
    // writing to it
    const can = this.key && !d.parent && this.open.has(d.id),
      may = this.key && !d.parent && d.source === 'claude-code' && this.there;
    f.hidden = !may;
    if (this.who !== d.id) {
      this.who = d.id;
      $('sayt').value = this.drafts.get(d.id) || '';
    }
    this.name = d.name;
    $('saygo').disabled = !can;
    const n = can ? '' : ask ? 'Answer the question first.' : 'You can send when it has finished its turn.';
    if ($('sayn').textContent !== n) $('sayn').textContent = n;
  }
  draw(ask, box) {
    this.shown = ask.id;
    const row = el('div', 'row'),
      go = (body) => async () => {
        for (const b of row.children) b.disabled = true;
        if (await this.send('answer', { id: ask.id, ...body() })) this.say_('Answered.');
        else for (const b of row.children) b.disabled = false;
      };
    let yes;
    if (ask.tool === 'AskUserQuestion') {
      const get = [];
      box.replaceChildren(
        ...(ask.input.questions || []).map((q, n) => {
          const s = el('fieldset');
          s.append(el('legend', '', q.question));
          const all = (q.options || []).map((o, i) => {
            const l = el('label'),
              x = el('input');
            x.type = q.multiSelect ? 'checkbox' : 'radio';
            x.name = `ask${n}`;
            x.value = o.label;
            const w = el('span', '', o.label);
            if (o.description) w.append(el('small', '', o.description));
            l.append(x, w);
            s.append(l);
            return x;
          });
          const own = el('input');
          own.type = 'text';
          own.placeholder = 'Something else';
          own.setAttribute('aria-label', `Something else: ${q.question}`);
          own.oninput = () => {
            if (own.value && !q.multiSelect) for (const x of all) x.checked = false;
          };
          for (const x of all) if (!q.multiSelect) x.onchange = () => (own.value = '');
          s.append(own);
          get.push([q.question, () => [...all.filter((x) => x.checked).map((x) => x.value), own.value.trim()].filter(Boolean).join(', ')]);
          return s;
        }),
      );
      yes = button('Send answer', go(() => ({ allow: true, answers: Object.fromEntries(get.map(([k, f]) => [k, f()])) })), true);
      row.append(yes, button("Don't answer", go(() => ({ allow: false, note: 'The user does not want to answer this.' }))));
    } else {
      const { title, parts } = request(ask.tool, ask.input),
        plan = ask.tool === 'ExitPlanMode',
        note = el('input');
      note.type = 'text';
      note.placeholder = plan ? 'What should change?' : 'Why not, or what to do instead';
      note.setAttribute('aria-label', note.placeholder);
      box.replaceChildren(el('p', '', title));
      for (const [k, v] of parts) {
        if (k) box.append(el('small', '', k));
        const p = el('pre', '', v);
        p.tabIndex = 0;
        box.append(p);
      }
      yes = button('Allow once', go(() => ({ allow: true })), true);
      if (plan) yes.textContent = 'Go ahead';
      row.append(yes, button(plan ? 'Keep planning' : "Don't allow", go(() => ({ allow: false, note: note.value }))));
      box.append(note);
    }
    box.append(row);
    yes.disabled = true;
    setTimeout(() => (yes.disabled = false), WAIT);
  }
}
