// 사용: node scripts/build.js
// 엄마(저장소 맨 위)와 아이(kid/) 두 사람 몫을 각각 묶어 _site/ 와 _site/kid/ 에 페이지, data/bundle.json, brief.txt 를 만든다.
// 두 페이지는 index.html 과 core.js 를 같이 쓰고, 다른 점은 각자의 data/config.json 으로 정한다.
// 읽지 못한 세션 파일은 건너뛰고 페이지에 경고로 보여 준다. data/ 파일이 깨지면 빌드를 멈춘다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { checkSession, compile, makeBrief, kstToday, nextFile } from '../core.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, '_site');
const today = process.env.TODAY || kstToday();
const LEARNERS = ['', 'kid']; // 저장소 안의 폴더: '' = 맨 위(엄마), 'kid' = 아이

// core.js가 바뀌면 브라우저가 옛 파일을 쓰지 않게 주소에 버전을 붙인다
const core = fs.readFileSync(path.join(root, 'core.js'));
const ver = createHash('sha1').update(core).digest('hex').slice(0, 8);
const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'core.js'), core);
fs.writeFileSync(path.join(out, '.nojekyll'), '');

const escHtml = t => String(t).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
for (const dir of LEARNERS) build(dir);

function build(dir) {
  const base = path.join(root, dir), dst = path.join(out, dir), tag = dir || 'main';
  const readJSON = f => JSON.parse(fs.readFileSync(path.join(base, f), 'utf8'));
  const config = readJSON('data/config.json');
  const patterns = readJSON('data/patterns.json');
  const materials = readJSON('data/materials.json');
  const notes = readJSON('data/notes.json');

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

  const bundle = { builtAt: new Date().toISOString(), today, config, patterns, materials, notes, sessions, problems };
  const c = compile(bundle, today);

  // 페이지: 제목·색은 빌드 때 넣어서 불러오는 동안 다른 제목이 보이지 않게
  let html = page.replace("from './core.js'", `from '${dir ? '../' : './'}core.js?v=${ver}'`);
  if (config.title) html = html.replace('<title>영어 말하기</title>', `<title>${escHtml(config.title)}</title>`).replace('<span id="brandName">영어 말하기</span>', `<span id="brandName">${escHtml(config.title)}</span>`);
  if (config.look) html = html.replace('<body>', `<body class="${escHtml(config.look)}">`).replace('<meta name="theme-color" content="#23347f">', `<meta name="theme-color" content="${escHtml(config.themeColor || '#23347f')}">`);
  fs.mkdirSync(path.join(dst, 'data'), { recursive: true });
  fs.writeFileSync(path.join(dst, 'index.html'), html);
  fs.writeFileSync(path.join(dst, 'data/bundle.json'), JSON.stringify(bundle));
  fs.writeFileSync(path.join(dst, 'brief.txt'), makeBrief(c, today, nextFile(bundle, today)));
  fs.copyFileSync(path.join(base, 'MUSE.md'), path.join(dst, 'MUSE.md'));

  console.log(`[${tag}] ${today} 기준 · 세션 ${c.sessions.length}회 ${c.minutes}분 · 패턴 ${c.active.length}개(졸업 ${c.grads.length}) · 오늘 복습 ${c.due.map(p => p.id).join(', ') || '없음'}`);
  if (c.unknown.length) console.warn(`! [${tag}] reviews에 문장이 없는 패턴 id: ${c.unknown.join(', ')} (patterns.json에 추가하거나 aliases로 연결)`);
  for (const p of problems) console.error(`✗ ${p.file}: ${p.err.join(' / ')}`);
}
