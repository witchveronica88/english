// 영어 말하기 기록 계산. 빌드(scripts/build.js)와 페이지(index.html)가 같이 쓴다.
// sessions/*.json 은 쌓기만 하고, 복습 단계·다음 복습일·통계는 매번 처음부터 다시 계산한다.

export const DAY = 864e5;
const pad = n => String(n).padStart(2, '0');
export const dn = s => { const [y, m, d] = String(s).split('-').map(Number); return Date.UTC(y, m - 1, d) / DAY; };
export const ds = n => new Date(n * DAY).toISOString().slice(0, 10);
export const addDays = (s, k) => ds(dn(s) + k);
export const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const kstToday = () => ds(Math.floor((Date.now() + 9 * 36e5) / DAY));
export const wd = s => '일월화수목금토'[new Date(dn(s) * DAY).getUTCDay()];
export const md = s => `${+s.slice(5, 7)}월 ${+s.slice(8, 10)}일`;
export const short = s => `${+s.slice(5, 7)}/${+s.slice(8, 10)}`;
export const monday = s => addDays(s, -((new Date(dn(s) * DAY).getUTCDay() + 6) % 7));

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MODES = ['drive', 'home', 'quick'];
const str = v => (v == null ? '' : String(v).trim());
const key = v => str(v).toLowerCase();
const num = v => (v === '' || v == null || isNaN(+v) ? null : +v);
const FILL = /\b(?:u+m+|u+h+|e+r+m*|h+m+)\b/gi;
// 한국어로 말한 것을 영어로 배운 문장(learned)은 이 패턴의 문장으로 복습한다
const SAY = { id: 'say', name: '영어로 배운 문장', rule: '한국어로 말했던 것을 영어로', cat: 'expression' };

