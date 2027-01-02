// Builds app/www from app/src + shared content (app/shared/data, supabase content.js) + bundled vendor libs/fonts.
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
const here = path.dirname(url.fileURLToPath(import.meta.url)), root = path.join(here, '..'), www = path.join(here, 'www');
const cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); };
const cpDir = (a, b) => { fs.mkdirSync(b, { recursive: true }); for (const f of fs.readdirSync(a)) { const s = path.join(a, f), d = path.join(b, f); fs.statSync(s).isDirectory() ? cpDir(s, d) : cp(s, d); } };
fs.rmSync(www, { recursive: true, force: true }); fs.mkdirSync(www, { recursive: true });
cpDir(path.join(here, 'src'), www);
fs.writeFileSync(path.join(www, 'config.js'), "window.CONFIG = { SUPABASE_URL: 'https://local.engliverse', SUPABASE_ANON_KEY: 'local' };\n");
for (const f of ['core.js', 'content.js']) cp(path.join(root, 'supabase/functions/api', f), path.join(www, 'backend', f));
cpDir(path.join(root, 'app/shared/data'), path.join(www, 'data'));
cpDir(path.join(root, 'app/shared/icons'), path.join(www, 'icons'));
const nm = path.join(here, 'node_modules');
cp(path.join(nm, 'chart.js/dist/chart.umd.js'), path.join(www, 'vendor/chart.umd.js'));
let css = '';
for (const w of [400, 500, 600, 700]) { const f = `ibm-plex-sans-latin-${w}-normal.woff2`; cp(path.join(nm, '@fontsource/ibm-plex-sans/files', f), path.join(www, 'fonts', f)); css += `@font-face{font-family:'IBM Plex Sans';font-style:normal;font-weight:${w};font-display:swap;src:url(${f}) format('woff2')}\n`; }
for (const w of [400, 500, 600, 700]) { for (const sub of ['arabic', 'latin']) { const f = `ibm-plex-sans-arabic-${sub}-${w}-normal.woff2`; const s = path.join(nm, '@fontsource/ibm-plex-sans-arabic/files', f); if (!fs.existsSync(s)) continue; cp(s, path.join(www, 'fonts', f)); css += `@font-face{font-family:'IBM Plex Sans Arabic';font-style:normal;font-weight:${w};font-display:swap;src:url(${f}) format('woff2')${sub === 'arabic' ? ';unicode-range:U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC' : ''}}\n`; } }
fs.writeFileSync(path.join(www, 'fonts/fonts.css'), css);
const v = new Date().toISOString().replace(/\D/g, '').slice(0, 12);
const idx = path.join(www, 'index.html'); fs.writeFileSync(idx, fs.readFileSync(idx, 'utf8').replace(/__BUILD__/g, v));
console.log('www built', v);
