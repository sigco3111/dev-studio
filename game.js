/* 스튜디오 모모 · 오피스 타이쿤 프로토타입
   개발 사이클 / 4수치 / 리뷰 / 세이브
   UI 컴포넌트: aura-clash-ui-ko (MIT, sigco3111) solar 엘리먼트 */
const $ = (id) => document.getElementById(id);
const SAVE_KEY = 'studioMomo.v1';

const TITLES = ['우주 고양이 구조대', '별빛 빵집', '구름 위 우체국', '심야 편의점', '고양이 탐정단',
  '달빛 목장', '토끼 마법학교', '심해 다이버', '골목 대장간', '새벽 라디오'];
const GENRES = [
  { name: '퍼즐 × 육성', platform: '모바일', tags: ['힐링', '협동'] },
  { name: '경영 시뮬', platform: 'PC', tags: ['힐링', '협동'] },
  { name: '어드벤처', platform: '콘솔', tags: ['미스터리', '레트로'] },
  { name: '리듬 액션', platform: '모바일', tags: ['레트로'] },
];
function trendFit(title, genre, tags) {
  const t = state.trend;
  if (title && title.includes(t)) return true;
  return (tags || (GENRES.find((g) => g.name === genre) || {}).tags || []).includes(t);
}
const TRENDS = ['힐링', '고양이', '레트로', '협동', '미스터리'];
const MARKET_NEWS = [
  { kind: 'boom', label: '경쟁작 대박', desc: '대형 신작이 시장을 키웠다 · 이번 작품 판매 +12%', weeks: 3 },
  { kind: 'fee', label: '플랫폼 수수료 인상', desc: '플랫폼 수수료가 올랐다 · 주간 비용 +12%', weeks: 3 },
  { kind: 'word', label: '커뮤니티 입소문', desc: '입소문이 돌고 있다 · 주간 팬 유입 +60%', weeks: 3 },
  { kind: 'pick', label: '플랫폼 추천작 선정', desc: '스토어가 우리 작품을 밀어줬다 · 주간 로열티 +25%', weeks: 3 },
];
const newsActive = (kind) => !!(state.news && state.news.kind === kind && state.news.weeks > 0);
const pickNextTrend = (cur) => {
  const pool = TRENDS.filter((t) => t !== cur);
  return pool[rnd(pool.length)];
};
const ROLES = [
  { role: '프로그래머', w: { fun: .45, gfx: .3, orig: .25 } },
  { role: '디자이너', w: { gfx: .6, orig: .4 } },
  { role: '기획자', w: { fun: .45, orig: .45, snd: .1 } },
  { role: '사운드', w: { snd: .7, fun: .3 } },
];
const STAT_KEYS = [['fun', '재미'], ['orig', '독창성'], ['gfx', '그래픽'], ['snd', '사운드']];
const gradeColor = (sc) => (sc >= 9 ? '#ffd451' : sc >= 7 ? '#ff8a1e' : sc >= 5 ? '#ffc36a' : sc >= 3 ? '#b9a691' : '#ff6b5a');
const RIVALS = [
  { name: '문라이트 게임스', fame: 8420 },
  { name: '픽셀포지', fame: 7910 },
  { name: '네온웍스', fame: 5180 },
  { name: '달팽이 스튜디오', fame: 3260 },
];

// 주간 베스트셀러: 라이벌 신작과 내 최신작의 이번 주 판매량을 같은 잣대로 비교한다
const CHART_POOL = {
  '문라이트 게임스': { short: '문라이트', titles: ['달빛 연금술사', '새벽의 정원', '별의 파수꾼', '고요한 항해', '유리 정원사'] },
  '픽셀포지': { short: '픽셀포지', titles: ['픽셀 러너', '네온 검객', '도트 농장', '8비트 기사단', '크리스탈 광산'] },
  '네온웍스': { short: '네온웍스', titles: ['네온 드리프트', '사이버 정원', '홀로그램 호텔', '글리치 시티', '야간 순찰대'] },
  '달팽이 스튜디오': { short: '달팽이', titles: ['느린 여행', '달팽이 우체국', '이끼 숲의 비밀', '조용한 마을', '낮잠 연구소'] },
};
function chartHash(n) {
  let x = (n * 2654435761) >>> 0;
  x ^= x >>> 15; x = (x * 2246822519) >>> 0; x ^= x >>> 13;
  return x >>> 0;
}
function weeklyChart() {
  const wk = state.week || 1;
  const rows = [];
  RIVALS.forEach((r, ri) => {
    const meta = CHART_POOL[r.name] || { short: r.name, titles: ['신작'] };
    const fame = state.rivalFame[r.name] || r.fame;
    const base = chartHash(wk * 37 + ri * 11) % meta.titles.length;
    for (let k = 0; k < 2; k++) {
      const h = chartHash(wk * 977 + ri * 131 + k);
      const rScore = 6 + (h % 4); // 라이벌 신작도 6~9점급 완성도로 계산
      const rFans = fame * 2; // 라이벌 팬 규모는 명성의 두 배 수준으로 본다
      const wave = 0.8 + ((h >>> 8) % 60) / 100; // 0.80~1.39 주차별 흥행 편차
      const sales = Math.round(rScore * rScore * 420 * (1 + Math.sqrt(rFans) / 40) * 0.35 * wave);
      rows.push({ title: meta.titles[(base + k) % meta.titles.length], who: meta.short, sales, me: false });
    }
  });
  const last = state.history.length ? state.history[state.history.length - 1] : null;
  if (last) {
    const weeks = Math.max(0, wk - last.week);
    const sales = Math.max(0, Math.round(last.sales * 0.35 * Math.pow(0.8, weeks)));
    rows.push({ title: last.title, who: '데브 스튜디오', sales, me: true });
  }
  rows.sort((a, b) => b.sales - a.sales || a.title.localeCompare(b.title));
  return rows;
}
function myChartRank() {
  const rows = weeklyChart();
  const i = rows.findIndex((r) => r.me);
  return i < 0 ? null : i + 1;
}
function chartHot() {
  const top = weeklyChart()[0];
  return !!(top && top.me);
}
const HYPE_BASE = 300000;
function hypeCost() {
  // 마케팅 연구 1Lv당 홍보비 2% 할인(최대 20%), 주간 1위면 추가 20% 할인
  const base = Math.round(HYPE_BASE * (1 - Math.min(0.2, resLevel('mkt') * 0.02)));
  return chartHot() ? Math.round(base * 0.8) : base;
}


const TRAITS = {
  '야행성': { work: 1.06, drain: 1.1, mood: 0, line: ['새벽까지 코드를 붙잡고 있었다', '낮잠을 30분 잤다'] },
  '커피 러버': { work: 1.02, drain: 1.0, mood: 2, line: ['커피를 네 잔째 내렸다', '탕비실 원두를 갈았다'] },
  '완벽주의': { work: 0.94, drain: 1.0, bug: -0.05, mood: -1, line: ['픽셀 하나를 고치고 다시 봤다', '체크리스트를 세 번 읽었다'] },
  '장인': { work: 1.0, drain: 1.05, gfx: 1.2, snd: 1.15, mood: 0, line: ['붓을 새로 깎았다', '사운드를 두 번 다시 뽑았다'] },
  '아이디어 뱅크': { work: 1.0, drain: 1.0, orig: 1.18, mood: 1, line: ['메모지에 아이디어를 12개 적었다', '화이트보드를 다 채웠다'] },
  '분위기 메이커': { work: 1.0, drain: 0.95, mood: 3, line: ['회의실에 간식을 돌렸다', '농담에 다들 웃었다'] },
  '승부사': { work: 1.1, drain: 1.15, mood: 0, line: ['랭킹표를 다시 봤다', '경쟁작을 뜯어봤다'] },
  '느긋한': { work: 0.95, drain: 0.8, mood: 3, line: ['창밖을 한참 봤다', '차를 우려 마셨다'] },
};
const TRAIT_NAMES = Object.keys(TRAITS);
const FACILITIES = [
  { key: 'desk', name: '개발 장비', desc: '개발 진행 +6%/Lv', cost: 1500000, growth: 1.8, max: 5 },
  { key: 'gear', name: '그래픽 장비', desc: '수치 상승 +8%/Lv', cost: 2000000, growth: 1.9, max: 5 },
  { key: 'lounge', name: '휴게실', desc: '기운 소모 -8%, 휴식 +8/Lv', cost: 1200000, growth: 1.8, max: 5 },
  { key: 'server', name: '서버실', desc: '주간 로열티 +8%/Lv', cost: 1800000, growth: 1.85, max: 5 },
  { key: 'meeting', name: '회의실', desc: '버그 발생 -6%/Lv', cost: 1400000, growth: 1.8, max: 5 },
];
const facLevel = (k) => (state.facilities && state.facilities[k]) || 0;
const facCost = (f) => Math.round(f.cost * Math.pow(f.growth, facLevel(f.key)));
const RESEARCH = [
  { key: 'engine', name: '엔진 연구', desc: '작품 판매량 +10%/Lv', cost: 3500000, growth: 2, max: 3 },
  { key: 'mkt', name: '마케팅 연구', desc: '주간 팬 유입 +12%/Lv', cost: 2800000, growth: 2, max: 3 },
  { key: 'qa', name: 'QA 자동화', desc: '버그 발생 -18%/Lv', cost: 3000000, growth: 2, max: 3 },
];
const CONSOLE_STAGES = [
  { name: '콘솔 설계', cost: 200000000 },
  { name: '프로토타입 제작', cost: 600000000 },
  { name: '양산 · 출시', cost: 1800000000 },
];
const CONSOLE_UNLOCK_FANS = 500000;
const consoleStage = () => state.console || 0;
const consoleUnlocked = () => state.fans >= CONSOLE_UNLOCK_FANS || consoleStage() > 0;
const consoleNext = () => (consoleStage() < CONSOLE_STAGES.length ? CONSOLE_STAGES[consoleStage()] : null);
const resLevel = (k) => (state.research && state.research[k]) || 0;
const MILESTONES = [
  { key: 'firstRelease', label: '첫 작품 발매', test: () => state.history.length >= 1 },
  { key: 'sales1m', label: '누적 판매 100만 개', test: () => state.history.reduce((a, h) => a + h.sales, 0) >= 1000000 },
  { key: 'fans10k', label: '팬 1만 명', test: () => state.fans >= 10000 },
  { key: 'fans100k', label: '팬 10만 명', test: () => state.fans >= 100000 },
  { key: 'fans1m', label: '팬 100만 명', test: () => state.fans >= 1000000 },
  { key: 'fame1k', label: '명성 ★1,000', test: () => state.fame >= 1000 },
  { key: 'fame10k', label: '명성 ★10,000', test: () => state.fame >= 10000 },
  { key: 'rank1', label: '랭킹 1위 등극', test: () => RIVALS.every((r) => state.fame > (state.rivalFame[r.name] || r.fame)) },
  { key: 'chart1', label: '주간 차트 1위', test: () => myChartRank() === 1 },
  { key: 'chart1w10', label: '차트 1위 누적 10주', test: () => (state.chart1Weeks || 0) >= 10 },
  { key: 'chart1s5', label: '차트 1위 5주 연속', test: () => (state.chart1Streak || 0) >= 5 },
  { key: 'staff8', label: '직원 8명', test: () => state.staff.length >= 8 },
  { key: 'master', label: '전설 등급 작품', test: () => state.history.some((h) => h.score >= 9) },
  { key: 'resMax', label: '연구 한 분야 최대', test: () => RESEARCH.some((r) => resLevel(r.key) >= r.max) },
  { key: 'console', label: '자체 콘솔 출시', test: () => consoleStage() >= CONSOLE_STAGES.length },
  { key: 'series3', label: '같은 장르 3편 발매', test: () => {
    const m = {};
    for (const h of state.history) { if (!h.genre) continue; m[h.genre] = (m[h.genre] || 0) + 1; if (m[h.genre] >= 3) return true; }
    return false;
  } },
  { key: 'bonds3', label: '단짝 3쌍', test: () => Object.values(state.bonds || {}).filter((v) => v >= 60).length >= 3 },
  { key: 'revenue1e8', label: '누적 매출 1억', test: () => state.history.reduce((a, h) => a + (h.revenue || 0), 0) >= 100000000 },
  { key: 'goals10', label: '직원 목표 누적 10회', test: () => (state.staff || []).reduce((a, s) => a + (s.goalHits || 0), 0) >= 10 },
  { key: 'score8x3', label: '8점 이상 3편', test: () => state.history.filter((h) => h.score >= 8).length >= 3 },
];
function yearOf(week) { return Math.floor((week - 1) / 48); }
function ensureYearGoal() {
  const yr = yearOf(state.week);
  if (state.yearGoal && state.yearGoal.year === yr) return;
  const prevReleases = state.history.filter((h) => h.week > state.week - 48 && h.week <= state.week).length;
  const target = Math.max(2, prevReleases + 1);
  state.yearGoal = { year: yr, target, done: false, bonus: 5000000 + target * 200000 };
  addFeed(`${yr + 1}년차 목표 — 한 해 발매 ${target}편`, 'growth');
}
function checkYearGoal() {
  if (!state.yearGoal || state.yearGoal.done) return;
  const g = state.yearGoal;
  const made = state.history.filter((h) => h.week > state.week - 48 && h.week <= state.week).length;
  if (made >= g.target) {
    g.done = true;
    state.money += g.bonus;
    state.fame += 300;
    addFeed(`${yearOf(state.week) + 1}년차 목표 달성 — 발매 ${made}편, 보너스 ₩${fmt(g.bonus)} · 명성 +300`, 'growth');
  }
}

