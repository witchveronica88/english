// 사용: node scripts/build.js
// 엄마(저장소 맨 위)와 아이(kid/) 두 사람 몫을 각각 묶어 _site/ 와 _site/kid/ 에 페이지, data/bundle.json, brief.txt 를 만든다.
// 페이지는 각 폴더의 index.html(엄마: 맨 위, 아이: kid/index.html, 따로 만든 단순한 화면)을 쓰고, 계산은 같은 core.js 가 한다.
// 읽지 못한 세션 파일은 건너뛰고 페이지에 경고로 보여 준다. data/ 파일이 깨지면 빌드를 멈춘다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { checkSession, checkMorning, compile, makeBrief, kstToday, nextFile } from '../core.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, '_site');
const today = process.env.TODAY || kstToday();
const LEARNERS = ['', 'kid']; // 저장소 안의 폴더: '' = 맨 위(엄마), 'kid' = 아이

// core.js가 바뀌면 브라우저가 옛 파일을 쓰지 않게 주소에 버전을 붙인다
const core = fs.readFileSync(path.join(root, 'core.js'));
const ver = createHash('sha1').update(core).digest('hex').slice(0, 8);

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'core.js'), core);
fs.writeFileSync(path.join(out, '.nojekyll'), '');

for (const dir of LEARNERS) build(dir);

