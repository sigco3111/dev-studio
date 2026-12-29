// The Work view: how long agents worked on each project, how long they waited for you, and what that used. Made to be copied into
// an invoice or a message to a client, so one project can be picked alone: nothing about another client goes along.
const $ = (i) => document.getElementById(i);
const el = (t, c, ...x) => {
  const e = document.createElement(t);
  if (c) e.className = c;
  e.append(...x.filter((y) => y !== null && y !== undefined && y !== ''));
  return e;
};
const pad = (n) => String(n).padStart(2, '0'),
  key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
  many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
export const time = (ms) => {
  if (ms === null) return '–';
  const m = Math.round(ms / 60e3);
  return m < 1 ? (ms > 0 ? 'under 1 min' : '0 min') : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
};
const usd = (n) => (n < 0.01 ? 'less than $0.01' : `$${n.toFixed(2)}`),
  short = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(n));
export const PERIODS = [
  ['today', 'Today'],
  ['week', '7 days'],
  ['month', 'This month'],
  ['last', 'Last month'],
];
/** First and last day of a period, as on the calendar. */
export function range(period, now = new Date()) {
  const d = (y, m, x) => key(new Date(y, m, x)),
    [y, m, x] = [now.getFullYear(), now.getMonth(), now.getDate()];
  return period === 'today'
    ? [d(y, m, x), d(y, m, x)]
    : period === 'week'
      ? [d(y, m, x - 6), d(y, m, x)]
      : period === 'month'
        ? [d(y, m, 1), d(y, m, x)]
        : [d(y, m - 1, 1), d(y, m, 0)];
}
const plus = (a, b) => (b === null || b === undefined ? a : (a ?? 0) + b);
/** Adds up the days of a period: the whole office, or one project. Unknown stays null. */
export function sum(report, [from, to], only = '') {
  const all = { work: null, wait: null, asks: null, days: 0 },
    by = new Map();
  for (const d of report.days) {
    if (d.day < from || d.day > to) continue;
    const L = d.projects.filter((p) => !only || p.name === only);
    for (const p of L) {
      const o = by.get(p.name) || by.set(p.name, { name: p.name, work: null, wait: null, asks: null, days: 0, tokens: {} }).get(p.name);
      for (const k of ['work', 'wait', 'asks']) o[k] = plus(o[k], p[k]);
      if (p.work) o.days++;
      for (const [g, t] of Object.entries(p.tokens || {})) {
        const s = (o.tokens[g] ??= { tokens: 0, cost: 0 });
        s.tokens += t.tokens;
        s.cost += t.cost;
      }
    }
    const x = only ? L[0] : L.some((p) => p.work !== null) ? d : null;
    if (x) for (const k of ['work', 'wait', 'asks']) all[k] = plus(all[k], x[k]);
    if (x?.work) all.days++;
  }
  return { all, projects: [...by.values()].sort((a, b) => (b.work ?? -1) - (a.work ?? -1)) };
}
const GROUP = { plan: 'on a subscription', api: 'on an API key', unknown: 'plan not confirmed' };
const used = (p) =>
  Object.keys(GROUP)
    .filter((g) => p.tokens[g]?.tokens)
    .map((g) => `${short(p.tokens[g].tokens)} tokens ${GROUP[g]}${g === 'api' && p.tokens.api.cost ? `, about ${usd(p.tokens.api.cost)}` : ''}`);
const nice = (k) => new Date(`${k}T12:00`).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }),
  dates = ([a, b]) => (a === b ? nice(a) : `${nice(a)} to ${nice(b)}`);
/** Plain text for a message or an invoice. */
export function summary(report, days, only, demo) {
  const { projects } = sum(report, days, only);
  return [
    ...(demo ? ['Sample from the demo, all numbers are made up'] : []),
    dates(days),
    ...projects.map((p) =>
      [
        `${p.name}: `,
        p.work === null ? 'time not known' : `AI agents worked ${time(p.work)} on ${many(p.days, 'day')}, ${many(p.asks, 'request')}`,
        p.tokens.api?.cost ? `, about ${usd(p.tokens.api.cost)} for the API (estimate)` : '',
      ].join(''),
    ),
  ].join('\n');
}
/** One line per day and project, for a spreadsheet. An empty cell means not known. */
export function csv(report, [from, to], only) {
  const cell = (v) => {
      if (v === null || v === undefined) return '';
      let s = String(v);
      if (typeof v === 'string' && /^[=+\-@\t]/.test(s)) s = `'${s}`; // a spreadsheet would run this as a formula
      return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
    },
    min = (ms) => (ms === null ? null : Math.round(ms / 6e3) / 10),
    head = 'date,project,agents_worked_minutes,waited_for_you_minutes,requests,sessions,tokens_subscription,tokens_api,tokens_plan_not_confirmed,api_cost_estimate_usd';
  const rows = [...report.days]
    .reverse()
    .filter((d) => d.day >= from && d.day <= to)
    .flatMap((d) =>
      d.projects
        .filter((p) => !only || p.name === only)
        .map((p) => {
          const t = p.tokens || {};
          return [d.day, p.name, min(p.work), min(p.wait), p.asks, p.sessions, t.plan?.tokens, t.api?.tokens, t.unknown?.tokens, t.api?.cost ? +t.api.cost.toFixed(4) : null]
            .map((v, i) => (i === 0 ? v : cell(v)))
            .join(',');
        }),
    );
  return [head, ...rows].join('\r\n') + '\r\n';
}