// 화면·브리프용 문장: 첫 글자 대문자, 끝에 마침표 (조각처럼 보이지 않게)
export const sentence = v => { const t = str(v).replace(/\*\*/g, ''); if (!t) return t; const u = t[0].toUpperCase() + t.slice(1); return /[.?!…"')]$/.test(u) ? u : u + '.'; };

// ── 카드 복습: 엄마 페이지에서 카드 뒷면을 보고 맞힘·틀림을 누르면 그 문장을 다음에 볼 날을 정한다. 기록은 그 기기의 브라우저에만 남는다.
// 맞히면 3 → 7 → 14 → 30일 뒤, 30일 단계에서 또 맞히면 졸업(더 내지 않는다). 틀리면 다음 날 다시(그날 묶음 끝에서도 한 번 더),
// 그다음 맞히면 다시 3일부터. 같은 날 다시 맞힌 것은 단계를 올리지 않는다.
// 상태 { b: 단계(0 = 틀린 뒤), due: 다음 볼 날('' = 졸업), last: 마지막으로 본 날, ok: 마지막 판정 }
export const CARD_STEPS = [1, 3, 7, 14, 30]; // [0]은 틀린 뒤, [1]~[4]는 맞힐 때마다
export const cardKey = en => sentence(en).toLowerCase();
export function gradeCard(st, ok, today) {
  if (!ok) return { b: 0, due: addDays(today, CARD_STEPS[0]), last: today, ok: false };
  if (st?.last === today) return { ...st, ok: true };
  const b = (st?.b || 0) + 1;
  return { b, due: b >= CARD_STEPS.length ? '' : addDays(today, CARD_STEPS[b]), last: today, ok: true };
}
// 그날 복습할 카드: 볼 날이 된 카드(간격에 비해 오래 안 본 것부터, 같으면 낮은 단계부터) → 남는 자리에 처음 보는 카드(목록 순서대로 fresh장까지). 모두 cap장 안.
export function cardDeck(pool, states, today, cap, fresh) {
  const t = dn(today), risk = s => { const l = dn(s.last); return (t - l) / Math.max(1, dn(s.due) - l) || 0; };
  const due = [], neu = [];
  for (const c of pool) { const s = states[cardKey(c.en)]; if (!s) neu.push(c); else if (s.due && s.due <= today) due.push([risk(s), s.b || 0, c]); }
  due.sort((x, y) => y[0] - x[0] || x[1] - y[1]);
  const a = due.slice(0, cap).map(x => x[2]);
  return [...a, ...neu.slice(0, Math.max(0, Math.min(fresh, cap - a.length)))];
}

// 뮤즈가 준 글에서 JSON 기록만 꺼낸다 (```json 울타리, 앞뒤 말, 끝 쉼표, 둥근 따옴표 허용)
export function parseLoose(text) {
  const t = String(text || '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('{ … } 로 된 JSON 기록을 찾지 못했어요');
  const body = t.slice(a, b + 1);
  try { return JSON.parse(body); } catch (e) {
    try { return JSON.parse(body.replace(/[“”]/g, '"').replace(/,\s*([}\]])/g, '$1')); }
    catch { throw new Error(`JSON 형식 오류: ${e.message}`); }
  }
}

// 세션 기록 한 개 검사 → { err, warn, s(정리된 기록) }
export function checkSession(raw, file = '') {
  const err = [], warn = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { err: ['JSON 객체가 아니에요'], warn, s: null };
  const s = {
    file, date: str(raw.date), minutes: num(raw.minutes) || 0, mode: raw.mode ? key(raw.mode) : null,
    topic: str(raw.topic), summary: str(raw.summary), next: str(raw.next),
    reviews: {}, mistakes: [], used: [], weak: {}, pron: [], check: null,
    askedFirst: raw.askedFirst === true, learned: [], good: [], said: [],
  };
  if (!DATE.test(s.date) || isNaN(dn(s.date))) err.push('date는 2026-12-07 같은 형식이어야 해요');
  if (!s.minutes) warn.push('minutes(분)가 없어요');
  if (s.mode && !MODES.includes(s.mode)) warn.push(`mode는 drive·home·quick 중 하나예요 (지금: ${s.mode})`);
  const rv = raw.reviews ?? {};
  if (typeof rv !== 'object' || Array.isArray(rv)) err.push('reviews는 {"ing": "O"} 형식이에요');
  else for (const [k, v] of Object.entries(rv)) {
    const r = str(v).toUpperCase();
    if (r === 'O' || r === 'X') s.reviews[key(k)] = r; else err.push(`reviews.${k} 값은 O 또는 X예요 (지금: ${v})`);
  }
  if (raw.mistakes != null && !Array.isArray(raw.mistakes)) err.push('mistakes는 [ ] 목록이에요');
  (Array.isArray(raw.mistakes) ? raw.mistakes : []).forEach((m, i) => {
    if (!m || !str(m.pattern) || !str(m.wrong) || !str(m.right)) { err.push(`mistakes ${i + 1}번째에 pattern·wrong·right가 다 있어야 해요`); return; }
    s.mistakes.push({ pattern: key(m.pattern), wrong: str(m.wrong), right: str(m.right), ko: str(m.ko), rule: str(m.rule), cat: key(m.cat) });
    if (/^[a-z]/.test(str(m.wrong)) && !/^i\b/.test(str(m.wrong))) warn.push(`mistakes ${i + 1}번째 wrong이 소문자로 시작해요. 문장 처음부터 끝까지 적어요`);
    if (!str(m.ko)) warn.push(`mistakes ${i + 1}번째에 ko(한국어 뜻)가 없어요`);
  });
  s.used = (Array.isArray(raw.used) ? raw.used : []).map(str).filter(Boolean);
  // learned: 한국어로 말해서 영어 문장을 새로 배운 것 { en, ko }
  (Array.isArray(raw.learned) ? raw.learned : []).forEach((x, i) => {
    const en = str(x?.en), ko = str(x?.ko);
    if (!en) { warn.push(`learned ${i + 1}번째에 en(영어 문장)이 없어요`); return; }
    s.learned.push({ en, ko });
    if (!ko) warn.push(`learned ${i + 1}번째에 ko(한국어 뜻)가 없어요`);
  });
  // good: 잘 말한 문장 (말한 그대로)
  s.good = (Array.isArray(raw.good) ? raw.good : []).map(str).filter(Boolean);
  // said: 사용자가 한 말을 순서대로 { q: 바로 앞 뮤즈의 말, t: 사용자가 한 말 }. 다음 날 Claude가 더 나은 영어로 다듬는다(rewrites).
  if (raw.said != null && !Array.isArray(raw.said)) warn.push('said는 [ ] 목록이에요');
  (Array.isArray(raw.said) ? raw.said : []).forEach(x => { const t = str(typeof x === 'string' ? x : x?.t); if (t) s.said.push({ q: typeof x === 'string' ? '' : str(x?.q), t }); });
  if (raw.weak && typeof raw.weak === 'object') for (const [k, v] of Object.entries(raw.weak)) if (str(v)) s.weak[key(k)] = str(v);
  // 발음: 뮤즈가 대화 중 알아챈 것. word 그 낱말, heard 들린 소리, t 그 말, id 브리프 '발음'의 칸(있으면)
  if (Array.isArray(raw.pron)) s.pron = raw.pron.map(x => (x && typeof x === 'object' ? { id: str(x.id), word: str(x.word), heard: str(x.heard), t: str(x.t) } : { id: '', word: str(x), heard: '', t: '' })).filter(x => x.word);
  if (raw.check && typeof raw.check === 'object') {
    const c = raw.check, e = {};
    if (c.errors && typeof c.errors === 'object') for (const [k, v] of Object.entries(c.errors)) e[key(k)] = num(v) || 0;
    s.check = { question: str(c.question), transcript: str(c.transcript), seconds: num(c.seconds) || 60, pauses: num(c.pauses), korean: num(c.korean), errors: e };
    if (!s.check.transcript) warn.push('check에 transcript(들은 그대로)가 없어요');
  }
  return { err, warn, s: err.length ? null : s };
}

// 묶음(bundle) → 오늘 기준 계산 결과
export function compile(b, today) {
  const cfg = b.config || {}, IV = cfg.intervals || [1, 3, 7, 14], cap = cfg.reviewCap || 3, focus = cfg.focus || [];
  const alias = new Map(), P = new Map();
  const blank = p => ({ ...p, name: str(p.name) || str(p.rule) || p.id, examples: (p.examples || []).map(e => ({ ...e })), drills: (p.drills || []).map(d => ({ ...d })), stage: 0, next: null, first: null, last: null, count: 0, hits: 0, misses: 0, graduated: false, history: [] });
  for (const p of b.patterns || []) { P.set(p.id, blank(p)); for (const a of [p.id, ...(p.aliases || [])]) alias.set(key(a), p.id); }
  const idOf = k => alias.get(key(k)) || key(k);
  const get = (k, m = {}) => {
    const id = idOf(k);
    if (!P.has(id)) P.set(id, blank({ id, name: m.name, rule: m.rule || id, cat: m.cat || 'grammar', provisional: true }));
    return P.get(id);
  };
  // 같은 날 세션은 만든 순서대로: 2026-12-07.json → 2026-12-07-2.json → -3 … (글자 순서로는 -2가 앞에 온다)
  const seq = f => +(/^-(\d+)\.json$/.exec(str(f).split('/').pop().slice(10))?.[1] || 1);
  const order = (x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : seq(x.file) - seq(y.file) || (str(x.file) < str(y.file) ? -1 : str(x.file) > str(y.file) ? 1 : 0));
  const all = (b.sessions || []).slice().sort(order);
  const me = all;

  // 복습 간격: 맞히면 다음 단계, 틀리면 1일로. 마지막 단계에서 맞히면 졸업. 같은 실수를 다시 하면 1일로.
  for (const s of me) {
    for (const [k, r] of Object.entries(s.reviews || {})) {
      const p = get(k); p.first ||= s.date;
      if (r === 'O') { p.hits++; if (p.stage >= IV.length - 1) { p.graduated = true; p.next = null; } else { p.stage++; p.next = addDays(s.date, IV[p.stage]); } }
      else { p.misses++; p.stage = 0; p.graduated = false; p.next = addDays(s.date, IV[0]); }
      p.history.push({ date: s.date, r });
    }
    const learnedAsMistakes = (s.learned || []).map(l => ({ pattern: SAY.id, wrong: '', right: l.en, ko: l.ko, name: SAY.name, rule: SAY.rule, cat: SAY.cat }));
    for (const m of [...(s.mistakes || []), ...learnedAsMistakes]) {
      const p = get(m.pattern, m); p.first ||= s.date; p.last = s.date; p.count++;
      // 같은 문장을 또 틀리면 맨 뒤(가장 최근)로 옮긴다. 실수 뒤 첫 복습은 가장 최근 문장으로 한다.
      const same = e => (m.wrong ? e.wrong === m.wrong : !e.wrong && e.right === m.right);
      const i = p.examples.findIndex(same);
      const ex = i < 0 ? { wrong: m.wrong, right: m.right, ko: m.ko, date: s.date } : p.examples.splice(i, 1)[0];
      if (!ex.ko && m.ko) ex.ko = m.ko;
      p.examples.push(ex);
      p.stage = 0; p.graduated = false; p.next = addDays(s.date, IV[0]);
      p.history.push({ date: s.date, r: 'mistake' });
    }
  }

  // 문장이 하나도 없는 패턴(뮤즈가 모르는 id로 복습을 적은 경우)은 목록에서 빼고 경고로 남긴다
  const unknown = [...P.values()].filter(p => p.first && !p.examples.length && !p.drills.length).map(p => p.id);
  const seen = [...P.values()].filter(p => p.first && (p.examples.length || p.drills.length));
  const active = seen.filter(p => !p.graduated), grads = seen.filter(p => p.graduated);
  const isF = p => (focus.includes(p.id) ? 1 : 0);
  // 오늘 복습 순서: 집중 패턴 → 오래 밀린 것 → 실수 많은 것 → 낮은 단계
  const rank = (x, y) => isF(y) - isF(x) || dn(x.next) - dn(y.next) || y.count - x.count || x.stage - y.stage;
  const dueAll = active.filter(p => p.next <= today).sort(rank);
  const upcoming = active.filter(p => p.next > today).sort((x, y) => dn(x.next) - dn(y.next));

  const sum = (a, f) => a.reduce((n, x) => n + (f(x) || 0), 0);
  const minutes = sum(me, s => s.minutes);
  const avgMin = me.length ? Math.round(minutes / me.length) : 15;
  const wk = monday(today);
  const week = [...Array(7)].map((_, i) => { const d = addDays(wk, i); return { date: d, n: me.filter(s => s.date === d).length }; });
  const weekCount = sum(week, d => d.n);

  const start = cfg.startDate || me[0]?.date || today;
  let goal = null;
  if (cfg.goal) {
    const g = cfg.goal;
    const inGoal = me.filter(s => s.date >= start && s.date <= g.until);
    const weeksLeft = today > g.until ? 0 : Math.ceil((dn(g.until) - dn(wk) + 1) / 7);
    const done = inGoal.length, gMin = sum(inGoal, s => s.minutes);
    const projected = weeksLeft ? done + Math.max(0, g.perWeek - weekCount) + g.perWeek * (weeksLeft - 1) : done;
    const left = Math.max(0, g.sessions - done);
    goal = { ...g, start, done, minutes: gMin, left, weeksLeft, projected, projectedMin: gMin + (projected - done) * avgMin,
      perWeekNeeded: weeksLeft ? Math.ceil(left / weeksLeft) : null, daysLeft: Math.max(0, dn(g.until) - dn(today)) };
  }
  const asked = me.filter(s => s.askedFirst).length;

  // 주별 집중 패턴 실수 (4주 점검: 줄고 있는지)
  const weeks = [];
  if (me.length) for (let w = [monday(me[0].date), addDays(wk, -7 * 7)].sort().pop(); w <= wk; w = addDays(w, 7)) {
    const ss = me.filter(s => s.date >= w && s.date <= addDays(w, 6));
    const by = Object.fromEntries(focus.map(f => [f, 0]));
    ss.forEach(s => s.mistakes.forEach(m => { const id = idOf(m.pattern); if (id in by) by[id]++; }));
    const n = sum(Object.values(by), x => x);
    weeks.push({ from: w, sessions: ss.length, by, n, per: ss.length ? n / ss.length : null });
  }

  const checks = me.filter(s => s.check).map(s => {
    const c = s.check, t = c.transcript || '';
    const fillers = (t.match(FILL) || []).length;
    const words = (t.replace(FILL, ' ').replace(/\(pause\)/gi, ' ').match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) || []).length;
    const pauses = c.pauses ?? ((t.match(/\(pause\)/gi) || []).length || null);
    return { date: s.date, ...c, pauses, words, fillers, wpm: c.seconds ? Math.round(words * 60 / c.seconds) : null,
      focusErrors: sum(focus, f => c.errors?.[f]) };
  });
  const lastCheck = checks.at(-1);
  const checkDue = !lastCheck || dn(today) - dn(lastCheck.date) >= (cfg.checkEvery || 28);

  // 발음 칸(config.weaknesses): label, tip(소리 내는 법), words(이 칸의 낱말), drills(연습 문장). 세션 pron이 id나 낱말로 이 칸에 걸리면 hits.
  const wordOf = x => str(x).toLowerCase().replace(/[^a-z']+/g, '');
  const pronHit = (w, x) => x.id === w.id || (w.words || []).some(v => wordOf(v) === wordOf(x.word));
  const weak = (cfg.weaknesses || []).map(w => {
    const hits = me.flatMap(s => s.pron.filter(x => pronHit(w, x)).map(x => ({ date: s.date, ...x })));
    return { ...w, tip: str(w.tip), words: w.words || [], drills: (w.drills || []).map(d => ({ en: str(d.en), ko: str(d.ko) })).filter(d => d.en), hits,
      last: hits.at(-1)?.date || '', log: me.filter(s => s.weak?.[w.id]).map(s => {
        const note = s.weak[w.id], f = note.match(/^\s*(\d+)\s*\/\s*(\d+)/);
        return { date: s.date, note, score: f ? [+f[1], +f[2]] : null };
      }) };
  });
  // 아직 발음 칸이 없는 낱말: Claude가 아침 정리 때 칸을 만들거나 같은 소리 칸의 words에 더한다
  const pronNew = me.flatMap(s => s.pron.filter(x => !weak.some(w => pronHit(w, x))).map(x => ({ file: s.file, ...x })));

  // 세션에서 쓴 표현 (one's·my 같은 말은 빼고 비교)
  const bareExpr = x => str(x).toLowerCase().replace(/\b(one's|someone's|my|your|his|her|their|our|something|someone|sth)\b/g, ' ').replace(/[^a-z]+/g, ' ').trim();
  const usedSet = [...new Set(me.flatMap(s => s.used.map(bareExpr)))].filter(Boolean);
  const mats = (b.materials || []).map(normMat).sort((x, y) => (x.date < y.date ? -1 : 1));
  mats.forEach(m => m.expressions.forEach(e => { const t = bareExpr(e.term); e.used = !!t && usedSet.some(u => u === t || u.includes(t) || (u.length >= 6 && t.includes(u))); }));
  const material = mats.filter(m => m.date <= today).pop() || mats[0] || null;

  // 다듬은 말: 세션에서 한 말(said)을 Claude가 다듬은 것(better)과 그 뜻(ko). 최근 날짜부터. 아직 다듬지 않은 세션은 waiting.
  const rewrites = (b.rewrites || []).map(r => ({ date: str(r.date), files: (r.files || []).map(str),
    items: (r.items || []).map(x => ({ better: str(x.better), ko: str(x.ko), why: str(x.why), key: !!x.key })).filter(x => x.better) }))
    .filter(r => DATE.test(r.date) && r.date <= today && r.items.length).sort((x, y) => (x.date < y.date ? 1 : -1));
  const covered = new Set(rewrites.flatMap(r => r.files));
  const waiting = me.filter(s => (s.said?.length || s.saidN) && !covered.has(s.file)); // 페이지 묶음에는 한 말 글 없이 개수(saidN)만 있다
  const due = dueAll.slice(0, cap);

  // 복습 문장 고르기: 실수 직후 첫 복습은 내가 틀렸던 문장, 그다음부터는 같은 규칙의 다른 문장(연습 문장·다른 내 문장)을 돌아가며.
  // 같은 문장만 외우지 않고 규칙을 익히게 하려는 것.
  for (const p of active) {
    const own = p.examples.slice().reverse().map(e => ({ en: e.right, ko: e.ko || '', wrong: e.wrong }));
    const pool = [...p.drills.map(d => ({ en: d.en, ko: d.ko || '', wrong: '', drill: true })), ...own.slice(1)];
    const lastMistake = p.history.map(h => h.r).lastIndexOf('mistake');
    const n = p.history.length - 1 - lastMistake;
    p.pick = (n === 0 && own.length) || !pool.length ? own[0] || pool[0] : pool[(Math.max(n, 1) - 1) % pool.length];
  }

  // 오늘 세션 (이미 했으면 페이지는 결과와 다음 세션 준비를 보여 준다)
  const todaySessions = me.filter(s => s.date === today);
  const todayFixes = todaySessions.flatMap(s => s.mistakes.map(m => ({ ...m, rule: get(m.pattern).rule, name: get(m.pattern).name })));
  const todayLearned = todaySessions.flatMap(s => s.learned), todayGood = todaySessions.flatMap(s => s.good);
  const todayReviews = todaySessions.flatMap(s => Object.entries(s.reviews).map(([k, r]) => ({ id: idOf(k), rule: P.get(idOf(k))?.rule || k, name: P.get(idOf(k))?.name || k, r })));

  // 오늘 말할 문장: 복습 → 새 표현 예문 → 오늘 질문(+예시 답)
  const q = material?.question;
  const items = [
    ...due.map(p => ({ kind: 'review', id: p.id, label: p.pick.drill ? `${p.name} · 연습 문장` : p.name, ko: p.pick.ko, en: p.pick.en, wrong: p.pick.wrong })),
    ...(material?.expressions || []).map(e => ({ kind: 'expr', label: `${e.term} · ${e.meaning}`, ko: e.ko, en: e.en || e.term, used: e.used })),
    ...(q?.en ? [{ kind: 'q', label: q.hint ? `쓸 패턴 · ${q.hint}` : '', ko: q.ko, en: q.en }] : []),
    ...(q?.answer?.en ? [{ kind: 'ans', label: '예시 답', ko: q.answer.ko, en: q.answer.en }] : []),
  ];

  return {
    today, cfg, idOf, known: [...P.keys()].filter(id => !unknown.includes(id)), unknown,
    patterns: seen, active, grads, dueAll, due, later: dueAll.slice(cap), upcoming, items, todaySessions, todayFixes, todayReviews, todayLearned, todayGood,
    sessions: me, minutes, avgMin, week, weekCount, goal, start, asked, weeks, checks, checkDue: !!cfg.monthlyQuestion && checkDue, weak, pronNew, material,
    materials: mats.filter(m => m.date <= today).reverse(), rewrites, waiting,
    notes: (b.notes || []).slice().sort((x, y) => (x.date < y.date ? 1 : -1)), problems: b.problems || [],
    morning: (b.morning || []).filter(x => x.date <= today),
  };
}

// 자료 형식 맞추기 (질문이 글자 하나였던 옛 형식도 읽는다)
function normMat(m) {
  const q = m.question;
  return {
    date: m.date, source: m.source || m.passage?.source || '',
    expressions: (m.expressions || []).map(e => ({ term: str(e.term), meaning: str(e.meaning), en: str(e.en), ko: str(e.ko), en2: str(e.en2), ko2: str(e.ko2) })),
    question: typeof q === 'string' ? { en: q, ko: '', hint: '', answer: null } : q ? { en: str(q.en), ko: str(q.ko), hint: str(q.hint),
      answer: q.answer?.en ? { en: str(q.answer.en), ko: str(q.answer.ko) } : null } : null,
  };
}

// 문장 나누기: 마침표·물음표 뒤에서 나누되 U.S.·Mr. 같은 줄임말 뒤에서는 나누지 않는다
const ABBR = /(?:\b(?:[A-Za-z]\.){2,}|\b(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|Mt|vs|etc)\.)['"’”)]?$/;
export function sentences(t) {
  const out = [];
  for (const p of String(t ?? '').split(/(?<=[.?!]['"’”)]?)\s+/)) {
    if (!p) continue;
    if (out.length && ABBR.test(out.at(-1))) out[out.length - 1] += ' ' + p; else out.push(p);
  }
  return out;
}

// 모닝스페셜 노트 (morning/YYYY-MM-DD.json, 뮤즈가 평일 아침에 쓴다): 제목, 주제, 요지, 표현, 이야기할 질문, 원문 주소.
// 뮤즈가 자기 말로 쓴 것만 둔다(본문 원문은 저작권이 있어 저장소에 두지 않는다). 형식이 틀리면 err, 빠진 것은 warn.
// 영어만 쓴다(사용자가 정함). 한국어 칸(ko, meaning)이 있어도 읽지 않고, 빠졌다고 경고하지 않는다(Claude가 채우지 않게).
export function checkMorning(raw, file) {
  const err = [], warn = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { err: ['JSON 객체가 아니에요'], warn, m: null };
  const date = str(raw.date), want = (file.match(/(\d{4}-\d{2}-\d{2})\.json$/) || [])[1];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) err.push('date가 YYYY-MM-DD가 아니에요');
  else if (want && want !== date) warn.push(`date(${date})가 파일 이름과 달라요`);
  const pair = x => ({ en: str(x && typeof x === 'object' ? x.en : x) });
  const list = v => (Array.isArray(v) ? v : []).map(pair).filter(x => x.en);
  const m = {
    date, url: /^https:\/\/\S+$/.test(str(raw.url)) ? str(raw.url) : '', title: str(raw.title), topic: pair(raw.topic),
    summary: list(raw.summary),
    expressions: (Array.isArray(raw.expressions) ? raw.expressions : []).map(e => ({ term: str(e?.term), en: str(e?.en) })).filter(e => e.term),
    questions: list(raw.questions),
  };
  if (!m.topic.en && !m.summary.length) err.push('topic이나 summary가 없어요');
  if (!m.expressions.length) warn.push('expressions가 없어요');
  // 요지는 뮤즈 말로 3~4문장. 길면 원문을 문단마다 옮긴 것에 가까워진다(공개 저장소, 저작권). 자세한 설명은 채팅에서만.
  const sum = m.summary.map(x => x.en).join(' '), sn = sentences(sum).length;
  if (sn > 4 || sum.length > 900) warn.push(`summary(요지)가 ${sn}문장 ${sum.length}자로 길어요(뮤즈 말로 3~4문장, 900자 안쪽으로 줄이기)`);
  return { err, warn, m: err.length ? null : m };
}

// 같은 날 두 번째 세션이면 -2, -3 …
export function nextFile(b, date) {
  const used = new Set([...(b.sessions || []).map(s => s.file), ...(b.problems || []).map(p => p.file)]);
  const dir = b.config?.sessionsDir || 'sessions';
  let f = `${dir}/${date}.json`;
  for (let i = 2; used.has(f); i++) f = `${dir}/${date}-${i}.json`;
  return f;
}

// 뮤즈가 세션 시작 때 읽는 브리프 (brief.txt, 페이지의 '브리프 복사')
const SESSION_MIN = 15; // 엄마 세션 길이(분). 통화 카드의 시간 배분 기준
// 오늘 모닝스페셜: 뮤즈가 아침에 올린 노트(엄마 몫). 오늘 것이 없으면(주말·휴일) 사흘 안의 가장 최근 것. 그 방송분으로 이미 이야기했으면 쓰지 않는다.
export function morningFor(c, today) {
  const mo = c.cfg.kid ? null : c.morning.at(-1);
  if (!mo || mo.date < addDays(today, -3) || c.sessions.some(s => s.date >= mo.date && s.topic.includes('모닝스페셜') && s.topic.includes(short(mo.date)))) return null;
  return mo;
}

// 짧은 통화 카드(엄마 몫): 사용자가 통화 직전에 뮤즈 채팅창에 붙여넣는다. 음성 통화는 긴 브리프(파일)보다 채팅창에 방금 들어온
// 몇 줄을 잘 따르고, 예전에 읽은 브리프를 다시 쓰는 일도 막는다. 시각을 볼 수 없으니 시간 대신 주고받는 횟수로 넘어간다.
export function makeCall(c, today, file) {
  const mo = morningFor(c, today), q = c.material?.question?.en, Q = [];
  if (mo) { Q.push(`${sentence(mo.topic.en || mo.title)} Did you listen to it?`); mo.questions.filter(x => x.en).slice(0, 3).forEach(x => Q.push(sentence(x.en))); }
  else if (q) Q.push(sentence(q));
  const rw = c.rewrites[0], ks = rw ? rw.items.filter(x => x.key).map(x => x.better.match(/\*\*(.+?)\*\*/)?.[1].trim()).filter(Boolean).slice(0, 4) : [];
  const L = [`[오늘 통화 카드] ${today} (${wd(today)}) · 이번 통화는 이 카드대로 해. brief.txt보다 이 카드가 먼저야.`];
  L.push('1. "Hi! 15 minutes today." 하고 오늘 하루를 묻는 질문 하나. 두 번 주고받으면 바로 2번으로.');
  if (Q.length > 1) {
    L.push('2. 아래 질문을 차례로 하나씩 해. 질문마다 내 대답에 이어 꼬리 질문을 두 개 하고(세 번 주고받기) 다음 질문으로 넘어가. 내가 다른 이야기를 해도 세 번 주고받으면 다음 질문으로 가. 내가 "Next question"이라고 하면 바로 다음 질문.');
    Q.forEach((x, i) => L.push(`   Q${i + 1}. ${x}`));
    const gist = sentences(mo.summary.map(x => sentence(x.en)).join(' ')).slice(0, 2).join(' '); // 요지는 두 문장까지
    if (gist) L.push(`   (Q1에 안 들었다고 하면 이 요지를 들려주고 Q2로: ${gist})`);
  } else if (Q.length) L.push(`2. 이 질문으로 대화해: ${Q[0]} 내 대답에 이어 꼬리 질문(왜, 언제, 누구와, 예를 들면)을 하나씩 해.`);
  else L.push('2. 내 하루에 대한 구체적인 질문을 하나씩 해. 한 이야기로 세 번 주고받으면 다른 질문으로 넘어가.');
  L.push('3. 내가 틀리면 대답 첫머리에 고친 말을 자연스럽게 한 번만 넣고 바로 다음 질문. 따라 말하게 하지 마. 영어로만, 한 번에 1~2문장.');
  if (ks.length) L.push(`4. 기회가 되면 내가 이 말을 쓰게 이끌어: ${ks.join(', ')}`);
  const rv = c.due.map(p => `${p.id}(${p.name})`).join(', ');
  L.push(`${ks.length ? 5 : 4}. ${Q.length > 1 ? `Q${Q.length}까지 끝나거나 ` : ''}15분이 되면 "Time's up!" 하고, 묻지 말고 바로 기록을 ${file}에 저장해(MUSE.md 형식. said에 내 말 전부, 틀린 문장은 mistakes에 빠짐없이${rv ? `, reviews는 ${rv}만` : ''}).`);
  return L.join('\n');
}

export function makeBrief(c, today, file) {
  const L = [], cfg = c.cfg, last = c.sessions.at(-1), m = c.material;
  L.push(`[${cfg.briefTitle || '영어 세션 브리프'}] ${today} (${wd(today)}) 기준`);
  L.push(last ? `지난 세션 ${last.date} · ${last.minutes}분 / 지금까지 ${c.sessions.length}회 · ${c.minutes}분 / 이번 주 ${c.weekCount}${c.goal ? `/${c.goal.perWeek}` : ''}회${cfg.kid ? ` / 먼저 하자고 한 날 ${c.asked}회` : ''}` : '아직 세션 기록 없음');
  const mo = morningFor(c, today);
  // 통화 카드(엄마 몫): 통화마다 이 몇 줄대로 진행한다. 음성 통화에서는 긴 안내보다 맨 위의 짧은 순서를 따르기 쉽다.
  // 세션은 회화만 한다: 스몰토크 2분 → 모닝스페셜 주제 1분 → 이야기할 질문(최대 3개)에 남은 시간을 고르게. 복습 문장(한국어 뜻 → 영어)은 사용자가 페이지 카드로 한다.
  if (!cfg.kid) {
    const q = m?.question?.en, qs = mo ? mo.questions.filter(x => x.en).slice(0, 3) : [], t0 = 2;
    L.push('', '■ 통화 카드 · 통화마다 이 순서대로. 영어로 자연스럽게, 사용자가 많이 말하게 한다. 복습 문장을 묻거나 따라 말하게 하지 않는다(문장 연습은 사용자가 페이지 카드로 한다)');
    L.push(`1. 스몰토크 (0~${t0}분): 첫 마디 "Hi! 15 minutes today." 하고 지금이나 오늘 하루를 묻는 구체적인 질문 하나(예: "What have you been up to this morning?"). 꼬리 질문 한두 개로 2~3번 주고받고 2번으로. 차·날씨처럼 지난 대화 이야기로 길게 머물지 않는다`);
    if (mo && qs.length) {
      const t = t0 + 1, at = k => t + Math.round(k * (SESSION_MIN - t) / qs.length);
      L.push(`2. 대화 (${t0}~${SESSION_MIN}분): 아래 시간에 맞춰 질문을 하나씩 한다. 질문마다 대답에 이어지는 꼬리 질문(왜, 언제, 누구와, 예를 들면)을 2~3개 하고, 그 질문의 시간이 되면 자연스럽게 다음 질문으로 넘어간다. 시각을 알 수 없으면 질문마다 주고받기 3번쯤`);
      L.push(`   ${t0}~${t}분 "${sentence(mo.topic.en || mo.title)} Did you listen to it?" 들었으면 한두 문장으로 말해 보게 하고, 안 들었으면 '요지'를 쉬운 영어 두 문장으로 들려주고 바로 첫 질문`);
      qs.forEach((x, k) => L.push(`   ${at(k)}~${at(k + 1)}분 ${sentence(x.en)}`));
    } else L.push(mo ? `2. 대화 (${t0}~${SESSION_MIN}분): "${sentence(mo.topic.en || mo.title)} Did you listen to it?" → 그 주제에 대한 생각이나 경험을 하나씩`
      : q ? `2. 대화 (${t0}~${SESSION_MIN}분): '오늘 질문' "${sentence(q)}"으로 연다 → 대답에 이어지는 구체적인 질문(왜, 언제, 누구와, 예를 들면)을 하나씩` : `2. 대화 (${t0}~${SESSION_MIN}분): 사용자의 하루에 대한 구체적인 질문을 하나씩`);
    L.push('3. 틀린 말은 대답 첫머리에 고친 말을 자연스럽게 한 번 넣고(예: "I did enjoyed it." → "Oh, you did enjoy it! …") 바로 다음 질문 하나. 맞는 말은 고치지 않는다. 막연한 질문이나 끝내자는 말 없이, 운전 중이어도 짧게 이어 간다');
    L.push('4. "Say it again", "Repeat after me", "Now you say it", "Say it in English"는 쓰지 않는다. 15분에 "Time\'s up!" 하고 기록을 저장한다. 틀린 문장은 mistakes에 빠짐없이 적는다');
  }
  if (cfg.kid) {
    L.push('', `■ 오늘 복습 (이 순서로, 최대 ${cfg.reviewCap || 3}개) · 하나씩: '뜻'을 한국어로 읽어 주고 영어로 말하게 한다. 규칙을 먼저 설명하지 않는다`);
    L.push('판정은 문장을 똑같이 외웠는지가 아니라 그 규칙을 맞게 썼는지로 한다.');
  } else {
    L.push('', `■ 대화 중에 볼 규칙 (최대 ${cfg.reviewCap || 3}개) · 따로 묻거나 연습시키지 않는다. 사용자가 대화에서 이 규칙이 걸리는 말을 하면 처음 그 말로 판정해 reviews에 O(맞게 씀)·X(틀림)를 적는다. 나오지 않은 규칙은 적지 않는다`);
  }
  if (!c.due.length) L.push(`- 없음${c.upcoming[0] ? ` (다음 복습 ${c.upcoming[0].next}: ${c.upcoming[0].id})` : ''}`);
  c.due.forEach((p, i) => {
    const e = p.pick || {};
    L.push(`${i + 1}. [${p.id}] ${p.rule}`);
    if (!cfg.kid) { L.push(`   예: ${sentence(e.en)}`); return; } // 엄마 몫은 묻지 않으니 규칙과 맞게 쓴 예만
    if (e.ko) L.push(`   뜻: ${e.ko}`);
    L.push(`   ✓ ${sentence(e.en)}`);
    if (e.wrong) L.push(`   (전에 이렇게 틀림: ${sentence(e.wrong)})`);
  });
  if (c.later.length) L.push(`(다음 세션으로 넘김: ${c.later.map(p => p.id).join(', ')} · 단계는 그대로)`);
  if (c.weak.length && cfg.kid) {
    L.push('', '■ 약점 (복습 목록과 따로)');
    c.weak.forEach(w => { const l = w.log.at(-1); L.push(`- [${w.id}] ${w.label}: ${w.how || w.tip}${l ? ` (최근 ${l.date}: ${l.note})` : ''}`); });
  } else if (c.weak.length) {
    L.push('', "■ 발음 · 세션에서 연습시키지 않는다. 대화 중 사용자 발음이 이상하거나 다른 낱말로 들리면 대화를 멈추지 말고 pron에 적는다(사용자가 페이지 복습 탭 '발음'에서 연습한다). 아래는 사용자가 어려워하는 소리");
    c.weak.forEach(w => L.push(`- [${w.id}] ${w.label}${w.words.length ? `: ${w.words.join(', ')}` : ''}`));
  }
  // 다시 써 볼 말: 가장 최근 세션에서 다듬은 말 가운데 꼭 익힐 말(key). 페이지 카드로 연습한 것을 대화에서 다시 쓰게 한다(엄마 몫).
  const rw = cfg.kid ? null : c.rewrites[0], ks = rw ? rw.items.filter(x => x.key) : [];
  if (ks.length) {
    L.push('', `■ 다시 써 볼 말 (${rw.date} 세션에서 다듬은 말) · 대화에서 자연스럽게 쓰게 이끈다. 쓰면 그 표현(: 앞)을 used에 적는다`);
    ks.forEach(x => { const b = [...x.better.matchAll(/\*\*(.+?)\*\*/g)].map(v => v[1].trim()); L.push(`- ${b.length ? `${b.join(', ')}: ` : ''}${sentence(x.better)}${x.ko ? ` / ${x.ko}` : ''}`); });
  }
  if (mo) {
    L.push('', `■ 오늘 모닝스페셜 (${short(mo.date)} 방송${mo.title ? ` · ${mo.title}` : ''}) · 이 주제로 대화한다. topic은 '모닝스페셜 ${short(mo.date)}: 주제'${mo.url ? ` · 원문 ${mo.url}` : ''}`);
    if (mo.topic.en) L.push(`주제: ${mo.topic.en}`);
    if (mo.summary.length) L.push(`요지: ${mo.summary.map(x => sentence(x.en)).join(' ')}`);
    if (mo.expressions.length) { L.push('표현 (1~2개를 써 보게 이끈다):'); mo.expressions.forEach(e => L.push(`- ${e.term}${e.en ? `: ${sentence(e.en)}` : ''}`)); }
    if (mo.questions.some(x => x.en)) L.push('이야기할 질문: 통화 카드 2번(시간 배분과 함께)');
  }
  // 최근 대화 주제: 세션마다 같은 이야기를 되풀이하지 않게
  const tops = c.sessions.slice(-5).reverse().filter(s => s.topic);
  if (tops.length) { L.push('', '■ 최근 대화 주제 · 같은 이야기를 되풀이하지 않는다'); tops.forEach(s => L.push(`- ${s.date} ${s.topic}`)); }
  if (m) {
    if (m.expressions.length) {
      L.push('', `■ 오늘 표현 (${m.date}) · 대화에서 쓰게 이끈다`);
      m.expressions.forEach(e => L.push(`- ${e.term} (${e.meaning})${e.en ? `: ${sentence(e.en)}` : ''}${e.ko ? ` / ${e.ko}` : ''}`));
    }
    if (m.question?.en) L.push('', `■ 오늘 질문 · ${cfg.kid ? '' : '모닝스페셜을 쉬는 날 '}대화를 이 질문으로 연다`, `${m.question.en}${m.question.ko ? ` / ${m.question.ko}` : ''}${m.question.hint ? ` (답할 때 써 보기: ${m.question.hint})` : ''}`);
    if (m.question?.answer) L.push(`예시 답 (${cfg.kid ? '아이' : '사용자'}가 막히거나 Korean 신호를 줄 때만): ${sentence(m.question.answer.en)}`);
  }
  if (cfg.monthlyQuestion) {
    L.push('', '■ 월간 점검');
    const lc = c.checks.at(-1);
    if (lc) L.push(`최근 ${lc.date}: ${lc.words}단어 · 분당 ${lc.wpm} · 멈춤 ${lc.pauses ?? '-'} · 한국어 ${lc.korean ?? '-'}`);
    L.push(c.checkDue ? `이번 세션 끝에 1분 답을 받아 check에 적는다: "${cfg.monthlyQuestion}"` : '이번 세션은 없음');
  }
  L.push('', '■ 세션 끝에 할 일');
  L.push(`${cfg.guide || 'MUSE.md'} 형식의 JSON 기록을 만든다. 파일 이름: ${file || `${cfg.sessionsDir || 'sessions'}/${today}.json`}`);
  L.push(`알려진 패턴 id: ${c.known.join(', ')}`);
  L.push('새 실수는 짧은 영어 id(소문자)와 rule(한국어 한 줄)을 함께 적는다.');
  if (!cfg.kid) L.push('사용자가 영어로 한 말은 said에 빠짐없이 말한 순서대로 들은 그대로 적는다(따라 말한 문장, Yes·Okay 같은 한두 단어 대답은 뺀다. 주소와 아이 학교·학원 이름만 "her school"처럼 바꾼다). Claude가 다음 날 아침 더 나은 영어로 다듬어 페이지에 올린다.');
  if (!cfg.kid) L.push('발음이 이상하거나 다른 낱말로 들린 곳은 pron에 { "word": 낱말, "heard": 들린 소리, "t": 그 말, "id": 위 발음 칸 id(있으면) }로 적는다. 확실하지 않으면 heard에 "불확실".');
  if ((cfg.rules || []).length) { L.push('', '■ 운영 규칙'); cfg.rules.forEach(r => L.push(`- ${r.t}: ${r.d}`)); }
  return L.join('\n') + '\n';
}
