// Builds app/www from app/src + shared content (app/shared/data, supabase content.js) + bundled vendor libs/fonts.
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
const here = path.dirname(url.fileURLToPath(import.meta.url)), root = path.join(here, '..'), www = path.join(here, 'www');
const cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); };
const cpDir = (a, b) => { fs.mkdirSync(b, { recursive: true }); for (const f of fs.readdirSync(a)) { const s = path.join(a, f), d = path.join(b, f); fs.statSync(s).isDirectory() ? cpDir(s, d) : cp(s, d); } };
fs.rmSync(www, { recursive: true, force: true }); fs.mkdirSync(www, { recursive: true });
cpDir(path.join(here, 'src'), www);
cp(path.join(root, 'app/shared/admin.html'), path.join(www, 'admin.html'));
cp(path.join(root, 'app/shared/config.js'), path.join(www, 'config.js'));
cpDir(path.join(root, 'app/shared/data'), path.join(www, 'data'));
cpDir(path.join(root, 'app/shared/icons'), path.join(www, 'icons'));
const nm = path.join(here, 'node_modules');
cp(path.join(nm, '@supabase/supabase-js/dist/umd/supabase.js'), path.join(www, 'vendor/supabase.js'));
cp(path.join(nm, 'chart.js/dist/chart.umd.js'), path.join(www, 'vendor/chart.umd.js'));
let css = '';
for (const w of [400, 500, 600, 700, 800]) { const f = `plus-jakarta-sans-latin-${w}-normal.woff2`; cp(path.join(nm, '@fontsource/plus-jakarta-sans/files', f), path.join(www, 'fonts', f)); css += `@font-face{font-family:'Plus Jakarta Sans';font-style:normal;font-weight:${w};font-display:swap;src:url(${f}) format('woff2')}\n`; }
for (const w of [400, 500, 600, 700]) { for (const sub of ['arabic', 'latin']) { const f = `ibm-plex-sans-arabic-${sub}-${w}-normal.woff2`; const s = path.join(nm, '@fontsource/ibm-plex-sans-arabic/files', f); if (!fs.existsSync(s)) continue; cp(s, path.join(www, 'fonts', f)); css += `@font-face{font-family:'IBM Plex Sans Arabic';font-style:normal;font-weight:${w};font-display:swap;src:url(${f}) format('woff2')${sub === 'arabic' ? ';unicode-range:U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC' : ''}}\n`; } }
fs.writeFileSync(path.join(www, 'fonts/fonts.css'), css);
// Bundled course content (so lessons work offline). Answers for placement/IELTS tests stay on the server.
const C = await import(url.pathToFileURL(path.join(root, 'supabase/functions/api/content.js')).href);
const strip = (t) => { const c = JSON.parse(JSON.stringify(t)); c.questions = c.questions.map((x) => ({ type: x.type, q: x.q, o: x.o })); return c; };
const I = C.IELTS;
const content = {
  curriculum: C.CURRICULUM.map((l) => ({ n: l.n, name: l.name, cefr: l.cefr, ar: l.ar, icon: l.icon, color: l.color, desc: l.desc, vocab: l.vocab, lessons: l.lessons, reading: C.LEVEL_READING[l.n] || null })),
  ieltsContent: { guide: I.guide, listening: I.listening.map(strip), reading: I.reading.map(strip), writing: I.writing, speaking: I.speaking, vocab: I.vocab, strategies: I.strategies, drills: I.drills, descriptors: I.descriptors, langBank: I.langBank },
  placement: C.PLACEMENT.map((p) => ({ q: p[0], o: p[1], level: p[3] })),
  readingKeys: C.LEVEL_READING.map((r) => r ? r.questions.map((q) => q[2]) : null)
};
fs.writeFileSync(path.join(www, 'data/content.json'), JSON.stringify(content));
const v = new Date().toISOString().replace(/\D/g, '').slice(0, 12);
const idx = path.join(www, 'index.html'); fs.writeFileSync(idx, fs.readFileSync(idx, 'utf8').replace(/__BUILD__/g, v));
console.log('www built', v, (fs.statSync(path.join(www, 'data/content.json')).size / 1024 | 0) + 'KB content');
