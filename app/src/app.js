/* =====================================================================
   EngliVerse — Android app layer
   Loaded after the core script. Adds:
   • app shell (app bar, bottom tabs, full-screen lesson player)
   • Learn path map (units → nodes), Explore hub, Review tab
   • daily goal + day streak, spaced-repetition review (words + mistakes)
   • offline-first: bundled content, local scoring, sync queue
   • native bridges: text-to-speech, speech recognition, back button,
     Google sign-in via deep link, status bar, network status
   ===================================================================== */
var NATIVE = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
var NP = (window.Capacitor && Capacitor.Plugins) || {};
var APP_SITE = 'https://amanyaaelgendy2020-debug.github.io/engliverse/';
var APP_BUILD = window.APP_BUILD || 'dev';

/* ---------------- small helpers ---------------- */
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function dayNum(d) { d = d || new Date(); return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 864e5); }
function uid() { return (S.d && S.d.user && S.d.user.id) || store.get('ev_lastuid') || 'x'; }
function jget(k, def) { try { var v = store.get(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
function jset(k, v) { try { store.set(k, JSON.stringify(v)); } catch (e) {} }
function isNetErr(e) { return !!(e && (e.net || /reach the server|Failed to fetch|NetworkError|Load failed/i.test(e.message || ''))); }

/* =====================================================================
   OFFLINE-FIRST API
   ===================================================================== */
var _netApi = api;
var QUEUE_FNS = { submitLesson: 1, submitLevelTest: 1, completePractice: 1, submitReading: 1, setUserData: 1 };
var NET = { online: navigator.onLine !== false, flushing: false };
var CONTENT = null;
function loadContent() {
  if (CONTENT) return Promise.resolve(CONTENT);
  return fetch('data/content.json?v=' + APP_BUILD).then(function (r) { return r.json(); }).then(function (j) { CONTENT = j; return j; });
}
function queueGet() { return jget('ev_queue', []); }
function queueSet(q) { jset('ev_queue', q); renderTop(); }
function queuePush(fn, args) {
  var q = queueGet();
  if (fn === 'setUserData') q = q.filter(function (x) { return !(x.fn === 'setUserData' && x.args[1] === args[1]); });
  q.push({ fn: fn, args: args, uid: uid(), ts: Date.now() }); queueSet(q);
}
function flushQueue() {
  if (NET.flushing) return Promise.resolve();
  var q = queueGet(); if (!q.length) return Promise.resolve();
  NET.flushing = true;
  var me = uid(), sent = 0;
  var step = function () {
    q = queueGet(); var it = q.filter(function (x) { return x.uid === me; })[0];
    if (!it) return Promise.resolve();
    var args = it.args.slice(); args[0] = S.token;
    return _netApi.apply(null, [it.fn].concat(args)).then(function () { sent++; queueSet(queueGet().filter(function (x) { return x !== it && !(x.ts === it.ts && x.fn === it.fn); })); NET.online = true; return step(); },
      function (e) { if (isNetErr(e)) { NET.online = false; throw e; } queueSet(queueGet().filter(function (x) { return !(x.ts === it.ts && x.fn === it.fn); })); return step(); });
  };
  return step().then(function () { NET.flushing = false; if (sent) { toast('☁️ Synced your offline progress', 'ok'); softRefresh(); } renderTop(); }, function () { NET.flushing = false; renderTop(); });
}
function saveBootCache() {
  if (!S.d || !S.d.user) return;
  var c = {}; ['user', 'progress', 'quizzes', 'ielts', 'lessonsToday', 'settings', 'activities'].forEach(function (k) { c[k] = S.d[k]; });
  c.quizzes = (c.quizzes || []).slice(0, 40); c.cachedAt = Date.now();
  jset('ev_boot_' + S.d.user.id, c);
}
function getBootstrapApp(token, lite) {
  var pre = NET.online ? flushQueue().catch(function () {}) : Promise.resolve();
  return pre.then(function () {
    return Promise.all([loadContent(), _netApi('getBootstrap', token, true).then(function (d) {
      NET.online = true; store.set('ev_lastuid', d.user.id); return d;
    }, function (e) {
      if (!isNetErr(e)) throw e;
      NET.online = false;
      var c = jget('ev_boot_' + store.get('ev_lastuid'), null); if (!c) throw e;
      return c;
    })]);
  }).then(function (r) {
    var d = r[1];
    if (!lite) { d.curriculum = r[0].curriculum; d.ieltsContent = r[0].ieltsContent; d.placement = r[0].placement; }
    d.leaderboard = [];
    setTimeout(saveBootCache, 0);
    return d;
  });
}
/* Local scoring — mirrors the server rules so learning works offline. */
function localUserAddXp(xp, newLevel) {
  var u = U(); u.xp = (u.xp || 0) + xp; if (newLevel !== undefined && newLevel > (u.level || 0)) u.level = newLevel; return JSON.parse(JSON.stringify(u));
}
function localAddQuiz(kind, ref, level, score, total, percent) { (S.d.quizzes = S.d.quizzes || []).unshift({ ts: Date.now(), kind: kind, refId: ref, level: level, score: score, total: total, percent: percent }); }
function localScore(fn, a) {
  var firstPass = function (id) { var p = prog(id); return !(p && p.passed); };
  if (fn === 'submitLesson') {
    var id = a[1], ans = a[2] || [], f = lessonById(id); if (!f) throw new Error('Lesson not found');
    var score = 0, correct = f.lesson.quiz.map(function (q, i) { if (Number(ans[i]) === q.a) score++; return q.a; });
    var total = correct.length, percent = Math.round(score / total * 100), pass = percent >= Number((S.d.settings && S.d.settings.passMark) || 70);
    var fp = pass && firstPass(id), xp = fp ? 50 + (percent === 100 ? 20 : 0) : (pass ? 5 : 2), levelUp = false, nl;
    upsertLocalProgress(id, f.level.n, percent, pass);
    if (fp && f.level.lessons.every(function (l) { return passed(l.id); })) { levelUp = true; xp += 200; nl = Math.min(12, f.level.n + 1); }
    localAddQuiz('lesson', id, f.level.n, score, total, percent);
    return { score: score, total: total, percent: percent, passed: pass, xpGained: xp, levelUp: levelUp, correct: correct, user: localUserAddXp(xp, nl), offline: true };
  }
  if (fn === 'submitLevelTest') {
    var n = Number(a[1]), items = a[2] || [], sc = 0;
    var cor = items.map(function (it) { var f2 = lessonById(it.lessonId); if (!f2) return -1; var q = f2.lesson.quiz[Number(it.qi)]; if (!q) return -1; if (Number(it.ans) === q.a) sc++; return q.a; });
    var tot = cor.length || 1, pc = Math.round(sc / tot * 100), ps = pc >= 70, fp2 = ps && firstPass('TEST-' + n);
    var xp2 = fp2 ? 100 : (ps ? 10 : 3), testOut = pc >= 80 && n < 12 && (U().level || 0) <= n; if (testOut) xp2 += 150;
    upsertLocalProgress('TEST-' + n, n, pc, ps); localAddQuiz('level_test', 'TEST-' + n, n, sc, tot, pc);
    return { score: sc, total: tot, percent: pc, passed: ps, xpGained: xp2, correct: cor, levelUp: testOut, user: localUserAddXp(xp2, testOut ? n + 1 : undefined), offline: true };
  }
  if (fn === 'completePractice') {
    var XP = { practice: 25, vocab: 30, speaking: 20, ielts_vocab: 20, ielts_strategy: 15, ielts_drill: 25, vtopic: 15, story: 25, connectors: 20, bank: 15, grammar: 20, review: 10 };
    var kind = a[1], ref = String(a[2]).slice(0, 40), pct = Number(a[3]), pid = kind.toUpperCase() + '-' + ref;
    if (!XP[kind]) throw new Error('Unknown type');
    var xp3 = firstPass(pid) ? XP[kind] : 3; upsertLocalProgress(pid, null, pct, true);
    return { xpGained: xp3, user: localUserAddXp(xp3), offline: true };
  }
  if (fn === 'submitReading') {
    var lv = Number(a[1]), keys = CONTENT && CONTENT.readingKeys[lv]; if (!keys) { var er = new Error('Connect to the internet to check this test.'); throw er; }
    var s2 = 0, ans2 = a[2] || []; keys.forEach(function (k, i) { if (Number(ans2[i]) === k) s2++; });
    var p2 = Math.round(s2 / keys.length * 100), ok2 = p2 >= 75, xp4 = ok2 && firstPass('READ-' + lv) ? 40 : 5;
    upsertLocalProgress('READ-' + lv, lv, p2, ok2); localAddQuiz('reading', 'READ-' + lv, lv, s2, keys.length, p2);
    return { score: s2, total: keys.length, percent: p2, passed: ok2, xpGained: xp4, correct: keys, user: localUserAddXp(xp4), offline: true };
  }
  if (fn === 'setUserData') return true;
  throw new Error('offline');
}
api = function (fn) {
  var args = Array.prototype.slice.call(arguments, 1);
  if (fn === 'getBootstrap') return getBootstrapApp(args[0], args[1]);
  if (fn === 'getLeaderboard') return Promise.resolve([]);
  var offlineFallback = function (e) {
    if (fn === 'logEvent') return {};
    if (fn === 'heartbeat') return { announcement: S.d && S.d.settings ? S.d.settings.announcement : '' };
    if (QUEUE_FNS[fn] && S.d) { var r = localScore(fn, args); queuePush(fn, args); trackXp(r); setTimeout(saveBootCache, 0); return r; }
    throw new Error(e && isNetErr(e) ? 'You’re offline. This part needs the internet — everything in your learning path works offline.' : (e && e.message) || 'offline');
  };
  if (!NET.online && (QUEUE_FNS[fn] || fn === 'logEvent') && S.d) { try { return Promise.resolve(offlineFallback({ net: true })); } catch (e) { return Promise.reject(e); } }
  return _netApi.apply(null, arguments).then(function (d) {
    if (!NET.online) { NET.online = true; renderTop(); flushQueue(); }
    trackXp(d); if (d && d.user && S.d) setTimeout(saveBootCache, 0); return d;
  }, function (e) {
    if (!isNetErr(e)) throw e;
    NET.online = false; renderTop();
    return offlineFallback(e);
  });
};
window.addEventListener('online', function () { NET.online = true; flushQueue(); renderTop(); });
window.addEventListener('offline', function () { NET.online = false; renderTop(); });

/* =====================================================================
   DAILY GOAL & STREAK
   ===================================================================== */
var GOALS = [[10, 'Casual', '☕'], [20, 'Regular', '🙂'], [30, 'Serious', '💪'], [50, 'Intense', '🔥']];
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
  var keys = Object.keys(days).sort(); while (keys.length > 150) delete days[keys.shift()];
  jset('ev_days_' + uid(), days); syncPrefs(); renderTop();
  if (before < g && days[k] >= g) setTimeout(goalReached, 1800);
}
function goalReached() {
  var s = streakCount();
  modal('<div style="text-align:center"><div style="font-size:72px;animation:pop .6s">🎯</div><h2 style="margin:8px 0">Daily goal complete!</h2><p class="muted">You earned ' + todayXp() + ' XP today.</p>' +
    '<div class="rhero" style="margin:16px 0"><div class="big">🔥 ' + s + '</div><div style="font-weight:800;margin-top:6px">day streak</div></div><button class="btn block lg" onclick="closeModal()">Continue</button></div>');
  confetti(); sfx(true);
}
function syncPrefs() {
  clearTimeout(S.prefT);
  S.prefT = setTimeout(function () { if (!S.d) return; api('setUserData', S.token, 'prefs', { goal: goalGet(), days: daysGet(), theme: store.get('ev_theme') || 'light' }).catch(function () {}); }, 2500);
}
function weekHtml() {
  var days = daysGet(), d = new Date(), out = []; d.setDate(d.getDate() - 6);
  for (var i = 0; i < 7; i++) { var on = days[dayKey(d)] > 0; out.push('<div>' + 'SMTWTFS'.charAt(d.getDay()) + '<i class="' + (on ? 'on' : '') + '">' + (on ? '🔥' : '') + '</i></div>'); d.setDate(d.getDate() + 1); }
  return '<div class="week">' + out.join('') + '</div>';
}

/* =====================================================================
   SMART REVIEW (spaced repetition) — words + questions you got wrong
   ===================================================================== */
var SRS_GAP = [0, 1, 2, 4, 7, 15, 30, 60];
function srsGet() { return jget('ev_srs_' + uid(), {}); }
function srsSet(m) { jset('ev_srs_' + uid(), m); syncSrs(); }
function syncSrs() { clearTimeout(S.srsT); S.srsT = setTimeout(function () { if (!S.d) return; api('setUserData', S.token, 'srs', srsGet()).catch(function () {}); }, 4000); }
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
  items.forEach(function (it) { var w = null; words.forEach(function (x) { if (!w && (it.say === x[0] || it.q === x[0] || (it.o && it.o[it.a] === x[0]) || (it.why || '').indexOf(x[0] + ' —') === 0)) w = x; }); if (w) it.srs = [w[0], w[1], w[2] || '']; });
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
function reviewItems(max) {
  var m = srsGet(), keys = srsDue(m);
  var practice = !keys.length;
  if (practice) keys = Object.keys(m).sort(function (a, b) { return (m[a].b || 1) - (m[b].b || 1); }).slice(0, max);
  keys = shuffle(keys).slice(0, max);
  var words = Object.keys(m).filter(function (k) { return m[k].t === 'w'; }).map(function (k) { return m[k]; });
  var extra = ['house', 'beautiful', 'quickly', 'teacher', 'yesterday', 'happy', 'water', 'difficult'];
  var extraAr = ['بيت', 'جميل', 'بسرعة', 'مدرس', 'أمس', 'سعيد', 'ماء', 'صعب'];
  var enPool = words.map(function (w) { return w.en; }).concat(extra), arPool = words.map(function (w) { return w.ar; }).concat(extraAr);
  var items = [];
  keys.forEach(function (k, i) {
    var e = m[k];
    if (e.t === 'w') {
      var mode = ['en', 'ar', 'listen'][i % 3];
      if (mode === 'ar') { var o = shuffle([e.en].concat(shuffle(enPool.filter(function (x) { return x !== e.en; })).slice(0, 3))); items.push({ q: '🇪🇬 ' + e.ar + ' = ?', o: o, a: o.indexOf(e.en), say: '', srsKey: k, why: e.en + (e.ex ? ' — ' + e.ex : '') }); }
      else { var o2 = shuffle([e.ar].concat(shuffle(arPool.filter(function (x) { return x !== e.ar; })).slice(0, 3))); items.push(mode === 'listen' ? { q: '🎧 Listen and choose the meaning', o: o2, a: o2.indexOf(e.ar), say: e.en, auto: true, rtl: true, srsKey: k, why: e.en } : { q: e.en, o: o2, a: o2.indexOf(e.ar), say: e.en, rtl: true, srsKey: k, why: e.ex }); }
    } else if (e.t === 'q') {
      var f = lessonById(e.id), qq = f && f.lesson.quiz[e.qi];
      if (qq) items.push({ q: qq.q, o: qq.o, a: qq.a, tip: f.lesson.tip, srsKey: k });
    }
  });
  return { items: items, practice: practice };
}
function startSmartReview() {
  var R2 = reviewItems(15);
  if (!R2.items.length) { toast('Nothing to review yet — finish a lesson or a word quiz first 😉'); return; }
  practiceQuiz('🔁 Smart review', R2.items, 'review', 'R' + dayKey(), ['review']);
}
startReview = startSmartReview;

/* =====================================================================
   APP SHELL: app bar, tabs, history, immersive player
   ===================================================================== */
var TABS = [['home', '🏠', 'Learn'], ['review', '🔁', 'Review'], ['explore', '🧭', 'Explore'], ['ielts', '🎓', 'IELTS'], ['profile', '👤', 'Me']];
var EXPLORE_KIDS = ['grammar', 'vocab', 'library', 'connectors', 'bank', 'slang', 'skills', 'chat', 'levels', 'level'];
EXPLORE_KIDS.forEach(function (k) { PARENT[k] = 'explore'; });
PARENT.level = 'home'; PARENT.levels = 'home'; PARENT.path = 'home';
var IMMERSIVE = { quiz: 1, practice: 1, flash: 1 };
function tabOf(v) { var seen = 0; while (PARENT[v] && seen++ < 4) v = PARENT[v]; return v; }
renderSide = function () {
  var due = S.d ? srsDue().length : 0;
  $('bnav').innerHTML = TABS.map(function (t) { return '<button data-v="' + t[0] + '" onclick="tabGo(\'' + t[0] + '\')"><span class="ni">' + t[1] + '</span>' + t[2] + (t[0] === 'review' && due ? '<span class="nbadge">' + (due > 99 ? '99+' : due) + '</span>' : '') + '</button>'; }).join('');
  markNav();
};
function tabGo(v) { S.hist = []; go(v); }
markNav = function () {
  var v = tabOf(S.view);
  document.querySelectorAll('#bnav [data-v]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-v') === v); });
  document.body.classList.toggle('immersive', !!IMMERSIVE[S.view]);
};
renderTop = function () {
  if (!S.d || !$('top')) return;
  var n = planLevel(), L = lvl(n), s = streakCount(), tx = todayXp(), g = goalGet(), q = queueGet().length;
  var pct = Math.min(100, Math.round(tx / g * 100));
  $('top').innerHTML = '<button class="tb-lv" onclick="levelSheet()"><span class="f">' + L.icon + '</span>L' + n + ' · ' + esc(L.cefr) + ' ▾</button>' +
    '<div class="tb-chips">' + (!NET.online || q ? '<span class="tb-chip off-net" onclick="syncInfo()">' + (NET.online ? '☁️ ' + q : '📴') + '</span>' : '') +
    '<span class="tb-chip fire' + (todayXp() ? '' : ' off') + '" onclick="tabGo(\'profile\')">🔥 ' + s + '</span>' +
    '<span class="tb-chip xp" onclick="tabGo(\'profile\')"><span class="tb-goal" style="background:conic-gradient(var(--p) ' + pct + '%,var(--lock) 0)"><span style="background:var(--bg);width:18px;height:18px;border-radius:50%;display:grid;place-items:center;font-size:10px">' + (pct >= 100 ? '✓' : '⚡') + '</span></span>' + tx + '/' + g + '</span></div>';
  var b = document.querySelector('#bnav [data-v=review]'); if (b) { var due = srsDue().length, nb = b.querySelector('.nbadge'); if (due && !nb) b.insertAdjacentHTML('beforeend', '<span class="nbadge"></span>'); nb = b.querySelector('.nbadge'); if (nb) { if (due) nb.textContent = due > 99 ? '99+' : due; else nb.remove(); } }
};
function syncInfo() {
  var q = queueGet().length;
  modal('<h3 style="margin-bottom:8px">' + (NET.online ? '☁️ Sync' : '📴 You’re offline') + '</h3><p class="muted">' + (NET.online ? '' : 'Lessons, words, stories, review and tests keep working. ') + (q ? q + ' result(s) saved on this phone will be uploaded automatically when you’re back online.' : 'Everything is synced.') + '</p>' +
    '<button class="btn block" style="margin-top:14px" onclick="closeModal();flushQueue()">Sync now</button>');
}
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
toggleTheme = function () { store.set('ev_theme', (store.get('ev_theme') || 'light') === 'light' ? 'dark' : 'light'); applyTheme(); renderTop(); nativeStatusBar(); syncPrefs(); };
installApp = function () { toast('✅ You’re using the EngliVerse app'); };
isStandalone = function () { return true; };

