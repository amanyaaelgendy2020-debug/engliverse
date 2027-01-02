/* =====================================================================
   EngliVerse — standalone Android app layer
   Runs entirely on the phone: no account, no internet, no AI.
   Adds the app shell (app bar, tabs, full-screen exercises), the course
   plan, a daily target, spaced-repetition review and native speech.
   ===================================================================== */
var NATIVE = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
var NP = (window.Capacitor && Capacitor.Plugins) || {};
var APP_BUILD = window.APP_BUILD || 'dev';

/* ---------------- helpers ---------------- */
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function dayNum(d) { d = d || new Date(); return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 864e5); }
function uid() { return (S.d && S.d.user && S.d.user.id) || 'me'; }
function jget(k, def) { try { var v = store.get(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
function jset(k, v) { try { store.set(k, JSON.stringify(v)); } catch (e) {} }
var ICON = {
  course: '<path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/><path d="M8 7h6"/>',
  review: '<path d="M20 11a8 8 0 0 0-14.9-4"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.9 4"/><path d="M20 20v-4h-4"/>',
  library: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  ielts: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
  profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  chev: '<path d="M9 6l6 6-6 6"/>', check: '<path d="M5 12l5 5L20 7"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'
};
function svg(n, s) { return '<svg class="svi" width="' + (s || 22) + '" height="' + (s || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICON[n] + '</svg>'; }

/* ---------------- formal presentation ---------------- */
grad = function () { return 'var(--p)'; };
confetti = function () {};
sfx = function () {};
xpFloat = function () {};
var EMOJI = /(?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:\uFE0F|\u20E3|\u200D(?:\p{Extended_Pictographic}|\p{Regional_Indicator}))*\uFE0F?[ \u00A0]?/gu;
function stripNode(n) {
  if (n.nodeType === 3) { var t = n.nodeValue; if (t) { var c = t.replace(EMOJI, ''); if (c !== t) n.nodeValue = c; } return; }
  if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE' || n.namespaceURI === 'http://www.w3.org/2000/svg') return;
  if (n.placeholder) { var p = n.placeholder.replace(EMOJI, ''); if (p !== n.placeholder) n.placeholder = p; }
  for (var c2 = n.firstChild; c2; c2 = c2.nextSibling) stripNode(c2);
}
new MutationObserver(function (ms) { ms.forEach(function (m) { if (m.type === 'characterData') stripNode(m.target); else m.addedNodes.forEach(stripNode); }); })
  .observe(document.documentElement, { childList: true, subtree: true, characterData: true });
document.addEventListener('DOMContentLoaded', function () { stripNode(document.body); });

/* =====================================================================
   DAILY TARGET & STUDY RECORD
   ===================================================================== */
var GOALS = [[10, 'Light'], [20, 'Standard'], [30, 'Intensive'], [50, 'Advanced']];
function goalGet() { return Number(store.get('ev_goal_' + uid()) || 20); }
function daysGet() { return jget('ev_days_' + uid(), {}); }
function todayXp() { return daysGet()[dayKey()] || 0; }
function streakCount() {
  var days = daysGet(), d = new Date(), n = 0;
  if (!days[dayKey(d)]) d.setDate(d.getDate() - 1);
  while (days[dayKey(d)] > 0) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function trackXp(r) {
  if (!r || typeof r.xpGained !== 'number' || r.xpGained <= 0 || !S.d) return;
  var days = daysGet(), k = dayKey(), before = days[k] || 0, g = goalGet();
  days[k] = before + r.xpGained;
  var keys = Object.keys(days).sort(); while (keys.length > 400) delete days[keys.shift()];
  jset('ev_days_' + uid(), days); renderTop();
  if (before < g && days[k] >= g) setTimeout(function () { toast('Daily target achieved: ' + days[k] + ' points today.', 'ok'); }, 1600);
}
var _netApi = api;
api = function (fn) {
  if (fn === 'getLeaderboard') return Promise.resolve([]);
  return _netApi.apply(null, arguments).then(function (d) { trackXp(d); return d; });
};
function weekHtml() {
  var days = daysGet(), d = new Date(), out = []; d.setDate(d.getDate() - 6);
  for (var i = 0; i < 7; i++) { var on = days[dayKey(d)] > 0; out.push('<div>' + ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] + '<i class="' + (on ? 'on' : '') + '">' + (on ? svg('check', 14) : '') + '</i></div>'); d.setDate(d.getDate() + 1); }
  return '<div class="week">' + out.join('') + '</div>';
}

/* =====================================================================
   SPACED-REPETITION REVIEW — vocabulary + questions answered wrongly
   ===================================================================== */
var SRS_GAP = [0, 1, 2, 4, 7, 15, 30, 60];
function srsGet() { return jget('ev_srs_' + uid(), {}); }
function srsSet(m) { jset('ev_srs_' + uid(), m); }
function srsDue(m) { m = m || srsGet(); var t = dayNum(); return Object.keys(m).filter(function (k) { return m[k].d <= t; }); }
function srsGrade(key, item, ok) {
  var m = srsGet(), e = m[key], t = dayNum();
  if (!e) { if (ok && item.t === 'q') return; e = item; e.b = ok ? 2 : 1; e.d = t + (ok ? SRS_GAP[2] : 0); }
  else if (ok) { e.b = Math.min(7, (e.b || 1) + 1); e.d = t + SRS_GAP[e.b]; }
  else { e.b = 1; e.d = t; }
  m[key] = e; srsSet(m);
}
function srsHookCheck(t, ok) {
  try {
    if (t.srs) srsGrade('w:' + t.srs[0], { t: 'w', en: t.srs[0], ar: t.srs[1], ex: t.srs[2] || '' }, ok);
    else if (t.srsKey) { var m = srsGet(); if (m[t.srsKey]) srsGrade(t.srsKey, m[t.srsKey], ok); }
    else if (t.lessonId !== undefined && t.qi !== undefined) srsGrade('q:' + t.lessonId + ':' + t.qi, { t: 'q', id: t.lessonId, qi: t.qi }, ok);
  } catch (e) {}
}
var _wordQuizItems = wordQuizItems;
wordQuizItems = function (words, pool, mode) {
  var items = _wordQuizItems(words, pool, mode);
  items.forEach(function (it) { var w = null; words.forEach(function (x) { if (!w && (it.say === x[0] || it.q === x[0] || (it.o && it.o[it.a] === x[0]))) w = x; }); if (w) it.srs = [w[0], w[1], w[2] || '']; });
  return items;
};
var _checkQ = checkQ;
checkQ = function () {
  var Q = S.q, t = Q.items[Q.i];
  _checkQ();
  if (Q.cfg.instant !== false && t.a !== undefined) srsHookCheck(t, itemRight(t, Q.ans[Q.i]));
};
var _startLessonQuiz = startLessonQuiz;
startLessonQuiz = function (id) {
  _startLessonQuiz(id);
  if (S.q) S.q.items.forEach(function (t, i) { t.lessonId = id; t.qi = i; });
};
var _memToggle = memToggle;
memToggle = function (n, w) {
  var on = _memToggle(n, w);
  try {
    var d = DATA['vocab-L' + n], hit = null;
    if (on && d) d.topics.some(function (t) { return t.words.some(function (x) { if (x[0] === w) { hit = x; return true; } return false; }); });
    if (hit) { var m = srsGet(); if (!m['w:' + w]) { m['w:' + w] = { t: 'w', en: hit[0], ar: hit[1], ex: hit[2] || '', b: 2, d: dayNum() + SRS_GAP[2] }; srsSet(m); } }
  } catch (e) {}
  return on;
};
function reviewItems(max) {
  var m = srsGet(), keys = srsDue(m);
  if (!keys.length) keys = Object.keys(m).sort(function (a, b) { return (m[a].b || 1) - (m[b].b || 1); }).slice(0, max);
  keys = shuffle(keys).slice(0, max);
  var words = Object.keys(m).filter(function (k) { return m[k].t === 'w'; }).map(function (k) { return m[k]; });
  var enPool = words.map(function (w) { return w.en; }).concat(['house', 'beautiful', 'quickly', 'teacher', 'yesterday', 'happy', 'water', 'difficult']);
  var arPool = words.map(function (w) { return w.ar; }).concat(['بيت', 'جميل', 'بسرعة', 'مدرس', 'أمس', 'سعيد', 'ماء', 'صعب']);
  var items = [];
  keys.forEach(function (k, i) {
    var e = m[k];
    if (e.t === 'w') {
      var mode = ['en', 'ar', 'listen'][i % 3];
      if (mode === 'ar') { var o = shuffle([e.en].concat(shuffle(enPool.filter(function (x) { return x !== e.en; })).slice(0, 3))); items.push({ q: 'Choose the English word for: ' + e.ar, o: o, a: o.indexOf(e.en), srsKey: k, why: e.en + (e.ex ? ' — ' + e.ex : '') }); }
      else { var o2 = shuffle([e.ar].concat(shuffle(arPool.filter(function (x) { return x !== e.ar; })).slice(0, 3))); items.push(mode === 'listen' ? { q: 'Listen and choose the meaning', o: o2, a: o2.indexOf(e.ar), say: e.en, auto: true, rtl: true, srsKey: k, why: e.en } : { q: e.en, o: o2, a: o2.indexOf(e.ar), say: e.en, rtl: true, srsKey: k, why: e.ex }); }
    } else if (e.t === 'q') {
      var f = lessonById(e.id), qq = f && f.lesson.quiz[e.qi];
      if (qq) items.push({ q: qq.q, o: qq.o, a: qq.a, tip: f.lesson.tip, srsKey: k });
    }
  });
  return items;
}
function startSmartReview() {
  var items = reviewItems(15);
  if (!items.length) { toast('There is nothing to review yet. Complete a lesson or a vocabulary exercise first.'); return; }
  practiceQuiz('Review', items, 'review', 'R' + dayKey(), ['review']);
}
startReview = startSmartReview;

/* =====================================================================
   APP SHELL — one screen: the course path. No tabs, no side sections.
   ===================================================================== */
var ICON2 = {
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  skip: '<path d="M5 5l8 7-8 7z"/><path d="M17 5v14"/>'
};
Object.keys(ICON2).forEach(function (k) { ICON[k] = ICON2[k]; });
var IMMERSIVE = { quiz: 1, practice: 1, flash: 1, placementIntro: 1 };
Object.keys(PARENT).forEach(function (k) { PARENT[k] = 'home'; });
renderSide = function () { var b = $('bnav'); if (b) { b.innerHTML = ''; b.style.display = 'none'; } markNav(); renderTop(); };
function tabGo(v) { S.hist = []; go(v); }
markNav = function () { document.body.classList.toggle('immersive', !!IMMERSIVE[S.view]); document.body.classList.add('notabs'); };
renderTop = function () {
  if (!S.d || !$('top')) return;
  var n = planLevel(), L = lvl(n), tx = todayXp(), g = goalGet();
  $('top').innerHTML = '<button class="tb-lv" onclick="levelSheet()">Level ' + n + ' <span>' + esc(L.cefr) + '</span>' + svg('chev', 16) + '</button>' +
    '<div class="tb-right"><button class="tb-goal" onclick="settingsSheet()"><span class="tg-bar"><i style="width:' + Math.min(100, Math.round(tx / g * 100)) + '%"></i></span>' + tx + ' / ' + g + '</button>' +
    '<button class="tb-gear" aria-label="Settings" onclick="settingsSheet()">' + svg('gear', 20) + '</button></div>';
};
renderAnnounce = function () { var a = $('announce'); if (a) a.innerHTML = ''; };
var _go = go;
S.hist = [];
go = function (view, arg) {
  if (S.d && U().placementLevel === null && view !== 'placementIntro' && view !== 'quiz' && !S.placing) view = 'placementIntro';
  if (!S._back && S.view && (S.view !== view || S.arg !== arg) && !IMMERSIVE[S.view]) { S.hist.push([S.view, S.arg]); if (S.hist.length > 40) S.hist.shift(); }
  S._back = false;
  _go(view, arg);
  renderTop();
};
function goBack() {
  if ($('modal').innerHTML) { closeModal(); return true; }
  if (S.view === 'placementIntro') return false;
  if (IMMERSIVE[S.view]) { var b = document.querySelector('.qwrap>.back, #view .back'); if (b) { b.click(); return true; } }
  var h = S.hist.pop();
  if (h) { S._back = true; go(h[0], h[1]); return true; }
  if (S.view !== 'home' && S.d) { S._back = true; go('home'); return true; }
  return false;
}
var _startFlash = startFlash;
startFlash = function (n, T, arg, back) { _startFlash(n, T, arg, back); markNav(); };
var _runQuiz = runQuiz;
runQuiz = function (cfg) { _runQuiz(cfg); markNav(); };
toggleTheme = function () { store.set('ev_theme', (store.get('ev_theme') || 'light') === 'light' ? 'dark' : 'light'); applyTheme(); nativeStatusBar(); closeModal(); rerender(); };
installApp = function () {}; isStandalone = function () { return true; };
goAdmin = function () {}; pullUserData = function () {}; startHeartbeat = function () {};

/* ---------- mandatory placement test ---------- */
var _placementIntro = VIEWS.placementIntro;
VIEWS.placementIntro = function () {
  var h = _placementIntro();
  if (U().placementLevel === null) h = h.replace(/<button[^>]*>[^<]*Later[^<]*<\/button>/, '').replace(/<button class="back"[^>]*>[\s\S]*?<\/button>/, '');
  return h.replace('</h2>', '</h2><p class="muted small" style="margin-bottom:10px">Required before you begin. The result places you directly in the level that suits you.</p>');
};
var _startPlacement = startPlacement;
startPlacement = function () { S.placing = true; _startPlacement(); };

/* =====================================================================
   THE PATH — lessons, grammar, vocabulary, writing, reading, IELTS
   ===================================================================== */
var KIND = { lesson: 'Lesson', gtopic: 'Grammar', vtopic: 'Vocabulary', story: 'Reading', write: 'Writing', read: 'Reading test', ielts: 'IELTS', test: 'Assessment' };
var IELTS_PATH = { 7: ['LS1', 'RD1', 'W2', 'W1'], 8: ['LS3', 'RD2', 'W3', 'W6'], 9: ['LS5', 'RD3', 'W4', 'W7'], 10: ['LS6', 'RD4', 'W5', 'W8'], 11: ['LS7', 'RD5', 'W14', 'W9'], 12: ['LS8', 'RD6', 'W15', 'W10'] };
function skipGet() { return jget('ev_skip_' + uid(), {}); }
function stepKey(s) { return s.open.join(':'); }
function openGet() { return Number(store.get('ev_open_' + uid()) || 0); }
var _unlocked = unlocked;
unlocked = function (n) { return _unlocked(n) || n <= openGet(); };
function ieltsDone(id) { return (S.d.ielts || []).some(function (x) { return x.taskId === id; }); }
var _buildPath = buildPath;
buildPath = function (n, V, ST, G) {
  var P = _buildPath(n, V, ST, G), W = DATA.writing || {}, sk = skipGet();
  P.units.forEach(function (u) {
    var i = u.steps.findIndex(function (s) { return s.t === 'lesson'; });
    if (i > -1) {
      var id = u.steps[i].open[1], p = prog('PRACTICE-' + id);
      if (W[id]) { var pw = prog('WRITING-' + id); u.steps.splice(i + 1 + u.steps.slice(i + 1).filter(function (s) { return s.t === 'gtopic'; }).length, 0, { t: 'write', kind: 'Writing', title: 'Writing: ' + u.steps[i].title, min: 8, done: !!(pw && pw.score >= 50), score: pw && pw.score, open: ['write', id] }); }
    }
  });
  var last = P.units[P.units.length - 1], ti = last.steps.findIndex(function (s) { return s.t === 'test'; }), add = [];
  if (S.d.curriculum[n] && S.d.curriculum[n].reading) { var pr = prog('READ-' + n); add.push({ t: 'read', kind: 'Reading test', title: 'Level reading: ' + S.d.curriculum[n].reading.title, min: 12, done: !!(pr && pr.passed), score: pr && pr.score, open: ['reading', n] }); }
  (IELTS_PATH[n] || []).forEach(function (id) {
    var I = S.d.ieltsContent, t = I.listening.concat(I.reading).filter(function (x) { return x.id === id; })[0], w = I.writing.filter(function (x) { return x.id === id; })[0];
    if (t) add.push({ t: 'ielts', kind: 'IELTS ' + (id.indexOf('LS') === 0 ? 'Listening' : 'Reading'), title: t.title, min: 20, done: ieltsDone(id), open: ['ieltsTest', id] });
    if (w) add.push({ t: 'ielts', kind: 'IELTS Writing', title: w.title, min: w.task === 1 || /Task 1/.test(w.title) ? 20 : 40, done: ieltsDone(id), open: ['ieltsWrite', id] });
  });
  if (add.length) { if (n >= 7) P.units.splice(P.units.length - 1, 0, { title: 'IELTS practice', steps: add.filter(function (s) { return s.t === 'ielts'; }) }); last.steps.splice(ti < 0 ? last.steps.length : ti, 0, ...add.filter(function (s) { return s.t !== 'ielts'; })); }
  last.title = 'Review and assessment';
  P.all = []; P.units.forEach(function (u, ui) { u.steps.forEach(function (s) { s.unit = ui; s.skipped = !s.done && !!sk[stepKey(s)]; if (s.skipped) s.done = true; P.all.push(s); }); });
  P.next = P.all.filter(function (s) { return !s.done; })[0] || null;
  P.done = P.all.filter(function (s) { return s.done; }).length;
  return P;
};
var _loadPath = loadPath;
loadPath = function (n) { return loadData('writing').then(function () { return _loadPath(n); }); };
function skipStep(s) {
  var sk = skipGet(); sk[stepKey(s)] = 1; jset('ev_skip_' + uid(), sk);
  if (s.t === 'test') { var n = Number(s.open[1]); if (n < 12) { store.set('ev_open_' + uid(), Math.max(openGet(), n + 1)); } }
  toast('Skipped: ' + s.title); rerender();
}
function unskipStep(s) { var sk = skipGet(); delete sk[stepKey(s)]; jset('ev_skip_' + uid(), sk); rerender(); }
function skipLevel(n) {
  if (!confirm('Skip Level ' + n + ' and open Level ' + (n + 1) + '?')) return;
  store.set('ev_open_' + uid(), Math.max(openGet(), n + 1)); store.set('ev_plan_' + uid(), n + 1); closeModal(); tabGo('home');
}
function levelSheet() {
  var n = planLevel();
  modal('<h3 style="margin-bottom:6px">Select level</h3><p class="muted small" style="margin-bottom:12px">Levels open in order, by passing a level assessment with 80% or more, or by skipping.</p>' + S.d.curriculum.map(function (l) {
    var ok = unlocked(l.n), p = levelPct(l.n);
    return '<div class="lrow' + (l.n === n ? ' on' : '') + (ok ? '' : ' off') + '" onclick="' + (ok ? 'store.set(\'ev_plan_\'+U().id,' + l.n + ');closeModal();tabGo(\'home\')' : 'toast(\'This level is locked. Complete or skip the level before it.\')') + '"><span class="lr-n">' + l.n + '</span><span class="lr-t"><b>' + esc(l.name) + '</b><span>' + esc(l.cefr) + '</span></span><span class="lr-p">' + (ok ? p + '%' : svg('lock', 16)) + '</span></div>';
  }).join('') + (n < 12 ? '<button class="btn ghost block" style="margin-top:12px" onclick="skipLevel(' + n + ')">Skip Level ' + n + '</button>' : ''));
}
function stepSheet(s) {
  modal('<div class="sk">' + esc(KIND[s.t] || s.kind) + ' · ' + s.min + ' min</div><h3 style="margin:4px 0 16px">' + esc(s.title) + '</h3>' +
    '<button class="btn block" onclick="' + act(function () { closeModal(); openStep(s); }) + '">' + (s.done && !s.skipped ? 'Open again' : 'Start') + '</button>' +
    (s.skipped ? '<button class="btn ghost block" style="margin-top:10px" onclick="' + act(function () { closeModal(); unskipStep(s); }) + '">Mark as not done</button>' : !s.done ? '<button class="btn ghost block" style="margin-top:10px" onclick="' + act(function () { closeModal(); skipStep(s); }) + '">Skip this activity</button>' : ''));
}
VIEWS.home = function () {
  var h = '', due = srsDue().length;
  if (due) h += '<div class="notice" onclick="startSmartReview()"><div><b>Review: ' + due + ' item' + (due > 1 ? 's' : '') + ' due</b><span>Words and questions you studied earlier.</span></div>' + svg('chev', 18) + '</div>';
  return h + loadingBox('planBox');
};
AFTER.home = function () {
  var n = planLevel();
  loadPath(n).then(function (P) {
    var L = P.L, pct = Math.round(P.done / P.all.length * 100), nx = P.next;
    var h = '<section class="lvhead"><div class="lk">Level ' + n + ' · ' + esc(L.cefr) + '</div><h2>' + esc(L.name) + '</h2>' +
      '<div class="prog"><i style="width:' + pct + '%"></i></div><div class="lm"><span>' + P.done + ' of ' + P.all.length + ' activities completed</span><span>' + pct + '%</span></div>' +
      (nx ? '<div class="nxt"><span class="sk">Next · ' + esc(KIND[nx.t] || nx.kind) + '</span><b>' + esc(nx.title) + '</b></div><div class="row2"><button class="btn" onclick="' + act(function () { openStep(nx); }) + '">Start</button><button class="btn ghost" onclick="' + act(function () { skipStep(nx); }) + '">' + svg('skip', 16) + ' Skip</button></div>'
        : (n < 12 ? '<button class="btn block" style="margin-top:16px" onclick="store.set(\'ev_open_\'+uid(),Math.max(openGet(),' + (n + 1) + '));store.set(\'ev_plan_\'+U().id,' + (n + 1) + ');tabGo(\'home\')">Level complete — proceed to Level ' + (n + 1) + '</button>' : '<div class="lm" style="margin-top:12px">You have completed the final level.</div>')) + '</section>';
    var num = 0;
    P.units.forEach(function (un, ui) {
      var d = un.steps.filter(function (s) { return s.done; }).length;
      h += '<section class="unit"><header><div><span class="uk">' + (un.title === 'IELTS practice' ? 'IELTS' : ui === P.units.length - 1 ? 'Final unit' : 'Unit ' + (ui + 1)) + '</span><b>' + esc(un.title) + '</b></div><span class="uc">' + d + '/' + un.steps.length + '</span></header>';
      un.steps.forEach(function (s) {
        num++; var cur = s === nx;
        h += '<button class="srow' + (s.done ? ' done' : '') + (s.skipped ? ' skipped' : '') + (cur ? ' cur' : '') + '" onclick="' + act(function () { stepSheet(s); }) + '"><span class="sn">' + (s.skipped ? '–' : s.done ? svg('check', 16) : num) + '</span><span class="st"><b>' + esc(s.title) + '</b><span>' + esc(KIND[s.t] || s.kind) + ' · ' + s.min + ' min' + (s.skipped ? ' · Skipped' : s.done && s.score !== undefined && s.score !== null ? ' · ' + s.score + '%' : '') + '</span></span>' + (cur ? '<span class="stag">Next</span>' : svg('chev', 18)) + '</button>';
      });
      h += '</section>';
    });
    $('planBox').outerHTML = '<div id="planBox">' + h + '</div>';
  }).catch(function (e) { failBox('planBox', e); });
};
VIEWS.path = VIEWS.home; AFTER.path = AFTER.home;
['explore', 'review', 'profile', 'library', 'connectors', 'bank', 'slang', 'skills', 'chat', 'leaderboard', 'ielts', 'vocab', 'grammar'].forEach(function (v) {
  if (v === 'grammar' || v === 'vocab') return;
  VIEWS[v] = function () { setTimeout(function () { go('home'); }, 0); return ''; }; delete AFTER[v];
});
openChat = function () {};

/* =====================================================================
   WRITING — write your own sentences; checked on the device
   ===================================================================== */
function wRx(r) { return r.indexOf('(?-i)') === 0 ? new RegExp(r.slice(5), 'u') : new RegExp(r, 'iu'); }
function checkWriting(t, text) {
  var s = text.trim().replace(/\s+/g, ' '), words = s ? s.split(' ').length : 0, items = [];
  if (words < 3) items.push([false, 'Write a complete sentence (at least three words).']);
  t.need.forEach(function (x) { var ok = false; try { ok = wRx(x[0]).test(s); } catch (e) { ok = true; } items.push([ok, x[1]]); });
  t.avoid.forEach(function (x) { var hit = false; try { hit = wRx(x[0]).test(s); } catch (e) {} if (hit) items.push([false, x[1]]); });
  if (s && !/[.?!]$/.test(s)) items.push([false, 'End the sentence with a full stop or a question mark.']);
  return { ok: items.every(function (i) { return i[0]; }), items: items };
}
VIEWS.write = function (id) {
  var f = lessonById(id);
  S.wr = { id: id, i: 0, res: [] };
  return '<div class="fade-up">' + backBtn('home', 'Course') + '<div class="page-head"><div class="sk">Writing · Level ' + f.level.n + '</div><h1 class="h-title" style="margin-top:4px">' + esc(f.lesson.title) + '</h1><p class="small">Write your own sentences using the rule. Each answer is checked for the required structure; compare it with the model answers.</p></div><div id="wrBox">' + loadingBox('wrIn') + '</div></div>';
};
AFTER.write = function (id) { loadData('writing').then(function () { drawWrite(); }).catch(function (e) { failBox('wrBox', e); }); };
function drawWrite() {
  var W = S.wr, T = DATA.writing[W.id], t = T[W.i], f = lessonById(W.id);
  $('wrBox').innerHTML = '<section class="panel"><div class="ph"><b>Task ' + (W.i + 1) + ' of ' + T.length + '</b><span>' + esc(f.lesson.title) + '</span></div><p class="wq">' + esc(t.q) + '</p>' +
    '<details class="wrule"><summary>Show the rule</summary><ul>' + (f.lesson.rules || []).map(function (r) { return '<li>' + mix(r) + '</li>'; }).join('') + '</ul></details>' +
    '<textarea id="wrIn" class="inp" dir="ltr" rows="3" autocapitalize="sentences" spellcheck="false" placeholder="Write your answer in English"></textarea>' +
    '<div id="wrFb"></div><div class="row2" style="margin-top:12px"><button class="btn" id="wrChk" onclick="checkWrite()">Check</button><button class="btn ghost" onclick="nextWrite(true)">Skip task</button></div></section>';
}
function checkWrite() {
  var W = S.wr, t = DATA.writing[W.id][W.i], v = $('wrIn').value;
  if (!v.trim()) return toast('Write your answer first.');
  var r = checkWriting(t, v); W.res[W.i] = r.ok;
  $('wrFb').innerHTML = '<div class="wfb ' + (r.ok ? 'ok' : 'no') + '"><b>' + (r.ok ? 'Meets the requirements' : 'Revise your answer') + '</b><ul>' + r.items.map(function (i) { return '<li class="' + (i[0] ? 'y' : 'n') + '">' + (i[0] ? '✓ ' : '✗ ') + esc(i[1]) + '</li>'; }).join('') + '</ul></div>' +
    '<div class="wmod"><span class="sk">Model answers</span>' + t.models.map(function (m) { return '<div class="wm">' + sayBtn(m) + '<span class="en">' + esc(m) + '</span></div>'; }).join('') + '</div>';
  $('wrChk').outerHTML = '<button class="btn" onclick="nextWrite()">' + (W.i + 1 < DATA.writing[W.id].length ? 'Next task' : 'Finish') + '</button>';
  if (r.ok) sfx(true);
}
function nextWrite(skipped) {
  var W = S.wr, T = DATA.writing[W.id];
  if (skipped) W.res[W.i] = false;
  if (W.i + 1 < T.length) { W.i++; drawWrite(); window.scrollTo(0, 0); return; }
  var ok = W.res.filter(Boolean).length, pct = Math.round(ok / T.length * 100);
  api('completePractice', S.token, 'writing', W.id, pct).then(function (r) {
    upsertLocalProgress('WRITING-' + W.id, null, pct, pct >= 50);
    $('wrBox').innerHTML = '<section class="panel" style="text-align:center"><div class="kpi"><b>' + ok + ' / ' + T.length + '</b><span>tasks meet the requirements</span></div>' +
      '<div class="row2" style="margin-top:16px"><button class="btn" onclick="goNext()">Continue</button><button class="btn ghost" onclick="go(\'write\',\'' + W.id + '\')">Try again</button></div></section>';
  }).catch(function (e) { toast(e.message, 'no'); });
}

/* ---------- settings (name, daily target, appearance, review) ---------- */
function settingsSheet() {
  var u = U(), g = goalGet(), s = streakCount(), m = srsGet(), keys = Object.keys(m);
  modal('<h3 style="margin-bottom:14px">Settings</h3>' +
    '<div class="ph"><b>' + esc(u.name) + '</b><button class="btn sm ghost" onclick="renameMe()">Edit name</button></div>' +
    '<div class="stats3" style="margin:10px 0 16px"><div><b>' + (u.level || 0) + '</b><span>Level</span></div><div><b>' + s + '</b><span>Days in a row</span></div><div><b>' + (u.xp || 0) + '</b><span>Points</span></div></div>' +
    '<div class="ph"><b>Daily target</b><span>' + todayXp() + ' / ' + g + ' today</span></div>' +
    GOALS.map(function (o) { return '<div class="lrow' + (o[0] === g ? ' on' : '') + '" onclick="store.set(\'ev_goal_\'+uid(),' + o[0] + ');renderTop();settingsSheet()"><span class="lr-t"><b>' + o[1] + '</b><span>' + o[0] + ' points per day</span></span><span class="lr-p">' + (o[0] === g ? svg('check', 16) : '') + '</span></div>'; }).join('') +
    '<div class="row2" style="margin-top:14px"><button class="btn ghost" onclick="closeModal();startSmartReview()">Review (' + srsDue(m).length + ' due)</button><button class="btn ghost" onclick="toggleTheme()">' + ((store.get('ev_theme') || 'light') === 'dark' ? 'Light mode' : 'Dark mode') + '</button></div>' +
    '<p class="muted small" style="margin-top:14px">All progress is stored on this device. ' + keys.length + ' items in review. Version ' + esc(APP_BUILD) + '.</p>');
}
function renameMe() {
  modal('<h3 style="margin-bottom:12px">Your name</h3><input id="nmIn" class="inp" value="' + esc(U().name) + '" maxlength="40"><button class="btn block" style="margin-top:14px" onclick="saveName()">Save</button>');
}
function saveName() {
  var v = ($('nmIn').value || '').trim(); if (v.length < 2) return toast('Please enter at least two characters.');
  try { var K = 'ev_localdb_v1', d = JSON.parse(localStorage.getItem(K)); d.t.profiles.forEach(function (p) { if (p.id === U().id) p.name = v; }); localStorage.setItem(K, JSON.stringify(d)); } catch (e) {}
  U().name = v; closeModal(); renderTop();
}

/* =====================================================================
   START-UP — no account: a local learner profile is created once
   ===================================================================== */
function rid() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }
init = function () {
  applyTheme(); nativeSetup();
  window.__apiReady.then(function () { return SB.auth.getSession(); }).then(function (r) {
    if (r.data && r.data.session) boot(); else welcome();
  }).catch(function (e) { console.error(e); welcome(); });
};
function boot() {
  S.token = store.get('ev_token');
  var start = S.token ? Promise.resolve() : _netApi('openVisit').then(function (r) { S_setToken(r.token); });
  return start.then(function () { return _netApi('getBootstrap', S.token); }).then(function (d) {
    S.d = d; d.leaderboard = [];
    $('landing').classList.add('hidden'); $('app').classList.remove('hidden');
    hideLoader(); renderSide(); renderTop(); renderAnnounce();
    S.hist = [];
    go(U().placementLevel === null ? 'placementIntro' : 'home');
  }).catch(function (e) { console.error(e); S.token = null; store.del('ev_token'); welcome(); });
}
function welcome() {
  hideLoader(); $('app').classList.add('hidden'); $('landing').classList.remove('hidden');
  $('landing').innerHTML = '<div class="welcome"><div><div class="w-mark">EngliVerse</div><div class="w-rule"></div><h1>English Language Course</h1><p>A structured programme from beginner to advanced (Levels 0–12), with grammar, vocabulary, reading, listening and IELTS preparation.</p>' +
    '<ul class="w-list"><li>Thirteen levels aligned with the CEFR</li><li>Spaced-repetition review</li><li>Works fully offline — no account required</li></ul></div>' +
    '<div><label class="lb" for="wName">Your name</label><input id="wName" class="inp" maxlength="40" placeholder="Enter your name"><div id="wErr" class="small" style="color:var(--red);min-height:18px;margin-top:6px"></div><button id="wBtn" class="btn block lg" onclick="startLocal()">Begin</button></div></div>';
}
function startLocal() {
  var name = ($('wName').value || '').trim(); if (name.length < 2) { $('wErr').textContent = 'Please enter your name (at least two characters).'; return; }
  $('wBtn').disabled = true;
  var email = 'learner-' + rid() + '@device.local', pw = rid();
  SB.auth.signUp({ email: email, password: pw, options: { data: { name: name } } }).then(function (r) {
    if (r.error) throw r.error; store.del('ev_token'); return boot();
  }).catch(function (e) { $('wBtn').disabled = false; $('wErr').textContent = e.message || String(e); });
}
showLanding = welcome; renderLanding = welcome;
doLogout = function () {}; forceOut = function () { store.del('ev_token'); S.token = null; boot(); };

/* =====================================================================
   NATIVE
   ===================================================================== */
function nativeStatusBar() {
  if (!NATIVE || !NP.StatusBar) return;
  var dark = (store.get('ev_theme') || 'light') === 'dark';
  try { NP.StatusBar.setStyle({ style: dark ? 'DARK' : 'LIGHT' }); } catch (e) {}
}
if (NATIVE && NP.TextToSpeech) {
  var TTS = NP.TextToSpeech;
  window.speechSynthesis = { cancel: function () { try { TTS.stop(); } catch (e) {} }, speak: function () {}, getVoices: function () { return []; }, speaking: false };
  speak = function (text, opts) {
    opts = opts || {};
    return TTS.speak({ text: String(text || ''), lang: 'en-GB', rate: opts.rate || 0.92, pitch: 1, volume: 1, category: 'ambient', queueStrategy: opts.queue ? 1 : 0 })
      .catch(function () { return TTS.speak({ text: String(text || ''), lang: 'en-US', rate: opts.rate || 0.92 }).catch(function () { toast('Text-to-speech is not available. Install an English voice in Android settings.', 'no'); }); });
  };
}
if (NATIVE && NP.SpeechRecognition) {
  window.webkitSpeechRecognition = function () {
    var self = this; this.lang = 'en-US'; this.interimResults = false; this.continuous = false;
    this.start = function () {
      var SR = NP.SpeechRecognition;
      SR.requestPermissions().then(function () { return SR.start({ language: self.lang, maxResults: 1, partialResults: false, popup: true }); })
        .then(function (r) { var t = (r && r.matches && r.matches[0]) || ''; if (t && self.onresult) self.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: true })] }); if (self.onend) self.onend(); })
        .catch(function (e) { if (self.onerror) self.onerror({ error: /permission/i.test(e && e.message) ? 'not-allowed' : 'no-speech' }); if (self.onend) self.onend(); });
    };
    this.stop = function () { try { NP.SpeechRecognition.stop(); } catch (e) {} };
  };
  window.SpeechRecognition = window.webkitSpeechRecognition;
}
function nativeSetup() {
  if (!NATIVE) return;
  document.documentElement.classList.add('native');
  nativeStatusBar();
  try { NP.SplashScreen && NP.SplashScreen.hide(); } catch (e) {}
  if (NP.App) NP.App.addListener('backButton', function () { if (!goBack()) NP.App.exitApp(); });
}
VIEWS.chat = function () { setTimeout(function () { go('home'); }, 0); return ''; };
openChat = function () {};
var _showPlacementResult = showPlacementResult;
showPlacementResult = function (r) {
  S.placing = false; store.set('ev_plan_' + uid(), r.suggested);
  _showPlacementResult(r);
  var v = $('view');
  v.innerHTML = v.innerHTML.replace(/We’ve unlocked levels 0 to \d+\./, 'Your course starts at Level ' + r.suggested + '.').replace(/Your suggested level/, 'Placement result');
  var rows = v.querySelectorAll('.result > .row'); var last = rows[rows.length - 1];
  if (last) last.innerHTML = '<button class="btn lg block" onclick="tabGo(\'home\')">Begin Level ' + r.suggested + '</button>';
  markNav();
};