function checkMilestones() {
  if (!state.milestones) state.milestones = [];
  const have = new Set(state.milestones.map((m) => m.key));
  for (const m of MILESTONES) {
    if (have.has(m.key)) continue;
    let hit = false;
    try { hit = m.test(); } catch (e) {}
    if (hit) {
      state.milestones.push({ key: m.key, label: m.label, week: state.week });
      addFeed(`연혁 — ${m.label} 달성(${state.week}주차)`, 'growth');
    }
  }
}
const resCost = (r) => Math.round(r.cost * Math.pow(r.growth, resLevel(r.key)));
const ROLE_LINES = {
  '프로그래머': ['빌드 에러와 씨름했다', '리팩터링을 단행했다', '디버거를 여섯 시간 켜뒀다', '최적화로 프레임 12를 벌었다'],
  '디자이너': ['아이콘 30개를 다시 그렸다', '색 팔레트를 갈아엎었다', 'UI 시안 세 장을 뽑았다', '애니메이션 타이밍을 맞췄다'],
  '기획자': ['기획서 12페이지를 고쳤다', '튜토리얼 흐름을 다시 짰다', '유저 피드백을 40개 읽었다', '밸런스 표를 새로 만들었다'],
  '사운드': ['효과음 60개를 녹음했다', '배경음을 다시 뽑았다', '헤드폰을 끼고 믹싱했다', '무음 구간을 찾아냈다'],
};
const hasJong = (w) => {
  const c = w.charCodeAt(w.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 !== 0 : false;
};
const waGwa = (w) => (hasJong(w) ? '과' : '와');
const iGa = (w) => (hasJong(w) ? '이' : '가');
const eulReul = (w) => (hasJong(w) ? '을' : '를');
const nb = (t) => `<span style="white-space:nowrap">${t}</span>`;
const signedWon = (n) => nb(`${n >= 0 ? '+' : '-'}₩${fmt(Math.abs(n))}`);
const signedNum = (n) => nb(`${n >= 0 ? '+' : ''}${fmt(n)}`);
const ADAPT_WEEKS = 4;
function adaptingLeft(s) {
  if (s.joined == null) return 0;
  const left = ADAPT_WEEKS - (state.week - s.joined);
  return left > 0 ? left : 0;
}
const SOCIAL_LINES = [
  (a, b) => `${a}${waGwa(a)} ${b}${iGa(b)} 점심을 같이 먹었다`,
  (a, b) => `${a}${iGa(a)} ${b}에게 아이디어를 설명했다`,
  (a, b) => `${a}${waGwa(a)} ${b}${iGa(b)} 퇴근길에 게임 이야기를 했다`,
  (a, b) => `${a}${iGa(a)} ${b}의 책상을 정리해줬다`,
];

const ALLY_LINES = [
  (a, b) => `${a}${waGwa(a)} ${b}${iGa(b)} 밤새 같이 버그를 잡았다`,
  (a, b) => `${a}${iGa(a)} ${b}의 작업물을 보고 감탄했다`,
  (a, b) => `${a}${waGwa(a)} ${b}${iGa(b)} 손발이 척척 맞았다`,
];
const RIVAL_LINES = [
  (a, b) => `${a}${waGwa(a)} ${b}${iGa(b)} 회의에서 부딪혔다`,
  (a, b) => `${a}${iGa(a)} ${b}의 방식을 두고 한마디 했다`,
  (a, b) => `${a}${waGwa(a)} ${b}${iGa(b)} 자리 배치 때문에 신경전을 벌였다`,
];
const AMBIENT_LINES = [
  '창밖으로 비가 내린다 — 사무실이 조용하다',
  '탕비실 커피 머신이 새로 들어왔다',
  '누군가 탁구대에 공을 두고 갔다',
  '복도에서 다른 스튜디오 신작 이야기가 들린다',
  '사무실 화분에 새 잎이 났다',
  '간식 봉지가 하나 비었다',
  '창가 자리 햇빛이 좋아 다들 그쪽으로 몰렸다',
  '오락기에서 하이스코어가 갱신됐다',
  '신입이 회의실 화이트보드 앞에서 한참 서 있다',
  '탕비실에서 장비 고장 이야기가 오간다',
  '월말 정산서를 뽑아 벽에 붙여 두었다',
  '누군가 발매 기록 화면을 훑어보고 웃었다',
  '택배 상자가 복도에 쌓여 있다',
  '회의실 화이트보드가 지워졌다',
  '에어컨 소리가 유난히 크다',
  '누군가 새 키보드를 자랑했다',
];
const bondKey = (a, b) => [a, b].sort().join('|');
let state = null;
let autoTimer = null;
let autoWait = 0;
let pendingEvent = null;
let tabIndex = 0;
const openSec = { fac: true, res: false, con: false, feed: true, rank: true, chart: true, rel: false, hist: true };
const secHead = (key, title, right) =>
  `<div class="hrow sec" data-sec="${key}" style="margin-top:6px;cursor:pointer;user-select:none">
    <span>${openSec[key] ? '▾' : '▸'} ${title}</span><span>${right || ''}</span></div>`;

function newGame() {
  state = {
    week: 1, money: 12480000, fans: 0, fame: 0,
    staff: [
      { name: '미나', role: '프로그래머', lvl: 7, energy: 82, hue: '#ffd451', trait: '야행성', mood: 68, fav: '퍼즐 × 육성' },
      { name: '도현', role: '디자이너', lvl: 5, energy: 64, hue: '#ff8a5c', trait: '완벽주의', mood: 54, fav: '어드벤처' },
      { name: '서연', role: '기획자', lvl: 9, energy: 90, hue: '#6ad39a', trait: '아이디어 뱅크', mood: 76, fav: '경영 시뮬' },
      { name: '준', role: '사운드', lvl: 3, energy: 71, hue: '#9a8cff', trait: '커피 러버', mood: 61, fav: '리듬 액션' },
    ],
    feed: [],
    facilities: { desk: 0, gear: 0, lounge: 0, server: 0, meeting: 0 },
    research: { engine: 0, mkt: 0, qa: 0 },
    console: 0,
    milestones: [],
    lastSettledYear: 0,
    lastYearSnap: null,
    bonds: {},
    rivals: {},
    rivalFame: RIVALS.reduce((a, r) => { a[r.name] = r.fame; return a; }, {}),
    royalty: 0,
    project: makeProject(0),
    history: [],
    auto: false,
    loan: null,
    warnedNeg: false,
    monthly: { income: 0, cost: 0, fans0: 0, lastClosed: 0 },
    trend: TRENDS[0],
    nextTrend: TRENDS[1],
  };
  pendingEvent = null;
  save();
  render();
}

let titleCursor = 0;
function makeProject(i) {
  const t = TITLES[i % TITLES.length];
  const g = GENRES[i % GENRES.length];
  const base = 10 + Math.round(12 * Math.log10(1 + (state?.fame ?? 0)));
  return {
    title: t, genre: g.name, platform: g.platform,
    stats: { fun: base, orig: base, gfx: base, snd: base },
    bug: 0, progress: 0, weeks: 12,
    series: false,
  };
}

/* ---------- 저장 ---------- */
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {}
}
function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    state = JSON.parse(raw);
    if (!state || !state.project) return false;
    if (!Array.isArray(state.feed)) state.feed = [];
    if (!state.facilities || typeof state.facilities !== 'object') state.facilities = { desk: 0, gear: 0, lounge: 0, server: 0, meeting: 0 };
    for (const fk of ['desk', 'gear', 'lounge', 'server', 'meeting']) if (typeof state.facilities[fk] !== 'number') state.facilities[fk] = 0;
    if (!state.research || typeof state.research !== 'object') state.research = { engine: 0, mkt: 0, qa: 0 };
    if (!Array.isArray(state.milestones)) state.milestones = [];
    if (typeof state.console !== 'number') state.console = 0;
    if (typeof state.lastSettledYear !== 'number') state.lastSettledYear = 0;
    if (!state.nextTrend || state.nextTrend === state.trend) state.nextTrend = pickNextTrend(state.trend);
    if (!state.yearGoal) state.yearGoal = null;
    if (typeof state.money !== 'number' || state.money < 0) state.money = Math.max(0, state.money || 0);
    if (state.project && state.project.stats) {
      for (const k of ['fun', 'orig', 'gfx', 'snd']) {
        const v = state.project.stats[k];
        state.project.stats[k] = clamp(Math.round(typeof v === 'number' ? v : 10), 0, 100);
      }
    }
    if (typeof state.royalty !== 'number') state.royalty = 0;
    if (!state.monthly || typeof state.monthly !== 'object') state.monthly = { income: 0, cost: 0, fans0: state.fans || 0, lastClosed: 0 };
    if (typeof state.monthly.income !== 'number') state.monthly.income = 0;
    if (typeof state.monthly.cost !== 'number') state.monthly.cost = 0;
    if (typeof state.monthly.fans0 !== 'number') state.monthly.fans0 = state.fans || 0;
    if (typeof state.monthly.lastClosed !== 'number') state.monthly.lastClosed = 0;
    if (!('loan' in state)) state.loan = null;
    if (!state.bonds || typeof state.bonds !== 'object') state.bonds = {};
    if (!state.rivals || typeof state.rivals !== 'object') state.rivals = {};
    if (!('chartRank' in state)) state.chartRank = null;
    if (!('chartPrev' in state)) state.chartPrev = null;
    if (!('chart1Weeks' in state)) state.chart1Weeks = 0;
    if (!('chart1Streak' in state)) state.chart1Streak = 0;
    if (!state.rivalFame || typeof state.rivalFame !== 'object') {
      state.rivalFame = {};
      for (const r of RIVALS) state.rivalFame[r.name] = r.fame;
    }
    (state.staff || []).forEach((s) => { if (s.joined === undefined) s.joined = null; });
    // 한때 배포된 빌드가 개인 목표를 {target, hits} 형태로 덮어썼을 수 있어, 그런 목표는 버리고 다시 만든다
    let brokenGoal = false;
    (state.staff || []).forEach((s) => {
      if (s.goal && (typeof s.goal !== 'object' || !STAT_NAME[s.goal.k])) { s.goal = null; brokenGoal = true; }
    });
    if (brokenGoal && state.project && !state.project.shipped) assignGoals();
    const used = new Set((state.staff || []).map((s) => s.trait).filter(Boolean));
    const spare = TRAIT_NAMES.filter((t) => !used.has(t));
    (state.staff || []).forEach((s) => {
      if (!s.trait) {
        const pick = spare.length ? spare.splice(Math.floor(Math.random() * spare.length), 1)[0] : TRAIT_NAMES[Math.floor(Math.random() * TRAIT_NAMES.length)];
        s.trait = pick;
      }
      if (typeof s.mood !== 'number') s.mood = 60;
      if (typeof s.xp !== 'number') s.xp = 0;
      if (!s.fav) s.fav = GENRES[Math.floor(Math.random() * GENRES.length)].name;
    });
    return true;
  } catch (e) { return false; }
}

/* ---------- 진행 ---------- */
const rnd = (n) => Math.floor(Math.random() * n);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function tick() {
  if (!state) return;
  // 이벤트 플래그만 남고 화면이 닫힌 상태(새로고침·렌더 타이밍)면 스스로 풀어준다
  if (pendingEvent && !$('eventWrap').classList.contains('on')) pendingEvent = null;
  if (pendingEvent || $('modal').classList.contains('on')) return;
  const p = state.project;
  let active = 0;

  for (const s of state.staff) {
    const t = TRAITS[s.trait] || {};
    if (s.energy < 15) {
      s.mood = clamp(Math.round(s.mood * 0.85 + 4), 0, 100);
      continue;
    }
    active++;
    const partner = state.staff.find((o) => o !== s && o.energy >= 15 && bondOf(s.name, o.name) >= 60);
    const synergy = partner ? 1.05 : 1;
    const favMatch = s.fav && s.fav === p.genre ? 1.15 : 1;
    const adapt = adaptingLeft(s) > 0 ? 0.72 : 1;
    const power = (0.7 + s.lvl * 0.18 + s.energy / 240) * (t.work || 1) * (1 + facLevel('gear') * 0.08) * synergy * favMatch * adapt;
    const role = ROLES.find((r) => r.role === s.role) || ROLES[0];
    for (const [k, w] of Object.entries(role.w)) {
      p.stats[k] = clamp(Math.round(p.stats[k] + power * w * 3.2 * (t[k] || 1)), 0, 100);
    }
    s.energy = clamp(Math.round(s.energy - (11 + rnd(5)) * (t.drain || 1) * Math.max(0.5, 1 - facLevel('lounge') * 0.08)), 0, 100);
    s.mood = clamp(Math.round(s.mood * 0.78 + (s.energy * 0.7 + 22) * 0.22 + (t.mood || 0)), 0, 100);
    s.xp = (s.xp || 0) + 2 + (s.mood >= 70 ? 1 : 0);
    const need = xpNeed(s);
    if (s.xp >= need) {
      s.xp = 0;
      s.lvl += 1;
      s.mood = clamp(s.mood + 8, 0, 100);
      addFeed(`${s.name}${iGa(s.name)} Lv.${s.lvl} 달성 — 성장했다`, 'growth');
      if (s.lvl % 5 === 0) {
        const fanGain = 120 + s.lvl * 12;
        state.fans += fanGain;
        addFeed(`${s.name} Lv.${s.lvl} 기념 — 개인 팬 ${fmt(fanGain)}명이 스튜디오를 팔로우했다`, 'growth');
      }
    }
  }

  if (state.staff.every((s) => s.energy < 15)) addFeed('전원 기운이 바닥났다 — 휴식이 필요하다', 'rival');
  checkGoals();
  const feuding = activePairs('rival');
  const progress = (7 + active * 1.4) * (1 + facLevel('desk') * 0.06) - feuding.length * 1.6;
  p.progress = clamp(p.progress + progress, 0, 100);
  if (Math.random() < (0.16 + feuding.length * 0.06) * (1 - resLevel('qa') * 0.18) * (1 - facLevel('meeting') * 0.06)) p.bug++;
  if (p.progress >= 100) p.weeks = 0; else p.weeks = Math.max(0, p.weeks - 1);

  const weekCost = weeklyCost();
  const weekRoyalty = state.royalty ? Math.round(state.royalty * (1 + facLevel('server') * 0.08) * (newsActive('pick') ? 1.25 : 1)) : 0;
  state.money = Math.max(0, state.money - weekCost);
  if (weekRoyalty) state.money += weekRoyalty;
  if (!state.monthly) state.monthly = { income: 0, cost: 0, fans0: state.fans || 0, lastClosed: 0 };
  state.monthly.income += weekRoyalty;
  state.monthly.cost += weekCost;
  if (weekRoyalty > 0) {
    const best = state.royaltyBest || 0;
    if (weekRoyalty > best) {
      state.royaltyBest = weekRoyalty;
      if (best > 0) addFeed(`주간 로열티 최고 기록 — ₩${fmt(weekRoyalty)} (지난 최고 ₩${fmt(best)})`, 'growth');
    }
  }
  if (loanActive()) {
    state.money = Math.max(0, state.money - state.loan.weekly);
    state.loan.left -= 1;
    if (state.loan.left <= 0) { state.loan = null; addFeed('긴급 대출을 모두 갚았다', 'build'); }
  }
  if (state.money < 0 && !state.warnedNeg) {
    state.warnedNeg = true;
    addFeed('자금이 바닥났다 — 운영 탭에서 긴급 대출을 받을 수 있다', 'rival');
  } else if (state.money >= 0) {
    state.warnedNeg = false;
  }
  state.fans += Math.round((Math.floor(Math.sqrt(state.fans) * 0.8) + 4) * (1 + resLevel('mkt') * 0.12) * (newsActive('word') ? 1.6 : 1));
  for (const r of RIVALS) {
    const cur = state.rivalFame[r.name] || r.fame;
    let gain = 6 + rnd(14);
    if (Math.random() < 0.04) {
      const bump = 120 + rnd(260);
      gain += bump;
      addFeed(`${r.name}${iGa(r.name)} 신작을 발표했다(명성 +${bump})`, 'rival');
    }
    state.rivalFame[r.name] = cur + gain;
  }
  state.week++;
  const prevChart = state.chartRank || null;
  state.chartPrev = prevChart ? prevChart.rank : null;
  state.chartRank = { week: state.week, rank: myChartRank() };
  if (state.chartRank.rank === 1) {
    state.chart1Weeks = (state.chart1Weeks || 0) + 1;
    state.chart1Streak = (state.chart1Streak || 0) + 1;
  } else state.chart1Streak = 0;
  const chartTopNow = weeklyChart()[0];
  if (chartTopNow && chartTopNow.me && state.staff.length) {
    for (const s of state.staff) s.mood = clamp(s.mood + 4, 0, 100);
    addFeed(`「${chartTopNow.title}」 주간 1위 소식 — 전 직원 사기 +4`, 'growth');
  }
  if (state.lastRelease && state.week === state.lastRelease.week + 1) {
    addFeed(`「${state.lastRelease.title}」 첫 주 ${fmt(state.lastRelease.firstWeek)}개 판매 — 발매 첫 주에 전체 판매의 35%가 나갔다`, 'growth');
  }
  resetMonthIfDue();
  closeMonthIfDue();

  if (state.week % 7 === 0) {
    const chartTop = weeklyChart()[0];
    const myTop = chartTop && chartTop.me && state.history.length ? state.history[state.history.length - 1] : null;
    const topGenre = myTop ? GENRES.find((g) => g.name === myTop.genre) : null;
    if (myTop && topGenre && topGenre.tags.length) {
      state.trend = topGenre.tags[rnd(topGenre.tags.length)];
      state.nextTrend = pickNextTrend(state.trend);
      addFeed(`주간 1위 「${myTop.title}」이 시장을 끌고 갔다 — 트렌드가 「${state.trend}」로 바뀌었다`, 'growth');
    } else {
      state.trend = state.nextTrend || TRENDS[rnd(TRENDS.length)];
      state.nextTrend = pickNextTrend(state.trend);
      addFeed(`시장 트렌드가 「${state.trend}」로 바뀌었다`, 'rival');
    }
  }

  if (state.week % 48 === 0) {
    const yr = state.week / 48;
    const from = state.week - 48;
    const yearReleases = state.history.filter((h) => h.week > from && h.week <= state.week);
    const bestYear = yearReleases.length ? Math.max(...yearReleases.map((h) => h.score)) : 0;
    addFeed(`${yr}년차 결산 — 발매 ${yearReleases.length}편 · 최고 ${bestYear}/10 · 자금 ₩${fmt(Math.max(0, state.money))} · 팬 ${fmt(state.fans)}명`, 'growth');
  }

  if (!state.news && state.week > 4 && Math.random() < 0.06) {
    const n = MARKET_NEWS[rnd(MARKET_NEWS.length)];
    state.news = { kind: n.kind, label: n.label, desc: n.desc, weeks: n.weeks };
    addFeed(`시장 뉴스 — ${n.label} (${n.weeks}주)`, 'rival');
  }
  if (state.news) {
    state.news.weeks -= 1;
    if (state.news.weeks <= 0) { addFeed(`시장 뉴스 종료 — ${state.news.label}`, 'build'); state.news = null; }
  }

  ensureYearGoal();
  checkYearGoal();
  checkMilestones();
  observeWeek();

  if (Math.random() < 0.42 && state.week % 2 === 0) openEvent();
  else if (!pendingEvent) maybeScout();
  if (!pendingEvent) maybeRecruit();
  if (!pendingEvent) maybeBreakdown();
  const curYear = Math.floor(state.week / 48);
  if (!pendingEvent && curYear > (state.lastSettledYear || 0)) {
    state.lastSettledYear = curYear;
    openYearSettlement(curYear);
  }
  if (state.money < 0) state.money = 0;

  save(); render();
}