function build(dir) {
  const base = path.join(root, dir), dst = path.join(out, dir), tag = dir || 'main';
  const readJSON = f => JSON.parse(fs.readFileSync(path.join(base, f), 'utf8'));
  const config = readJSON('data/config.json');
  const patterns = readJSON('data/patterns.json');
  const materials = readJSON('data/materials.json');
  const notes = readJSON('data/notes.json');
  const rewrites = fs.existsSync(path.join(base, 'data/rewrites.json')) ? readJSON('data/rewrites.json') : []; // 세션에서 한 말을 Claude가 다듬은 것 (엄마 몫)
  // 다듬은 말은 뜻(ko)이 카드 앞면이라, 뜻이 없으면 카드로 나오지 않는다. 한 번에 말해 볼 수 있게 1~2문장으로.
  const sents = t => String(t).replace(/\*\*/g, '').split(/(?<=[.!?])\s+(?=\S)/).filter(Boolean).length;
  rewrites.forEach(r => (r.items || []).forEach((x, i) => {
    const at = `${dir ? dir + '/' : ''}data/rewrites.json ${r.date} ${i + 1}번째`;
    if (x.better && !String(x.ko || '').trim()) console.warn(`! ${at}에 ko(뜻)가 없어요`);
    if (x.better && sents(x.better) > 2) console.warn(`! ${at}가 ${sents(x.better)}문장이에요(굵게 한 곳이 든 1~2문장만 남기기)`);
  }));

  const ids = patterns.flatMap(p => [p.id, ...(p.aliases || [])]);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length) throw new Error(`${dir ? dir + '/' : ''}data/patterns.json: id/aliases 중복 ${dup.join(', ')}`);

  const sessions = [], problems = [];
  const sdir = path.join(base, 'sessions');
  const names = fs.existsSync(sdir) ? fs.readdirSync(sdir).filter(f => f.endsWith('.json')).sort() : [];
  for (const name of names) {
    const file = `${dir ? dir + '/' : ''}sessions/${name}`;
    let raw;
    try { raw = JSON.parse(fs.readFileSync(path.join(sdir, name), 'utf8')); }
    catch (e) { problems.push({ file, err: [`JSON 형식 오류: ${e.message}`] }); continue; }
    const { err, warn, s } = checkSession(raw, file);
    if (err.length) problems.push({ file, err }); else sessions.push(s);
    if (warn.length) console.warn(`! ${file}: ${warn.join(' / ')}`);
  }

  // 모닝스페셜 노트 (엄마 몫, 뮤즈가 평일 아침에 쓴다). 읽지 못한 파일은 건너뛰고 경고만. 페이지에는 최근 30개만.
  const mdir = path.join(base, 'morning'), morning = [];
  for (const name of fs.existsSync(mdir) ? fs.readdirSync(mdir).filter(f => f.endsWith('.json')).sort() : []) {
    const file = `${dir ? dir + '/' : ''}morning/${name}`;
    let raw;
    try { raw = JSON.parse(fs.readFileSync(path.join(mdir, name), 'utf8')); } catch (e) { console.warn(`! ${file}: JSON 형식 오류: ${e.message}`); continue; }
    const { err, warn, m } = checkMorning(raw, file);
    if (err.length) console.warn(`! ${file}: ${err.join(' / ')}`); else morning.push(m);
    if (warn.length) console.warn(`! ${file}: ${warn.join(' / ')}`);
  }
  morning.sort((x, y) => (x.date < y.date ? -1 : 1));

  const bundle = { builtAt: new Date().toISOString(), today, config, patterns, materials, notes, rewrites, sessions, problems, morning: morning.slice(-30) };
  const c = compile(bundle, today);

  // 페이지: 그 폴더의 index.html (없으면 맨 위 것). core.js 주소에는 버전을 붙인다.
  const tpl = fs.existsSync(path.join(base, 'index.html')) ? path.join(base, 'index.html') : path.join(root, 'index.html');
  const html = fs.readFileSync(tpl, 'utf8').replace(/from '\.\.?\/core\.js'/, `from '${dir ? '../' : './'}core.js?v=${ver}'`);
  if (!html.includes(`core.js?v=${ver}`)) throw new Error(`${path.relative(root, tpl)}: core.js를 불러오는 줄(from './core.js')을 찾지 못했어요`);
  fs.mkdirSync(path.join(dst, 'data'), { recursive: true });
  fs.writeFileSync(path.join(dst, 'index.html'), html);
  // 페이지가 읽는 묶음은 가볍게: 세션의 한 말(said)은 개수만, 다듬은 말은 카드에 쓰는 것만. 브리프는 위에서 원본으로 만들었다.
  const slim = { ...bundle, sessions: sessions.map(s => ({ ...s, said: [], saidN: s.said.length })),
    rewrites: rewrites.map(r => ({ date: r.date, files: r.files, items: (r.items || []).map(({ q, said, ...x }) => x) })) };
  fs.writeFileSync(path.join(dst, 'data/bundle.json'), JSON.stringify(slim));
  fs.writeFileSync(path.join(dst, 'brief.txt'), makeBrief(c, today, nextFile(bundle, today)));
  fs.copyFileSync(path.join(base, 'MUSE.md'), path.join(dst, 'MUSE.md'));

  console.log(`[${tag}] ${today} 기준 · 세션 ${c.sessions.length}회 ${c.minutes}분 · 패턴 ${c.active.length}개(졸업 ${c.grads.length}) · 오늘 복습 ${c.due.map(p => p.id).join(', ') || '없음'}`);
  if (c.pronNew.length) console.warn(`! [${tag}] 발음 칸이 없는 pron 낱말: ${[...new Set(c.pronNew.map(x => x.word))].join(', ')} (config.json weaknesses에 칸을 만들거나 같은 소리 칸의 words에 더하기)`);
  // 아직 정리하지 않은 것: 세션에서 처음 나온 패턴(patterns.json에 없음), 다듬지 않은 한 말(엄마 몫). 세션 정리 예약 작업이 이 경고를 보고 일한다.
  const fresh = c.patterns.filter(p => p.provisional).map(p => p.id);
  if (fresh.length) console.warn(`! [${tag}] patterns.json에 없는 새 패턴: ${fresh.join(', ')} (name·rule·cat·tip을 정해 추가하거나 기존 패턴 aliases로 합치기)`);
  if (!c.cfg.kid && c.waiting.length) console.warn(`! [${tag}] 다듬지 않은 세션: ${c.waiting.map(s => s.file).join(', ')} (rewrites.json에 더하기)`);
  if (c.unknown.length) console.warn(`! [${tag}] reviews에 문장이 없는 패턴 id: ${c.unknown.join(', ')} (patterns.json에 추가하거나 aliases로 연결)`);
  for (const p of problems) console.error(`✗ ${p.file}: ${p.err.join(' / ')}`);
}
