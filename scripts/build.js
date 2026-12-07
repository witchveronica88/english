// 사용: node scripts/build.js
// sessions/*.json 과 data/*.json 을 묶어 _site/ 에 페이지, data/bundle.json, brief.txt 를 만든다.
// 읽지 못한 세션 파일은 건너뛰고 페이지에 경고로 보여 준다. data/ 파일이 깨지면 빌드를 멈춘다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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
for (const f of ['index.html', 'core.js', 'MUSE.md']) fs.copyFileSync(path.join(root, f), path.join(out, f));
fs.writeFileSync(path.join(out, 'data/bundle.json'), JSON.stringify(bundle));
fs.writeFileSync(path.join(out, 'brief.txt'), makeBrief(c, today, nextFile(bundle, today)));
fs.writeFileSync(path.join(out, '.nojekyll'), '');

console.log(`${today} 기준 · 세션 ${c.sessions.length}회 ${c.minutes}분 · 패턴 ${c.active.length}개(졸업 ${c.grads.length}) · 오늘 복습 ${c.due.map(p => p.id).join(', ') || '없음'}`);
for (const p of problems) console.error(`✗ ${p.file}: ${p.err.join(' / ')}`);