function xpNeed(s) { return 8 + s.lvl * 2; }
const STAT_NAME = { fun: '재미', orig: '독창성', gfx: '그래픽', snd: '사운드' };
function assignGoals() {
  const p = state.project;
  if (!p) return;
  for (const s of state.staff) {
    const role = ROLES.find((r) => r.role === s.role) || ROLES[0];
    const key = Object.entries(role.w).sort((a, b) => b[1] - a[1])[0][0];
    s.goal = { k: key, target: clamp(p.stats[key] + 14 + rnd(10), 10, 100), done: false };
  }
}
function checkGoals() {
  const p = state.project;
  if (!p) return;
  for (const s of state.staff) {
    if (!s.goal || s.goal.done || s.energy < 15) continue;
    if (p.stats[s.goal.k] >= s.goal.target) {
      s.goal.done = true;
      s.goalHits = (s.goalHits || 0) + 1;
      s.mood = clamp(s.mood + 12, 0, 100);
      state.fame += 25;
      addFeed(`${s.name}${iGa(s.name)} 개인 목표 달성 — ${STAT_NAME[s.goal.k]} ${s.goal.target} (누적 ${s.goalHits}회)`, 'growth');
    }
  }
}
const FEED_HUE = { growth: '#8fd0ff', rival: '#ff8a94', social: '#ffc24a', build: '#8fe0a0', trait: '#d9c7b2', work: '#e8d5bd' };
function moodLabel(m) {
  return m >= 80 ? '신남' : m >= 60 ? '좋음' : m >= 40 ? '보통' : m >= 20 ? '지침' : '방전';
}
function moodHue(m) {
  return m >= 80 ? '#ffd451' : m >= 60 ? '#8fe0a0' : m >= 40 ? '#ffc24a' : m >= 20 ? '#ff9c6a' : '#ff5f70';
}
function bondOf(a, b) { return (state.bonds && state.bonds[bondKey(a, b)]) || 0; }
function bestBond(s) {
  let best = null;
  for (const o of state.staff) {
    if (o.name === s.name) continue;
    const v = bondOf(s.name, o.name);
    if (!best || v > best.v) best = { name: o.name, v };
  }
  return best;
}
function activePairs(kind) {
  const map = kind === 'rival' ? (state.rivals || {}) : null;
  if (!map) return [];
  const out = [];
  for (const s of state.staff) {
    if (s.energy < 15) continue;
    for (const o of state.staff) {
      if (o.name <= s.name || o.energy < 15) continue;
      const k = bondKey(s.name, o.name);
      if (map[k] && state.week - map[k] <= 8) out.push({ a: s, b: o, k });
    }
  }
  return out;
}
function rivalOf(s) {
  for (const o of state.staff) {
    if (o.name === s.name) continue;
    const k = bondKey(s.name, o.name);
    if (state.rivals && state.rivals[k] && state.week - state.rivals[k] <= 8) return { name: o.name, v: bondOf(s.name, o.name) };
  }
  return null;
}
const MAKEUP_LINES = [
  (a, b) => `${a}${waGwa(a)} ${b}${iGa(b)} 점심을 먹고 화해했다`,
  (a, b) => `${b}${iGa(b)} 먼저 사과했고 ${a}${iGa(a)} 웃으며 받아줬다`,
];
function makeupBeat(alive) {
  for (const p of activePairs('rival')) {
    if (p.a.energy >= 65 && p.b.energy >= 65 && Math.random() < 0.45) {
      delete state.rivals[p.k];
      p.a.mood = clamp(p.a.mood + 7, 0, 100);
      p.b.mood = clamp(p.b.mood + 7, 0, 100);
      addFeed(MAKEUP_LINES[rnd(MAKEUP_LINES.length)](p.a.name, p.b.name), 'social');
      return true;
    }
  }
  return false;
}
const CLASH = { '승부사|완벽주의': 1, '느긋한|완벽주의': 1, '느긋한|승부사': 1, '느긋한|야행성': 1 };
const clashPair = (a, b) => !!CLASH[[a.trait, b.trait].sort().join('|')];
// 성격 충돌이거나, 둘 다 지쳐 있을 때는 사소한 일로 부딪힌다
const frictionPair = (a, b) => (clashPair(a, b) ? (a.mood < 74 || b.mood < 74) : (a.mood < 62 && b.mood < 62));
function relationBeat(alive) {
  if (!state.rivals) state.rivals = {};
  if (alive.length < 2) return;
  let s = alive[rnd(alive.length)];
  let o = alive[rnd(alive.length)];
  if (o === s) o = alive[(alive.indexOf(s) + 1) % alive.length];
  if (o === s) return;
  // 성격이 부딪히는 조합이 있으면 그 쪽을 우선해서 관계 이벤트를 만든다
  const clashes = [];
  for (const a of alive) for (const b of alive) {
    if (a.name >= b.name) continue;
    if (frictionPair(a, b)) clashes.push([a, b]);
  }
  if (clashes.length && Math.random() < 0.55) { const pick = clashes[rnd(clashes.length)]; s = pick[0]; o = pick[1]; }
  const k = bondKey(s.name, o.name);
  const v = bondOf(s.name, o.name);
  if (v >= 52 && Math.random() < 0.5) {
    s.mood = clamp(s.mood + 3, 0, 100);
    o.mood = clamp(o.mood + 3, 0, 100);
    if (!state.rivals[k]) addFeed(ALLY_LINES[rnd(ALLY_LINES.length)](s.name, o.name), 'social');
  } else if ((v <= 24 || frictionPair(s, o)) && Math.random() < (v <= 24 ? 0.42 : 0.4)) {
    state.rivals[k] = state.week;
    state.bonds[k] = clamp((state.bonds[k] || 0) - 18, 0, 100);
    s.mood = clamp(s.mood - 4, 0, 100);
    o.mood = clamp(o.mood - 4, 0, 100);
    addFeed(RIVAL_LINES[rnd(RIVAL_LINES.length)](s.name, o.name), 'rival');
  }
}
function bumpBonds() {
  if (!state.bonds) state.bonds = {};
  const names = state.staff.map((x) => x.name);
  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      const k = bondKey(names[i], names[j]);
      if (Math.random() < 0.55) {
        const cur = state.bonds[k] || 0;
        const gain = Math.max(1, Math.round((2 + rnd(5)) * (1 - cur / 110)));
        state.bonds[k] = clamp(cur + gain, 0, 100);
      }
    }
  }
}
function addFeed(text, kind) {
  if (state.feed[0] && state.feed[0].text === text) return false;
  state.feed.unshift({ week: state.week, text, kind: kind || 'life' });
  if (state.feed.length > 90) state.feed.pop();
  return true;
}
function observeWeek() {
  if (!state.feed) state.feed = [];
  bumpBonds();
  for (const s of state.staff) {
    if (s.joined != null && state.week - s.joined === ADAPT_WEEKS) {
      addFeed(`${s.name}${iGa(s.name)} 팀에 적응을 마쳤다 — 업무 효율 100%`, 'growth');
    } else if (s.joined != null && state.week - s.joined === 1) {
      addFeed(`${s.name}${iGa(s.name)} 첫 주를 보냈다 — 아직 손이 느리다(업무 72%)`, 'growth');
    }
  }
  const alive = state.staff.filter((s) => s.energy >= 15);
  // 전원이 지쳐도 사무실은 조용히 굴러간다: 관계 이벤트는 전체 인원으로 계속 돌린다
  const pool = alive.length ? alive : state.staff;
  if (!pool.length) return;
  if (!alive.length) addFeed('전원이 지쳐 사무실이 조용하다 — 휴식이 필요하다', 'rival');
  if (!makeupBeat(pool) && Math.random() < 0.55) relationBeat(pool);
  if (Math.random() < 0.3) addFeed(AMBIENT_LINES[rnd(AMBIENT_LINES.length)], 'life');
  const n = 1 + (Math.random() < 0.45 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const s = pool[rnd(pool.length)];
      if (!s) break;
      const t = TRAITS[s.trait] || {};
      const r = Math.random();
      let ok;
      if (r < 0.3 && t.line) ok = addFeed(`${s.name}(${s.trait}) — ${t.line[rnd(t.line.length)]}`, 'trait');
      else if (r < 0.42 && pool.length > 1) {
        let o = pool[rnd(pool.length)];
        if (o === s) o = pool[(pool.indexOf(s) + 1) % pool.length];
        ok = o !== s ? addFeed(SOCIAL_LINES[rnd(SOCIAL_LINES.length)](s.name, o.name), 'social') : false;
      } else {
        const lines = ROLE_LINES[s.role] || ROLE_LINES['기획자'];
        ok = addFeed(`${s.name} — ${lines[rnd(lines.length)]}`, 'work');
      }
      if (ok) break;
    }
  }
}

function openYearSettlement(yr) {
  const from = state.week - 48;
  const rel = state.history.filter((h) => h.week > from && h.week <= state.week);
  const best = rel.length ? Math.max(...rel.map((h) => h.score)) : 0;
  const totalSales = rel.reduce((a, h) => a + h.sales, 0);
  const prev = state.lastYearSnap;
  let cmp = '';
  if (prev) {
    const dRel = rel.length - prev.releases;
    const dFans = state.fans - prev.fans;
    const dFame = state.fame - prev.fame;
    cmp = ` · 전년 대비 발매 ${dRel >= 0 ? '+' : ''}${dRel}편, 팬 ${dFans >= 0 ? '+' : ''}${fmt(dFans)}명, 명성 ${dFame >= 0 ? '+' : ''}${fmt(dFame)}`;
  }
  state.lastYearSnap = { releases: rel.length, best, fans: state.fans, fame: state.fame };
  pendingEvent = { kind: 'year' };
  try { $('toast').setAttribute('heading', `${yr}년차 결산`); } catch (e) {}
  $('evTitle').textContent = `${yr}년차 결산`;
  $('evMsg').textContent = `발매 ${rel.length}편 · 최고 ${best}/10 · 판매 ${fmt(totalSales)}개 · 자금 ₩${fmt(Math.max(0, state.money))} · 팬 ${fmt(state.fans)}명 · 명성 ★${fmt(state.fame)}${cmp}`;
  $('evYes').textContent = '확인';
  $('evNo').style.display = 'none';
  $('eventWrap').classList.add('on');
  setTimeout(() => { try { $('toast').arrive(`${yr}년차가 끝났습니다`); } catch (e) {} }, 60);
  injectAll();
}

