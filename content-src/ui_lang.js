/* =====================================================================
   LANGUAGE LIBRARY — vocab topics (500+/level), stories, connectors, bank
   ===================================================================== */
var DATA = {};
function loadData(name) {
  if (DATA[name]) return Promise.resolve(DATA[name]);
  if (DATA['_p_' + name]) return DATA['_p_' + name];
  var p = fetch('data/' + name + '.json?v=' + (window.DATA_V || '1')).then(function (r) { if (!r.ok) throw new Error('تعذر تحميل المحتوى'); return r.json(); }).then(function (j) { DATA[name] = j; delete DATA['_p_' + name]; return j; });
  p.catch(function () { delete DATA['_p_' + name]; });
  DATA['_p_' + name] = p; return p;
}
function loadingBox(id) { return '<div id="' + id + '" class="empty"><div class="spinner" style="margin:auto"></div><p style="margin-top:12px" class="muted">جاري التحميل…</p></div>'; }
function failBox(id, e) { var b = $(id); if (b) b.innerHTML = '<div class="empty"><span class="ei">⚠️</span>' + esc(e && e.message || 'حدث خطأ') + '<br><br><button class="btn" onclick="rerender()">إعادة المحاولة</button></div>'; }
/* memorised words (local) */
function memKey(n) { return 'ev_mem_L' + n; }
function memSet(n) { try { return JSON.parse(store.get(memKey(n)) || '{}'); } catch (e) { return {}; } }
function memToggle(n, w) { var m = memSet(n); if (m[w]) delete m[w]; else m[w] = 1; store.set(memKey(n), JSON.stringify(m)); return !!m[w]; }
function memCount(n, words) { var m = memSet(n), c = 0; words.forEach(function (x) { if (m[x[0]]) c++; }); return c; }
function wordQuizItems(words, pool, mode) {
  pool = pool && pool.length >= 4 ? pool : words;
  return shuffle(words).map(function (w, i) {
    var m = mode === 'mix' ? ['en', 'ar', 'listen'][i % 3] : mode;
    var others = shuffle(pool.filter(function (x) { return x[0] !== w[0] && x[1] !== w[1]; })).slice(0, 3);
    if (m === 'ar') { var o = shuffle([w[0]].concat(others.map(function (x) { return x[0]; }))); return { q: '🇪🇬 ' + w[1] + ' = ?', o: o, a: o.indexOf(w[0]), say: '', why: w[0] + ' — ' + w[2] }; }
    var o2 = shuffle([w[1]].concat(others.map(function (x) { return x[1]; })));
    if (m === 'listen') return { q: '🎧 استمع للكلمة واختر معناها', o: o2, a: o2.indexOf(w[1]), say: w[0], auto: true, rtl: true, why: w[0] + ' — ' + w[2] };
    return { q: w[0], o: o2, a: o2.indexOf(w[1]), say: w[0], rtl: true, why: w[2] };
  });
}
function practiceQuiz(title, items, kind, ref, back, after) {
  runQuiz({ title: title, items: items, back: back,
    submit: function (ans) { var ok = 0; ans.forEach(function (a, i) { if (a === items[i].a) ok++; }); var pct = Math.round(ok / items.length * 100); return api('completePractice', S.token, kind, ref, pct).then(function (r) { r.percent = pct; r.score = ok; r.total = items.length; r.passed = pct >= 60; return r; }); },
    done: function (r, Q) { upsertLocalProgress(kind.toUpperCase() + '-' + ref, null, r.percent, true); applyUser(r.user); showResult(r, Q, { buttons: (after || '') + '<button class="btn lg" onclick="' + act(function () { go.apply(null, back); }) + '">رجوع</button>' }); } });
}