let now = null,
  period = 'week',
  only = '',
  demo = false;
const card = (v, k) => el('div', '', el('b', '', v), el('span', '', k));
function body() {
  if (!now) return;
  const days = range(period),
    names = [...new Set(now.days.flatMap((d) => d.projects.map((p) => p.name)))].sort((a, b) => a.localeCompare(b));
  if (only && !names.includes(only)) only = '';
  const pick = $('workp');
  if (pick.dataset.names !== JSON.stringify(names)) {
    pick.dataset.names = JSON.stringify(names);
    pick.replaceChildren(new Option('All projects', ''), ...names.map((n) => new Option(n, n)));
  }
  pick.value = only;
  const { all, projects } = sum(now, days, only),
    out = [];
  if (demo) out.push(el('p', 'soft', 'This is the demo. The numbers are made up.'));
  if (!projects.length)
    out.push(el('p', 'soft', now.days.length ? 'Nothing in this period.' : 'Nothing yet. Work you start from now on is counted, as long as the office is open.'));
  else {
    out.push(
      el('div', 'usum', card(time(all.work), 'agents worked'), card(time(all.wait), 'waited for you'), card(all.asks ?? '–', 'requests from you')),
    );
    out.push(
      el(
        'table',
        '',
        el('thead', '', el('tr', '', ...['', 'Worked', 'Waited', 'Requests'].map((x) => el('th', '', x)))),
        el(
          'tbody',
          '',
          ...projects.map((p) =>
            el(
              'tr',
              '',
              el('th', '', p.name, ...used(p).map((x) => el('small', '', x))),
              ...[time(p.work), time(p.wait), p.asks ?? '–'].map((x) => el('td', '', String(x))),
            ),
          ),
        ),
      ),
    );
  }
  $('workb').replaceChildren(...out);
  for (const b of $('workper').children) b.setAttribute('aria-pressed', b.dataset.p === period);
  $('workc').disabled = $('works').disabled = !projects.length;
  $('workn').textContent =
    "Worked is the agents' time, not yours. Sessions that work side by side count once. Time without news isn't counted. Costs are estimates." +
    (now.since ? ` Counted on this computer since ${nice(key(new Date(now.since)))}.` : '');
}
export function startWork(live) {
  demo = !live;
  if (demo) now = sample();
  const read = async () => {
    if (!live || !$('work').open) return;
    try {
      const r = await fetch('api/work', { cache: 'no-store' });
      if (r.ok) {
        now = await r.json();
        body();
      } else $('workb').replaceChildren(el('p', 'soft', 'Restart the office program to see this. It is still running an older version.'));
    } catch {
      /* the header already says when the office is closed */
    }
  };
  $('workper').replaceChildren(
    ...PERIODS.map(([p, n]) => {
      const b = el('button', '', n);
      b.type = 'button';
      b.dataset.p = p;
      b.onclick = () => {
        period = p;
        body();
      };
      return b;
    }),
  );
  $('workp').onchange = (e) => {
    only = e.target.value;
    body();
  };
  const said = (t) => {
    $('workd').textContent = t;
  };
  $('workc').onclick = async () => {
    try {
      await navigator.clipboard.writeText(summary(now, range(period), only, demo));
      said('Copied.');
    } catch {
      said("The browser didn't allow copying. Save as CSV instead.");
    }
  };
  $('works').onclick = () => {
    const a = el('a'),
      days = range(period);
    a.href = URL.createObjectURL(new Blob(['\ufeff', csv(now, days, only)], { type: 'text/csv' }));
    a.download = `${demo ? 'sample-' : ''}work${only ? `-${only.replace(/[^\p{L}\p{N}]+/gu, '-')}` : ''}-${days[0]}-to-${days[1]}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    said('');
  };
  $('workv').onclick = () => {
    said('');
    $('work').showModal();
    body();
    read();
  };
  $('workx').onclick = () => $('work').close();
  setInterval(read, 15e3);
}
/** Made-up work for the demo: the last weeks of somebody with three clients. */
function sample() {
  const P = [
      ['shop-api', 'plan', 95],
      ['website', 'plan', 60],
      ['radio-tools', 'api', 35],
    ],
    days = [];
  for (let i = 0; i < 60; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    if (i && d.getDay() % 6 === 0) continue;
    const L = P.filter((_, j) => (i + j) % 4 || !i).map(([name, g, m], j) => {
      const work = m * (0.6 + ((i * 7 + j * 5) % 9) / 10) * 60e3;
      return {
        name,
        work,
        wait: work * (0.08 + ((i + j) % 3) * 0.05),
        asks: 3 + ((i * 3 + j) % 6),
        sessions: 1 + ((i + j) % 2),
        tokens: { [g]: { tokens: Math.round(work / 25), cost: g === 'api' ? work / 4e6 : 0 } },
      };
    });
    const top = Math.max(...L.map((p) => p.work)),
      all = L.reduce((n, p) => n + p.work, 0);
    days.push({ day: key(d), work: top + (all - top) * 0.5, wait: L.reduce((n, p) => n + p.wait, 0) * 0.8, asks: L.reduce((n, p) => n + p.asks, 0), projects: L });
  }
  return { now: Date.now(), since: null, days };
}