const BREAK_NAMES = { desk: '개발 장비', gear: '그래픽 장비', lounge: '휴게실 설비' };
function maybeBreakdown() {
  if (pendingEvent) return;
  if (state.staff.length < 2) return;
  if (state.week - (state.lastBreak || 0) < 6) return;
  if (Math.random() > 0.05) return;
  const keys = ['desk', 'gear'];
  const key = keys[rnd(keys.length)];
  state.lastBreak = state.week;
  const s = state.staff[rnd(state.staff.length)];
  pendingEvent = { kind: 'fix', fac: key, cost: 400000, staff: s };
  $('evYes').textContent = '수리';
  $('evNo').textContent = '그냥 쓴다';
  $('evNo').style.display = '';
  $('toast').setAttribute('heading', '장비 고장');
  $('evTitle').textContent = `${BREAK_NAMES[key]} 고장`;
  $('evMsg').textContent = `${s.name}${iGa(s.name)} 알렸습니다. "${BREAK_NAMES[key]}에서 이상한 소리가 나요." (수리 ₩${fmt(400000)}, 그냥 쓰면 버그 +2)`;
  $('eventWrap').classList.add('on');
  setTimeout(() => { try { $('toast').arrive(`${BREAK_NAMES[key]}${iGa(BREAK_NAMES[key])} 고장났습니다`); } catch (e) {} }, 60);
  injectAll();
}

function maybeRecruit() {
  if (pendingEvent || state.staff.length >= 8) return;
  if (state.week - (state.lastRecruit || 0) < 5) return;
  if (Math.random() > 0.22) return;
  const usedNames = new Set(state.staff.map((x) => x.name));
  const name = HIRE_NAMES.find((n) => !usedNames.has(n));
  if (!name) return;
  const role = ROLES[rnd(ROLES.length)].role;
  const usedTraits = new Set(state.staff.map((x) => x.trait));
  const spare = TRAIT_NAMES.filter((t) => !usedTraits.has(t));
  const trait = spare.length ? spare[rnd(spare.length)] : TRAIT_NAMES[rnd(TRAIT_NAMES.length)];
  const lvl = 3 + rnd(6);
  const fee = 1200000 + lvl * 400000;
  const rival = RIVALS[rnd(RIVALS.length)].name;
  state.lastRecruit = state.week;
  pendingEvent = { kind: 'recruit', name, role, trait, lvl, fee, rival };
  try { $('toast').setAttribute('heading', '영입 제안'); } catch (e) {}
  $('evTitle').textContent = `영입 제안 · ${rival} 소속`;
  $('evMsg').textContent = `"${name}(${role} Lv.${lvl} · ${trait})${iGa(name)} 우리 스튜디오로 옮기고 싶어 합니다." (영입비 ₩${fmt(fee)} · 거절하면 명성 +10)`;
  $('evYes').textContent = '영입';
  $('evNo').textContent = '거절';
  $('evNo').style.display = '';
  $('eventWrap').classList.add('on');
}

function maybeScout() {
  if (pendingEvent || state.staff.length < 4) return;
  if (state.week - (state.lastScout || 0) < 6) return;
  const cands = state.staff.filter((s) => s.mood < 50);
  if (!cands.length || Math.random() > 0.28) return;
  const s = cands[rnd(cands.length)];
  const rival = RIVALS[rnd(RIVALS.length)];
  const offer = 400000 + rnd(3) * 100000;
  state.lastScout = state.week;
  pendingEvent = { kind: 'scout', staff: s, offer, rival: rival.name };
  try { $('toast').setAttribute('heading', '스카우트 제안'); } catch (e) {}
  $('evTitle').textContent = `스카우트 제안 · ${s.name} ${s.role} Lv.${s.lvl}`;
  $('evMsg').textContent = `"${rival.name}에서 스카우트 제안이 왔어요. 지금보다 40% 더 준다고 합니다." (붙잡기 ₩${fmt(offer)} · 기분 +18 / 보내주기 명성 +25)`;
  $('evYes').textContent = '붙잡기';
  $('evNo').textContent = '보내주기';
  $('evNo').style.display = '';
  $('eventWrap').classList.add('on');
  setTimeout(() => { try { $('toast').arrive(`${s.name}가 이직 제안을 받았습니다`); } catch (e) {} }, 60);
  injectAll();
}

function openEvent() {
  const s = state.staff[rnd(state.staff.length)];
  const key = STAT_KEYS[rnd(STAT_KEYS.length)];
  const ideas = [
    { t: '이 기능, 넣을까요?', m: `"보스전 리듬 모드를 넣으면 재미가 확 올라갈 것 같아요."` },
    { t: '아이디어 하나!', m: `"타이틀 화면에 고양이가 걸어다니면 어때요? 독창성이 올라갈 거예요."` },
    { t: '손 든 직원!', m: `"사운드를 다시 찍고 싶어요. 지금이 마지막 타이밍이에요."` },
    { t: '제안 있어요', m: `"색 보정을 한 번 더 하면 그래픽이 훨씬 좋아질 것 같습니다."` },
  ];
  const idea = ideas[rnd(ideas.length)];
  pendingEvent = { kind: 'idea', staff: s, stat: key[0], label: key[1], gain: 5 + rnd(5) };
  $('evYes').textContent = '수락';
  $('evNo').textContent = '보류';
  $('evNo').style.display = '';

  $('toast').setAttribute('heading', idea.t);
  $('evTitle').textContent = `${s.name} · ${s.role} Lv.${s.lvl}`;
  $('evMsg').textContent = `${idea.m} (${key[1]} +${pendingEvent.gain}, 기운 -12, 비용 ₩200,000)`;
  $('eventWrap').classList.add('on');
  setTimeout(() => { try { $('toast').arrive(`${s.name}가 손을 들었습니다`); } catch (e) {} }, 60);
  injectAll();
}

function autoResolvePending() {
  if (!pendingEvent || !state.auto) return;
  const e = pendingEvent;
  const rule = state.autoRule || 'balance';
  if (e.kind === 'year') return resolveEvent(false);
  const cost = e.kind === 'idea' ? 200000 : e.kind === 'scout' ? e.offer : e.kind === 'recruit' ? e.fee : e.kind === 'fix' ? e.cost : 0;
  const affordable = state.money > cost;
  if (rule === 'accept') return resolveEvent(affordable);
  if (rule === 'decline') return resolveEvent(false);
  if (e.kind === 'idea') return resolveEvent(state.money > 500000);
  if (e.kind === 'scout') return resolveEvent(state.money > e.offer * 2);
  if (e.kind === 'recruit') return resolveEvent(state.money > e.fee * 2);
  if (e.kind === 'fix') return resolveEvent(state.money > e.cost * 2);
  return resolveEvent(false);
}

const AUTO_RULES = { balance: '균형 판단', accept: '수락 우선', decline: '거절 우선' };

function resolveEvent(accept) {
  if (!pendingEvent) return;
  const e = pendingEvent;
  pendingEvent = null;
  $('eventWrap').classList.remove('on');
  try { $('toast').dismiss(); } catch (err) {}
  if (e.kind === 'year') { $('evNo').style.display = ''; save(); render(); return; }
  if (e.kind === 'recruit') {
    if (accept && state.staff.length < 8 && state.money >= e.fee) {
      state.money -= e.fee;
      state.staff.push({
        name: e.name, role: e.role, lvl: e.lvl, energy: 80, hue: HIRE_HUES[state.staff.length % HIRE_HUES.length],
        trait: e.trait, mood: 66, fav: GENRES[rnd(GENRES.length)].name, joined: state.week,
      });
      addFeed(`${e.name}(${e.role} Lv.${e.lvl})${iGa(e.name)} ${e.rival}에서 우리 스튜디오로 왔다`, 'build');
      checkMilestones();
    } else if (!accept) {
      state.fame += 10;
      addFeed(`${e.name} 영입을 거절했다 — 명성 +10`, 'social');
    } else {
      addFeed('자금이나 자리가 부족해 영입하지 못했다', 'rival');
    }
    save(); render();
    return;
  }
  if (e.kind === 'scout') {
    if (accept) {
      state.money = Math.max(0, state.money - e.offer);
      e.staff.mood = clamp(e.staff.mood + 18, 0, 100);
      addFeed(`${e.staff.name}${iGa(e.staff.name)} 남기로 했다 — 연봉 협상에 ₩${fmt(e.offer)}을 썼다`, 'social');
    } else {
      state.staff = state.staff.filter((x) => x !== e.staff);
      state.fame += 25;
      addFeed(`${e.staff.name}${iGa(e.staff.name)} ${e.rival}로 이직했다 — 명성 +25`, 'rival');
    }
    save(); render();
    return;
  }
  if (e.kind === 'fix') {
    if (accept && state.money >= e.cost) {
      state.money -= e.cost;
      addFeed(`${BREAK_NAMES[e.fac]}${eulReul(BREAK_NAMES[e.fac])} 고쳤다 — ₩${fmt(e.cost)} 지출`, 'build');
    } else {
      state.project.bug += 2;
      addFeed(`${BREAK_NAMES[e.fac]}${iGa(BREAK_NAMES[e.fac])} 고장난 채로 남았다 — 버그 +2`, 'rival');
    }
    save(); render();
    return;
  }
  if (accept) {
    state.project.stats[e.stat] = clamp(state.project.stats[e.stat] + e.gain, 0, 100);
    e.staff.energy = clamp(e.staff.energy - 12, 0, 100);
    state.money = Math.max(0, state.money - 200000);
    if (Math.random() < 0.25) state.project.bug++;
  } else {
    e.staff.energy = clamp(e.staff.energy + 6, 0, 100);
  }
  save(); render();
}

function hype() {
  if ((state.hype || 0) >= 3) return;
  const cost = hypeCost();
  if (state.money < cost) return;
  state.money -= cost;
  state.hype = (state.hype || 0) + 1;
  addFeed(`홍보를 돌렸다 — 이번 작품 판매 +${state.hype * 8}% (${state.hype}/3)${cost < HYPE_BASE ? ' · 주간 1위 할인 -₩' + fmt(HYPE_BASE - cost) : ''}`, 'build');
  save(); render();
}

function exportSave() {
  try {
    const blob = new Blob([JSON.stringify(state)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dev-studio-week-${state.week}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    addFeed('세이브 파일을 내보냈다', 'build');
    save(); render();
  } catch (e) {
    addFeed('세이브 내보내기에 실패했다', 'rival');
    save(); render();
  }
}

function importSaveFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      if (!data || !data.project || !Array.isArray(data.staff)) throw new Error('형식 오류');
      state = data;
      if (!Array.isArray(state.feed)) state.feed = [];
      if (!state.facilities) state.facilities = { desk: 0, gear: 0, lounge: 0, server: 0, meeting: 0 };
      if (!state.research) state.research = { engine: 0, mkt: 0, qa: 0 };
      if (!Array.isArray(state.milestones)) state.milestones = [];
      if (typeof state.console !== 'number') state.console = 0;
      if (typeof state.hype !== 'number') state.hype = 0;
      addFeed(`세이브를 불러왔다 — ${state.week}주차`, 'build');
      save(); render();
    } catch (e) {
      addFeed('세이브 파일을 읽지 못했다(형식 확인 필요)', 'rival');
      save(); render();
    }
  };
  reader.readAsText(file);
}

function teamDinner() {
  if (state.money < 600000 || !state.staff.length) return;
  state.money -= 600000;
  for (const s of state.staff) {
    s.mood = clamp(s.mood + 14, 0, 100);
    s.energy = clamp(s.energy - 5, 0, 100);
  }
  if (!state.bonds) state.bonds = {};
  for (let i = 0; i < state.staff.length; i++) {
    for (let j = i + 1; j < state.staff.length; j++) {
      const k = bondKey(state.staff[i].name, state.staff[j].name);
      state.bonds[k] = clamp((state.bonds[k] || 0) + 6, 0, 100);
    }
  }
  addFeed('팀 회식 — 전원 기분 +14, 단짝 친밀도 +6', 'social');
  save(); render();
}

function mediateConflict() {
  const pairs = activePairs('rival');
  if (!pairs.length || state.money < 200000) return;
  const { a, b, k } = pairs[0];
  state.money -= 200000;
  if (state.rivals) delete state.rivals[k];
  state.bonds[k] = Math.max(state.bonds[k] || 0, 30);
  a.mood = clamp(a.mood + 8, 0, 100);
  b.mood = clamp(b.mood + 8, 0, 100);
  addFeed(`${a.name}${waGwa(a.name)} ${b.name}${iGa(b.name)} 갈등을 풀었다 — 진행 페널티 해소`, 'social');
  save(); render();
}

function train() {
  if (state.money < 800000) return;
  state.money -= 800000;
  for (const s of state.staff) s.lvl += 1;
  save(); render();
}

function rest() {
  for (const s of state.staff) s.energy = clamp(s.energy + 32 + facLevel('lounge') * 8, 0, 100);
  state.money = Math.max(0, state.money - 100000);
  save(); render();
}

const HIRE_NAMES = ['지우', '하람', '유진', '태오', '소민', '건우', '예린', '도윤'];
const HIRE_HUES = ['#ffd451', '#ff8a5c', '#6ad39a', '#9a8cff', '#ff9ecb', '#6ac4ff', '#ffc24a', '#b7e06a'];
function hireCost() { return 2500000 + Math.max(0, state.staff.length - 4) * 1000000; }
function hire() {
  if (state.staff.length >= 8) return;
  const cost = hireCost();
  if (state.money < cost) return;
  const usedNames = new Set(state.staff.map((x) => x.name));
  const name = HIRE_NAMES.find((n) => !usedNames.has(n)) || '신입' + (state.staff.length + 1);
  const role = ROLES[rnd(ROLES.length)].role;
  const usedTraits = new Set(state.staff.map((x) => x.trait));
  const spare = TRAIT_NAMES.filter((t) => !usedTraits.has(t));
  const trait = spare.length ? spare[rnd(spare.length)] : TRAIT_NAMES[rnd(TRAIT_NAMES.length)];
  state.money -= cost;
  state.staff.push({
    name, role, lvl: 1 + rnd(3), energy: 78, hue: HIRE_HUES[state.staff.length % HIRE_HUES.length],
    trait, mood: 62, fav: GENRES[rnd(GENRES.length)].name, joined: state.week,
  });
  addFeed(`${name}(${role})가 새로 합류했다`, 'build');
  checkMilestones();
  save(); render();
}

