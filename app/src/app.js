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
   APP SHELL
   ===================================================================== */
var TABS = [['home', 'course', 'Course'], ['review', 'review', 'Review'], ['explore', 'library', 'Library'], ['ielts', 'ielts', 'IELTS'], ['profile', 'profile', 'Profile']];
['grammar', 'vocab', 'library', 'connectors', 'bank', 'slang', 'skills'].forEach(function (k) { PARENT[k] = 'explore'; });
PARENT.level = 'home'; PARENT.levels = 'home'; PARENT.path = 'home';
var IMMERSIVE = { quiz: 1, practice: 1, flash: 1 };
function tabOf(v) { var n = 0; while (PARENT[v] && n++ < 4) v = PARENT[v]; return v; }
renderSide = function () {
  $('bnav').innerHTML = TABS.map(function (t) { return '<button data-v="' + t[0] + '" onclick="tabGo(\'' + t[0] + '\')">' + svg(t[1], 23) + '<span>' + t[2] + '</span></button>'; }).join('');
  markNav(); renderTop();
};
function tabGo(v) { S.hist = []; go(v); }
markNav = function () {
  var v = tabOf(S.view);
  document.querySelectorAll('#bnav [data-v]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-v') === v); });
  document.body.classList.toggle('immersive', !!IMMERSIVE[S.view]);
};
renderTop = function () {
  if (!S.d || !$('top')) return;
  var n = planLevel(), L = lvl(n), tx = todayXp(), g = goalGet(), due = srsDue().length;
  $('top').innerHTML = '<button class="tb-lv" onclick="levelSheet()">Level ' + n + ' <span>' + esc(L.cefr) + '</span>' + svg('chev', 16) + '</button>' +
    '<button class="tb-goal" onclick="tabGo(\'profile\')"><span class="tg-bar"><i style="width:' + Math.min(100, Math.round(tx / g * 100)) + '%"></i></span>' + tx + ' / ' + g + '</button>';
  var b = document.querySelector('#bnav [data-v=review]');
  if (b) { var nb = b.querySelector('.nbadge'); if (due) { if (!nb) { b.insertAdjacentHTML('beforeend', '<span class="nbadge"></span>'); nb = b.querySelector('.nbadge'); } nb.textContent = due > 99 ? '99+' : due; } else if (nb) nb.remove(); }
};
renderAnnounce = function () { var a = $('announce'); if (a) a.innerHTML = ''; };
var _go = go;
S.hist = [];
go = function (view, arg) {
  if (!S._back && S.view && (S.view !== view || S.arg !== arg) && !IMMERSIVE[S.view]) { S.hist.push([S.view, S.arg]); if (S.hist.length > 40) S.hist.shift(); }
  S._back = false;
  _go(view, arg);
  renderTop();
};
function goBack() {
  if ($('modal').innerHTML) { closeModal(); return true; }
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
toggleTheme = function () { store.set('ev_theme', (store.get('ev_theme') || 'light') === 'light' ? 'dark' : 'light'); applyTheme(); nativeStatusBar(); rerender(); };
installApp = function () {}; isStandalone = function () { return true; };
goAdmin = function () {}; pullUserData = function () {}; startHeartbeat = function () {};

/* =====================================================================
   COURSE — the level plan as a formal syllabus
   ===================================================================== */
var KIND = { lesson: 'Lesson', gtopic: 'Grammar', vtopic: 'Vocabulary', story: 'Reading', test: 'Assessment' };
function levelSheet() {
  var n = planLevel();
  modal('<h3 style="margin-bottom:6px">Select level</h3><p class="muted small" style="margin-bottom:12px">Levels open in order, or by passing a level assessment with 80% or more.</p>' + S.d.curriculum.map(function (l) {
    var ok = unlocked(l.n), p = levelPct(l.n);
    return '<div class="lrow' + (l.n === n ? ' on' : '') + (ok ? '' : ' off') + '" onclick="' + (ok ? 'store.set(\'ev_plan_\'+U().id,' + l.n + ');closeModal();tabGo(\'home\')' : 'toast(\'This level is locked.\')') + '"><span class="lr-n">' + l.n + '</span><span class="lr-t"><b>' + esc(l.name) + '</b><span>' + esc(l.cefr) + '</span></span><span class="lr-p">' + (ok ? p + '%' : svg('lock', 16)) + '</span></div>';
  }).join('') + '<button class="btn ghost block" style="margin-top:12px" onclick="closeModal();go(\'placementIntro\')">Placement test</button>');
}
VIEWS.home = function () {
  var u = U(), h = '';
  if (u.placementLevel === null && !store.get('ev_skipPlace_' + u.id)) h += '<div class="notice" onclick="go(\'placementIntro\')"><div><b>Placement test recommended</b><span>26 questions to determine your starting level.</span></div>' + svg('chev', 18) + '</div>';
  var due = srsDue().length;
  if (due) h += '<div class="notice" onclick="startSmartReview()"><div><b>Review: ' + due + ' item' + (due > 1 ? 's' : '') + ' due</b><span>Revise previously studied material.</span></div>' + svg('chev', 18) + '</div>';
  return h + loadingBox('planBox');
};
AFTER.home = function () {
  var n = planLevel();
  loadPath(n).then(function (P) {
    var L = P.L, pct = Math.round(P.done / P.all.length * 100), nx = P.next;
    var h = '<section class="lvhead"><div class="lk">Level ' + n + ' · ' + esc(L.cefr) + '</div><h2>' + esc(L.name) + '</h2>' +
      '<div class="prog"><i style="width:' + pct + '%"></i></div><div class="lm"><span>' + P.done + ' of ' + P.all.length + ' activities completed</span><span>' + pct + '%</span></div>' +
      (nx ? '<button class="btn block" style="margin-top:16px" onclick="' + act(function () { openStep(nx); }) + '">Continue: ' + esc(nx.title) + '</button>' : '<div class="lm" style="margin-top:12px">All activities in this level are complete.</div>') + '</section>';
    var num = 0;
    P.units.forEach(function (un, ui) {
      var d = un.steps.filter(function (s) { return s.done; }).length;
      h += '<section class="unit"><header><div><span class="uk">Unit ' + (ui + 1) + '</span><b>' + esc(un.title) + '</b></div><span class="uc">' + d + '/' + un.steps.length + '</span></header>';
      un.steps.forEach(function (s) {
        num++; var cur = s === nx;
        h += '<button class="srow' + (s.done ? ' done' : '') + (cur ? ' cur' : '') + '" onclick="' + act(function () { openStep(s); }) + '"><span class="sn">' + (s.done ? svg('check', 16) : num) + '</span><span class="st"><b>' + esc(s.title) + '</b><span>' + (KIND[s.t] || esc(s.kind)) + ' · ' + s.min + ' min' + (s.done && s.score !== undefined && s.score !== null ? ' · ' + s.score + '%' : '') + '</span></span>' + (cur ? '<span class="stag">Next</span>' : svg('chev', 18)) + '</button>';
      });
      h += '</section>';
    });
    h += '<div class="lend">' + (n < 12 ? (unlocked(n + 1) ? '<button class="btn ghost block" onclick="store.set(\'ev_plan_\'+U().id,' + (n + 1) + ');tabGo(\'home\')">Proceed to Level ' + (n + 1) + '</button>' : '<span class="muted small">Level ' + (n + 1) + ' opens when this level is complete, or when its assessment is passed with 80% or more.</span>') : '<span class="muted small">This is the final level of the course.</span>') + '</div>';
    $('planBox').outerHTML = '<div id="planBox">' + h + '</div>';
  }).catch(function (e) { failBox('planBox', e); });
};
VIEWS.path = VIEWS.home; AFTER.path = AFTER.home;

/* =====================================================================
   REVIEW
   ===================================================================== */
VIEWS.review = function () {
  var m = srsGet(), keys = Object.keys(m), due = srsDue(m).length;
  var words = keys.filter(function (k) { return m[k].t === 'w'; }), qs = keys.length - words.length;
  var c = function (a, b) { return keys.filter(function (k) { var x = m[k].b || 1; return x >= a && x <= b; }).length; };
  var h = '<h1 class="ptitle">Review</h1><p class="psub">Items return at increasing intervals (1, 2, 4, 7, 15, 30 and 60 days) so they stay in long-term memory.</p>' +
    '<section class="panel"><div class="kpi"><b>' + due + '</b><span>item' + (due === 1 ? '' : 's') + ' due today</span></div>' +
    (keys.length ? '<button class="btn block" style="margin-top:14px" onclick="startSmartReview()">' + (due ? 'Start review' : 'Practise weakest items') + '</button>' : '<p class="muted small" style="margin-top:10px">Vocabulary from exercises, words marked as learned, and questions answered incorrectly in lessons are added here automatically.</p>') + '</section>';
  if (keys.length) {
    h += '<div class="stats3"><div><b>' + c(1, 3) + '</b><span>Learning</span></div><div><b>' + c(4, 5) + '</b><span>Consolidating</span></div><div><b>' + c(6, 7) + '</b><span>Retained</span></div></div>';
    h += '<section class="panel"><div class="ph"><b>Vocabulary</b><span>' + words.length + '</span></div>' + (words.length ? words.sort(function (a, b) { return m[a].d - m[b].d; }).slice(0, 80).map(function (k) { var e = m[k], st = Math.min(7, e.b || 1); return '<div class="wrow">' + sayBtn(e.en) + '<b class="en">' + esc(e.en) + '</b><span class="ar">' + esc(e.ar) + '</span><span class="meter"><i style="width:' + Math.round(st / 7 * 100) + '%"></i></span></div>'; }).join('') : '<p class="muted small">No vocabulary yet.</p>') + '</section>';
    h += '<section class="panel"><div class="ph"><b>Grammar questions</b><span>' + qs + '</span></div><p class="muted small">Questions answered incorrectly in lessons and assessments.</p></section>';
  }
  return h;
};

/* =====================================================================
   LIBRARY
   ===================================================================== */
VIEWS.explore = function () {
  var T = [['grammar', 'Grammar', '63 reference topics with exercises'], ['vocab', 'Vocabulary', '6,500 words organised by topic and level'], ['library', 'Graded readers', '78 stories with comprehension questions'], ['skills', 'Listening and reading', 'Texts with audio'],
    ['connectors', 'Linking words', 'Connectors and how they differ'], ['bank', 'Language bank', 'Verb forms, collocations and common errors'], ['slang', 'Informal English', 'Everyday idioms and expressions'], ['levels', 'All levels', 'Lessons and assessments, Levels 0–12'], ['placementIntro', 'Placement test', 'Determine your starting level']];
  return '<h1 class="ptitle">Library</h1><p class="psub">Reference material and additional practice.</p><section class="panel list">' +
    T.map(function (t) { return '<button class="lirow" onclick="go(\'' + t[0] + '\')"><span><b>' + t[1] + '</b><span>' + t[2] + '</span></span>' + svg('chev', 18) + '</button>'; }).join('') + '</section>';
};

/* =====================================================================
   PROFILE
   ===================================================================== */
VIEWS.profile = function () {
  var u = U(), g = goalGet(), s = streakCount(), m = srsGet();
  var lessons = (S.d.progress || []).filter(function (p) { return p.passed && /^L\d+-\d+$/.test(p.itemId); }).length;
  return '<h1 class="ptitle">Profile</h1>' +
    '<section class="panel"><div class="ph"><b>' + esc(u.name) + '</b><button class="btn sm ghost" onclick="renameMe()">Edit name</button></div>' +
    '<div class="stats3" style="margin:12px 0 0"><div><b>' + (u.level || 0) + '</b><span>Level</span></div><div><b>' + lessons + '</b><span>Lessons passed</span></div><div><b>' + (u.xp || 0) + '</b><span>Points</span></div></div></section>' +
    '<section class="panel"><div class="ph"><b>Study record</b><span>' + s + ' consecutive day' + (s === 1 ? '' : 's') + '</span></div>' + weekHtml() + '</section>' +
    '<section class="panel"><div class="ph"><b>Daily target</b><span>' + todayXp() + ' / ' + g + ' points today</span></div>' +
    GOALS.map(function (o) { return '<div class="lrow' + (o[0] === g ? ' on' : '') + '" onclick="store.set(\'ev_goal_\'+uid(),' + o[0] + ');rerender();renderTop()"><span class="lr-t"><b>' + o[1] + '</b><span>' + o[0] + ' points per day</span></span><span class="lr-p">' + (o[0] === g ? svg('check', 16) : '') + '</span></div>'; }).join('') + '</section>' +
    '<section class="panel list"><button class="lirow" onclick="toggleTheme()"><span><b>Appearance</b><span>' + ((store.get('ev_theme') || 'light') === 'dark' ? 'Dark' : 'Light') + '</span></span>' + svg('chev', 18) + '</button>' +
    '<button class="lirow" onclick="go(\'placementIntro\')"><span><b>Placement test</b><span>' + (u.placementLevel === null ? 'Not taken' : 'Result: Level ' + u.placementLevel) + '</span></span>' + svg('chev', 18) + '</button>' +
    '<div class="lirow static"><span><b>Storage</b><span>All progress is stored on this device only. ' + Object.keys(m).length + ' review items.</span></span></div>' +
    '<div class="lirow static"><span><b>Version</b><span>' + esc(APP_BUILD) + ' · works without internet</span></span></div></section>';
};
function renameMe() {
  modal('<h3 style="margin-bottom:12px">Your name</h3><input id="nmIn" class="inp" value="' + esc(U().name) + '" maxlength="40"><button class="btn block" style="margin-top:14px" onclick="saveName()">Save</button>');
}
function saveName() {
  var v = ($('nmIn').value || '').trim(); if (v.length < 2) return toast('Please enter at least two characters.');
  try { var K = 'ev_localdb_v1', d = JSON.parse(localStorage.getItem(K)); d.t.profiles.forEach(function (p) { if (p.id === U().id) p.name = v; }); localStorage.setItem(K, JSON.stringify(d)); } catch (e) {}
  U().name = v; closeModal(); rerender();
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
    if (U().placementLevel === null && !store.get('ev_skipPlace_' + U().id) && !store.get('ev_welcomed')) { store.set('ev_welcomed', 1); go('placementIntro'); } else go('home');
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