/* ---------- Vocabulary hub ---------- */
VIEWS.vocab = function () {
  var cnt = [515, 516, 505, 502, 501, 500, 500, 500, 501, 500, 500, 500, 500];
  return '<h1 class="h-title">🧩 مكتبة الكلمات</h1><p class="muted">أكثر من <b>6,500 كلمة وتعبير</b> — 500+ كلمة لكل مستوى، مقسمة على مواضيع، مع النطق والمعنى وجملة مثال، وبطاقات واختبارات.</p>' +
    '<div class="grid g3 stagger" style="margin-top:18px">' +
    '<div class="card hov" onclick="go(\'connectors\')" style="background:linear-gradient(135deg,#6c5ce7,#a29bfe);color:#fff"><div style="font-size:36px">🔗</div><h3>أدوات الربط والانتقال</h3><p class="small" style="opacity:.9">200 أداة + الفرق بينها + تمارين</p></div>' +
    '<div class="card hov" onclick="go(\'bank\')" style="background:linear-gradient(135deg,#00b894,#55efc4);color:#fff"><div style="font-size:36px">🏦</div><h3>بنك اللغة</h3><p class="small" style="opacity:.9">أفعال شاذة، phrasal verbs، كلمات بتتلخبط، أخطاء شائعة</p></div>' +
    '<div class="card hov" onclick="go(\'library\')" style="background:linear-gradient(135deg,#e17055,#fdcb6e);color:#fff"><div style="font-size:36px">📚</div><h3>مكتبة القصص</h3><p class="small" style="opacity:.9">78 قصة وموضوع قراءة بكل المستويات</p></div></div>' +
    '<div class="sec-title">🪜 كلمات المستويات</div><div class="grid g4 stagger">' +
    S.d.curriculum.map(function (l) { var ok = unlocked(l.n), m = Object.keys(memSet(l.n)).length; return '<div class="card hov" style="opacity:' + (ok ? 1 : .5) + '" onclick="' + (ok ? 'go(\'vocabLevel\',' + l.n + ')' : 'toast(\'🔒 مستوى مغلق\')') + '"><div class="row between"><span style="font-size:30px">' + l.icon + '</span>' + (ok ? '<span class="chip ' + (m ? 'g' : '') + '">✓ ' + m + '</span>' : '🔒') + '</div><h3 style="margin-top:8px">المستوى ' + l.n + ' · ' + bd(l.cefr) + '</h3><p class="muted small">' + esc(l.ar) + ' · ' + cnt[l.n] + '+ كلمة</p><div style="margin-top:8px">' + bar(m / cnt[l.n] * 100, grad(l.color)) + '</div></div>'; }).join('') +
    '</div><div class="card hov" style="margin-top:18px" onclick="go(\'ieltsVocab\')"><div class="row"><span style="font-size:34px">🎓</span><div><h3>كلمات IELTS الأكاديمية</h3><p class="muted small">مفردات حسب المواضيع: البيئة، التكنولوجيا، التعليم، الصحة…</p></div></div></div>';
};
VIEWS.vocabLevel = function (n) {
  n = Number(n); var L = lvl(n);
  if (!unlocked(n)) return backBtn('vocab') + '<div class="empty"><span class="ei">🔒</span>هذا المستوى مغلق.</div>';
  return backBtn('vocab', null, 'مكتبة الكلمات') + '<div class="page-head" style="background:' + grad(L.color) + '"><div style="position:relative;z-index:1"><div style="font-size:40px">' + L.icon + '</div><h1 style="font-size:28px">كلمات المستوى ' + n + ' — ' + esc(L.ar) + '</h1><p style="opacity:.92" id="vlSum">…</p></div></div>' +
    '<input class="inp" id="vlSearch" style="margin:16px 0" placeholder="🔎 ابحث عن كلمة في المستوى (عربي أو إنجليزي)…">' +
    '<div id="vlRes"></div>' + loadingBox('vlBox');
};
AFTER.vocabLevel = function (n) {
  n = Number(n);
  loadData('vocab-L' + n).then(function (d) {
    var all = []; d.topics.forEach(function (t) { t.words.forEach(function (w) { all.push(w); }); });
    var m = memSet(n), mc = all.filter(function (w) { return m[w[0]]; }).length;
    $('vlSum').innerHTML = fmtN(all.length) + ' كلمة في ' + d.topics.length + ' موضوع · حفظت ' + mc + ' كلمة ✓';
    $('vlBox').outerHTML = '<div class="grid g3 stagger" id="vlBox">' + d.topics.map(function (t) {
      var c = memCount(n, t.words), p = prog('VTOPIC-L' + n + '-' + t.id);
      return '<div class="card hov" onclick="go(\'vtopic\',\'' + n + '|' + t.id + '\')"><div class="row between"><span style="font-size:32px">' + t.icon + '</span>' + (p ? '<span class="chip g">🎯 ' + p.score + '%</span>' : '') + '</div><h3 style="margin-top:6px">' + esc(t.ar) + '</h3><div class="en muted small" style="text-align:right">' + esc(t.name) + '</div><div class="row between small" style="margin-top:8px"><span class="muted">' + t.words.length + ' كلمة</span><span class="muted">حفظت ' + c + '</span></div><div style="margin-top:6px">' + bar(c / t.words.length * 100) + '</div></div>';
    }).join('') + '<div class="card hov" onclick="go(\'vocabCore\',' + n + ')"><div style="font-size:32px">⭐</div><h3>كلمات الدرس الأساسية</h3><p class="muted small">بطاقات + اختبار المستوى الأساسي</p></div></div>';
    animateUI();
    var si = $('vlSearch'); si.oninput = function () {
      var q = si.value.trim().toLowerCase(); R = R.slice(0, 2000);
      if (q.length < 2) { $('vlRes').innerHTML = ''; return; }
      var hits = all.filter(function (w) { return (w[0] + ' ' + w[1]).toLowerCase().indexOf(q) > -1; }).slice(0, 40);
      $('vlRes').innerHTML = '<div class="card" style="margin-bottom:16px">' + (hits.length ? wordRows(n, hits) : '<div class="empty small">لا نتائج</div>') + '</div>';
    };
  }).catch(function (e) { failBox('vlBox', e); });
};
function wordRows(n, words) {
  var m = memSet(n);
  return words.map(function (w) {
    return '<div class="wrow' + (m[w[0]] ? ' mem' : '') + '"><button class="say" onclick="' + act(function () { speak(w[0]); }) + '">🔊</button><div style="flex:1;min-width:0"><div class="row between" style="gap:8px;flex-wrap:wrap"><b class="en" style="font-size:17px">' + esc(w[0]) + '</b><span style="font-weight:700">' + esc(w[1]) + '</span></div>' +
      (w[2] ? '<div class="en muted small" style="text-align:left;cursor:pointer" onclick="' + act(function () { speak(w[2], { rate: .9 }); }) + '">💬 ' + esc(w[2]) + '</div>' : '') + '</div>' +
      '<button class="memb" title="حفظتها" onclick="' + act(function (e) { var on = memToggle(n, w[0]); var r = e.currentTarget.closest('.wrow'); r.classList.toggle('mem', on); if (on) sfx(true); }) + '">✓</button></div>';
  }).join('');
}
function topicOf(arg) { var p = String(arg).split('|'); return { n: Number(p[0]), id: p[1] }; }
VIEWS.vtopic = function (arg) {
  var t = topicOf(arg), L = lvl(t.n);
  return backBtn('vocabLevel', t.n, 'كلمات المستوى ' + t.n) + loadingBox('vtBox');
};
AFTER.vtopic = function (arg) {
  var a = topicOf(arg), n = a.n;
  loadData('vocab-L' + n).then(function (d) {
    var T = d.topics.filter(function (x) { return x.id === a.id; })[0]; if (!T) throw new Error('الموضوع غير موجود');
    var pool = []; d.topics.forEach(function (x) { pool = pool.concat(x.words); });
    S.vt = { n: n, T: T, pool: pool, filter: 'all' };
    var L = lvl(n), ref = 'L' + n + '-' + T.id;
    var quizBtn = function (mode, label) { return '<button class="btn" onclick="' + act(function () { practiceQuiz(T.icon + ' ' + T.ar, wordQuizItems(T.words.length > 25 ? shuffle(T.words).slice(0, 20) : T.words, pool, mode), 'vtopic', ref, ['vtopic', arg]); }) + '">' + label + '</button>'; };
    $('vtBox').outerHTML = '<div class="page-head" style="background:' + grad(L.color) + '"><div style="position:relative;z-index:1"><div style="font-size:40px">' + T.icon + '</div><h1 style="font-size:28px">' + esc(T.ar) + '</h1><div class="en" style="opacity:.9;text-align:right">' + esc(T.name) + ' · ' + T.words.length + ' words</div></div></div>' +
      '<div class="card" style="margin:16px 0"><div class="row" style="flex-wrap:wrap;gap:8px"><button class="btn green" onclick="' + act(function () { startFlash(n, T, arg); }) + '">🃏 بطاقات</button>' + quizBtn('en', '🇬🇧→🇪🇬 اختبار المعنى') + quizBtn('ar', '🇪🇬→🇬🇧 اختبار عكسي') + quizBtn('listen', '🎧 اختبار استماع') + quizBtn('mix', '🎲 مختلط') +
      '<button class="btn ghost" onclick="' + act(function () { var i = 0, ws = T.words; clearTimers(); (function nx() { if (i >= ws.length || S.view !== 'vtopic') return; speak(ws[i][0], { rate: .85 }).then(function () { i++; S.timers.push(setTimeout(nx, 500)); }); })(); }) + '">▶️ استمع للكل</button><button class="btn ghost" onclick="speechSynthesis.cancel();clearTimers()">⏹</button></div>' +
      '<div class="tabs" style="margin:14px 0 0"><button class="on" data-f="all">الكل</button><button data-f="new">لم أحفظها</button><button data-f="mem">حفظتها ✓</button></div></div>' +
      '<div class="card" id="vtList"></div>';
    var draw = function () { var m = memSet(n), f = S.vt.filter; $('vtList').innerHTML = wordRows(n, T.words.filter(function (w) { return f === 'all' || (f === 'mem' ? m[w[0]] : !m[w[0]]); })) || '<div class="empty small">لا توجد كلمات هنا</div>'; };
    document.querySelectorAll('.tabs [data-f]').forEach(function (b) { b.onclick = function () { document.querySelectorAll('.tabs [data-f]').forEach(function (x) { x.classList.toggle('on', x === b); }); S.vt.filter = b.getAttribute('data-f'); draw(); }; });
    draw();
  }).catch(function (e) { failBox('vtBox', e); });
};
function startFlash(n, T, arg) {
  S.fl = { n: n, words: shuffle(T.words), i: 0, T: T, arg: arg };
  S.view = 'flash';
  $('view').innerHTML = '<div class="fade-up"><button class="back" onclick="' + act(function () { go('vtopic', arg); }) + '">→ ' + esc(T.ar) + '</button><h1 class="h-title">🃏 ' + esc(T.ar) + '</h1><p class="muted">اضغط على البطاقة لقلبها — ثم اختر: حفظتها ✓ أو راجعها لاحقاً</p><div id="flBox" style="margin-top:18px"></div></div>';
  drawFlash();
}
function drawFlash() {
  var F = S.fl, w = F.words[F.i];
  if (!w) { $('flBox').innerHTML = '<div class="result"><div style="font-size:60px">🎉</div><h2 class="h-title">خلصت كل البطاقات!</h2><p class="muted">حفظت ' + memCount(F.n, F.T.words) + ' من ' + F.T.words.length + '</p><div class="row" style="justify-content:center;margin-top:14px"><button class="btn lg" onclick="' + act(function () { go('vtopic', F.arg); }) + '">رجوع للموضوع</button><button class="btn ghost lg" onclick="' + act(function () { startFlash(F.n, F.T, F.arg); }) + '">🔁 مرة أخرى</button></div></div>'; confetti(); return; }
  var memd = !!memSet(F.n)[w[0]];
  $('flBox').innerHTML = '<div class="flip" onclick="this.classList.toggle(\'on\')"><div class="flip-in"><div class="face front"><div class="w en" style="text-align:center">' + esc(w[0]) + '</div><span style="opacity:.8">اضغط للترجمة' + (memd ? ' · ✓ محفوظة' : '') + '</span></div>' +
    '<div class="face back"><div style="font-size:28px;font-weight:900;text-align:center">' + esc(w[1]) + '</div><div class="en" style="text-align:center;font-size:17px">' + esc(w[2]) + '</div></div></div></div>' +
    '<div class="row" style="justify-content:center;margin-top:18px;flex-wrap:wrap"><button class="say" onclick="' + act(function () { speak(w[0]); }) + '">🔊</button><button class="btn ghost" onclick="' + act(function () { F.i++; drawFlash(); }) + '">⏭️ راجعها لاحقاً</button><button class="btn green" onclick="' + act(function () { if (!memSet(F.n)[w[0]]) memToggle(F.n, w[0]); sfx(true); F.i++; drawFlash(); }) + '">✓ حفظتها</button><b class="en">' + (F.i + 1) + ' / ' + F.words.length + '</b></div>';
  speak(w[0]);
}
VIEWS.vocabCore = function (n) {
  var L = lvl(n); S.fc = { words: L.vocab, i: 0, n: n };
  return backBtn('vocabLevel', n, 'كلمات المستوى ' + n) + '<h1 class="h-title">' + L.icon + ' الكلمات الأساسية — المستوى ' + n + '</h1><p class="muted">اضغط على البطاقة لقلبها 🔄</p><div id="fcBox" style="margin-top:20px"></div>';
};
AFTER.vocabCore = function () { renderFC(); };