function buyResearch(key) {
  const r = RESEARCH.find((x) => x.key === key);
  if (!r) return;
  const lv = resLevel(key);
  if (lv >= r.max) return;
  const cost = resCost(r);
  if (state.money < cost) return;
  state.money -= cost;
  state.research[key] = lv + 1;
  addFeed(`${r.name} Lv.${lv + 1} 완료 — ${r.desc.replace('/Lv', '')}`, 'build');
  save(); render();
}

function buyConsole() {
  const st = consoleNext();
  if (!st || !consoleUnlocked() || state.money < st.cost) return;
  state.money -= st.cost;
  state.console = consoleStage() + 1;
  if (state.console >= CONSOLE_STAGES.length) {
    state.fame += 2000;
    addFeed(`자체 콘솔 출시 — 모든 작품 판매량 +${state.console * 10}% · 명성 +2,000`, 'build');
  } else {
    addFeed(`자체 콘솔 ${st.name} 완료 — 판매량 +${state.console * 10}%`, 'build');
  }
  checkMilestones();
  save(); render();
}

function buyFacility(key) {
  const f = FACILITIES.find((x) => x.key === key);
  if (!f || facLevel(key) >= f.max) return;
  const cost = facCost(f);
  if (state.money < cost) return;
  state.money -= cost;
  state.facilities[key] = facLevel(key) + 1;
  addFeed(`${f.name} Lv.${facLevel(key)}로 업그레이드했다`, 'build');
  save(); render();
}

function ship() {
  if (state.project.progress < 100 || state.project.shipped) return;
  const p = state.project;
  const raw = (p.stats.fun * 1.15 + p.stats.orig * 1.0 + p.stats.gfx * 0.9 + p.stats.snd * 0.85) / 4;
  const score = clamp(Math.round((raw - p.bug * 3.2) / 10), 1, 10);
  const trendBonus = trendFit(p.title, p.genre, p.tags) ? 1.15 : 1;
  const sales = Math.round(score * score * 420 * (1 + Math.sqrt(state.fans) / 40) * trendBonus * (1 + resLevel('engine') * 0.10) * (1 + consoleStage() * 0.10) * (newsActive('boom') ? 1.12 : 1) * (1 + (state.hype || 0) * 0.08) * (p.series ? 1.12 : 1));
  const revenue = sales * 300;
  const grade = score >= 9 ? '전설' : score >= 7 ? '대작' : score >= 5 ? '수작' : score >= 3 ? '무난' : '혹평';
  const GMETA = {
    '전설': ['#ffd451', '업계를 뒤흔든 전설급 작품입니다.'],
    '대작': ['#ff8a1e', '팬들이 열광했습니다. 다음 작품 기대가 큽니다.'],
    '수작': ['#ffc36a', '무난히 자리를 잡았습니다. 버그를 줄이면 더 올라갑니다.'],
    '무난': ['#b9a691', '평범한 평가입니다. 기획 단계 보너스를 높여보세요.'],
    '혹평': ['#ff6b5a', '혹평이 쏟아졌습니다. 버그를 정리하고 다시 도전하세요.'],
  };
  const gmeta = GMETA[grade] || ['#e8d5bd', ''];

  const fansBefore = state.fans;
  state.money += revenue;
  if (state.monthly) state.monthly.income += revenue;
  state.fans += Math.round(score * 320 * (1 + Math.sqrt(state.fans) / 50));
  state.fame += score * 40 + Math.round(Math.sqrt(state.fans) * 1.2);
  p.shipped = true;
  state.history.push({ title: p.title, genre: p.genre, score, grade, sales, week: state.week,
    revenue, fans: Math.round(score * 320 * (1 + Math.sqrt(fansBefore) / 50)), fansBefore, staffN: state.staff.length });
  const chartRows = weeklyChart();
  const chartIdx = chartRows.findIndex((r) => r.me);
  if (chartIdx >= 0) {
    const rank = chartIdx + 1;
    addFeed(`「${p.title}」 주간 차트 ${rank}위로 데뷔 — 이번 주 <span style="white-space:nowrap">${fmt(chartRows[chartIdx].sales)}개</span>`, 'growth');
    const chartBonus = rank === 1 ? { fame: 150, pct: 5 } : rank <= 3 ? { fame: 80, pct: 2 } : rank <= 5 ? { fame: 40, pct: 0 } : null;
    if (chartBonus) {
      state.fame += chartBonus.fame;
      if (chartBonus.pct) state.fans += Math.round(state.fans * chartBonus.pct / 100);
      addFeed(`차트 ${rank}위 보너스 — 명성 +${fmt(chartBonus.fame)}${chartBonus.pct ? `, 팬 +${chartBonus.pct}%` : ''}`, 'growth');
    }
  }
  for (const s of state.staff) {
    s.works = (s.works || 0) + 1;
    s.best = Math.max(s.best || 0, score);
  }
  if (state.hype) addFeed(`홍보 효과가 끝났다 (홍보 ×${state.hype})`, 'build');
  state.hype = 0;
  state.royalty = state.history.reduce((a, h) => a + Math.round(h.score * 110 * (1 + Math.sqrt(state.fans) / 60)), 0);
  state.lastRelease = { title: p.title, sales, week: state.week, firstWeek: Math.round(sales * 0.35) };

  $('reviewTitle').textContent = p.title;
  const lbl2 = $('modalLbl'); if (lbl2) lbl2.textContent = '발매 리뷰';
  $('reviewScore').textContent = score + ' / 10';
  $('reviewScore').style.color = gmeta[0];
  $('reviewRows').innerHTML = STAT_KEYS.map(([k, n]) =>
    `<div><span>${n}</span><b>${p.stats[k]}</b></div>`).join('') +
    `<div><span>버그</span><b>${p.bug}</b></div><div><span>등급</span><b style="color:${gmeta[0]}">${grade}</b></div>`;
  const prevH = state.history.length > 1 ? state.history[state.history.length - 2] : null;
  const prevBest = state.history.length > 1 ? Math.max(...state.history.slice(0, -1).map((h) => h.score)) : 0;
  let cmp = '';
  if (prevH && score > prevBest) cmp = `자체 최고 기록 — 지난 최고 ${prevBest}/10을 넘었습니다`;
  else if (prevH) {
    const d = score - prevH.score;
    cmp = `지난 작품 ${prevH.title} ${prevH.score}/10 대비 ${d > 0 ? '+' + d : d === 0 ? '동일' : d}`;
  }
  $('reviewLines').innerHTML =
    `<div class="gwrap"><span class="gline" style="color:${gmeta[0]}">${gmeta[1]}</span></div>` +
    `판매 <b>${sales.toLocaleString()}</b>개 · 매출 <b>₩${revenue.toLocaleString()}</b><br>` +
    `팬 <b>${state.fans.toLocaleString()}</b>명 · 명성 <b>★${state.fame.toLocaleString()}</b>` +
    (cmp ? `<div class="cmp">${cmp}</div>` : '');
  $('modal').classList.add('on');
  save(); render();
}

let candidates = [];
function rollCandidates() {
  const t = state.trend;
  candidates = [];
  const used = new Set();
  for (let i = 0; i < 3; i++) {
    let g = GENRES[rnd(GENRES.length)], title = TITLES[rnd(TITLES.length)];
    const last = state.history.length ? state.history[state.history.length - 1].title : '';
    for (let k = 0; k < 8 && (used.has(title) || title === last); k++) title = TITLES[rnd(TITLES.length)];
    used.add(title);
    candidates.push({
      title, genre: g.name, platform: g.platform, tags: g.tags,
      fit: trendFit(title, g.name, g.tags),
      bonus: clamp(4 + rnd(8) + Math.round(9 * Math.log10(1 + state.fame)), 4, 46),
    });
  }
}
function showCandidates() {
  rollCandidates();
  $('reviewTitle').textContent = '다음 작품 기획';
  const lbl = $('modalLbl'); if (lbl) lbl.textContent = '새 프로젝트';
  $('reviewScore').style.display = 'none';
  $('reviewRows').style.display = 'block';
  $('reviewRows').style.gridTemplateColumns = '1fr';
  $('reviewRows').innerHTML = candidates.map((c, i) => `
    <div class="cand">
      <div class="cinfo"><b>${c.title}</b>
        <div class="cmeta">${c.genre} · ${c.platform} · 기본 ${c.bonus}</div>
        ${c.fit ? '<div class="cfit">트렌드 적중 · 판매 +15%</div>' : ''}
        ${(() => { const n = state.staff.filter((x) => x.fav === c.genre).length; return n ? `<div class="cfit" style="color:#9fe0ff">선호 직원 ${n}명 · 개발 +15%</div>` : ''; })()}
        ${state.history.some((h) => h.genre === c.genre) ? '<div class="cfit" style="color:#ffd28a">시리즈 후속작 · 판매 +12%</div>' : ''}
      </div>
      <button class="btn gold" data-plan="${i}" style="flex:0 0 78px;height:32px;font-size:11.5px">기획</button>
    </div>`).join('');
  const lastP = state.history[state.history.length - 1];
  const bestP = state.history.length ? Math.max(...state.history.map((h) => h.score)) : 0;
  $('reviewLines').innerHTML =
    (lastP ? `지난 작품 <b>${lastP.title}</b> ${lastP.score}/10 · ${fmt(lastP.sales)}개 판매<br>` : '') +
    (state.history.length > 1 ? `최고 평점 <b>${bestP}/10</b> · 발매 <b>${state.history.length}편</b><br>` : '') +
    `장르가 이번 트렌드와 맞으면 판매가 15% 늘어납니다.<br>다음 유행은 <b>${state.nextTrend || '-'}</b> · ${7 - (state.week % 7)}주 후입니다.<br>기본 수치는 명성이 높을수록 커집니다.`;
  $('btnNext').style.display = 'none';
  $('modal').classList.add('on');
  document.querySelectorAll('#reviewRows [data-plan]').forEach((b) =>
    b.addEventListener('click', () => startProject(candidates[+b.dataset.plan])));
}
function startProject(c) {
  if (!c) return;
  state.project = {
    title: c.title, genre: c.genre, platform: c.platform,
    tags: c.tags || [],
    stats: (() => { const b = clamp(c.bonus, 4, 46); return { fun: b, orig: b, gfx: b, snd: b }; })(),
    bug: 0, progress: 0, weeks: 12,
    series: state.history.some((h) => h.genre === c.genre),
  };
  assignGoals();
  state.hype = 0;
  $('modal').classList.remove('on');
  $('reviewScore').style.display = '';
  $('reviewRows').style.display = '';
  $('reviewRows').style.gridTemplateColumns = '';
  $('btnNext').style.display = '';
  addFeed(`새 작품 「${c.title}」 기획을 시작했다${state.project.series ? ' — 같은 장르 시리즈(+12%)' : ''}`, 'build');
  save(); render();
}
function nextProject() {
  showCandidates();
}

/* ---------- 렌더 ---------- */
function fmt(n) { return n.toLocaleString('ko-KR'); }

const LOAN = { amount: 3000000, weekly: 200000, weeks: 18 };
const FAN_COST_KNEE = 200000; // 이 지점까지는 팬 1명당 40원, 이후는 완만하게
function loanActive() { return !!(state.loan && state.loan.left > 0); }
// 급여는 직원 레벨에 따라, 운영비는 팬 규모에 따라 늘어난다
const staffSalary = (s) => Math.round(140000 * (1 + Math.max(0, (s.lvl || 1) - 3) * 0.09));
const salaryTotal = () => state.staff.reduce((a, s) => a + staffSalary(s), 0);
// 팬이 아주 많아져도 운영비가 수입을 앞지르지 않도록 제곱근 구간을 둔다
function fanCost() {
  const f = state.fans;
  if (f <= FAN_COST_KNEE) return Math.round(f * 40);
  return Math.round(FAN_COST_KNEE * 40 + (Math.sqrt(f) - Math.sqrt(FAN_COST_KNEE)) * 26000);
}
function closeMonthIfDue() {
  const m = state.monthly;
  if (!m) return;
  const due = state.week % 4 === 0 && state.week !== m.lastClosed;
  if (!due) return;
  m.lastClosed = state.week;
  const net = m.income - m.cost;
  const fanD = state.fans - (m.fans0 || 0);
  const label = `${1 + Math.floor((state.week - 1) / 48)}년차 ${1 + Math.floor(((state.week - 1) % 48) / 4)}월 결산`;
  addFeed(`${label} — 수입 ₩${fmt(m.income)} · 지출 ₩${fmt(m.cost)} · 순이익 ${signedWon(net)} · 팬 ${signedNum(fanD)}명`, 'build');
  m.pendingReset = true;
}
function resetMonthIfDue() {
  const m = state.monthly;
  if (!m || !m.pendingReset) return;
  if (state.week % 4 === 0) return;
  m.pendingReset = false;
  m.income = 0;
  m.cost = 0;
  m.fans0 = state.fans;
}

function weeklyCostBase() {
  return 300000 + salaryTotal() + fanCost();
}
function weeklyCost() {
  const base = Math.round(weeklyCostBase() * (newsActive('fee') ? 1.12 : 1));
  return base + (loanActive() ? state.loan.weekly : 0);
}
// 대출 한도는 주간 운영비의 4주치(최소 300만원)
function loanOffer() {
  const amount = Math.max(LOAN.amount, Math.round(weeklyCostBase() * 4 / 100000) * 100000);
  return { amount, weekly: Math.round(amount / LOAN.weeks / 10000) * 10000 || LOAN.weekly };
}
function takeLoan() {
  if (loanActive() || state.money >= 1000000) return;
  const offer = loanOffer();
  state.money += offer.amount;
  state.loan = { left: LOAN.weeks, weekly: offer.weekly, amount: offer.amount };
  addFeed(`긴급 대출 ₩${fmt(offer.amount)}을 받았다 — ${LOAN.weeks}주 동안 주당 ₩${fmt(offer.weekly)} 상환`, 'build');
  save(); render();
}

