// Where the picture of the agents comes from. A feed calls onData with { now, events, agents: [...] } and onStatus with 'live' or 'lost'.
// To use another source, return an object with the same start() from here. The rest of the page doesn't need to change.
export function officeFeed(url = 'api/stream') {
  return {
    start({ onData, onStatus }) {
      let es, beat;
      const open = () => {
        es = new EventSource(url);
        es.onopen = () => onStatus('live');
        es.onmessage = (e) => {
          let d;
          try {
            d = JSON.parse(e.data);
          } catch {
            return;
          }
          onStatus('live');
          onData(d);
        };
        es.onerror = () => {
          onStatus('lost');
          if (es.readyState === 2) {
            clearTimeout(beat);
            beat = setTimeout(open, 2500);
          }
        };
      };
      open();
      return () => {
        clearTimeout(beat);
        es.close();
      };
    },
  };
}
/** The agents of the office on this computer, or null. Only "office.mjs start" has a feed. Anywhere else the page shows the demo. */
export async function hasFeed() {
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return null;
  try {
    const r = await fetch('api/state', { cache: 'no-store', signal: AbortSignal.timeout(2500) });
    const l = r.ok && (await r.json()).agents;
    return Array.isArray(l) ? l : null;
  } catch {
    return null;
  }
}

/** Invented sessions for the demo, so that you can see people go back to work. take gets the same pictures as from a real feed. */
export function pretendFeed(take) {
  const names = ['website', 'api', 'docs', 'mobile app', 'search', 'billing'],
    steps = [
      ['think', null, 'Thinking about it'],
      ['work', 'read', 'Reading routes.ts'],
      ['work', 'edit', 'Editing routes.ts'],
      ['work', 'run', 'Running npm'],
      ['think', null, 'Thinking about it'],
      ['work', 'edit', 'Editing routes.test.ts'],
      ['work', 'run', 'Running npm'],
      ['idle', null, 'Finished, waiting for you'],
    ];
  const L = [],
    me = { over: false };
  let n = 0;
  const send = () => take({ now: Date.now(), events: 1, agents: L.map((a) => ({ ...a, log: [...a.log] })) }),
    timer = setInterval(() => {
      for (const a of [...L]) {
        if (Date.now() < a.next) continue;
        a.k++;
        if (a.k > steps.length) {
          L.splice(L.indexOf(a), 1);
          continue;
        }
        set(a);
      }
      send();
    }, 1000);
  const set = (a) => {
    const [state, kind, text] = steps[Math.min(a.k, steps.length - 1)];
    Object.assign(a, {
      state,
      kind,
      text,
      since: Date.now(),
      next: Date.now() + (state === 'idle' ? 20000 : 5000 + Math.random() * 7000),
    });
    a.tools += state === 'work' ? 1 : 0;
    a.log.unshift({ ts: Date.now(), text });
  };
  me.add = () => {
    const free = names.find((x) => !L.some((a) => a.name === x));
    if (!free) return;
    const a = {
      id: `pretend-${++n}`,
      parent: null,
      source: 'claude-code',
      account: 'default',
      project: free,
      name: free,
      role: 'Claude Code',
      provider: 'Anthropic',
      model: '',
      need: null,
      order: n,
      turns: 1,
      tools: 0,
      errors: 0,
      tasks: 0,
      done: 0,
      helpers: 0,
      log: [],
      k: 0,
    };
    set(a);
    L.push(a);
    send();
  };
  me.end = () => {
    L.shift();
    send();
  };
  me.stop = () => {
    me.over = true;
    clearInterval(timer);
  };
  return me;
}