/* ---------- Stories ---------- */
VIEWS.library = function () {
  return '<h1 class="h-title">📚 مكتبة القصص والقراءة</h1><p class="muted">6 قصص ومواضيع لكل مستوى — اضغط على أي كلمة في النص لترى معناها وتسمع نطقها، واستمع للنص كاملاً، ثم أجب عن الأسئلة.</p><div class="grid g4 stagger" style="margin-top:18px">' +
    S.d.curriculum.map(function (l) { var ok = unlocked(l.n), done = 0; for (var k = 1; k <= 6; k++) if (prog('STORY-L' + l.n + '-S' + k)) done++; return '<div class="card hov" style="opacity:' + (ok ? 1 : .5) + '" onclick="' + (ok ? 'go(\'stories\',' + l.n + ')' : 'toast(\'🔒 مستوى مغلق\')') + '"><div class="row between"><span style="font-size:30px">' + l.icon + '</span>' + (ok ? '<span class="chip ' + (done ? 'g' : '') + '">' + done + '/6</span>' : '🔒') + '</div><h3 style="margin-top:8px">المستوى ' + l.n + ' · ' + bd(l.cefr) + '</h3><p class="muted small">' + esc(l.ar) + '</p><div style="margin-top:8px">' + bar(done / 6 * 100, grad(l.color)) + '</div></div>'; }).join('') + '</div>';
};
VIEWS.stories = function (n) {
  n = Number(n); var L = lvl(n);
  if (!unlocked(n)) return backBtn('library') + '<div class="empty"><span class="ei">🔒</span>هذا المستوى مغلق.</div>';
  return backBtn('level', n, 'المستوى ' + n) + '<h1 class="h-title">📖 قصص ومواضيع المستوى ' + n + '</h1><span class="chip">' + L.icon + ' ' + esc(L.ar) + ' · ' + bd(L.cefr) + '</span>' + loadingBox('stBox');
};
AFTER.stories = function (n) {
  n = Number(n);
  loadData('stories-L' + n).then(function (list) {
    $('stBox').outerHTML = '<div class="grid g3 stagger" style="margin-top:16px">' + list.map(function (s, k) {
      var p = prog('STORY-L' + n + '-S' + (k + 1));
      return '<div class="card hov" onclick="go(\'story\',\'' + n + '|' + k + '\')"><div class="row between"><span style="font-size:34px">' + s.icon + '</span>' + (p ? '<span class="chip ' + (p.score >= 60 ? 'g' : 'r') + '">' + p.score + '%</span>' : '') + '</div><h3 class="en" style="margin-top:8px;text-align:right">' + esc(s.title) + '</h3><p class="muted small">' + esc(s.ar) + '</p><div class="row small muted" style="margin-top:6px;gap:12px"><span>📝 ' + s.words + ' كلمة</span><span>❓ ' + s.questions.length + ' أسئلة</span><span>⏱️ ' + Math.max(1, Math.round(s.words / 120)) + ' د</span></div></div>';
    }).join('') + '</div>';
    animateUI();
  }).catch(function (e) { failBox('stBox', e); });
};
/* dictionary for tap-to-translate (all levels, loaded lazily) */
function loadDict() {
  if (DATA._dict) return Promise.resolve(DATA._dict);
  var ps = []; for (var i = 0; i <= 12; i++) ps.push(loadData('vocab-L' + i).catch(function () { return { topics: [] }; }));
  ps.push(loadData('bank').catch(function () { return {}; }));
  return Promise.all(ps).then(function (all) {
    var D = {};
    var add = function (k, v) { k = String(k).toLowerCase().replace(/\s*\(.*?\)\s*/g, '').trim(); if (k && !D[k]) D[k] = v; };
    all.slice(0, 13).forEach(function (d) { d.topics.forEach(function (t) { t.words.forEach(function (w) { add(w[0], w[1]); w[0].split(/\s*\/\s*/).forEach(function (x) { add(x, w[1]); }); }); }); });
    var b = all[13]; (b.irregular || []).forEach(function (v) { add(v.b, v.ar); v.p.split('/').forEach(function (x) { add(x, v.ar + ' (ماضي ' + v.b + ')'); }); v.pp.split('/').forEach(function (x) { add(x, v.ar + ' (تصريف ثالث ' + v.b + ')'); }); });
    DATA._dict = D; return D;
  });
}
var STOP_AR = { the: 'أداة التعريف (الـ)', a: 'أداة نكرة (واحد/ة)', an: 'أداة نكرة (قبل حرف متحرك)', is: 'يكون (هو/هي)', are: 'يكونون', am: 'أكون', was: 'كان', were: 'كانوا', of: 'من / لـ', to: 'إلى / لكي', i: 'أنا', you: 'أنت', he: 'هو', she: 'هي', it: 'هو/هي (لغير العاقل)', we: 'نحن', they: 'هم', my: 'ـي (ملكية)', your: 'ـك', his: 'ـه (له)', her: 'ـها', its: 'ـه (لغير العاقل)', our: 'ـنا', their: 'ـهم', me: 'ـني', him: 'ـه', us: 'ـنا', them: 'ـهم', at: 'في / عند', by: 'بواسطة / بجانب', not: 'لا / ليس', did: 'فعل (مساعد ماضي)', does: 'يفعل (مساعد)', has: 'لديه / مساعد التام', had: 'كان لديه', will: 'سوف', would: 'كان سـ / لو', can: 'يستطيع', could: 'استطاع / يمكن', should: 'ينبغي', must: 'يجب', may: 'قد / ربما', might: 'قد (احتمال ضعيف)', that: 'أن / ذلك / الذي', which: 'الذي / أي', who: 'مَن / الذي', whom: 'الذي (مفعول)', whose: 'الذي له', there: 'هناك', these: 'هؤلاء / هذه', those: 'أولئك', been: 'كان (تصريف ثالث)', being: 'كونه', so: 'لذلك / جداً', as: 'كـ / بينما / لأن', than: 'من (مقارنة)', into: 'إلى داخل', onto: 'على', from: 'من', for: 'لـ / لمدة', with: 'مع', about: 'عن / حوالي', than_: '' };
function lookupWord(raw, D) {
  var w = raw.toLowerCase().replace(/[’']s$/, '').replace(/[^a-z\-']/g, ''); if (!w) return null;
  var cands = [w, w.replace(/'/g, '')];
  if (/ies$/.test(w)) cands.push(w.slice(0, -3) + 'y');
  if (/es$/.test(w)) cands.push(w.slice(0, -2));
  if (/s$/.test(w)) cands.push(w.slice(0, -1));
  if (/ied$/.test(w)) cands.push(w.slice(0, -3) + 'y');
  if (/ed$/.test(w)) { cands.push(w.slice(0, -2)); cands.push(w.slice(0, -1)); if (/(.)\1ed$/.test(w)) cands.push(w.slice(0, -3)); }
  if (/ing$/.test(w)) { cands.push(w.slice(0, -3)); cands.push(w.slice(0, -3) + 'e'); if (/(.)\1ing$/.test(w)) cands.push(w.slice(0, -4)); }
  if (/ly$/.test(w)) { cands.push(w.slice(0, -2)); if (/ily$/.test(w)) cands.push(w.slice(0, -3) + 'y'); }
  if (/er$/.test(w)) { cands.push(w.slice(0, -2)); cands.push(w.slice(0, -1)); }
  if (/est$/.test(w)) { cands.push(w.slice(0, -3)); cands.push(w.slice(0, -2)); }
  for (var i = 0; i < cands.length; i++) { if (D[cands[i]]) return { w: cands[i], ar: D[cands[i]] }; if (STOP_AR[cands[i]]) return { w: cands[i], ar: STOP_AR[cands[i]] }; }
  return null;
}
function tapText(line) {
  return esc(line).replace(/([A-Za-z][A-Za-z'’\-]*)/g, '<span class="tw">$1</span>');
}
VIEWS.story = function (arg) {
  var a = String(arg).split('|'), n = Number(a[0]);
  return backBtn('stories', n, 'قصص المستوى ' + n) + loadingBox('syBox');
};
AFTER.story = function (arg) {
  var a = String(arg).split('|'), n = Number(a[0]), k = Number(a[1]);
  Promise.all([loadData('stories-L' + n), loadDict()]).then(function (r) {
    var s = r[0][k], D = r[1]; if (!s) throw new Error('القصة غير موجودة');
    var L = lvl(n), ref = 'L' + n + '-S' + (k + 1), next = r[0][k + 1];
    S.sy = { ans: [] };
    $('syBox').outerHTML = '<div class="page-head" style="background:' + grad(L.color) + '"><div style="position:relative;z-index:1"><div style="font-size:40px">' + s.icon + '</div><h1 class="en" style="font-size:28px;text-align:right">' + esc(s.title) + '</h1><p style="opacity:.92">' + esc(s.ar) + ' · المستوى ' + n + ' · ' + s.words + ' كلمة</p></div></div>' +
      '<div class="split" style="margin-top:16px"><div class="card sticky"><div class="row between" style="margin-bottom:10px;flex-wrap:wrap;gap:8px"><b>النص · اضغط على أي كلمة 👆</b><div class="row"><button class="btn sm" id="syPlay">🔊 استمع للنص</button><select class="inp" id="syRate" style="width:auto;padding:6px 10px"><option value=".75">بطيء</option><option value=".9" selected>عادي</option><option value="1.05">سريع</option></select><button class="btn sm ghost" onclick="speechSynthesis.cancel();clearTimers()">⏹</button></div></div>' +
      '<div class="passage" id="syText">' + s.text.map(function (p, i) { return '<p data-i="' + i + '">' + tapText(p) + ' <button class="say sm" style="width:28px;height:28px;font-size:13px" data-p="' + i + '">🔊</button></p>'; }).join('') + '</div><div id="syPop" class="tw-pop hidden"></div></div>' +
      '<div class="card"><h3 style="margin-bottom:10px">❓ أسئلة الفهم</h3>' + s.questions.map(function (q, i) {
        return '<div style="margin-bottom:16px"><div class="en" style="font-weight:700">' + (i + 1) + '. ' + esc(q[0]) + '</div>' + q[1].map(function (o, j) { return '<button class="opt" id="sq' + i + '_' + j + '" style="padding:10px 14px;font-size:15px" onclick="' + act(function () { if (S.sy.done) return; S.sy.ans[i] = j; q[1].forEach(function (_, kk) { $('sq' + i + '_' + kk).classList.toggle('sel', kk === j); }); }) + '"><span class="k">' + 'ABCD'.charAt(j) + '</span>' + esc(o) + '</button>'; }).join('') + '</div>';
      }).join('') + '<button class="btn block lg" id="syBtn">تحقق من إجاباتي ✓</button><div id="syRes"></div></div></div>';
    var paras = s.text;
    var playFrom = function (i) { clearTimers(); try { speechSynthesis.cancel(); } catch (e) {} var rate = Number($('syRate').value); (function nx(j) { if (j >= paras.length || S.view !== 'story') return; document.querySelectorAll('#syText p').forEach(function (p) { p.classList.toggle('reading', Number(p.getAttribute('data-i')) === j); }); speak(paras[j], { rate: rate }).then(function () { S.timers.push(setTimeout(function () { nx(j + 1); }, 350)); }); })(i); };
    $('syPlay').onclick = function () { playFrom(0); };
    document.querySelectorAll('#syText [data-p]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); clearTimers(); speak(paras[Number(b.getAttribute('data-p'))], { rate: Number($('syRate').value) }); }; });
    $('syText').onclick = function (e) {
      var t = e.target; if (!t.classList.contains('tw')) { $('syPop').classList.add('hidden'); return; }
      document.querySelectorAll('.tw.on').forEach(function (x) { x.classList.remove('on'); }); t.classList.add('on');
      var f = lookupWord(t.textContent, D), pop = $('syPop');
      speak(t.textContent);
      pop.innerHTML = '<div class="row between"><b class="en" style="font-size:18px">' + esc(t.textContent) + '</b><button class="icon-btn" style="width:28px;height:28px" onclick="document.getElementById(\'syPop\').classList.add(\'hidden\')">✕</button></div>' +
        (f ? '<div style="font-size:17px;font-weight:800;margin-top:4px">' + esc(f.ar) + '</div>' + (f.w !== t.textContent.toLowerCase() ? '<div class="muted small en" style="text-align:right">← ' + esc(f.w) + '</div>' : '') : '<div class="muted small" style="margin-top:4px">مش موجودة في القاموس — اسأل المدرّس الذكي 🤖</div>') +
        '<button class="btn sm ghost" style="margin-top:8px" onclick="speak(\'' + esc(t.textContent).replace(/'/g, '') + '\')">🔊 انطق</button>';
      var box = $('syText').getBoundingClientRect(), r2 = t.getBoundingClientRect();
      pop.style.top = (r2.bottom - box.top + 8 + $('syText').offsetTop) + 'px';
      pop.style.left = Math.max(8, Math.min(r2.left - box.left, box.width - 230)) + 'px';
      pop.classList.remove('hidden');
    };
    $('syBtn').onclick = function () {
      var ok = 0; S.sy.done = true;
      s.questions.forEach(function (q, i) { var c = q[2], my = S.sy.ans[i]; if (my === c) ok++; q[1].forEach(function (_, kk) { var el = $('sq' + i + '_' + kk); el.disabled = true; el.classList.remove('sel'); if (kk === c) el.classList.add('ok'); else if (kk === my) el.classList.add('no'); }); });
      var pct = Math.round(ok / s.questions.length * 100), b = $('syBtn'); b.disabled = true; sfx(pct >= 60);
      api('completePractice', S.token, 'story', ref, pct).then(function (res) {
        upsertLocalProgress('STORY-' + ref, n, pct, true); applyUser(res.user); xpFloat(res.xpGained); if (pct >= 60) confetti();
        $('syRes').innerHTML = feedbackHtml(pct >= 60, undefined, 'نتيجتك: ' + ok + '/' + s.questions.length + ' (' + pct + '%)') + '<div class="row" style="margin-top:10px"><button class="btn ghost" onclick="go(\'story\',\'' + n + '|' + k + '\')">🔁 إعادة</button>' + (next ? '<button class="btn" onclick="go(\'story\',\'' + n + '|' + (k + 1) + '\')">القصة التالية ←</button>' : '') + '</div>';
        b.remove();
      }).catch(function (e) { b.disabled = false; S.sy.done = false; toast(e.message, 'no'); });
    };
  }).catch(function (e) { failBox('syBox', e); });
};

/* ---------- Connectors ---------- */
var REG_AR = { n: 'عام', f: 'رسمي', i: 'كلامي' };
VIEWS.connectors = function () { return '<h1 class="h-title">🔗 أدوات الربط والانتقال</h1><p class="muted">Linking words & transitions: كل أداة بمعناها وطريقة استخدامها ومثال، ثم الفرق بين الأدوات المتشابهة، وتمارين.</p>' + loadingBox('cnBox'); };
AFTER.connectors = function () {
  loadData('connectors').then(function (C) {
    $('cnBox').outerHTML = '<div class="card hov" style="margin:16px 0;background:linear-gradient(135deg,#6c5ce7,#fd79a8);color:#fff" onclick="' + act(function () { practiceQuiz('🔗 اختبار أدوات الربط الشامل', shuffle(C.quiz.concat(cmpQuizAll(C))).slice(0, 20).map(function (x) { return { q: x.q, o: x.o, a: x.a, why: x.why }; }), 'connectors', 'mixed', ['connectors']); }) + '"><div class="row"><span style="font-size:40px">🎯</span><div><h3>اختبار شامل (20 سؤال عشوائي)</h3><p class="small" style="opacity:.9">من كل الأدوات والمقارنات</p></div></div></div>' +
      '<div class="sec-title">⚖️ الفرق بين الأدوات المتشابهة</div><div class="grid g3 stagger">' + C.compare.map(function (c) { var p = prog('CONNECTORS-' + c.id); return '<div class="card hov" onclick="go(\'cmp\',\'' + c.id + '\')"><div class="row between"><span style="font-size:28px">⚖️</span>' + (p ? '<span class="chip g">' + p.score + '%</span>' : '') + '</div><h3 class="en" style="margin-top:6px;text-align:right;font-size:16px">' + esc(c.title) + '</h3><p class="muted small">' + c.quiz.length + ' تمارين</p></div>'; }).join('') + '</div>' +
      '<div class="sec-title">📂 الأدوات حسب الوظيفة</div><div class="grid g4 stagger">' + C.groups.map(function (g) { var p = prog('CONNECTORS-' + g.id); return '<div class="card hov" onclick="go(\'cgroup\',\'' + g.id + '\')"><div class="row between"><span style="font-size:30px">' + g.icon + '</span>' + (p ? '<span class="chip g">' + p.score + '%</span>' : '') + '</div><h3 style="margin-top:6px">' + esc(g.ar) + '</h3><div class="en muted small" style="text-align:right">' + esc(g.name) + ' · ' + g.items.length + '</div></div>'; }).join('') + '</div>';
    animateUI();
  }).catch(function (e) { failBox('cnBox', e); });
};
function cmpQuizAll(C) { var a = []; C.compare.forEach(function (c) { a = a.concat(c.quiz); }); return a; }
function connectorQuizFromGroup(C, g) {
  // gap-fill: blank the connector in its own example, distractors from other groups
  var others = []; C.groups.forEach(function (x) { if (x.id !== g.id) x.items.forEach(function (it) { if (!/\.\.\./.test(it.w)) others.push(it.w.split(' / ')[0]); }); });
  var items = [];
  g.items.forEach(function (it) {
    var w = it.w.split(' / ')[0].split(' (')[0]; if (/\.\.\./.test(w)) return;
    var re = new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i'), m = it.ex.match(re); if (!m) return;
    var q = it.ex.replace(re, '_____'), o = shuffle([m[0]].concat(shuffle(others).filter(function (x) { return x.toLowerCase() !== w.toLowerCase(); }).slice(0, 2).map(function (x) { return /^[A-Z]/.test(m[0]) ? x.charAt(0).toUpperCase() + x.slice(1) : x; })));
    items.push({ q: q, o: o, a: o.indexOf(m[0]), why: it.w + ' = ' + it.ar + ' — ' + it.use });
  });
  return shuffle(items).slice(0, 12);
}
VIEWS.cgroup = function (id) { return backBtn('connectors', null, 'أدوات الربط') + loadingBox('cgBox'); };
AFTER.cgroup = function (id) {
  loadData('connectors').then(function (C) {
    var g = C.groups.filter(function (x) { return x.id === id; })[0]; if (!g) throw new Error('غير موجود');
    $('cgBox').outerHTML = '<h1 class="h-title">' + g.icon + ' ' + esc(g.ar) + ' <span class="en muted" style="font-size:18px">' + esc(g.name) + '</span></h1><p class="muted">' + esc(g.desc) + '</p>' +
      '<div class="row" style="margin:14px 0"><button class="btn green" onclick="' + act(function () { var it = connectorQuizFromGroup(C, g); if (it.length < 3) { toast('لا توجد تمارين كافية'); return; } practiceQuiz(g.icon + ' ' + g.ar, it, 'connectors', g.id, ['cgroup', id]); }) + '">🎯 تمرّن على هذه الأدوات</button></div>' +
      '<div class="card"><table class="tbl"><thead><tr><th>الأداة</th><th>المعنى</th><th>الاستخدام</th><th>مثال</th></tr></thead><tbody>' + g.items.map(function (it) {
        return '<tr><td class="en" style="text-align:left"><b>' + esc(it.w) + '</b><br><span class="chip ' + (it.reg === 'f' ? 'p' : it.reg === 'i' ? 'y' : '') + '" style="font-size:11px;padding:2px 8px">' + REG_AR[it.reg] + '</span></td><td>' + esc(it.ar) + '</td><td class="small">' + mix(it.use) + '</td><td class="en small" style="text-align:left;cursor:pointer" onclick="' + act(function () { speak(it.ex); }) + '">🔊 ' + esc(it.ex) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }).catch(function (e) { failBox('cgBox', e); });
};
VIEWS.cmp = function (id) { return backBtn('connectors', null, 'أدوات الربط') + loadingBox('cmBox'); };
AFTER.cmp = function (id) {
  loadData('connectors').then(function (C) {
    var c = C.compare.filter(function (x) { return x.id === id; })[0]; if (!c) throw new Error('غير موجود');
    $('cmBox').outerHTML = '<h1 class="h-title en" style="text-align:right;font-size:24px">⚖️ ' + esc(c.title) + '</h1>' +
      '<div class="grid g2" style="margin-top:14px">' + c.items.map(function (it) { return '<div class="card"><h3 class="en" style="text-align:left;color:var(--p)">' + esc(it.w) + '</h3><p style="margin:6px 0">' + mix(it.rule) + '</p><div class="en small" style="text-align:left;cursor:pointer;background:var(--bg2);padding:10px;border-radius:12px" onclick="' + act(function () { speak(it.ex); }) + '">🔊 ' + esc(it.ex) + '</div></div>'; }).join('') + '</div>' +
      '<div class="card" style="margin-top:16px;border:2px dashed var(--p)"><b>💡 القاعدة الذهبية:</b> ' + mix(c.tip) + '</div>' +
      '<div class="row" style="justify-content:center;margin-top:18px"><button class="btn lg green" onclick="' + act(function () { practiceQuiz('⚖️ ' + c.title, shuffle(c.quiz).map(function (x) { return { q: x.q, o: x.o, a: x.a, why: x.why }; }), 'connectors', c.id, ['cmp', id]); }) + '">🎯 ابدأ التمرين (' + c.quiz.length + ')</button></div>';
  }).catch(function (e) { failBox('cmBox', e); });
};

/* ---------- Language bank ---------- */
VIEWS.bank = function () { return '<h1 class="h-title">🏦 بنك اللغة</h1><p class="muted">مراجع سريعة وتمارين لأهم الأشياء اللي بتفرق في مستواك.</p>' + loadingBox('bkBox'); };
AFTER.bank = function () {
  loadData('bank').then(function (B) {
    var cards = [['irregular', '🔤', 'الأفعال الشاذة', B.irregular.length + ' فعل بتصريفاتها الثلاثة'], ['phrasal', '🔗', 'Phrasal Verbs', B.phrasal.length + ' فعل مركب من كل المستويات'], ['confusing', '🤔', 'كلمات بتتلخبط', B.confusing.length + ' زوج: lend/borrow، say/tell…'], ['mistakes', '🚫', 'أخطاء شائعة للعرب', B.mistakes.length + ' خطأ وتصحيحه'], ['prepositions', '📍', 'حروف الجر', 'in / on / at وغيرها بالأمثلة']];
    $('bkBox').outerHTML = '<div class="grid g3 stagger" style="margin-top:16px">' + cards.map(function (c) { var p = prog('BANK-' + c[0]); return '<div class="card hov" onclick="go(\'bankSec\',\'' + c[0] + '\')"><div class="row between"><span style="font-size:36px">' + c[1] + '</span>' + (p ? '<span class="chip g">' + p.score + '%</span>' : '') + '</div><h3 style="margin-top:6px">' + c[2] + '</h3><p class="muted small">' + c[3] + '</p></div>'; }).join('') + '</div>';
    animateUI();
  }).catch(function (e) { failBox('bkBox', e); });
};
VIEWS.bankSec = function (sec) { return backBtn('bank', null, 'بنك اللغة') + loadingBox('bsBox'); };
AFTER.bankSec = function (sec) {
  loadData('bank').then(function (B) {
    var h = '', quiz = null, title = '';
    if (sec === 'irregular') {
      title = '🔤 الأفعال الشاذة';
      var PAT = { AAA: 'الثلاثة متشابهة (cut-cut-cut)', ABB: 'الماضي = التصريف الثالث (buy-bought-bought)', ABA: 'الأول = الثالث (come-came-come)', ABC: 'الثلاثة مختلفة (go-went-gone)' };
      h = '<input class="inp" id="bkQ" style="margin:12px 0" placeholder="🔎 ابحث عن فعل…"><div class="tabs" id="bkTabs"><button class="on" data-p="">الكل</button>' + Object.keys(PAT).map(function (k) { return '<button data-p="' + k + '" title="' + PAT[k] + '">' + k + '</button>'; }).join('') + '</div><p class="muted small" id="bkPat"></p><div class="card"><table class="tbl"><thead><tr><th>المصدر</th><th>الماضي</th><th>التصريف الثالث</th><th>المعنى</th></tr></thead><tbody id="bkT"></tbody></table></div>';
      quiz = function () { return shuffle(B.irregular).slice(0, 15).map(function (v, i) { var askP = i % 2 === 0, right = askP ? v.p : v.pp, wrongs = shuffle([v.b, askP ? v.pp : v.p, v.b + 'ed', (askP ? v.pp : v.p) + 'ed']).filter(function (x) { return x !== right; }); var o = shuffle([right].concat(wrongs.filter(function (x, j, arr) { return arr.indexOf(x) === j; }).slice(0, 3))); return { q: v.b + ' → ' + (askP ? 'Past simple?' : 'Past participle?'), o: o, a: o.indexOf(right), say: v.b, why: v.b + ' – ' + v.p + ' – ' + v.pp + ' (' + v.ar + ')' }; }); };
      setTimeout(function () {
        var pat = '', draw = function () { var q = ($('bkQ').value || '').toLowerCase(); $('bkT').innerHTML = B.irregular.filter(function (v) { return (!pat || v.pat === pat) && (!q || (v.b + ' ' + v.p + ' ' + v.pp + ' ' + v.ar).toLowerCase().indexOf(q) > -1); }).map(function (v) { return '<tr style="cursor:pointer" onclick="speak(\'' + v.b + ', ' + v.p.replace('/', ', ') + ', ' + v.pp.replace('/', ', ') + '\',{rate:.8})"><td class="en"><b>' + v.b + '</b></td><td class="en">' + v.p + '</td><td class="en">' + v.pp + '</td><td>' + esc(v.ar) + '</td></tr>'; }).join(''); $('bkPat').textContent = pat ? PAT[pat] : 'اضغط على أي صف لتسمع التصريفات 🔊'; };
        $('bkQ').oninput = draw; document.querySelectorAll('#bkTabs button').forEach(function (b) { b.onclick = function () { document.querySelectorAll('#bkTabs button').forEach(function (x) { x.classList.toggle('on', x === b); }); pat = b.getAttribute('data-p'); draw(); }; }); draw();
      });
    } else if (sec === 'phrasal') {
      title = '🔗 Phrasal Verbs';
      h = '<input class="inp" id="bkQ" style="margin:12px 0" placeholder="🔎 ابحث: give up، يستسلم…"><div class="card" id="bkL"></div>';
      quiz = function () { return wordQuizItems(shuffle(B.phrasal).slice(0, 15).map(function (p) { return [p.w, p.ar, p.ex]; }), B.phrasal.map(function (p) { return [p.w, p.ar, p.ex]; }), 'en'); };
      setTimeout(function () { var draw = function () { var q = ($('bkQ').value || '').toLowerCase(); var L = B.phrasal.filter(function (p) { return !q || (p.w + ' ' + p.ar).toLowerCase().indexOf(q) > -1; }); $('bkL').innerHTML = L.slice(0, 300).map(function (p) { return '<div class="wrow"><button class="say" onclick="speak(\'' + esc(p.w).replace(/'/g, '') + '\')">🔊</button><div style="flex:1"><div class="row between"><b class="en">' + esc(p.w) + '</b><span>' + esc(p.ar) + '</span></div><div class="en muted small" style="text-align:left">💬 ' + esc(p.ex) + ' <span class="chip" style="font-size:10px;padding:1px 6px">L' + p.lv + '</span></div></div></div>'; }).join('') || '<div class="empty small">لا نتائج</div>'; }; $('bkQ').oninput = draw; draw(); });
    } else if (sec === 'confusing') {
      title = '🤔 كلمات بتتلخبط';
      h = '<div class="grid g2" style="margin-top:12px">' + B.confusing.map(function (c) { return '<div class="card"><h3 class="en" style="text-align:left;color:var(--p)">' + esc(c.t) + '</h3><p style="margin:6px 0">' + mix(c.rule) + '</p><div class="en small" style="text-align:left;background:var(--bg2);padding:10px;border-radius:12px;cursor:pointer" onclick="speak(this.textContent.replace(\'🔊\',\'\'))">🔊 ' + esc(c.ex) + '</div></div>'; }).join('') + '</div>';
      quiz = function () { return shuffle(B.confusing).slice(0, 15).map(function (c) { return { q: c.q.q, o: c.q.o, a: c.q.a, why: c.t + ': ' + c.rule }; }); };
    } else if (sec === 'mistakes') {
      title = '🚫 أخطاء شائعة';
      h = '<div class="card" style="margin-top:12px">' + B.mistakes.map(function (m) { return '<div style="padding:12px 0;border-bottom:1px solid var(--border)"><div class="en" style="text-align:left;color:var(--red)">❌ <s>' + esc(m.wrong) + '</s></div><div class="en" style="text-align:left;color:var(--green);font-weight:700;cursor:pointer" onclick="speak(this.textContent.replace(\'✅\',\'\'))">✅ ' + esc(m.right) + '</div><div class="small muted">💡 ' + mix(m.why) + '</div></div>'; }).join('') + '</div>';
      quiz = function () { return shuffle(B.mistakes).slice(0, 15).map(function (m) { var o = shuffle([m.right.split(' / ')[0], m.wrong]); return { q: 'أي جملة صحيحة؟', o: o, a: o.indexOf(m.right.split(' / ')[0]), say: '', why: m.why }; }); };
    } else if (sec === 'prepositions') {
      title = '📍 حروف الجر';
      var TY = { time: '⏰ الزمن', place: '📍 المكان', movement: '➡️ الحركة', transport: '🚌 المواصلات', other: '🔹 أخرى' };
      h = Object.keys(TY).map(function (t) { var L = B.prepositions.filter(function (p) { return p.type === t; }); return L.length ? '<div class="sec-title">' + TY[t] + '</div><div class="card"><table class="tbl"><tbody>' + L.map(function (p) { return '<tr><td class="en" style="width:150px"><b>' + esc(p.p) + '</b></td><td>' + esc(p.ar) + '</td><td class="en small" style="text-align:left">' + esc(p.ex) + '</td></tr>'; }).join('') + '</tbody></table></div>' : ''; }).join('');
      var PQ = [['I was born ___ 1998.', ['in', 'on', 'at'], 0], ['The meeting is ___ Monday.', ['in', 'on', 'at'], 1], ['See you ___ 7 o\'clock.', ['in', 'on', 'at'], 2], ['She lives ___ Cairo.', ['in', 'on', 'at'], 0], ['The picture is ___ the wall.', ['in', 'on', 'at'], 1], ['Wait for me ___ the bus stop.', ['in', 'on', 'at'], 2], ['I go to work ___ bus.', ['by', 'on', 'with'], 0], ['I walk to school ___ foot.', ['by', 'on', 'in'], 1], ["I've lived here ___ 2015.", ['for', 'since', 'from'], 1], ["I've lived here ___ ten years.", ['for', 'since', 'during'], 0], ['We swim ___ the summer.', ['in', 'on', 'at'], 0], ['I sleep ___ night.', ['in', 'on', 'at'], 2], ['Please finish it ___ Friday.', ['by', 'until', 'since'], 0], ['We walked ___ the river.', ['along', 'into', 'onto'], 0], ['He jumped ___ the pool.', ['into', 'on', 'at'], 0], ['The car went ___ the tunnel.', ['through', 'across', 'over'], 0], ['There is a bridge ___ the Nile.', ['over', 'under', 'into'], 0], ['My birthday is ___ 5 May.', ['in', 'on', 'at'], 1]];
      quiz = function () { return shuffle(PQ).slice(0, 15).map(function (x) { return { q: x[0], o: x[1], a: x[2] }; }); };
    } else throw new Error('قسم غير معروف');
    $('bsBox').outerHTML = '<div class="row between" style="flex-wrap:wrap"><h1 class="h-title">' + title + '</h1><button class="btn green" id="bkQuiz">🎯 تمرين (15 سؤال)</button></div>' + h;
    $('bkQuiz').onclick = function () { practiceQuiz(title, quiz(), 'bank', sec, ['bankSec', sec]); };
  }).catch(function (e) { failBox('bsBox', e); });
};