function render() {
  if (!state) return;
  const p = state.project;
  $('hudMoney').textContent = '₩ ' + fmt(state.money);
  $('hudMoney').style.color = state.money < 0 ? '#ff6b5a' : '';
  $('hudFans').textContent = fmt(state.fans);
  $('hudFame').textContent = '★ ' + fmt(state.fame);
  $('hudStaff').textContent = state.staff.length;
  $('hudWeek').textContent = `${1 + Math.floor((state.week - 1) / 48)}년차 · ${1 + Math.floor(((state.week - 1) % 48) / 4)}월 ${1 + ((state.week - 1) % 4)}주`;
  $('hudTrend').textContent = '트렌드 · ' + state.trend;
  $('hudState').textContent = p.progress >= 100 ? '발매 대기' : '개발 중';

  $('projTitle').textContent = p.title;
  $('projSub').textContent = `${p.genre} · ${p.platform}${p.series ? ' · 시리즈' : ''}`;
  $('statRows').innerHTML = STAT_KEYS.map(([k, n]) => {
    const v = p.stats[k];
    const lv = v >= 80 ? 3 : v >= 45 ? 2 : 1;
    return `<div class="srow"><span class="k">${n}</span><span class="v num">${v}</span>
      <span class="bar"><i style="width:${v}%"></i></span>
      <span class="chip gold lv">LV.${lv}</span></div>`;
  }).join('');
  $('projBug').textContent = '버그 ' + p.bug;
  const hb = $('btnHype');
  if (hb) {
    const h = state.hype || 0;
    const hCost = hypeCost();
    hb.textContent = h >= 3 ? '홍보 최대 +24%' : `홍보 +${(h + 1) * 8}% ₩${hCost / 1000}k`;
    hb.disabled = h >= 3 || state.money < hCost;
  }
  const hchip = $('projHype');
  if (hchip) {
    const h = state.hype || 0;
    hchip.textContent = h ? `홍보 ×${h} (+${h * 8}%)` : '홍보 없음';
    hchip.style.color = h ? '#9fe0ff' : '';
  }
  $('projWeeks').textContent = p.progress >= 100 ? '발매 가능' : '남은 일정 ' + Math.max(0, p.weeks) + '주';

  $('progNum').textContent = Math.round(p.progress) + '%';
  const m = $('meter');
  if (m) { try { m.set(p.progress / 100); } catch (e) { m.value = p.progress; } }

  const cost = weeklyCost();
  $('sideCost').textContent = '₩ ' + fmt(cost);
  $('sideRunway').textContent = Math.max(0, Math.floor(state.money / cost)) + '주';
  $('sideCount').textContent = state.history.length;
  const sTop = $('sideTop');
  if (sTop) {
    const w1 = state.chart1Weeks || 0, st1 = state.chart1Streak || 0;
    sTop.textContent = w1 > 0 ? `${w1}주${st1 >= 2 ? ` · 연속 ${st1}` : ''}` : '-';
  }
  $('sideBest').textContent = state.history.length ? Math.max(...state.history.map((h) => h.score)) + '/10' : '-';
  const sr = $('sideRoyalty'); if (sr) sr.textContent = state.royalty ? '₩ ' + fmt(Math.round(state.royalty * (1 + facLevel('server') * 0.08))) : '-';

  $('btnShip').disabled = p.progress < 100 || !!p.shipped;
  $('btnTrain').disabled = state.money < 800000;

  const mp = $('mProgFill'); if (mp) mp.style.width = Math.round(p.progress) + '%';
  const mn = $('mProgNum'); if (mn) mn.textContent = Math.round(p.progress) + '%';
  const ms = $('mShip'); if (ms) ms.disabled = p.progress < 100 || !!p.shipped;

  const hintEl = $('hint');
  if (hintEl && state.staff.length) {
    const avgE = state.staff.reduce((a, x) => a + x.energy, 0) / state.staff.length;
    const released = (state.history || []).length;
    hintEl.innerHTML = avgE < 20
      ? '직원들이 지쳤습니다. <b>휴식</b>을 눌러 기운을 회복하세요.'
      : released === 0
        ? '첫 작품을 만들어 발매해 보세요. 진행이 100%가 되면 <b>발매</b> 버튼이 켜집니다.'
        : released === 1
          ? '첫 발매를 마쳤습니다. <b>시장</b> 탭에서 기록을 보고, 다음 작품을 골라 이어가세요.'
          : '다음 주를 누르면 한 주가 지나갑니다.<br>직원 기운이 떨어지면 휴식으로 회복시키세요.';
  }

  renderTab();
  bindRows();
  injectAll();
}