/* =====================================================================
   LEARN — the path map
   ===================================================================== */
var NODE_IC = { lesson: '📘', gtopic: '📚', vtopic: '🧩', story: '📖', test: '🏆' };
var ZIG = [0, 48, 72, 48, 0, -48, -72, -48];
function levelSheet() {
  var n = planLevel();
  modal('<h3 style="margin-bottom:12px">Choose your level</h3>' + S.d.curriculum.map(function (l) {
    var ok = unlocked(l.n), p = levelPct(l.n);
    return '<div class="goalopt' + (l.n === n ? ' on' : '') + '" style="opacity:' + (ok ? 1 : .5) + '" onclick="' + (ok ? 'store.set(\'ev_plan_\'+U().id,' + l.n + ');closeModal();tabGo(\'home\')' : 'toast(\'🔒 Finish the level before it, pass its test with 80%, or take the placement test\')') + '"><span>' + l.icon + ' Level ' + l.n + ' · ' + esc(l.name) + ' <span class="muted small">' + esc(l.cefr) + '</span></span><span class="small">' + (ok ? p + '%' : '🔒') + '</span></div>';
  }).join('') + '<button class="btn ghost block" style="margin-top:10px" onclick="closeModal();go(\'placementIntro\')">🧭 Placement test</button>');
}
function stepSheet(s, P, isCur) {
  var L = P.L;
  modal('<div class="sheet-step"><div style="font-size:54px">' + (NODE_IC[s.t] || s.icon) + '</div><div class="sk">Unit ' + (s.unit + 1) + ' · ' + esc(s.kind) + '</div><h3>' + esc(s.title) + '</h3><p class="muted small">About ' + s.min + ' min' + (s.done && s.score !== undefined && s.score !== null ? ' · Best score ' + s.score + '%' : '') + '</p>' +
    '<button class="btn block lg" style="margin-top:16px;background:' + L.color[0] + ';box-shadow:0 4px 0 rgba(0,0,0,.25)" onclick="' + act(function () { closeModal(); openStep(s); }) + '">' + (s.done ? 'Practise again' : isCur ? 'Start' : 'Start anyway') + '</button>' +
    (s.t === 'lesson' && !s.done ? '<button class="btn ghost block" style="margin-top:10px" onclick="' + act(function () { closeModal(); startLessonQuiz(s.open[1]); }) + '">⏭ I know this — take the quiz</button>' : '') + '</div>');
}
VIEWS.home = function () {
  var u = U(), h = '';
  if (u.placementLevel === null && !store.get('ev_skipPlace_' + u.id)) h += '<div class="dcard" onclick="go(\'placementIntro\')"><span class="di">🧭</span><div style="flex:1"><b>Find your level first</b><span class="muted small">26 questions · start in the right place</span></div><span>›</span></div>';
  var due = srsDue().length;
  if (due) h += '<div class="dcard rev" onclick="startSmartReview()"><span class="di">🔁</span><div style="flex:1"><b>' + due + ' item' + (due > 1 ? 's' : '') + ' to review</b><span class="muted small">Review now, before you forget them</span></div><span>›</span></div>';
  return h + loadingBox('planBox') + '<button class="pjump" id="pjump" onclick="jumpCur()">⬆</button>';
};
function jumpCur() { var el = document.querySelector('.pwrap.cur'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
AFTER.home = function () {
  var n = planLevel();
  loadPath(n).then(function (P) {
    var L = P.L, pct = Math.round(P.done / P.all.length * 100), k = 0, c1 = L.color[0], c2 = L.color[1];
    var h = '<div class="lvhead" style="background:' + grad(L.color) + '" onclick="levelSheet()"><div class="li">' + L.icon + '</div><div style="flex:1"><div class="lk">Level ' + n + ' · ' + esc(L.cefr) + '</div><h2>' + esc(L.name) + '</h2>' + bar(pct, 'rgba(255,255,255,.95)') + '<div class="small" style="margin-top:6px;opacity:.95">' + P.done + ' of ' + P.all.length + ' steps · ' + pct + '%</div></div><span style="font-size:22px">▾</span></div>';
    P.units.forEach(function (un, ui) {
      var d = un.steps.filter(function (s) { return s.done; }).length;
      h += '<div class="ubanner" style="background:' + (ui % 2 ? grad([c2, c1]) : grad(L.color)) + '"><div><div class="uk">Unit ' + (ui + 1) + ' · ' + d + '/' + un.steps.length + '</div><b>' + esc(un.title) + '</b></div>' +
        (un.steps[0] && un.steps[0].t === 'lesson' ? '<button class="ug" title="Guidebook" onclick="go(\'lesson\',\'' + un.steps[0].open[1] + '\')">📖</button>' : '') + '</div><div class="pnodes">';
      un.steps.forEach(function (s) {
        var cur = s === P.next, x = ZIG[k++ % ZIG.length];
        h += '<div class="pwrap' + (cur ? ' cur' : '') + '" style="transform:translateX(' + x + 'px);--lc1:' + c1 + ';--lc2:' + shade(c1) + '">' + (cur ? '<div class="pbub">START</div>' : '') +
          '<button class="pnode' + (s.done ? ' done' : cur ? ' cur' : '') + '" onclick="' + act(function () { stepSheet(s, P, cur); }) + '">' + (NODE_IC[s.t] || s.icon) + (s.done ? '<span class="pck">✓</span>' : '') + '</button><div class="plabel">' + esc(s.title) + '</div></div>';
      });
      h += '</div>';
    });
    h += '<div class="pnext">' + (n < 12 ? (unlocked(n + 1) ? '<button class="btn lg" onclick="store.set(\'ev_plan_\'+U().id,' + (n + 1) + ');tabGo(\'home\')">Go to level ' + (n + 1) + ' →</button>' : '<div class="muted small">🔒 Level ' + (n + 1) + ' opens when you finish this level or pass its test with 80%</div>') : '<div class="muted">👑 This is the last level</div>') + '</div>';
    $('planBox').outerHTML = '<div id="planBox">' + h + '</div>';
    var cur = document.querySelector('.pwrap.cur');
    if (cur) setTimeout(function () { cur.scrollIntoView({ block: 'center' }); }, 60);
    var pj = $('pjump'); if (pj && cur) { var onS = function () { if (S.view !== 'home') return window.removeEventListener('scroll', onS); var r = cur.getBoundingClientRect(); pj.classList.toggle('show', r.top < 60 || r.bottom > innerHeight - 90); }; window.addEventListener('scroll', onS, { passive: true }); }
  }).catch(function (e) { failBox('planBox', e); });
};
function shade(hex) { try { var n = parseInt(hex.slice(1), 16), r = (n >> 16) * .75, g = ((n >> 8) & 255) * .75, b = (n & 255) * .75; return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')'; } catch (e) { return '#333'; } }
VIEWS.path = VIEWS.home; AFTER.path = AFTER.home;

/* =====================================================================
   REVIEW tab
   ===================================================================== */
VIEWS.review = function () {
  var m = srsGet(), keys = Object.keys(m), due = srsDue(m).length;
  var words = keys.filter(function (k) { return m[k].t === 'w'; }), qs = keys.length - words.length;
  var learning = keys.filter(function (k) { return (m[k].b || 1) <= 3; }).length, strong = keys.filter(function (k) { return m[k].b >= 4 && m[k].b < 6; }).length, mastered = keys.filter(function (k) { return m[k].b >= 6; }).length;
  var h = '<h1 class="h-title" style="margin:6px 0 12px">🔁 Smart review</h1>' +
    '<div class="rhero"><div class="big">' + due + '</div><div style="font-weight:800;margin-top:4px">' + (due ? 'item' + (due > 1 ? 's' : '') + ' due today' : 'All caught up! ✓') + '</div>' +
    (keys.length ? '<button class="btn lg block" onclick="startSmartReview()">' + (due ? 'Start review' : 'Practise anyway') + '</button>' : '') + '</div>';
  if (!keys.length) h += '<div class="card" style="margin-top:14px"><h3>How it works</h3><p class="muted" style="margin-top:6px">Every word you practise in a vocabulary quiz, and every question you get wrong in a lesson, is saved here. The app brings each one back just before you’d forget it — after 1, 2, 4, 7, 15, 30 days.</p><button class="btn block" style="margin-top:14px" onclick="tabGo(\'home\')">Start learning</button></div>';
  else h += '<div class="rstats"><div class="card"><b>' + learning + '</b><span class="muted small">Learning</span></div><div class="card"><b>' + strong + '</b><span class="muted small">Strong</span></div><div class="card"><b>' + mastered + '</b><span class="muted small">Mastered</span></div></div>' +
    '<div class="card"><div class="row between"><h3>🧩 Words</h3><span class="chip">' + words.length + '</span></div>' + (words.length ? '<div style="margin-top:8px">' + words.sort(function (a, b) { return m[a].d - m[b].d; }).slice(0, 60).map(function (k) { var e = m[k], st = Math.min(7, e.b || 1); return '<div class="row between" style="padding:8px 0;border-bottom:1px solid var(--border)"><span class="row" style="gap:8px">' + sayBtn(e.en).replace('class="say"', 'class="say" style="width:34px;height:34px;font-size:14px"') + '<b class="en">' + esc(e.en) + '</b></span><span class="row" style="gap:8px"><span style="font-weight:700">' + esc(e.ar) + '</span><span title="strength" style="letter-spacing:-2px;color:var(--ok)">' + '●'.repeat(st) + '<span style="color:var(--lock)">' + '●'.repeat(7 - st) + '</span></span></span></div>'; }).join('') + '</div>' : '<p class="muted small">Take a vocabulary quiz to add words.</p>') + '</div>' +
    '<div class="card" style="margin-top:12px"><div class="row between"><h3>📘 Grammar mistakes</h3><span class="chip">' + qs + '</span></div><p class="muted small" style="margin-top:6px">Questions you missed in lessons and level tests come back here until you get them right.</p></div>';
  return h;
};

/* =====================================================================
   EXPLORE tab
   ===================================================================== */
VIEWS.explore = function () {
  var T = [['grammar', '📘', 'Grammar', '63 topics + rules'], ['vocab', '🧩', 'Vocabulary', '6,500 words'], ['library', '📚', 'Stories', '78 graded stories'], ['skills', '🎧', 'Listening & Reading', 'Texts with audio'],
    ['connectors', '🔗', 'Connectors', 'Linking words'], ['bank', '🏦', 'Language Bank', 'Verbs & mistakes'], ['slang', '😎', 'Slang', 'Everyday phrases'], ['chat', '🤖', 'AI Tutor', 'Talk & get corrected']];
  return '<h1 class="h-title" style="margin:6px 0 12px">🧭 Explore</h1><div class="xgrid">' +
    T.map(function (t) { return '<div class="xtile" onclick="go(\'' + t[0] + '\')"><span class="xi">' + t[1] + '</span><b>' + t[2] + '</b><span>' + t[3] + '</span></div>'; }).join('') +
    '<div class="xtile wide" onclick="go(\'levels\')"><span class="xi">🪜</span><div><b>All levels</b><br><span>Lessons and level tests, 0 → 12</span></div></div>' +
    '<div class="xtile wide" onclick="go(\'placementIntro\')"><span class="xi">🧭</span><div><b>Placement test</b><br><span>Find the right level for you</span></div></div></div>';
};

/* =====================================================================
   ME tab (profile + daily goal + app settings)
   ===================================================================== */
var _profile = VIEWS.profile;
VIEWS.profile = function () {
  var g = goalGet(), s = streakCount(), q = queueGet().length;
  var base = _profile().replace(/<div class="row between" style="margin:14px 0"><span>Mobile app<\/span>[\s\S]*?<\/button><\/div>/, '<div class="row between" style="margin:14px 0"><span>App version</span><span class="muted small">' + esc(APP_BUILD) + '</span></div><div class="row between" style="margin:14px 0"><span>Sync</span><button class="btn sm ghost" onclick="syncInfo()">' + (NET.online ? (q ? '☁️ ' + q + ' waiting' : '✓ Synced') : '📴 Offline') + '</button></div>');
  return '<div class="card" style="margin:6px 0 14px"><div class="row between"><div><h3>🔥 ' + s + '-day streak</h3><p class="muted small">Today: ' + todayXp() + ' / ' + g + ' XP</p></div><span style="font-size:40px">' + (todayXp() >= g ? '🎯' : '⚡') + '</span></div>' + weekHtml() +
    '<div class="sec-title" style="margin-top:18px">Daily goal</div>' + GOALS.map(function (o) { return '<div class="goalopt' + (o[0] === g ? ' on' : '') + '" onclick="store.set(\'ev_goal_\'+uid(),' + o[0] + ');syncPrefs();rerender();renderTop()"><span>' + o[2] + ' ' + o[1] + '</span><span class="small">' + o[0] + ' XP / day</span></div>'; }).join('') + '</div>' + base;
};

/* =====================================================================
   PULL user data (memorised words + prefs + review) from the server
   ===================================================================== */
var _pullUserData = pullUserData;
pullUserData = function () {
  _pullUserData();
  return _netApi('getUserData', S.token).then(function (d) {
    if (d.prefs) {
      if (d.prefs.goal && !store.get('ev_goal_' + uid())) store.set('ev_goal_' + uid(), d.prefs.goal);
      var loc = daysGet(), srv = d.prefs.days || {}, ch = false;
      Object.keys(srv).forEach(function (k) { if ((srv[k] || 0) > (loc[k] || 0)) { loc[k] = srv[k]; ch = true; } });
      if (ch) jset('ev_days_' + uid(), loc);
    }
    if (d.srs) {
      var m = srsGet(), c2 = false;
      Object.keys(d.srs).forEach(function (k) { var a = m[k], b = d.srs[k]; if (!a || (b.d > a.d)) { m[k] = b; c2 = true; } });
      if (c2) jset('ev_srs_' + uid(), m);
      if (Object.keys(m).length > Object.keys(d.srs).length) syncSrs();
    } else if (Object.keys(srsGet()).length) syncSrs();
    renderTop(); if (S.view === 'review') rerender();
  }).catch(function () {});
};

/* =====================================================================
   BOOT (works offline with the cached account)
   ===================================================================== */
function hasStoredSession() { try { for (var i = 0; i < localStorage.length; i++) if (/^sb-.*-auth-token$/.test(localStorage.key(i))) return true; } catch (e) {} return false; }
init = function () {
  applyTheme(); nativeSetup();
  var cached = store.get('ev_lastuid') && store.get('ev_boot_' + store.get('ev_lastuid'));
  var boot = function () { S.token = store.get('ev_token'); loadApp().catch(function (e) { console.warn(e); S.token = null; if ($('landing').classList.contains('hidden')) showLanding(); }); };
  if (cached && hasStoredSession() && !navigator.onLine) { NET.online = false; boot(); return; }
  SB.auth.getSession().then(function (r) {
    if ((r.data && r.data.session) || (cached && hasStoredSession())) boot(); else showLanding();
  }, function () { if (cached) boot(); else showLanding(); });
};
loadApp = function (firstRoute) {
  var start = S.token || !NET.online ? Promise.resolve() : _netApi('openVisit').then(function (r) { S_setToken(r.token); }, function (e) { if (!isNetErr(e)) throw e; });
  return start.then(function () { return api('getBootstrap', S.token); }).then(function (d) {
    S.d = d; store.set('ev_lastuid', d.user.id);
    $('landing').classList.add('hidden'); $('app').classList.remove('hidden');
    hideLoader(); renderSide(); renderTop(); renderAnnounce(); startHeartbeat();
    S.hist = [];
    if (firstRoute) go(firstRoute); else if (U().placementLevel === null && !store.get('ev_skipPlace_' + U().id)) go('placementIntro'); else go('home');
    if (NET.online) { pullUserData(); flushQueue(); }
    saveBootCache();
  });
};
var _forceOut = forceOut;
forceOut = function (msg) { _forceOut(msg); };
doLogout = function () {
  if (queueGet().length && !confirm('Some offline results haven’t been uploaded yet. Sign out anyway?')) return;
  api('logout', S.token).catch(function () {});
  S.token = null; store.del('ev_token'); if (S.hb) clearInterval(S.hb); clearTimers(); SB.auth.signOut().catch(function () {});
  $('app').classList.add('hidden'); S.d = null; showLanding(); toast('👋 Signed out');
};

/* ---------- Welcome screen (signed out) ---------- */
showLanding = function () {
  $('landing').classList.remove('hidden'); hideLoader();
  $('landing').innerHTML = '<div class="welcome"><div><div class="w-logo">E</div><h1>EngliVerse</h1><p>Learn English step by step — grammar, words, stories and IELTS, in short daily lessons.</p>' +
    '<div class="w-art"><span>📘 Grammar</span><span>🧩 6,500 words</span><span>📖 Stories</span><span>🔁 Smart review</span><span>🎓 IELTS</span><span>📴 Works offline</span></div></div>' +
    '<div><button class="btn lg" onclick="authModal(\'register\')">Get started</button><button class="btn ghost lg" onclick="authModal(\'login\')">I already have an account</button></div></div>';
  _netApi('getPublicInfo').then(function (i) { S.pub = i; }).catch(function () {});
};
renderLanding = function () { showLanding(); };

/* =====================================================================
   NATIVE BRIDGES
   ===================================================================== */
function nativeStatusBar() {
  if (!NATIVE || !NP.StatusBar) return;
  var dark = (store.get('ev_theme') || 'light') === 'dark';
  try { NP.StatusBar.setStyle({ style: dark ? 'DARK' : 'LIGHT' }); NP.StatusBar.setBackgroundColor({ color: dark ? '#0e0c1d' : '#f6f4ff' }); } catch (e) {}
}
/* Speech: Android WebView has no speechSynthesis — use the native TTS engine. */
if (NATIVE && NP.TextToSpeech) {
  var TTS = NP.TextToSpeech;
  window.speechSynthesis = { cancel: function () { try { TTS.stop(); } catch (e) {} }, speak: function () {}, getVoices: function () { return []; }, speaking: false };
  speak = function (text, opts) {
    opts = opts || {};
    var p = TTS.speak({ text: String(text || ''), lang: 'en-GB', rate: opts.rate || 0.92, pitch: 1, volume: 1, category: 'ambient', queueStrategy: opts.queue ? 1 : 0 });
    return p.catch(function () { return TTS.speak({ text: String(text || ''), lang: 'en-US', rate: opts.rate || 0.92 }).catch(function () { toast('Install Google “Speech Services” to hear the words', 'no'); }); });
  };
}
/* Speech recognition for the AI tutor mic */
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
/* Google sign-in: open the system browser, come back through engliverse://auth */
var _googleLogin = googleLogin;
googleLogin = function () {
  if (!NATIVE || !NP.Browser) return _googleLogin();
  store.del('ev_token');
  SB.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: APP_SITE, skipBrowserRedirect: true } }).then(function (r) {
    if (r.error) throw r.error; return NP.Browser.open({ url: r.data.url });
  }).catch(function (e) { var el = $('fErr'); if (el) el.textContent = authErr(e); else toast(authErr(e), 'no'); });
};
forgotPw = function () {
  var email = ($('fEmail') && $('fEmail').value.trim()) || '';
  if (!email) { $('fErr').textContent = 'Enter your email first, then tap "Forgot password".'; return; }
  store.set('ev_pwreset', Date.now());
  SB.auth.resetPasswordForEmail(email, { redirectTo: APP_SITE }).then(function (r) {
    if (r.error) throw r.error; modal('<div class="empty"><span class="ei">📧</span><h3>Check your email</h3><p>Open the link on this phone — it will bring you back to the app to choose a new password.</p></div>');
  }).catch(function (err) { $('fErr').textContent = authErr(err); });
};
function handleAuthUrl(url) {
  try {
    var u = new URL(url), p = u.searchParams, h = new URLSearchParams((u.hash || '').replace(/^#/, ''));
    var code = p.get('code'), at = p.get('access_token') || h.get('access_token'), rt = p.get('refresh_token') || h.get('refresh_token');
    var err = p.get('error_description') || h.get('error_description');
    if (NP.Browser) NP.Browser.close().catch(function () {});
    if (err) { toast(err, 'no'); return; }
    var pr = code ? SB.auth.exchangeCodeForSession(code) : (at && rt ? SB.auth.setSession({ access_token: at, refresh_token: rt }) : null);
    if (!pr) return;
    pr.then(function (r) {
      if (r.error) throw r.error;
      closeModal(); store.del('ev_token'); S.token = null;
      var reset = (p.get('type') || h.get('type')) === 'recovery' || (Date.now() - Number(store.get('ev_pwreset') || 0) < 864e5 && !code);
      return _netApi('openVisit').then(function (v) { S_setToken(v.token); toast('👋 Welcome, ' + esc(v.user.name), 'ok'); return loadApp(); }).then(function () { if (reset) { store.del('ev_pwreset'); newPasswordModal(); } });
    }).catch(function (e) { toast(authErr(e), 'no'); });
  } catch (e) { console.warn(e); }
}
function nativeSetup() {
  if (!NATIVE) return;
  document.documentElement.classList.add('native');
  nativeStatusBar();
  try { NP.SplashScreen && NP.SplashScreen.hide(); } catch (e) {}
  if (NP.App) {
    NP.App.addListener('backButton', function () { if (!goBack()) NP.App.exitApp(); });
    NP.App.addListener('appUrlOpen', function (e) { if (e && e.url && /^engliverse:/.test(e.url)) handleAuthUrl(e.url); });
    NP.App.addListener('resume', function () { if (S.d && NET.online) { flushQueue(); softRefresh(); } renderTop(); });
  }
  if (NP.Network) {
    NP.Network.getStatus().then(function (s) { NET.online = s.connected; renderTop(); }).catch(function () {});
    NP.Network.addListener('networkStatusChange', function (s) { var was = NET.online; NET.online = s.connected; renderTop(); if (s.connected && !was && S.d) { flushQueue(); softRefresh(); } });
  }
}
goAdmin = function () { if (!NET.online) return toast('The control panel needs the internet', 'no'); location.href = 'admin.html'; };
/* words marked "Got it" join the smart review too */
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
