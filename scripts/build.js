// 사용: node scripts/build.js
// sessions/*.json 과 data/*.json 을 묶어 _site/ 에 페이지, data/bundle.json, brief.txt 를 만든다.
// 읽지 못한 세션 파일은 건너뛰고 페이지에 경고로 보여 준다. data/ 파일이 깨지면 빌드를 멈춘다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { checkSession, compile, makeBrief, kstToday, nextFile } from '../core.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, '_site');
const readJSON = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const today = process.env.TODAY || kstToday();

const config = readJSON('data/config.json');
const patterns = readJSON('data/patterns.json');
const materials = readJSON('data/materials.json');
const notes = readJSON('data/notes.json');

const ids = patterns.flatMap(p => [p.id, ...(p.aliases || [])]);
const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
if (dup.length) throw new Error(`patterns.json: id/aliases 중복 ${dup.join(', ')}`);

const sessions = [], problems = [];
const dir = path.join(root, 'sessions');
for (const name of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
  const file = `sessions/${name}`;
  let raw;
  try { raw = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')); }
  catch (e) { problems.push({ file, err: [`JSON 형식 오류: ${e.message}`] }); continue; }
  const { err, warn, s } = checkSession(raw, file);
  if (err.length) problems.push({ file, err }); else sessions.push(s);
  if (warn.length) console.warn(`! ${file}: ${warn.join(' / ')}`);
}

const bundle = { builtAt: new Date().toISOString(), today, config, patterns, materials, notes, sessions, problems };
const c = compile(bundle, today);

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'data'), { recursive: true });
for (const f of ['core.js', 'MUSE.md']) fs.copyFileSync(path.join(root, f), path.join(out, f));
// core.js가 바뀌면 브라우저가 옛 파일을 쓰지 않게 주소에 버전을 붙인다
const ver = createHash('sha1').update(fs.readFileSync(path.join(root, 'core.js'))).digest('hex').slice(0, 8);
fs.writeFileSync(path.join(out, 'index.html'), fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace("from './core.js'", `from './core.js?v=${ver}'`));
fs.writeFileSync(path.join(out, 'data/bundle.json'), JSON.stringify(bundle));
fs.writeFileSync(path.join(out, 'brief.txt'), makeBrief(c, today, nextFile(bundle, today)));
fs.writeFileSync(path.join(out, '.nojekyll'), '');

console.log(`${today} 기준 · 세션 ${c.sessions.length}회 ${c.minutes}분 · 패턴 ${c.active.length}개(졸업 ${c.grads.length}) · 오늘 복습 ${c.due.map(p => p.id).join(', ') || '없음'}`);
if (c.unknown.length) console.warn(`! reviews에 문장이 없는 패턴 id: ${c.unknown.join(', ')} (patterns.json에 추가하거나 aliases로 연결)`);
for (const p of problems) console.error(`✗ ${p.file}: ${p.err.join(' / ')}`);