function renderTab() {
  const body = $('tabBody');
  if (tabIndex === 0) {
    const full = state.staff.length >= 8;
    const hc = hireCost();
    const avgMood = Math.round(state.staff.reduce((a, s) => a + s.mood, 0) / state.staff.length);
    const avgEnergy = Math.round(state.staff.reduce((a, s) => a + s.energy, 0) / state.staff.length);
    const pairCount = (min) => {
      let n = 0;
      const nm = state.staff.map((x) => x.name);
      for (let i = 0; i < nm.length; i++) for (let j = i + 1; j < nm.length; j++) if (bondOf(nm[i], nm[j]) >= min) n++;
      return n;
    };
    const pairs = pairCount(40);
    const feuds = state.staff.filter((x) => rivalOf(x)).length;
    const totalLv = state.staff.reduce((a, s) => a + s.lvl, 0);
    body.innerHTML = `<div class="hrow" style="gap:8px;flex-wrap:wrap;color:#b9a691">
        <span style="color:${moodHue(avgMood)}">평균 기분 ${moodLabel(avgMood)}</span>
        <span>기운 ${avgEnergy}</span>
        <span>단짝 ${pairs}</span>
        <span style="color:${feuds ? '#ff9a8a' : '#b9a691'}">라이벌 ${feuds}</span>
        <span>레벨 합 ${totalLv}</span>
      </div>` + `<div class="hrow" style="align-items:center;gap:8px">
        <span>직원 ${state.staff.length}명 · 주당 급여 ₩${fmt(salaryTotal())}</span>
        <button class="btn" id="btnHire" ${full || state.money < hc ? 'disabled' : ''}
          style="flex:0 0 104px;height:28px;font-size:11px">${full ? '정원' : '고용 ' + fmt(hc) + '원'}</button>
      </div>` + state.staff.map((s, i) => `
      <div class="prow" data-i="${i}" style="cursor:pointer" title="카메라 추적">
        <span class="av" style="background:linear-gradient(180deg,#ffe4a6,${s.hue})">${s.name[0]}</span>
        <span class="nm"><b>${s.name} · ${s.role} Lv.${s.lvl}</b>
          <i>${s.trait} · <span style="color:${moodHue(s.mood)}">${moodLabel(s.mood)}</span> · ${s.energy >= 60 ? '작업 중' : s.energy >= 15 ? '지침' : '기운 없음'} · <span style="color:#8fd0ff">성장 ${Math.round((s.xp || 0) / xpNeed(s) * 100)}%</span></i>
          <i class="tags">${adaptingLeft(s) ? `<span style="color:#ffd08a">적응 중 ${adaptingLeft(s)}주 -28%</span>` : ''}${s.fav && s.fav === state.project.genre ? `<span style="color:#9fe0ff">선호 ${s.fav} +15%</span>` : ''}${(() => { const b = bestBond(s); return b && b.v >= 40 ? `<span style="color:#ffb04a">단짝 ${b.name}</span>` : ''; })()}${(() => { const r = rivalOf(s); return r ? `<span style="color:#ff7080">라이벌 ${r.name}</span>` : ''; })()}${s.goal ? `<span style="color:${s.goal.done ? '#8fe0a0' : '#c9b6ff'}">${s.goal.done ? '목표 달성' : '목표 ' + STAT_NAME[s.goal.k] + ' ' + s.goal.target + ' · 현재 ' + Math.round((state.project && state.project.stats ? state.project.stats[s.goal.k] : 0) || 0)}${s.goalHits ? ' · 누적 ' + s.goalHits + '회' : ''}</span>` : ''}${s.works ? `<span style="color:#a9c8ff">참여 ${s.works}편 · 최고 ${s.best || 0}/10</span>` : ''}</i></span>
        <span class="en"><i style="width:${s.energy}%"></i></span>
      </div>`).join('') +
      Array.from({ length: Math.max(0, 4 - state.staff.length) }, () => `
      <div class="prow empty">
        <span class="av" style="background:rgba(255,225,190,.10);color:#7a6552">+</span>
        <span class="nm"><b>빈 자리</b><i>직원을 고용하면 이 자리에 앉습니다</i></span>
      </div>`).join('');
  } else if (tabIndex === 1) {
    const f = state.feed || [];
    const loanBlock = loanActive()
      ? `<div class="hrow"><span>대출 상환</span><span class="num" style="color:#ff9a6b">₩${fmt(state.loan.weekly)} × ${state.loan.left}주</span></div>`
      : `<div class="prow" style="grid-template-columns:1fr auto;gap:6px;align-items:center">
          <span class="nm"><b>긴급 대출</b><i>₩${fmt(loanOffer().amount)} 즉시 · ₩${fmt(loanOffer().weekly)} × ${LOAN.weeks}주 상환</i></span>
          <button class="btn" data-loan="1" ${state.money >= 1000000 ? 'disabled' : ''}
            style="flex:0 0 96px;height:30px;font-size:11px">${state.money >= 1000000 ? '자금 여유' : '대출 받기'}</button>
        </div>`;
    const mo = state.monthly || { income: 0, cost: 0, fans0: state.fans };
    const moNet = mo.income - mo.cost;
    const moWeek = ((state.week - 1) % 4) + 1;
    const moFan = state.fans - (mo.fans0 || 0);
    const moBlock =
      `<div class="prow" style="grid-template-columns:1fr auto;gap:6px;align-items:center">
        <span class="nm"><b>이번 달 손익</b><i>${moWeek}/4주 · 수입 ₩${fmt(mo.income)} · 지출 ₩${fmt(mo.cost)} · 팬 ${moFan >= 0 ? '+' : ''}${fmt(moFan)}명</i></span>
        <span class="num" style="white-space:nowrap;color:${moNet >= 0 ? '#a9f0bb' : '#ff9a8a'}">${moNet >= 0 ? '+' : '-'}₩${fmt(Math.abs(moNet))}</span>
      </div>`;
    const rivalPairs = activePairs('rival');
    const moraleBlock =
      `<div class="prow" style="grid-template-columns:1fr auto;gap:6px;align-items:center">
        <span class="nm"><b>팀 회식</b><i>전원 기분 +14, 단짝 친밀도 +6 · ₩600,000</i></span>
        <button class="btn" data-dinner="1" ${state.money < 600000 ? 'disabled' : ''}
          style="flex:0 0 96px;height:30px;font-size:11px">회식 ₩600k</button>
      </div>` +
      (rivalPairs.length
        ? `<div class="prow" style="grid-template-columns:1fr auto;gap:6px;align-items:center">
            <span class="nm"><b>갈등 중재</b><i>${rivalPairs[0].a.name} ↔ ${rivalPairs[0].b.name} 라이벌 해소 · ₩200,000</i></span>
            <button class="btn" data-mediate="1" ${state.money < 200000 ? 'disabled' : ''}
              style="flex:0 0 96px;height:30px;font-size:11px">중재 ₩200k</button>
          </div>`
        : '');
    const saveBlock =
      `<div class="prow" style="grid-template-columns:1fr auto;gap:6px;align-items:center">
        <span class="nm"><b>세이브 내보내기</b><i>현재 ${state.week}주차 상태를 파일로 저장</i></span>
        <button class="btn" data-export="1" style="flex:0 0 96px;height:30px;font-size:11px">내보내기</button>
      </div>
      <div class="prow" style="grid-template-columns:1fr auto;gap:6px;align-items:center">
        <span class="nm"><b>세이브 불러오기</b><i>내보낸 파일로 이어서 하기</i></span>
        <label class="btn" style="flex:0 0 96px;height:30px;font-size:11px;display:grid;place-items:center;cursor:pointer">파일 선택
          <input type="file" accept="application/json,.json" id="importFile" style="display:none">
        </label>
      </div>`;
    const rule = state.autoRule || 'balance';
    const autoNote = state.auto
      ? `<div class="hrow" style="border:0"><span style="color:#9fe0ff;font-size:11px">자동 진행 중 — 이벤트는 5초 뒤 자동 처리됩니다</span></div>
         <div class="prow" style="grid-template-columns:1fr auto;gap:6px;align-items:center;border:0">
           <span class="nm"><b>자동 처리 규칙</b><i>${AUTO_RULES[rule]}</i></span>
           <button class="btn" data-autorule="1" style="flex:0 0 96px;height:28px;font-size:11px">규칙 바꾸기</button>
         </div>`
      : '';
    ensureYearGoal();
    const yg = state.yearGoal;
    const made = state.history.filter((h) => h.week > state.week - 48 && h.week <= state.week).length;
    const goalRow = yg
      ? `<div class="prow" style="grid-template-columns:1fr auto;gap:6px;align-items:center">
          <span class="nm"><b>${yg.year + 1}년차 목표</b><i>한 해 발매 ${yg.target}편 · 보너스 ₩${fmt(yg.bonus)} + 명성 300</i></span>
          <span class="chip ${yg.done ? 'gold' : ''}" style="flex:0 0 96px;justify-content:center">${yg.done ? '달성' : made + '/' + yg.target}</span>
        </div>`
      : '';
    body.innerHTML = goalRow + moBlock + autoNote + loanBlock + moraleBlock + saveBlock + secHead('fac', '시설 투자', '보유 ₩' + fmt(state.money)) +
      (openSec.fac ? FACILITIES.map((fc) => {
        const lv = facLevel(fc.key);
        const cost = facCost(fc);
        const maxed = lv >= fc.max;
        return `<div class="prow" style="grid-template-columns:1fr auto;gap:6px;align-items:center">
          <span class="nm"><b>${fc.name} Lv.${lv}${maxed ? ' (최대)' : ''}</b><i>${fc.desc}</i></span>
          <button class="btn" data-fac="${fc.key}" ${maxed || state.money < cost ? 'disabled' : ''}
            style="flex:0 0 96px;height:30px;font-size:11px">${maxed ? '완료' : fmt(cost) + '원'}</button>
        </div>`;
      }).join('') : '') +
      secHead('res', '기술 연구', '총 Lv.' + RESEARCH.reduce((a, r) => a + resLevel(r.key), 0)) +
      (openSec.res ? RESEARCH.map((r) => {
        const lv = resLevel(r.key);
        const cost = resCost(r);
        const maxed = lv >= r.max;
        return `<div class="prow" style="grid-template-columns:1fr auto;gap:6px;align-items:center">
          <span class="nm"><b>${r.name} Lv.${lv}${maxed ? ' (최대)' : ''}</b><i>${r.desc}</i></span>
          <button class="btn" data-res="${r.key}" ${maxed || state.money < cost ? 'disabled' : ''}
            style="flex:0 0 96px;height:30px;font-size:11px">${maxed ? '완료' : fmt(cost) + '원'}</button>
        </div>`;
      }).join('') : '') +
      secHead('con', '자체 콘솔', consoleStage() + '/' + CONSOLE_STAGES.length) +
      (openSec.con ? (() => {
        if (!consoleUnlocked()) {
          return `<div class="prow" style="grid-template-columns:1fr auto;gap:6px;align-items:center">
            <span class="nm"><b>잠김</b><i>팬 ${fmt(CONSOLE_UNLOCK_FANS)}명 달성 시 해금 (현재 ${fmt(state.fans)}명)</i></span>
            <span class="num" style="color:#b9a691">${Math.min(100, Math.round(state.fans / CONSOLE_UNLOCK_FANS * 100))}%</span>
          </div>`;
        }
        const nx = consoleNext();
        if (!nx) {
          return `<div class="prow" style="grid-template-columns:1fr auto;gap:6px;align-items:center">
            <span class="nm"><b>출시 완료</b><i>모든 작품 판매량 +${consoleStage() * 10}%</i></span>
            <span class="num" style="color:#8fe0a0">완료</span>
          </div>`;
        }
        return `<div class="prow" style="grid-template-columns:1fr auto;gap:6px;align-items:center">
          <span class="nm"><b>${nx.name}</b><i>완료 시 모든 작품 판매량 +${(consoleStage() + 1) * 10}%</i></span>
          <button class="btn" data-console="1" ${state.money < nx.cost ? 'disabled' : ''}
            style="flex:0 0 96px;height:30px;font-size:11px">${fmt(nx.cost)}원</button>
        </div>`;
      })() : '') +
      secHead('feed', '사무실 관찰', `지금 ${state.week}주차`) +
      (openSec.feed ? (f.length ? f.slice(0, 14).map((x) => {
        const c = FEED_HUE[x.kind] || '#e8d5bd';
        return `<div class="hrow" style="gap:8px">
        <span style="color:#b9a691;min-width:34px;white-space:nowrap">${x.week}주</span><span style="flex:1;color:${c};word-break:keep-all">${x.text}</span></div>`;
      }).join('')
        : '<div class="hrow"><span>아직 관찰 기록이 없습니다. 다음 주를 눌러보세요</span></div>') : '');
  } else {
    const all = [...RIVALS.map((r) => ({ name: r.name, fame: state.rivalFame[r.name] || r.fame })), { name: '데브 스튜디오', fame: state.fame, me: true }]
      .sort((a, b) => b.fame - a.fame);
    const newsRow = state.news && state.news.weeks > 0
      ? `<div class="hrow" style="border:0"><span style="color:#ffc36a;font-weight:900">${state.news.label}</span><span class="num" style="color:#ffc36a">${state.news.weeks}주 남음</span></div>
         <div class="hrow" style="border:0;padding-top:0"><span style="color:#c2a891;font-size:11px">${state.news.desc}</span></div>` +
        (state.news.kind === 'fee'
          ? `<div class="prow" style="grid-template-columns:1fr auto;gap:6px;align-items:center;border:0">
              <span class="nm"><i>플랫폼과 협상해 수수료 인상을 바로 끝낼 수 있습니다</i></span>
              <button class="btn" data-negotiate="1" ${state.money < 500000 ? 'disabled' : ''}
                style="flex:0 0 96px;height:28px;font-size:11px">협상 ₩500k</button>
            </div>`
          : '')
      : `<div class="hrow" style="border:0"><span style="color:#8d7a68">시장 뉴스 없음</span><span class="num" style="color:#8d7a68">조용한 시장</span></div>`;
    body.innerHTML = secHead('rank', '라이벌 랭킹 · 명성', '트렌드 · ' + state.trend) +
      `<div class="hrow" style="border:0;padding-bottom:2px"><span style="color:#9fe0ff;font-weight:900">다음 유행 조짐</span><span class="num" style="color:#9fe0ff">${state.nextTrend || '-'} · ${7 - (state.week % 7)}주 후</span></div>` +
      (chartHot() ? `<div class="hrow"><span style="color:#ffd28a;font-weight:900">내 작품 흥행</span><span class="num" style="color:#ffd28a">이번 주 1위 · 홍보비 20% 할인</span></div>` : '') +
      newsRow +
      (openSec.rank ? all.map((r, i) => `<div class="rk ${r.me ? 'me' : ''}"><i>${i + 1}</i><span>${r.name}</span>
        <span class="sc num">${fmt(r.fame)}</span></div>`).join('') : '') +
      (() => {
        const myIdx = all.findIndex((r) => r.me);
        const topGap = all[0].fame - state.fame;
        if (myIdx === 0) return `<div class="hrow"><span>순위</span><span class="num" style="color:#a9f0bb">1위 · 선두</span></div>`;
        const nextGap = all[myIdx - 1].fame - state.fame;
        return `<div class="hrow"><span>다음 순위까지</span><span class="num">+${fmt(nextGap)}</span></div>` +
          `<div class="hrow"><span>1위와 격차</span><span class="num" style="color:#ff9a8a">-${fmt(topGap)}</span></div>`;
      })() +
      `<div class="hrow"><span>주가</span><span class="num">${(1 + state.fame / 500).toFixed(1)}배</span></div>` +
      `<div class="hrow"><span>기술 연구</span><span class="num">엔진 ${resLevel('engine')} · 마케팅 ${resLevel('mkt')} · QA ${resLevel('qa')}</span></div>` +
      secHead('chart', '주간 베스트셀러', state.week + '주차') +
      (openSec.chart ? (() => {
        const rows = weeklyChart();
        if (!rows.length) return '';
        const myIdx = rows.findIndex((r) => r.me);
        const shown = rows.slice(0, 5);
        if (myIdx < 0) return shown.map((r, i) => `<div class="rk"><i>${i + 1}</i><span>${r.title}<i style="font-style:normal;color:#8d7a68;font-size:10.5px"> · ${r.who}</i></span><span class="sc num">${fmt(r.sales)}개</span></div>`).join('');
        const mine = myIdx >= 5 ? rows[myIdx] : null;
        const line = (r, i) => `<div class="rk ${r.me ? 'me' : ''}"><i>${i + 1}</i><span>${r.title}<i style="font-style:normal;color:#8d7a68;font-size:10.5px"> · ${r.who}</i></span><span class="sc num">${fmt(r.sales)}개</span></div>`;
        const mineRow = mine ? line(mine, myIdx) : '';
        const myRank = myIdx + 1;
        const prevRank = typeof state.chartPrev === 'number' ? state.chartPrev : null;
        const diff = prevRank ? prevRank - myRank : 0;
        const arrow = diff > 0 ? `<span style="color:#a9f0bb">▲${diff}</span>`
          : diff < 0 ? `<span style="color:#ff9a8a">▼${-diff}</span>` : '<span style="color:#8d7a68">-</span>';
        const note = myIdx === 0
          ? `<div class="hrow"><span>내 순위</span><span class="num" style="color:#a9f0bb">1위 · 이번 주 1등</span></div>`
          : `<div class="hrow"><span>내 순위</span><span class="num">${myRank}위 · 1위와 ${fmt(rows[0].sales - rows[myRank - 1].sales)}개 차</span></div>`;
        const deltaRow = `<div class="hrow"><span>지난주 대비</span><span class="num">${prevRank ? `${prevRank}위 → ${myRank}위 ` : ''}${arrow}</span></div>`;
        return shown.map(line).join('') + mineRow + note + deltaRow;
      })() : '') +
      secHead('rel', '발매 기록', state.history.length + '편') +
      (openSec.rel ? (state.history.length
        ? (() => {
            const mode = state.histSort === 'score' ? 'score' : state.histSort === 'sales' ? 'sales' : 'new';
            const list = state.history.slice().sort((a, b) => (mode === 'score'
              ? b.score - a.score || b.week - a.week
              : mode === 'sales' ? (b.revenue || 0) - (a.revenue || 0) || b.week - a.week
                : b.week - a.week));
            const shown = list.slice(0, 6);
            const older = list.slice(6);
            const avg = older.length ? (older.reduce((a, h) => a + h.score, 0) / older.length) : 0;
            const modeName = mode === 'score' ? '평점 높은 순' : mode === 'sales' ? '매출 높은 순' : '최신 순';
            const nextName = mode === 'new' ? '평점순' : mode === 'score' ? '매출순' : '최신순';
            const toggle = state.history.length > 1
              ? `<div class="prow" style="grid-template-columns:1fr auto;gap:6px;align-items:center;border:0">
                  <span class="nm"><i>${modeName} · 작품을 누르면 상세</i></span>
                  <button class="btn" data-hsort="1" style="flex:0 0 84px;height:28px;font-size:11px">${nextName}</button>
                </div>`
              : '';
            const val = (h) => mode === 'sales'
              ? `${h.score}/10 · ${h.revenue != null ? '₩' + fmt(h.revenue) : '매출 기록 없음'}`
              : `${h.score}/10 · ${fmt(h.sales)}개`;
            const tail = mode === 'sales'
              ? `<div class="hrow"><span>총 매출</span><span class="num">₩${fmt(list.reduce((a, h) => a + (h.revenue || 0), 0))}</span></div>`
              : (older.length ? `<div class="hrow"><span>나머지 ${older.length}편 평균</span><span class="num">${avg.toFixed(1)}/10</span></div>` : '');
            const totSales = state.history.reduce((a, h) => a + (h.sales || 0), 0);
            const avgScore = state.history.reduce((a, h) => a + h.score, 0) / state.history.length;
            const bestRel = state.history.slice().sort((a, b) => (b.revenue || 0) - (a.revenue || 0))[0];
            const summary = `<div class="hrow"><span>누적 판매</span><span class="num">${fmt(totSales)}개 · 평균 ${avgScore.toFixed(1)}/10</span></div>` +
              (bestRel && bestRel.revenue != null
                ? `<div class="hrow"><span>최고 매출</span><span class="num">${bestRel.title} · ₩${fmt(bestRel.revenue)}</span></div>`
                : '');
            return summary + toggle + shown.map((h) => {
              const si = seriesInfo(h);
              return `<div class="hrow rel" data-rel="${state.history.indexOf(h)}">
              <span>${h.title}${si ? ` <i style="color:#c9b6ff;font-style:normal;font-size:10.5px">시리즈${si.n}</i>` : ''}</span><span class="num" style="color:${gradeColor(h.score)}">${val(h)}</span></div>`;
            }).join('') + tail;
          })()
        : '<div class="hrow"><span>아직 발매한 작품이 없습니다</span></div>') : '') +
      (() => {
        const ms = (state.milestones || []).slice().reverse();
        const next = MILESTONES.filter((m) => !ms.some((x) => x.key === m.key))[0];
        const left = MILESTONES.filter((m) => !ms.some((x) => x.key === m.key)).slice(0, 3);
        return secHead('hist', '연혁', ms.length + '/' + MILESTONES.length) +
          (openSec.hist ? (ms.length ? ms.slice(0, 8).map((m) => `<div class="hrow">
            <span style="color:#8fe0a0">${m.label}</span><span class="num">${m.week}주</span></div>`).join('')
            : '<div class="hrow"><span style="color:#b9a691">아직 달성한 연혁이 없습니다</span></div>') +
          (left.length ? left.map((m, i) => `<div class="hrow">
            <span style="color:#6f6055">${m.label}</span><span style="color:${i === 0 ? '#c9b6ff' : '#6f6055'}">${i === 0 ? '다음 목표' : '미달성'}</span></div>`).join('')
            : '<div class="hrow"><span style="color:#8fe0a0">모든 연혁 달성</span></div>') : '');
      })();
  }
}

function seriesInfo(h) {
  const idx = state.history.indexOf(h);
  if (idx < 0) return null;
  const before = state.history.slice(0, idx).filter((x) => x.genre === h.genre).length;
  return before > 0 ? { n: before + 1, prev: before } : null;
}
function openRelease(i) {
  const h = state.history[i];
  if (!h) return;
  const col = gradeColor(h.score);
  $('relTitle').textContent = h.title;
  $('relScore').textContent = h.score + ' / 10';
  $('relScore').style.color = col;
  const year = 1 + Math.floor((h.week - 1) / 48);
  const month = 1 + Math.floor(((h.week - 1) % 48) / 4);
  const wk = 1 + ((h.week - 1) % 4);
  const grade = h.grade || (h.score >= 9 ? '전설' : h.score >= 7 ? '대작' : h.score >= 5 ? '수작' : h.score >= 3 ? '무난' : '혹평');
  const rev = h.revenue != null ? '₩' + fmt(h.revenue) : '기록 없음';
  const fan = h.fans != null ? '+' + fmt(h.fans) + '명' : '기록 없음';
  $('relRows').innerHTML =
    `<div><span>장르</span><b>${h.genre}</b></div>` +
    `<div><span>등급</span><b style="color:${col}">${grade}</b></div>` +
    `<div><span>판매</span><b>${fmt(h.sales)}개</b></div>` +
    `<div><span>매출</span><b>${rev}</b></div>` +
    `<div><span>팬 증가</span><b>${fan}</b></div>` +
    `<div><span>발매</span><b>${year}년차 ${month}월 ${wk}주</b></div>` +
    (seriesInfo(h) ? `<div><span>시리즈</span><b style="color:#c9b6ff">${h.genre} ${seriesInfo(h).n}번째</b></div>` : '');
  const others = state.history.filter((x) => x !== h);
  const avg = others.length ? others.reduce((a, x) => a + x.score, 0) / others.length : 0;
  const best = others.length ? Math.max(...others.map((x) => x.score)) : 0;
  let cmp = '';
  if (!others.length) cmp = '첫 작품입니다. 다음 작품의 기준선이 됩니다.';
  else if (h.score > best) cmp = `자체 최고 기록 — 다른 작품 최고 ${best}/10을 넘었습니다`;
  else if (Math.abs(h.score - avg) < 0.05) cmp = `다른 작품 평균 ${avg.toFixed(1)}/10과 같습니다`;
  else if (h.score > avg) cmp = `다른 작품 평균 ${avg.toFixed(1)}/10보다 ${(h.score - avg).toFixed(1)} 높습니다`;
  else cmp = `다른 작품 평균 ${avg.toFixed(1)}/10보다 ${(avg - h.score).toFixed(1)} 낮습니다`;
  $('relLines').innerHTML =
    (h.fans != null ? `발매 후 팬 ${fmt(h.fansBefore)} → ${fmt(h.fansBefore + h.fans)}명` : `현재 팬 ${fmt(state.fans)}명`) +
    `<div class="cmp">${cmp}</div>`;
  $('relSheet').classList.add('on');
}
function bindRows() {
  document.querySelectorAll('#tabBody [data-fac]').forEach((el) => {
    el.addEventListener('click', () => buyFacility(el.dataset.fac));
  });
  document.querySelectorAll('#tabBody [data-autorule]').forEach((el) => el.addEventListener('click', () => {
    const order = ['balance', 'accept', 'decline'];
    const cur = state.autoRule || 'balance';
    state.autoRule = order[(order.indexOf(cur) + 1) % order.length];
    addFeed(`자동 처리 규칙을 「${AUTO_RULES[state.autoRule]}」로 바꿨다`, 'build');
    save(); render();
  }));
  document.querySelectorAll('#tabBody [data-export]').forEach((el) => el.addEventListener('click', () => exportSave()));
  const imp = document.getElementById('importFile');
  if (imp) imp.addEventListener('change', (ev) => importSaveFile(ev.target.files && ev.target.files[0]));
  document.querySelectorAll('#tabBody [data-dinner]').forEach((el) => el.addEventListener('click', () => teamDinner()));
  document.querySelectorAll('#tabBody [data-mediate]').forEach((el) => el.addEventListener('click', () => mediateConflict()));
  document.querySelectorAll('#tabBody [data-negotiate]').forEach((el) => el.addEventListener('click', () => {
    if (!state.news || state.news.kind !== 'fee' || state.money < 500000) return;
    state.money -= 500000;
    addFeed(`플랫폼과 협상해 수수료 인상을 끝냈다 — ₩${fmt(500000)} 지출`, 'build');
    state.news = null;
    save(); render();
  }));
  document.querySelectorAll('#tabBody [data-rel]').forEach((el) => {
    el.addEventListener('click', () => openRelease(+el.dataset.rel));
  });
  document.querySelectorAll('#tabBody [data-hsort]').forEach((el) => el.addEventListener('click', () => {
    const order = ['new', 'score', 'sales'];
    state.histSort = order[(order.indexOf(state.histSort || 'new') + 1) % order.length];
    save(); render();
  }));
  document.querySelectorAll('#tabBody [data-sec]').forEach((el) => {
    el.addEventListener('click', () => {
      const k = el.dataset.sec;
      openSec[k] = !openSec[k];
      renderTab();
      bindRows();
    });
  });
  document.querySelectorAll('#tabBody [data-console]').forEach((el) => {
    el.addEventListener('click', () => buyConsole());
  });
  document.querySelectorAll('#tabBody [data-res]').forEach((el) => {
    el.addEventListener('click', () => buyResearch(el.dataset.res));
  });
  document.querySelectorAll('#tabBody [data-loan]').forEach((el) => {
    el.addEventListener('click', () => takeLoan());
  });
  const hb = document.getElementById('btnHire');
  if (hb) hb.addEventListener('click', () => hire());
  document.querySelectorAll('#tabBody .prow[data-i]').forEach((el) => {
    el.addEventListener('click', () => {
      const i = +el.dataset.i;
      if (window.__followAgent) window.__followAgent(i);
    });
  });
}

/* ---------- aura-clash 연결 ---------- */
const FONT = `"Lab Hangul UI","NSKR",sans-serif`;
const THEME = '--bg:#14100f;--surface:#201a17;--surface-sub:#171210;--line:rgba(255,220,180,.14);--pill-bg:#171210;--shadow-ink:#0d0705;' +
  '--crimson:#ff8a1e;--gold:#ffd451;--cyan:#ffb04a;' +
  '--el-pri:#ff8a1e;--el-sec:#ffd451;--el-deep:#8a3a06;--el-hot:#fff6dc;--el-glow:rgba(255,138,30,.50);--el-glow-soft:rgba(255,170,60,.24);' +
  '--el-grad:linear-gradient(100deg,#e05f06 0%,#ff8a1e 52%,#ffd451 100%);--el-tint:#ffc36a;' +
  '--shell-bg:linear-gradient(155deg,#2b1d16 0%,#120d0b 100%);--shell-bg-dark:linear-gradient(155deg,rgba(43,29,22,.94) 0%,rgba(18,13,11,.96) 100%);--shell-border:rgba(255,190,120,.28)';

function amberize() {
  try {
    const E = window.AuraClash.ELEMENTS.solar;
    E.pri = [1, .54, .12]; E.sec = [1, .83, .32]; E.deep = [.54, .23, .02]; E.hot = [1, .96, .86]; E.ink = [.16, .07, .02];
    Object.assign(E.hex, {
      pri: '#ff8a1e', sec: '#ffd451', light: '#ffdca6', deep: '#8a3a06', darkInk: '#1a0d03',
      sparks: ['#ff8a1e', '#ffd451', '#ffa93c', '#ffffff'], ring: '#ffdca6', ringOut: '#ff8a1e',
      boltMid: '#ffe0a8', boltOut: '#ff8a1e', boltDark: '#ffa93c', slash: '#ff8a1e', slashMid: '#ffd451',
      cubeRim: '#ffa93c', crest0: '#fff2cc', crest1: '#ff9c2e', crest2: '#a04a08',
    });
  } catch (e) {}
}

function injectAll() {
  document.querySelectorAll('*').forEach((el) => {
    const sr = el.shadowRoot;
    if (!sr || sr.__injected) return;
    const st = document.createElement('style');
    let css = `:where(*){font-family:${FONT} !important} .ac-body,.ac-body[data-el],.ac-body.dark,.ac-body.dark[data-el],.ac-body[data-el="solar"],.ac-body.dark[data-el="solar"]{--font-anime:${FONT} !important;${THEME}}`;
    if (el.tagName === 'AURA-TOAST') css += ` .toast-slot,.nm{background:transparent !important;box-shadow:none !important;border:0 !important}`;
    if (el.tagName === 'AURA-TABS') css += ` .tabs-wrap [role="tabpanel"]{display:none !important}`;
    st.textContent = css;
    sr.appendChild(st);
    sr.__injected = 1;
  });
}

function boot() {
  if (!load()) newGame();
  else {
    render();
    // 저장된 프로젝트가 이미 발매된 상태면(발매 직후 새로고침 등) 다음 작품 선택을 다시 띄운다
    if (state.project && state.project.shipped) setTimeout(showCandidates, 80);
  }

  try {
    window.AuraClash.muted = false;
    amberize();
    window.AuraClash.setElement('solar');
  } catch (e) {}
  injectAll();
  setTimeout(injectAll, 400);
  setTimeout(injectAll, 1200);

  const frame = $('officeFrame');
  const poster = $('stagePoster');
  const OFFICE_SRC = './office/index.html';
  const skin = () => {
    if (!frame) return;
    try {
      const d = frame.contentDocument;
      if (!d || !d.head) return;
      if (!d.getElementById('game-skin')) {
        const st = d.createElement('style');
        st.id = 'game-skin';
        st.textContent = 'body{background:#15100d!important}' +
          'body>*:not(#view):not(#load){display:none!important}' +
          '#view{position:absolute!important;inset:0!important;width:100%!important;height:100%!important}';
        d.head.appendChild(st);
      }
      const intro = d.querySelector('#intro button, dialog button, .card button');
      if (intro && !intro.__clicked) { intro.__clicked = 1; intro.click(); }
    } catch (e) {}
  };
  let officeLoaded = false;
  const posterReady = () => {
    if (!poster) return;
    poster.classList.remove('loading');
    poster.classList.add('off');
  };
  const loadOffice = () => {
    if (!frame || officeLoaded || /nooffice/.test(location.search)) return;
    officeLoaded = true;
    if (poster) {
      poster.classList.add('loading');
      const b = poster.querySelector('button');
      const nt = poster.querySelector('.poster-note');
      if (b) { b.disabled = true; b.textContent = '불러오는 중…'; }
      if (nt) nt.textContent = '3D 씬 준비 중 · 약 24MB';
    }
    try { sessionStorage.setItem('studio3d', '1'); } catch (e) {}
    frame.addEventListener('load', skin);
    frame.src = OFFICE_SRC;
    let n = 0;
    const t = setInterval(() => {
      skin();
      let ok = false;
      try {
        const d = frame.contentDocument;
        const cv = d && d.querySelector('canvas');
        ok = !!(cv && cv.clientWidth > 40 && cv.clientHeight > 40);
      } catch (e) {}
      if (ok) { posterReady(); clearInterval(t); return; }
      if (++n > 90) { posterReady(); clearInterval(t); }
    }, 700);
  };
  window.__loadOffice = loadOffice;
  if (frame) {
    if (/nooffice/.test(location.search)) {
      if (poster) poster.classList.add('off');
    } else {
      let want = false;
      try { want = sessionStorage.getItem('studio3d') === '1'; } catch (e) {}
      const conn = navigator.connection || {};
      if (want || (window.innerWidth > 900 && !conn.saveData)) setTimeout(loadOffice, 900);
    }
  }
  const lb = $('btnLoad3d');
  if (lb) lb.addEventListener('click', loadOffice);

  const officeApi = () => { try { const w = $('officeFrame').contentWindow; return (w && w.office) || null; } catch (e) { return null; } };

  const setCamBtn = (id) => {
    ['camOverview', 'camTop', 'camFree'].forEach((b) => $(b).classList.toggle('on', b === id));
  };
  const followOff = () => {
    $('followBadge').hidden = true;
    try { const o = officeApi(); if (o) { o.select(null); o.ui && o.ui.setFollow && o.ui.setFollow(false); } } catch (e) {}
  };
  $('camOverview').addEventListener('click', () => { followOff(); const o = officeApi(); if (o) o.view('overview'); setCamBtn('camOverview'); });
  $('camTop').addEventListener('click', () => {
    followOff();
    const o = officeApi();
    if (o) o.look([10.9, 19, 5.11], [10.9, 0, 5.1], 2.6);
    setCamBtn('camTop');
  });
  $('camFree').addEventListener('click', () => { followOff(); setCamBtn('camFree'); });
  $('followOff').addEventListener('click', () => { followOff(); setCamBtn('camFree'); });

  const followAgent = (i) => {
    const o = officeApi();
    if (!o || !o.agents) return;
    const a = o.agents[i];
    if (!a) return;
    try {
      o.select(a);
      $('followName').textContent = (state.staff[i] ? state.staff[i].name + ' · ' : '') + (a.name || '직원');
      $('followBadge').hidden = false;
      setCamBtn('camFree');
    } catch (e) {}
  };

  window.__followAgent = followAgent;

  $('btnWeek').addEventListener('click', () => tick());
  $('btnShip').addEventListener('click', () => ship());
  $('btnTrain').addEventListener('click', () => train());
  $('btnRest').addEventListener('click', () => rest());
  $('evYes').addEventListener('click', () => resolveEvent(true));
  $('evNo').addEventListener('click', () => resolveEvent(false));
  $('btnNext').addEventListener('click', () => nextProject());
  $('btnNewGame').addEventListener('click', () => { $('modal').classList.remove('on'); newGame(); });
  const rc = document.getElementById('relClose');
  if (rc) rc.addEventListener('click', () => $('relSheet').classList.remove('on'));
  const rs = document.getElementById('relSheet');
  if (rs) rs.addEventListener('click', (ev) => { if (ev.target === rs) rs.classList.remove('on'); });

  const tabs = $('tabs');
  tabs.addEventListener('change', (e) => { tabIndex = e.detail ?? tabs.selected ?? 0; renderTab(); });
  if (tabs.select) setTimeout(() => tabs.select(0), 300);

  const auto = $('auto');
  const setAuto = (on) => {
    state.auto = !!on; save();
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
    if (state.auto) autoTimer = setInterval(() => {
      if (!pendingEvent) { autoWait = 0; tick(); return; }
      autoWait += 1;
      if (autoWait >= 2) { autoWait = 0; autoResolvePending(); }
    }, 2400);
    const m = $('mAuto');
    if (m) { m.classList.toggle('on', state.auto); m.setAttribute('aria-pressed', state.auto ? 'true' : 'false'); m.textContent = state.auto ? '자동 중' : '자동'; }
  };
  auto.addEventListener('change', (e) => {
    const d = e.detail;
    setAuto((d && typeof d === 'object') ? !!d.checked : (typeof d === 'boolean' ? d : !!auto.checked));
  });
  if (state.auto) setTimeout(() => setAuto(true), 400);

  /* 모바일 조작부 */
  const bHype = $('btnHype');
  if (bHype) bHype.addEventListener('click', () => hype());
  const mWeek = $('mWeek'), mShip = $('mShip'), mAuto = $('mAuto');
  if (mWeek) mWeek.addEventListener('click', () => tick());
  if (mShip) mShip.addEventListener('click', () => ship());
  if (mAuto) mAuto.addEventListener('click', () => setAuto(!state.auto));
  document.querySelectorAll('#mTabs .mtab').forEach((b) => b.addEventListener('click', () => {
    tabIndex = +b.dataset.tab;
    document.querySelectorAll('#mTabs .mtab').forEach((x) => x.classList.toggle('on', x === b));
    render();
  }));

  /* 좁은 데스크톱 창은 1440x900을 화면에 맞춰 축소 */
  const fit = () => {
    const app = $('app');
    const w = window.innerWidth;
    const h = window.innerHeight;
    // 세로가 짧은 데스크톱(예: 1600x813)에서도 하단 조작부까지 한 화면에 들어오게 가로·세로 중 작은 배율로 축소
    const s = w > 900 ? Math.min(1, w / 1440, h / 900) : 1;
    if (s < 0.999) {
      app.style.transform = `scale(${s})`;
      app.style.transformOrigin = 'top left';
      app.style.marginLeft = Math.max(0, (w - 1440 * s) / 2) + 'px';
      document.body.style.height = (900 * s) + 'px';
      document.body.style.overflow = 'hidden';
    } else {
      app.style.transform = '';
      app.style.transformOrigin = '';
      app.style.marginLeft = '';
      document.body.style.height = '';
      document.body.style.overflow = '';
    }
  };
  fit(); window.addEventListener('resize', fit);

  render();
}

window.addEventListener('load', () => setTimeout(boot, 500));
window.GAME = {
  get state() { return state; },
  tick, ship, train, rest, newGame, nextProject,
  event: () => openEvent(),
  buy: (k) => buyFacility(k),
  hire,
  accept: () => resolveEvent(true),
  autoResolve: () => autoResolvePending(),
  openRelease,
};
