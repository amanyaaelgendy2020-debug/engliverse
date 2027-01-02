/**
 * EngliVerse — منطق الخادم (يعمل داخل Supabase Edge Function)
 * كل طلبات المنصة تمر هنا: { fn, args } + JWT المستخدم من Supabase Auth.
 * الجداول مقفولة بـ RLS، وهذا الملف يستخدم مفتاح الخدمة (service role).
 */
import { CURRICULUM, LEVEL_READING, PLACEMENT, IELTS, rawToBand_ } from './content.js';

const TZ = 'Africa/Cairo';
const ONLINE_WINDOW_SEC = 150;
const IDLE_GAP_MIN = 30;
const DEFAULT_SETTINGS = { platformName: 'EngliVerse', announcement: '', lockLevels: 'true', allowRegistration: 'true', passMark: '70', dailyGoal: '2', aiEnabled: 'true', aiProvider: 'gemini', aiModel: 'gemini-2.5-flash', aiDailyLimit: '40', ownerEmail: '', googleLogin: 'false' };
const EXPORT_TABLES = { Users: 'profiles', Sessions: 'visits', Activity: 'activity', Progress: 'progress', Quiz: 'quiz', Ielts: 'ielts', Activities: 'activities', Team: 'team' };

export function createApi(sb, opts) {
  opts = opts || {};
  const fetchFn = opts.fetch || fetch;
  const appUrl = opts.appUrl || '';

  /* ---------------- db helpers ---------------- */
  async function q(p) { const { data, error } = await p; if (error) throw new Error(error.message); return data; }
  async function one(t, m) { return (await q(sb.from(t).select('*').match(m).limit(1)))[0] || null; }
  async function list(t, m, o) {
    m = m || {}; o = o || {};
    let b = sb.from(t).select('*');
    if (Object.keys(m).length) b = b.match(m);
    if (o.gte) b = b.gte(o.gte[0], o.gte[1]);
    if (o.order) b = b.order(o.order, { ascending: !o.desc });
    if (o.limit) b = b.limit(o.limit);
    return q(b);
  }
  async function all(t, m, o) { // يتجاوز حد 1000 صف
    m = m || {}; o = o || {}; const out = []; let from = 0;
    for (;;) {
      let b = sb.from(t).select('*');
      if (Object.keys(m).length) b = b.match(m);
      if (o.gte) b = b.gte(o.gte[0], o.gte[1]);
      b = b.order(o.order || 'ts', { ascending: true }).range(from, from + 999);
      const rows = await q(b); out.push.apply(out, rows);
      if (rows.length < 1000) break; from += 1000;
    }
    return out;
  }
  const ins = async (t, obj) => (await q(sb.from(t).insert(obj).select()))[0];
  const upd = (t, m, patch) => q(sb.from(t).update(patch).match(m).select());
  const del = (t, m) => q(sb.from(t).delete().match(m));
  const ups = (t, obj, conflict) => q(sb.from(t).upsert(obj, { onConflict: conflict }).select());

  /* ---------------- utils ---------------- */
  const clean = (s, max) => { s = String(s === undefined || s === null ? '' : s).trim(); return max ? s.slice(0, max) : s; };
  const norm = (e) => String(e || '').trim().toLowerCase();
  const num = (v, d) => { const n = Number(v); return v === null || v === undefined || v === '' || isNaN(n) ? (d || 0) : n; };
  const bool = (v) => v === true || String(v).toLowerCase() === 'true';
  function parts(d) { const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false, weekday: 'short' }).formatToParts(d).forEach((x) => { p[x.type] = x.value; }); return p; }
  const dayKey = (d) => { const p = parts(d); return Number(p.year + p.month + p.day); };
  const hourOf = (d) => Number(parts(d).hour) % 24;
  const weekdayOf = (d) => ({ Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 })[parts(d).weekday];
  const isStaff = (u) => !!u && (u.role === 'admin' || u.role === 'staff');
  function parseUA(ua) {
    ua = String(ua || '');
    const type = /iPad|Tablet/i.test(ua) ? 'Tablet' : (/Mobi|Android|iPhone/i.test(ua) ? 'Mobile' : 'Desktop');
    const os = /Windows/i.test(ua) ? 'Windows' : /Android/i.test(ua) ? 'Android' : /iPhone|iPad|iOS/i.test(ua) ? 'iOS' : /Mac OS/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : 'Other';
    const br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Other';
    return type + ' · ' + os + ' · ' + br;
  }
  async function getSettings() { const o = Object.assign({}, DEFAULT_SETTINGS); (await list('settings')).forEach((r) => { o[r.key] = String(r.value); }); return o; }
  async function aiKey() { const r = await one('secrets', { key: 'AI_KEY' }); return r ? r.value : ''; }
  function pub(u) {
    return { id: u.id, name: String(u.name), email: String(u.email), role: u.role, status: u.status, createdAt: num(u.created_at), lastLogin: num(u.last_login),
      xp: num(u.xp), level: num(u.level), streak: num(u.streak), device: String(u.device || ''), placementLevel: u.placement_level === null || u.placement_level === undefined ? null : num(u.placement_level) };
  }
  async function logAct(u, type, detail, value) { await ins('activity', { ts: Date.now(), user_id: u.id, name: u.name, type, detail: clean(detail, 200), value: value === undefined || value === null ? '' : String(value) }); }
  async function addXp(u, xp, newLevel) {
    const r = await q(sb.rpc('add_xp', { uid: u.id, amt: xp, new_level: newLevel === undefined ? null : newLevel }));
    const row = Array.isArray(r) ? r[0] : r; if (row) Object.assign(u, row);
  }
  async function touchStreak(u) {
    const today = dayKey(new Date()), last = num(u.last_active_day);
    if (last === today) return;
    const s = last === dayKey(new Date(Date.now() - 864e5)) ? num(u.streak) + 1 : 1;
    await upd('profiles', { id: u.id }, { streak: s, last_active_day: today }); u.streak = s; u.last_active_day = today;
  }

  /* ---------------- auth & visits ---------------- */
  async function openVisit(ctx, u, resumed) {
    const now = Date.now(), device = ctx.ua ? parseUA(ctx.ua) : String(u.device || '');
    const v = await ins('visits', { user_id: u.id, name: u.name, email: u.email, login_at: now, last_seen: now, logout_at: 0, duration_sec: 0, device, status: 'active' });
    await upd('profiles', { id: u.id }, { last_login: now, device }); u.last_login = now; u.device = device;
    await touchStreak(u);
    await logAct(u, 'login', resumed ? 'عودة بعد انقطاع' : device, '');
    ctx.newVisit = v.id;
    return v;
  }
  async function auth(ctx, visitId, need) {
    if (!ctx.jwt) throw new Error('AUTH');
    const { data, error } = await sb.auth.getUser(ctx.jwt);
    if (error || !data || !data.user) throw new Error('AUTH');
    let u = await one('profiles', { id: data.user.id });
    if (!u) { // احتياط لو لم يعمل الـ trigger
      const md = data.user.user_metadata || {};
      u = await ins('profiles', { id: data.user.id, email: norm(data.user.email), name: clean(md.name || String(data.user.email).split('@')[0], 60), role: 'student' });
    }
    if (u.status === 'blocked') throw new Error('AUTH');
    if (need === 'staff' && !isStaff(u)) throw new Error('FORBIDDEN');
    if (need && need !== 'staff' && u.role !== 'admin') throw new Error('FORBIDDEN');
    let v = visitId ? await one('visits', { id: visitId, user_id: u.id }) : null;
    if (v && v.status === 'kicked') throw new Error('AUTH');
    const now = Date.now();
    if (!v || v.status !== 'active' || now - num(v.last_seen) > IDLE_GAP_MIN * 60e3) {
      if (v && v.status === 'active') await upd('visits', { id: v.id }, { status: 'timeout', logout_at: num(v.last_seen), duration_sec: Math.round((num(v.last_seen) - num(v.login_at)) / 1000) });
      v = await openVisit(ctx, u, !!visitId);
    }
    return { u, v };
  }

  /* ---------------- content helpers ---------------- */
  function findLesson(id) {
    for (const L of CURRICULUM) { const i = L.lessons.findIndex((x) => x.id === id); if (i > -1) return { lesson: L.lessons[i], level: L.n, index: i }; }
    return null;
  }
  function parseQs(text) {
    return String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line) => {
      const p = line.split('|').map((x) => x.trim()); const qq = p.shift();
      if (p.length && p[0].charAt(0) === '=') return { type: 'gap', q: qq, a: p[0].slice(1).split('/').map((x) => x.trim().toLowerCase()).filter(Boolean) };
      let a = 0; const o = p.map((x, i) => { if (x.charAt(0) === '*') { a = i; return x.slice(1).trim(); } return x; });
      return { type: 'mcq', q: qq, o, a };
    }).filter((x) => x.q && (x.type === 'gap' ? x.a.length : x.o.length >= 2));
  }
  function gradeQs(questions, answers) {
    let score = 0;
    const correct = questions.map((qq, i) => {
      const ans = (answers || [])[i];
      if (qq.type === 'gap') {
        const g = String(ans === undefined || ans === null ? '' : ans).trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.,!?]$/, '');
        if (qq.a.indexOf(g) > -1) score++; return qq.a[0];
      }
      if (Number(ans) === qq.a) score++; return qq.a;
    });
    return { score, total: questions.length, correct };
  }
  async function upsertProgress(u, itemId, level, percent, passed) {
    const ex = await one('progress', { user_id: u.id, item_id: itemId });
    const was = ex ? ex.passed : false, now = Date.now();
    if (ex) await upd('progress', { user_id: u.id, item_id: itemId }, { score: Math.max(num(ex.score), percent), passed: was || passed, attempts: num(ex.attempts) + 1, updated_at: (passed && !was) ? now : num(ex.updated_at) || now });
    else await ins('progress', { user_id: u.id, item_id: itemId, level: level === '' || level === undefined ? null : level, score: percent, passed, attempts: 1, updated_at: now });
    return { firstPass: passed && !was };
  }
  const addQuiz = (u, kind, refId, level, score, total, percent) => ins('quiz', { ts: Date.now(), user_id: u.id, name: u.name, kind, ref_id: refId, level: level === '' || level === undefined ? null : level, score, total, percent });
  async function leaderboard() {
    const rows = await q(sb.from('profiles').select('*').eq('role', 'student').eq('status', 'active').order('xp', { ascending: false }).limit(20));
    return rows.map((u) => ({ id: u.id, name: String(u.name), xp: num(u.xp), level: num(u.level), streak: num(u.streak) }));
  }
  function publicIelts() {
    const strip = (t) => { const c = JSON.parse(JSON.stringify(t)); c.questions = c.questions.map((x) => ({ type: x.type, q: x.q, o: x.o })); return c; };
    return { guide: IELTS.guide, listening: IELTS.listening.map(strip), reading: IELTS.reading.map(strip), writing: IELTS.writing, speaking: IELTS.speaking, vocab: IELTS.vocab, strategies: IELTS.strategies, drills: IELTS.drills, descriptors: IELTS.descriptors, langBank: IELTS.langBank };
  }
  async function publicActivities() {
    return (await list('activities', { active: true }, { order: 'created_at' })).map((a) => ({ id: a.id, level: a.level === null ? null : num(a.level), lessonId: String(a.lesson_id || ''), skill: a.skill, title: String(a.title), url: String(a.url || ''), content: String(a.content || ''), instructions: String(a.instructions || ''), questions: parseQs(a.questions).map((x) => ({ type: x.type, q: x.q, o: x.o })) }));
  }
  async function publicSettings() {
    const s = await getSettings();
    return { platformName: s.platformName, announcement: s.announcement, lockLevels: s.lockLevels, allowRegistration: s.allowRegistration, passMark: num(s.passMark, 70), dailyGoal: num(s.dailyGoal, 2), aiReady: bool(s.aiEnabled) && !!(await aiKey()) };
  }

  /* ---------------- AI ---------------- */
  async function callAI(system, turns, o) {
    o = o || {};
    const s = await getSettings(), key = await aiKey();
    if (!key) throw new Error('The AI key hasn’t been set in the admin panel yet.');
    const provider = s.aiProvider || 'gemini', model = s.aiModel || (provider === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash');
    if (provider === 'openai') {
      const payload = { model, messages: [{ role: 'system', content: system }].concat(turns.map((t) => ({ role: t.role === 'user' ? 'user' : 'assistant', content: t.text }))), temperature: o.temperature || 0.7, max_tokens: o.maxTokens || 700 };
      if (o.json) payload.response_format = { type: 'json_object' };
      const r = await fetchFn('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify(payload) });
      const b = await r.json(); if (!r.ok) throw new Error('AI error: ' + ((b.error && b.error.message) || r.status));
      return b.choices[0].message.content;
    }
    const gen = { temperature: o.temperature || 0.7, maxOutputTokens: o.maxTokens || 900 };
    if (o.json) gen.responseMimeType = 'application/json';
    if (/2\.5-flash/.test(model)) gen.thinkingConfig = { thinkingBudget: 0 };
    const r = await fetchFn('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: turns.map((t) => ({ role: t.role === 'user' ? 'user' : 'model', parts: [{ text: t.text }] })), generationConfig: gen }) });
    const b = await r.json(); if (!r.ok) throw new Error('AI error: ' + ((b.error && b.error.message) || r.status));
    const c = b.candidates && b.candidates[0];
    if (!c || !c.content || !c.content.parts) throw new Error('No reply from the AI. Please try again.');
    return c.content.parts.map((p) => p.text || '').join('');
  }
  const AI_MODES = {
    chat: 'You are "Ivy", a warm, encouraging English conversation partner on an English-learning platform for Arabic speakers (mostly Egyptian). The learner\'s level is {LEVEL}. Rules: 1) Reply in natural English suited to that level. 2) Keep replies to 2–4 sentences and end with ONE follow-up question. 3) If the learner\'s last message has grammar or vocabulary mistakes, add a final line starting with "✏️ Correction:" showing the corrected sentence, then a very short explanation in Arabic. If there are no mistakes, add nothing. 4) If the learner writes in Arabic, answer briefly in Arabic and encourage them to try in English. 5) Stay friendly, positive and safe for all ages.',
    examiner: 'You are a certified IELTS Speaking examiner running a realistic practice test with an Arabic-speaking candidate. Ask ONE question at a time. Follow the real format: Part 1 (4–5 short questions), then Part 2 (a cue card with 4 bullet points; tell them to speak for 2 minutes), then Part 3 (3–4 discussion questions). Do not correct mistakes during the test. When the candidate types "finish" or after Part 3, give an estimated band (0–9) for Fluency & Coherence, Lexical Resource, Grammatical Range & Accuracy, Pronunciation (text only), an overall band, 3 strengths, 3 improvements, and a short summary in Arabic.',
    grammar: 'You are an expert English grammar teacher for Arabic speakers. The learner\'s level is {LEVEL}. Explain clearly in simple Modern Standard Arabic with English examples: the rule, 3 examples, one common mistake, and 2 quick practice questions (answers at the end). Be concise.',
    writing: 'You are an English writing coach for Arabic speakers (level {LEVEL}). When the learner sends text: 1) Show a corrected version. 2) List the main mistakes with short Arabic explanations. 3) Suggest 3 better words/phrases. 4) Give one tip. Be encouraging and concise.'
  };
  async function aiEvaluateWriting(task, text) {
    const sys = 'You are a strict but fair IELTS Writing examiner. Evaluate using the official public band descriptors. Return ONLY valid JSON with keys: band (overall, nearest 0.5), ta, cc, lr, gra (numbers), strengths (2-3 short strings in Arabic), improvements (3 short strings in Arabic), corrections (up to 6 objects {wrong, right} quoting actual errors), improved_intro (a better version of their first paragraph in English).';
    const head = task.gt ? 'GENERAL TRAINING LETTER (Task 1). ' : (task.task === 1 ? 'ACADEMIC TASK 1 (' + (task.type || 'chart') + '). ' : 'TASK 2 ESSAY. ');
    const out = await callAI(sys, [{ role: 'user', text: head + 'PROMPT:\n' + task.prompt + '\n\nCANDIDATE RESPONSE:\n' + text }], { json: true, temperature: 0.2, maxTokens: 1500 });
    const m = String(out).match(/\{[\s\S]*\}/); const j = JSON.parse(m ? m[0] : out);
    j.band = Math.round(num(j.band) * 2) / 2; return j;
  }
  function estimateWriting(text, minWords) {
    const words = text.match(/[A-Za-z']+/g) || [], wc = words.length;
    const ttr = wc ? new Set(words.map((w) => w.toLowerCase())).size / wc : 0;
    const sentences = text.split(/[.!?]+/).filter((s) => s.trim().split(/\s+/).length > 2);
    const avg = sentences.length ? wc / sentences.length : 0;
    const paras = text.split(/\n+/).filter((p) => p.trim().split(/\s+/).length > 15).length;
    const low = text.toLowerCase();
    const links = ['however', 'moreover', 'furthermore', 'therefore', 'in addition', 'for example', 'for instance', 'consequently', 'nevertheless', 'on the other hand', 'in conclusion', 'although', 'whereas', 'firstly', 'secondly', 'finally', 'as a result', 'to sum up', 'overall', 'while'].filter((l) => low.indexOf(l) > -1).length;
    const longW = words.filter((w) => w.length >= 8).length / (wc || 1);
    let band = 4; const fb = [];
    if (wc >= minWords * 0.7) band += 0.5;
    if (wc >= minWords) band += 0.5; else fb.push('Word count is below the requirement (' + minWords + '). This lowers your Task Achievement score.');
    if (paras >= 3) band += 0.5; else fb.push('Organise your writing into clear paragraphs (introduction – body – conclusion).');
    if (paras >= 4) band += 0.5;
    if (links >= 3) band += 0.5; else fb.push('Use more linking words such as However, Moreover, As a result.');
    if (links >= 6) band += 0.5;
    if (ttr > 0.45) band += 0.5; else fb.push('Vary your vocabulary and avoid repeating the same words.');
    if (longW > 0.12) band += 0.5; else fb.push('Add more academic vocabulary (significant, consequently, contribute…).');
    if (avg >= 12 && avg <= 28) band += 0.5; else fb.push(avg < 12 ? 'Your sentences are short; use complex sentences (which, although, if…).' : 'Some sentences are very long; split them to make them clearer.');
    if (!fb.length) fb.push('Excellent! Good structure and vocabulary. Check grammar and spelling carefully.');
    return { band: Math.min(7.5, band), words: wc, feedback: fb, paragraphs: paras, linkers: links };
  }

  /* =================== Public API =================== */
  const API = {};

  API.getPublicInfo = async () => {
    const s = await getSettings();
    const { count } = await sb.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student');
    let lessons = 0, qs = 0; CURRICULUM.forEach((l) => { lessons += l.lessons.length; l.lessons.forEach((x) => { qs += x.quiz.length; }); });
    return { platformName: s.platformName, announcement: s.announcement, allowRegistration: bool(s.allowRegistration), googleLogin: bool(s.googleLogin), stats: { students: count || 0, lessons, questions: qs + PLACEMENT.length, levels: CURRICULUM.length },
      levels: CURRICULUM.map((l) => ({ n: l.n, name: l.name, cefr: l.cefr, ar: l.ar, icon: l.icon, color: l.color, desc: l.desc, count: l.lessons.length })), aiReady: bool(s.aiEnabled) && !!(await aiKey()) };
  };

  /** تسجيل حساب جديد مؤكَّد مباشرة (بدون انتظار رسالة تأكيد البريد) */
  API.signUp = async (ctx, name, email, password) => {
    const s = await getSettings(); email = norm(email); name = clean(name, 60);
    const team = await one('team', { email });
    if (!bool(s.allowRegistration) && !team && String(s.ownerEmail || '').split(',').map(norm).indexOf(email) < 0) throw new Error('Registration is currently closed.');
    if (name.length < 2) throw new Error('Enter your name (at least 2 characters).');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Invalid email address.');
    if (String(password || '').length < 6) throw new Error('Password must be at least 6 characters.');
    const r = await sb.auth.admin.createUser({ email, password: String(password), email_confirm: true, user_metadata: { name } });
    if (r.error) throw new Error(/already/i.test(r.error.message) ? 'This email is already registered. Please sign in.' : r.error.message);
    return true;
  };

  API.openVisit = async (ctx) => { const a = await auth(ctx, null); return { token: a.v.id, user: pub(a.u) }; };

  API.heartbeat = async (ctx, token) => {
    const a = await auth(ctx, token), now = Date.now();
    await upd('visits', { id: a.v.id }, { last_seen: now, duration_sec: Math.round((now - num(a.v.login_at)) / 1000) });
    const s = await getSettings();
    return { ok: true, announcement: s.announcement, xp: num(a.u.xp), streak: num(a.u.streak) };
  };

  API.logout = async (ctx, token) => {
    try {
      const a = await auth(ctx, token), now = Date.now();
      await upd('visits', { id: a.v.id }, { status: 'ended', logout_at: now, last_seen: now, duration_sec: Math.round((now - num(a.v.login_at)) / 1000) });
      await logAct(a.u, 'logout', a.v.device, Math.round((now - num(a.v.login_at)) / 60000));
    } catch (e) { /* ignore */ }
    return true;
  };

  API.getBootstrap = async (ctx, token, lite) => {
    const a = await auth(ctx, token), u = a.u;
    await touchStreak(u);
    const today = dayKey(new Date());
    const [prog, quizzes, ielts, acts, lb, settings] = await Promise.all([
      all('progress', { user_id: u.id }, { order: 'updated_at' }), list('quiz', { user_id: u.id }, { order: 'ts', desc: true, limit: 40 }),
      list('ielts', { user_id: u.id }, { order: 'ts', desc: true, limit: 40 }), publicActivities(), leaderboard(), publicSettings()]);
    const progress = prog.map((p) => ({ id: String(p.item_id), level: num(p.level), score: num(p.score), passed: !!p.passed, attempts: num(p.attempts), updatedAt: num(p.updated_at) }));
    const out = {
      user: pub(u), progress,
      quizzes: quizzes.map((x) => ({ ts: num(x.ts), kind: x.kind, refId: String(x.ref_id), level: num(x.level), score: num(x.score), total: num(x.total), percent: num(x.percent) })),
      ielts: ielts.map((r) => ({ row: r.id, ts: num(r.ts), skill: r.skill, taskId: String(r.task_id), band: r.band === null ? null : num(r.band), words: num(r.words), text: r.skill === 'writing' ? String(r.text) : '', reviewBand: r.review_band === null ? null : num(r.review_band), feedback: String(r.feedback || ''), aiFeedback: String(r.ai_feedback || '') })),
      lessonsToday: progress.filter((p) => p.passed && /^L\d/.test(p.id) && dayKey(new Date(p.updatedAt)) === today).length,
      settings, activities: acts, leaderboard: lb, appUrl
    };
    if (!lite) {
      out.curriculum = CURRICULUM.map((l) => ({ n: l.n, name: l.name, cefr: l.cefr, ar: l.ar, icon: l.icon, color: l.color, desc: l.desc, vocab: l.vocab, lessons: l.lessons, reading: LEVEL_READING[l.n] || null }));
      out.ieltsContent = publicIelts();
      out.placement = PLACEMENT.map((p) => ({ q: p[0], o: p[1], level: p[3] }));
    }
    return out;
  };

  API.getLeaderboard = async (ctx, token) => { await auth(ctx, token); return leaderboard(); };

  API.submitLesson = async (ctx, token, lessonId, answers) => {
    const a = await auth(ctx, token), f = findLesson(lessonId); if (!f) throw new Error('Lesson not found');
    answers = answers || []; let score = 0;
    const correct = f.lesson.quiz.map((qq, i) => { if (Number(answers[i]) === qq.a) score++; return qq.a; });
    const total = correct.length, percent = Math.round(score / total * 100);
    const passed = percent >= num((await getSettings()).passMark, 70), u = a.u;
    const pr = await upsertProgress(u, lessonId, f.level, percent, passed);
    let xp = pr.firstPass ? 50 + (percent === 100 ? 20 : 0) : (passed ? 5 : 2);
    await addQuiz(u, 'lesson', lessonId, f.level, score, total, percent);
    await logAct(u, passed ? 'lesson_pass' : 'lesson_fail', lessonId + ' · ' + f.lesson.title, percent);
    let levelUp = false, newLevel;
    if (pr.firstPass) {
      const passedIds = new Set((await all('progress', { user_id: u.id, passed: true }, { order: 'updated_at' })).map((p) => p.item_id));
      if (CURRICULUM[f.level].lessons.every((l) => passedIds.has(l.id))) { levelUp = true; xp += 200; newLevel = Math.min(12, f.level + 1); await logAct(u, 'level_complete', 'Level ' + f.level, f.level); }
    }
    await addXp(u, xp, newLevel);
    return { score, total, percent, passed, xpGained: xp, levelUp, correct, user: pub(u) };
  };

  API.submitLevelTest = async (ctx, token, level, items) => {
    const a = await auth(ctx, token), u = a.u; level = num(level);
    if (!CURRICULUM[level]) throw new Error('Level not found');
    let score = 0;
    const correct = (items || []).map((it) => { const f = findLesson(it.lessonId); if (!f) return -1; const qq = f.lesson.quiz[num(it.qi)]; if (!qq) return -1; if (Number(it.ans) === qq.a) score++; return qq.a; });
    const total = correct.length || 1, percent = Math.round(score / total * 100), passed = percent >= 70;
    const pr = await upsertProgress(u, 'TEST-' + level, level, percent, passed);
    let xp = pr.firstPass ? 100 : (passed ? 10 : 3);
    const testOut = percent >= 80 && level < 12 && num(u.level) <= level;
    if (testOut) { xp += 150; await logAct(u, 'level_complete', 'Level ' + level + ' (test-out)', level); }
    await addQuiz(u, 'level_test', 'TEST-' + level, level, score, total, percent);
    await logAct(u, 'level_test', 'Level ' + level, percent);
    await addXp(u, xp, testOut ? level + 1 : undefined);
    return { score, total, percent, passed, xpGained: xp, correct, levelUp: testOut, user: pub(u) };
  };

  API.submitReading = async (ctx, token, level, answers) => {
    const a = await auth(ctx, token), u = a.u, r = LEVEL_READING[num(level)]; if (!r) throw new Error('Not found');
    let score = 0; const correct = r.questions.map((qq, i) => { if (Number((answers || [])[i]) === qq[2]) score++; return qq[2]; });
    const total = correct.length, percent = Math.round(score / total * 100), passed = percent >= 75;
    const pr = await upsertProgress(u, 'READ-' + level, num(level), percent, passed);
    const xp = pr.firstPass ? 40 : 5;
    await addQuiz(u, 'reading', 'READ-' + level, num(level), score, total, percent);
    await logAct(u, 'reading', r.title, percent); await addXp(u, xp);
    return { score, total, percent, passed, xpGained: xp, correct, user: pub(u) };
  };

  API.submitPlacement = async (ctx, token, answers) => {
    const a = await auth(ctx, token), u = a.u; answers = answers || [];
    const per = {}; PLACEMENT.forEach((p, i) => { per[p[3]] = per[p[3]] || 0; if (Number(answers[i]) === p[2]) per[p[3]]++; });
    let score = 0; Object.keys(per).forEach((k) => { score += per[k]; });
    let mastered = -1, strikes = 0;
    for (let L = 0; L <= 12; L++) { const c = per[L] || 0; if (c === 2) mastered = L; else if (c === 1 && strikes === 0) { strikes++; mastered = L; } else break; }
    const suggested = Math.min(12, mastered + 1);
    const newLevel = Math.max(num(u.level), suggested);
    await upd('profiles', { id: u.id }, { placement_level: suggested, level: newLevel }); u.placement_level = suggested; u.level = newLevel;
    await addXp(u, 30);
    const percent = Math.round(score / PLACEMENT.length * 100);
    await addQuiz(u, 'placement', 'PLACEMENT', suggested, score, PLACEMENT.length, percent);
    await logAct(u, 'placement', 'المستوى المقترح: ' + suggested, suggested);
    return { score, total: PLACEMENT.length, percent, suggested, perLevel: per, correct: PLACEMENT.map((p) => p[2]), user: pub(u) };
  };

  API.submitIeltsTest = async (ctx, token, testId, answers) => {
    const a = await auth(ctx, token), u = a.u;
    const t = IELTS.listening.concat(IELTS.reading).find((x) => x.id === testId); if (!t) throw new Error('Test not found');
    const g = gradeQs(t.questions, answers), band = rawToBand_(Math.round(g.score / g.total * 40));
    const skill = testId.indexOf('LS') === 0 ? 'listening' : 'reading';
    await ins('ielts', { ts: Date.now(), user_id: u.id, name: u.name, skill, task_id: testId, band, words: 0, text: '' });
    await addQuiz(u, 'ielts_' + skill, testId, null, g.score, g.total, Math.round(g.score / g.total * 100));
    await logAct(u, 'ielts_' + skill, testId, band); await addXp(u, 30);
    return Object.assign(g, { band, xpGained: 30, user: pub(u), script: t.script || null });
  };

  API.submitActivity = async (ctx, token, actId, answers) => {
    const a = await auth(ctx, token), u = a.u, act = await one('activities', { id: actId });
    if (!act) throw new Error('Activity not found');
    const g = gradeQs(parseQs(act.questions), answers), percent = g.total ? Math.round(g.score / g.total * 100) : 100;
    const pr = await upsertProgress(u, 'ACT-' + actId, act.level, percent, percent >= 60);
    const xp = pr.firstPass ? 30 : 3;
    await addQuiz(u, 'activity_' + act.skill, actId, act.level, g.score, g.total, percent);
    await logAct(u, 'activity', act.skill + ' · ' + act.title, percent); await addXp(u, xp);
    return Object.assign(g, { percent, xpGained: xp, user: pub(u), transcript: String(act.content || '') });
  };

  API.completePractice = async (ctx, token, kind, ref, percent) => {
    const a = await auth(ctx, token), u = a.u;
    const allowed = { practice: 25, vocab: 30, speaking: 20, ielts_vocab: 20, ielts_strategy: 15, ielts_drill: 25, vtopic: 15, story: 25, connectors: 20, bank: 15, grammar: 20, review: 10, writing: 20 };
    if (!allowed[kind]) throw new Error('Unknown type');
    ref = clean(ref, 40); const lvl = (ref.match(/^L?(\d+)/) || [])[1];
    const pr = await upsertProgress(u, kind.toUpperCase() + '-' + ref, lvl === undefined ? null : num(lvl), num(percent, 100), true);
    const xp = pr.firstPass ? allowed[kind] : 3;
    await logAct(u, kind, ref, num(percent, 100)); await addXp(u, xp);
    return { xpGained: xp, user: pub(u) };
  };

  const UD_KEYS = { mem: 300000, prefs: 20000, srs: 500000 };
  API.getUserData = async (ctx, token) => {
    const a = await auth(ctx, token);
    const rows = await q(sb.from('user_data').select('k,v,updated_at').eq('user_id', a.u.id));
    const out = {}; rows.forEach((r) => { out[r.k] = r.v; }); return out;
  };
  API.setUserData = async (ctx, token, k, v) => {
    const a = await auth(ctx, token);
    if (!UD_KEYS[k]) throw new Error('Key not allowed');
    if (v === null || typeof v !== 'object' || Array.isArray(v)) throw new Error('Invalid data');
    if (JSON.stringify(v).length > UD_KEYS[k]) throw new Error('Data too large');
    await ups('user_data', { user_id: a.u.id, k, v, updated_at: Date.now() }, 'user_id,k');
    return true;
  };

  API.logEvent = async (ctx, token, type, detail) => {
    if (['view', 'lesson_open', 'ielts_open', 'listen', 'chat_open'].indexOf(type) < 0) return false;
    const a = await auth(ctx, token); await logAct(a.u, type, detail, ''); return true;
  };

  API.submitWriting = async (ctx, token, taskId, text) => {
    const a = await auth(ctx, token), u = a.u, task = IELTS.writing.find((w) => w.id === taskId);
    if (!task) throw new Error('Task not found');
    text = clean(text, 15000);
    if (text.split(/\s+/).length < 20) throw new Error('Write at least 20 words before submitting.');
    const est = estimateWriting(text, task.minWords); let ai = null;
    if (bool((await getSettings()).aiEnabled) && await aiKey()) { try { ai = await aiEvaluateWriting(task, text); } catch (e) { ai = null; } }
    const band = ai && ai.band ? ai.band : est.band;
    await ins('ielts', { ts: Date.now(), user_id: u.id, name: u.name, skill: 'writing', task_id: taskId, band, words: est.words, text, ai_feedback: ai ? JSON.stringify(ai) : '' });
    await logAct(u, 'ielts_writing', taskId + ' (' + est.words + ' words)', band); await addXp(u, 40);
    return { band, estimate: est, ai, xpGained: 40, user: pub(u) };
  };

  API.chatAI = async (ctx, token, mode, history, message) => {
    const a = await auth(ctx, token), u = a.u, s = await getSettings();
    if (!bool(s.aiEnabled)) throw new Error('The AI tutor is currently disabled.');
    message = clean(message, 2000); if (!message) throw new Error('Type a message first.');
    const start = new Date(); const dayStart = Date.now() - ((hourOf(start) * 60 + start.getMinutes()) * 60e3);
    const { count } = await sb.from('activity').select('id', { count: 'exact', head: true }).eq('user_id', u.id).eq('type', 'ai_chat').gte('ts', dayStart);
    const used = count || 0, limit = num(s.aiDailyLimit, 40);
    if (used >= limit) throw new Error('You’ve reached today’s chat limit (' + limit + ' messages). Come back tomorrow 🌙');
    const lv = CURRICULUM[num(u.level)] || CURRICULUM[0];
    const sys = (AI_MODES[mode] || AI_MODES.chat).replace(/\{LEVEL\}/g, lv.cefr + ' (' + lv.name + ')');
    const turns = (history || []).slice(-14).map((t) => ({ role: t.role === 'user' ? 'user' : 'model', text: clean(t.text, 2000) })).filter((t) => t.text);
    while (turns.length && turns[0].role !== 'user') turns.shift();
    turns.push({ role: 'user', text: message });
    const reply = await callAI(sys, turns, { maxTokens: mode === 'examiner' ? 1200 : 800 });
    await logAct(u, 'ai_chat', mode, used + 1);
    if (used === 0) await addXp(u, 10);
    return { reply, remaining: limit - used - 1 };
  };

  /* =================== Admin =================== */
  const sessStatus = (s, now) => s.status === 'active' ? (now - num(s.last_seen) < ONLINE_WINDOW_SEC * 1000 ? 'online' : 'idle') : s.status;
  const sessDur = (s) => s.status === 'active' ? Math.max(0, (num(s.last_seen) - num(s.login_at)) / 1000) : (num(s.duration_sec) || Math.max(0, (num(s.logout_at) - num(s.login_at)) / 1000));

  API.adminDashboard = async (ctx, token, days) => {
    const me = (await auth(ctx, token, 'staff')).u;
    days = Math.min(365, Math.max(1, num(days, 30)));
    const now = Date.now(), from = now - days * 864e5, from30 = Math.min(from, now - 30 * 864e5), today = dayKey(new Date());
    const [users, sessions, acts, quiz, prog, ielts, activities, settings] = await Promise.all([
      all('profiles', {}, { order: 'created_at' }), all('visits', {}, { gte: ['login_at', from], order: 'login_at' }), all('activity', {}, { gte: ['ts', from30], order: 'ts' }),
      all('quiz', {}, { gte: ['ts', from], order: 'ts' }), all('progress', { passed: true }, { order: 'updated_at' }), all('ielts', {}, { order: 'ts' }),
      list('activities', {}, { order: 'created_at' }), getSettings()]);
    const staffIds = {}; users.forEach((u) => { if (isStaff(u)) staffIds[u.id] = 1; });
    const students = users.filter((u) => !isStaff(u));
    const sSess = sessions.filter((s) => !staffIds[s.user_id]), sActs = acts.filter((x) => !staffIds[x.user_id]);
    const keys = [], idx = {};
    for (let i = days - 1; i >= 0; i--) { const k = dayKey(new Date(now - i * 864e5)); if (idx[k] === undefined) { idx[k] = keys.length; keys.push(k); } }
    const Z = () => keys.map(() => 0);
    const daily = { signups: Z(), logins: Z(), active: Z(), lessons: Z(), minutes: Z() }, activeSets = keys.map(() => ({}));
    const hourly = Array(24).fill(0), weekday = Array(7).fill(0);
    students.forEach((u) => { const k = dayKey(new Date(num(u.created_at))); if (idx[k] !== undefined) daily.signups[idx[k]]++; });
    const devices = {}, browsers = {}, userDays = {}, userTime = {}, userSess = {}, userLast = {}; let totalDur = 0, sessCount = 0;
    sSess.forEach((s) => {
      const d = sessDur(s), k = dayKey(new Date(num(s.login_at)));
      userTime[s.user_id] = (userTime[s.user_id] || 0) + d; userSess[s.user_id] = (userSess[s.user_id] || 0) + 1; userLast[s.user_id] = Math.max(userLast[s.user_id] || 0, num(s.last_seen));
      if (idx[k] !== undefined) { daily.logins[idx[k]]++; daily.minutes[idx[k]] += d / 60; }
      totalDur += d; sessCount++;
      const p = String(s.device || 'Unknown').split(' · '); devices[p[0] || 'Unknown'] = (devices[p[0] || 'Unknown'] || 0) + 1; if (p[2]) browsers[p[2]] = (browsers[p[2]] || 0) + 1;
      (userDays[s.user_id] = userDays[s.user_id] || {})[k] = 1;
    });
    const typeCount = {}, dau = {}, wau = {}, mau = {};
    sActs.forEach((x) => {
      const t = num(x.ts), d = new Date(t), k = dayKey(d);
      if (now - t < 30 * 864e5) mau[x.user_id] = 1; if (now - t < 7 * 864e5) wau[x.user_id] = 1; if (k === today) dau[x.user_id] = 1;
      if (t < from) return;
      if (idx[k] !== undefined) activeSets[idx[k]][x.user_id] = 1;
      hourly[hourOf(d)]++; weekday[weekdayOf(d)]++; typeCount[x.type] = (typeCount[x.type] || 0) + 1;
    });
    daily.active = activeSets.map((o) => Object.keys(o).length); daily.minutes = daily.minutes.map(Math.round);
    const lessonStats = {}, buckets = [0, 0, 0, 0], kinds = {}; let quizSum = 0, quizN = 0, lessonsPassed = 0;
    quiz.forEach((x) => {
      if (staffIds[x.user_id]) return; kinds[x.kind] = (kinds[x.kind] || 0) + 1; const p = num(x.percent);
      if (x.kind === 'lesson') {
        const k = dayKey(new Date(num(x.ts))); if (p >= 70) { lessonsPassed++; if (idx[k] !== undefined) daily.lessons[idx[k]]++; }
        const ls = lessonStats[x.ref_id] = lessonStats[x.ref_id] || { id: String(x.ref_id), attempts: 0, sum: 0, pass: 0 }; ls.attempts++; ls.sum += p; if (p >= 70) ls.pass++;
        quizSum += p; quizN++; buckets[p < 50 ? 0 : p < 70 ? 1 : p < 90 ? 2 : 3]++;
      }
    });
    const titles = {}; CURRICULUM.forEach((l) => l.lessons.forEach((x) => { titles[x.id] = x.title; }));
    const lessonArr = Object.values(lessonStats).map((s) => ({ id: s.id, title: titles[s.id] || s.id, attempts: s.attempts, avg: Math.round(s.sum / s.attempts), passRate: Math.round(s.pass / s.attempts * 100) }));
    const levelDist = CURRICULUM.map(() => 0); students.forEach((u) => { levelDist[Math.min(12, num(u.level))]++; });
    const passedBy = {}, levelDone = {}; prog.forEach((p) => { if (/^L\d/.test(String(p.item_id))) passedBy[p.user_id] = (passedBy[p.user_id] || 0) + 1; });
    sActs.forEach((x) => { if (x.type === 'level_complete') levelDone[x.user_id] = 1; });
    const ieltsBy = {}, ieltsSkill = {};
    ielts.forEach((r) => { if (staffIds[r.user_id]) return; ieltsBy[r.user_id] = 1; if (num(r.ts) < from) return; const s = ieltsSkill[r.skill] = ieltsSkill[r.skill] || { n: 0, sum: 0 }; s.n++; s.sum += num(r.band); });
    const aiUsers = {}; sActs.forEach((x) => { if (x.type === 'ai_chat') aiUsers[x.user_id] = 1; });
    const onlineRows = await q(sb.from('visits').select('*').eq('status', 'active').gte('last_seen', now - ONLINE_WINDOW_SEC * 1000));
    const online = onlineRows.map((s) => ({ token: s.id, userId: s.user_id, name: String(s.name), email: String(s.email), device: String(s.device), loginAt: num(s.login_at), lastSeen: num(s.last_seen), isAdmin: !!staffIds[s.user_id] }));
    const returning = Object.keys(userDays).filter((x) => Object.keys(userDays[x]).length >= 2).length, withSess = Object.keys(userDays).length;
    const writings = ielts.filter((r) => r.skill === 'writing').slice(-100).reverse().map((r) => ({ row: r.id, ts: num(r.ts), userId: r.user_id, name: String(r.name), taskId: String(r.task_id), band: num(r.band), words: num(r.words), text: String(r.text), reviewBand: r.review_band === null ? null : num(r.review_band), feedback: String(r.feedback || ''), aiFeedback: String(r.ai_feedback || '') }));
    const newIn = (ms) => students.filter((u) => now - num(u.created_at) < ms).length;
    let iN = 0, iS = 0; Object.values(ieltsSkill).forEach((s) => { iN += s.n; iS += s.sum; });
    const safeSettings = Object.assign({}, settings);
    return {
      me: pub(me), ownerEmail: String(settings.ownerEmail || '').split(',').map(norm).filter(Boolean).join(', '), generatedAt: now, days, dbUrl: opts.dbUrl || '', appUrl, settings: safeSettings, aiKeySet: !!(await aiKey()),
      kpi: { totalUsers: students.length, newToday: students.filter((u) => dayKey(new Date(num(u.created_at))) === today).length, new7: newIn(7 * 864e5), newRange: newIn(days * 864e5),
        online: online.filter((o) => !o.isAdmin).length, dau: Object.keys(dau).length, wau: Object.keys(wau).length, mau: Object.keys(mau).length, sessions: sessCount,
        avgSessionMin: sessCount ? Math.round(totalDur / sessCount / 6) / 10 : 0, totalHours: Math.round(totalDur / 360) / 10, lessonsPassed, avgScore: quizN ? Math.round(quizSum / quizN) : 0,
        ieltsAttempts: iN, avgBand: iN ? Math.round(iS / iN * 10) / 10 : 0, blocked: students.filter((u) => u.status === 'blocked').length,
        returningPct: withSess ? Math.round(returning / withSess * 100) : 0, aiUsers: Object.keys(aiUsers).length, pendingReviews: writings.filter((w) => w.reviewBand === null).length },
      daily: { keys, signups: daily.signups, logins: daily.logins, active: daily.active, lessons: daily.lessons, minutes: daily.minutes },
      hourly, weekday, levelDist, devices, browsers, activityTypes: typeCount, quizKinds: kinds,
      topLessons: lessonArr.slice().sort((x, y) => y.attempts - x.attempts).slice(0, 12), hardLessons: lessonArr.filter((l) => l.attempts >= 2).sort((x, y) => x.avg - y.avg).slice(0, 8), scoreBuckets: buckets,
      ielts: Object.keys(ieltsSkill).map((k) => ({ skill: k, n: ieltsSkill[k].n, avg: Math.round(ieltsSkill[k].sum / ieltsSkill[k].n * 10) / 10 })),
      funnel: [['سجّل حساباً', students.length], ['أدى اختبار تحديد المستوى', students.filter((u) => u.placement_level !== null).length], ['نجح في درس واحد على الأقل', students.filter((u) => passedBy[u.id]).length],
        ['أكمل مستوى كاملاً', students.filter((u) => levelDone[u.id]).length], ['جرّب IELTS', students.filter((u) => ieltsBy[u.id]).length], ['تحدث مع المساعد الذكي', students.filter((u) => aiUsers[u.id]).length]],
      online,
      sessions: sessions.slice(-300).reverse().map((s) => ({ token: s.id, userId: s.user_id, name: String(s.name), email: String(s.email), loginAt: num(s.login_at), lastSeen: num(s.last_seen), logoutAt: num(s.logout_at), duration: Math.round(sessDur(s)), device: String(s.device), status: sessStatus(s, now), isAdmin: !!staffIds[s.user_id] })),
      activity: acts.slice(-300).reverse().map((x) => ({ ts: num(x.ts), userId: x.user_id, name: String(x.name), type: x.type, detail: String(x.detail), value: x.value, isAdmin: !!staffIds[x.user_id] })),
      users: users.map((u) => ({ id: u.id, name: String(u.name), email: String(u.email), role: u.role, status: u.status, createdAt: num(u.created_at), lastLogin: num(u.last_login), lastSeen: userLast[u.id] || num(u.last_login), xp: num(u.xp), level: num(u.level), streak: num(u.streak), device: String(u.device || ''), placementLevel: u.placement_level === null ? null : num(u.placement_level), lessonsPassed: passedBy[u.id] || 0, timeMin: Math.round((userTime[u.id] || 0) / 60), sessions: userSess[u.id] || 0 })),
      writings,
      activities: activities.map((x) => ({ id: x.id, level: x.level === null ? '' : num(x.level), lessonId: String(x.lesson_id || ''), skill: x.skill, title: String(x.title), url: String(x.url || ''), content: String(x.content || ''), instructions: String(x.instructions || ''), questions: String(x.questions || ''), active: !!x.active, createdAt: num(x.created_at) })),
      lessonIndex: CURRICULUM.map((l) => ({ n: l.n, name: l.name, lessons: l.lessons.map((x) => ({ id: x.id, title: x.title })) }))
    };
  };

  API.adminUserDetail = async (ctx, token, userId) => {
    await auth(ctx, token, 'staff'); const u = await one('profiles', { id: userId }); if (!u) throw new Error('المستخدم غير موجود');
    const now = Date.now();
    const [sess, act, prog, qz] = await Promise.all([list('visits', { user_id: userId }, { order: 'login_at', desc: true, limit: 60 }), list('activity', { user_id: userId }, { order: 'ts', desc: true, limit: 120 }), all('progress', { user_id: userId }, { order: 'updated_at' }), list('quiz', { user_id: userId }, { order: 'ts', desc: true, limit: 60 })]);
    return { user: pub(u),
      sessions: sess.map((s) => ({ loginAt: num(s.login_at), logoutAt: num(s.logout_at), lastSeen: num(s.last_seen), duration: Math.round(sessDur(s)), device: String(s.device), status: sessStatus(s, now) })),
      activity: act.map((x) => ({ ts: num(x.ts), type: x.type, detail: String(x.detail), value: x.value })),
      progress: prog.map((p) => ({ id: String(p.item_id), level: p.level, score: num(p.score), passed: !!p.passed, attempts: num(p.attempts) })),
      quizzes: qz.map((x) => ({ ts: num(x.ts), kind: x.kind, refId: String(x.ref_id), percent: num(x.percent), score: num(x.score), total: num(x.total) })) };
  };

  async function syncTeam(me, email, role) {
    email = norm(email);
    if (role === 'student') await del('team', { email });
    else await ups('team', { email, role, granted_by: me.email, created_at: Date.now() }, 'email');
  }
  async function ownerEmails() { return String((await getSettings()).ownerEmail || '').split(',').map(norm).filter(Boolean); }

  API.adminUpdateUser = async (ctx, token, userId, patch) => {
    const me = (await auth(ctx, token, true)).u, u = await one('profiles', { id: userId }); if (!u) throw new Error('المستخدم غير موجود');
    const p = {};
    if (patch.status === 'active' || patch.status === 'blocked') p.status = patch.status;
    if (['student', 'staff', 'admin'].indexOf(patch.role) > -1) p.role = patch.role;
    if (patch.xp !== undefined) p.xp = Math.max(0, num(patch.xp));
    if (patch.level !== undefined) p.level = Math.min(12, Math.max(0, num(patch.level)));
    if (patch.name) p.name = clean(patch.name, 60);
    if (u.id === me.id && (p.status === 'blocked' || (p.role && p.role !== 'admin'))) throw new Error('لا يمكنك إيقاف أو إزالة صلاحية حسابك الحالي.');
    if (p.role && (await ownerEmails()).indexOf(norm(u.email)) > -1 && p.role !== 'admin') throw new Error('لا يمكن تغيير دور المالك.');
    if (patch.password) { if (String(patch.password).length < 6) throw new Error('Password too short'); const r = await sb.auth.admin.updateUserById(u.id, { password: String(patch.password) }); if (r.error) throw new Error(r.error.message); }
    if (Object.keys(p).length) await upd('profiles', { id: u.id }, p);
    if (p.role) await syncTeam(me, u.email, p.role);
    if (p.status === 'blocked') await upd('visits', { user_id: u.id, status: 'active' }, { status: 'kicked', logout_at: Date.now() });
    await logAct(me, 'admin_action', 'تعديل ' + u.email + ': ' + Object.keys(p).join(', ') + (patch.password ? ' + password' : ''), '');
    return true;
  };

  API.adminCreateUser = async (ctx, token, name, email, password, role) => {
    const me = (await auth(ctx, token, true)).u; email = norm(email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('بريد غير صحيح');
    if (String(password || '').length < 6) throw new Error('Password must be at least 6 characters');
    if (role === 'admin' || role === 'staff') await syncTeam(me, email, role);
    const r = await sb.auth.admin.createUser({ email, password: String(password), email_confirm: true, user_metadata: { name: clean(name, 60) } });
    if (r.error) throw new Error(/already/i.test(r.error.message) ? 'البريد مسجل بالفعل' : r.error.message);
    await logAct(me, 'admin_action', 'إنشاء مستخدم ' + email, '');
    return true;
  };

  API.adminResetProgress = async (ctx, token, userId) => {
    const me = (await auth(ctx, token, true)).u, u = await one('profiles', { id: userId }); if (!u) throw new Error('Not found');
    await del('progress', { user_id: userId }); await del('user_data', { user_id: userId });
    await upd('profiles', { id: userId }, { xp: 0, level: 0, streak: 0, placement_level: null });
    await logAct(me, 'admin_action', 'إعادة تعيين تقدم ' + u.email, '');
    return true;
  };

  API.adminDeleteUser = async (ctx, token, userId) => {
    const me = (await auth(ctx, token, true)).u; if (userId === me.id) throw new Error('لا يمكنك حذف حسابك الحالي.');
    const u = await one('profiles', { id: userId }); if (!u) throw new Error('Not found');
    if ((await ownerEmails()).indexOf(norm(u.email)) > -1) throw new Error('لا يمكن حذف حساب المالك.');
    const r = await sb.auth.admin.deleteUser(userId); if (r.error) throw new Error(r.error.message);
    await del('team', { email: norm(u.email) });
    await logAct(me, 'admin_action', 'حذف ' + u.email, '');
    return true;
  };

  API.adminForceLogout = async (ctx, token, visitId) => {
    const me = (await auth(ctx, token, true)).u, s = await one('visits', { id: visitId }); if (!s || s.status !== 'active') return false;
    await upd('visits', { id: visitId }, { status: 'kicked', logout_at: Date.now(), duration_sec: Math.round((num(s.last_seen) - num(s.login_at)) / 1000) });
    await logAct(me, 'admin_action', 'إنهاء جلسة ' + s.email, '');
    return true;
  };

  API.adminSaveSettings = async (ctx, token, obj) => {
    const me = (await auth(ctx, token, true)).u; obj = obj || {};
    for (const k of Object.keys(DEFAULT_SETTINGS)) if (k !== 'ownerEmail' && obj[k] !== undefined) await ups('settings', { key: k, value: clean(obj[k], 1000) }, 'key');
    if (obj.aiKey && String(obj.aiKey).trim()) await ups('secrets', { key: 'AI_KEY', value: String(obj.aiKey).trim() }, 'key');
    if (obj.clearAiKey) await del('secrets', { key: 'AI_KEY' });
    await logAct(me, 'admin_action', 'تحديث الإعدادات', '');
    return getSettings();
  };

  API.adminTestAI = async (ctx, token) => { await auth(ctx, token, true); return callAI('Reply with exactly: AI connection OK ✅', [{ role: 'user', text: 'test' }], { maxTokens: 30 }); };

  API.adminGradeWriting = async (ctx, token, row, band, feedback) => {
    const me = (await auth(ctx, token, 'staff')).u, r = await one('ielts', { id: num(row) });
    if (!r || r.skill !== 'writing') throw new Error('التسليم غير موجود');
    await upd('ielts', { id: r.id }, { review_band: Math.round(num(band) * 2) / 2, feedback: clean(feedback, 3000) });
    await logAct(me, 'admin_action', 'تصحيح كتابة ' + r.name + ' → ' + band, band);
    return true;
  };

  API.adminSaveActivity = async (ctx, token, act) => {
    const me = (await auth(ctx, token, 'staff')).u;
    if (!act || !clean(act.title)) throw new Error('اكتب عنوان النشاط');
    const skills = ['listening', 'reading', 'video', 'speaking', 'writing'];
    const data = { level: act.level === '' || act.level === null || act.level === undefined ? null : Math.min(12, Math.max(0, num(act.level))), lesson_id: clean(act.lessonId, 20),
      skill: skills.indexOf(act.skill) > -1 ? act.skill : 'listening', title: clean(act.title, 150), url: clean(act.url, 600), content: clean(act.content, 20000),
      instructions: clean(act.instructions, 1000), questions: clean(act.questions, 10000), active: act.active !== false };
    const bad = data.questions.split(/\r?\n/).filter((l) => l.trim()).length - parseQs(data.questions).length;
    if (act.id) await upd('activities', { id: act.id }, data); else await ins('activities', data);
    await logAct(me, 'admin_action', 'حفظ نشاط: ' + data.title, '');
    return { ok: true, invalidLines: bad };
  };

  API.adminDeleteActivity = async (ctx, token, id) => { const me = (await auth(ctx, token, 'staff')).u; await del('activities', { id }); await logAct(me, 'admin_action', 'حذف نشاط ' + id, ''); return true; };

  API.adminExport = async (ctx, token, name) => {
    await auth(ctx, token, 'staff'); const t = EXPORT_TABLES[name]; if (!t) throw new Error('جدول غير معروف');
    const order = { profiles: 'created_at', visits: 'login_at', progress: 'updated_at', activities: 'created_at', team: 'created_at' }[t] || 'ts';
    const rows = await all(t, {}, { order });
    const cols = rows.length ? Object.keys(rows[0]) : [];
    const fmt = (k, v) => { let s = v === null || v === undefined ? '' : String(v); if (/(^ts$|_at$|last_login|last_seen)/.test(k) && Number(v)) s = new Date(Number(v)).toLocaleString('en-GB', { timeZone: TZ }); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    return '﻿' + [cols.join(',')].concat(rows.map((r) => cols.map((k) => fmt(k, r[k])).join(','))).join('\n');
  };

  API.adminTeam = async (ctx, token) => {
    await auth(ctx, token, 'staff');
    const [users, team, owner] = await Promise.all([all('profiles', {}, { order: 'created_at' }), list('team'), ownerEmails()]);
    const byEmail = {}; users.forEach((u) => { byEmail[norm(u.email)] = u; });
    const out = {};
    users.filter(isStaff).forEach((u) => { out[norm(u.email)] = { email: u.email, name: u.name, role: u.role, registered: true, lastLogin: num(u.last_login), grantedBy: '', owner: owner.indexOf(norm(u.email)) > -1 }; });
    team.forEach((t) => { const e = norm(t.email), u = byEmail[e]; out[e] = Object.assign(out[e] || { email: e, name: u ? u.name : '', registered: !!u, lastLogin: u ? num(u.last_login) : 0, owner: owner.indexOf(e) > -1 }, { role: t.role, grantedBy: t.granted_by, grantedAt: num(t.created_at) }); });
    return Object.values(out);
  };

  API.adminGrantAccess = async (ctx, token, email, role) => {
    const me = (await auth(ctx, token, true)).u; email = norm(email); role = role === 'admin' ? 'admin' : 'staff';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('بريد غير صحيح');
    await syncTeam(me, email, role);
    const u = await one('profiles', { email }); if (u) await upd('profiles', { id: u.id }, { role });
    await logAct(me, 'admin_action', 'منح صلاحية ' + (role === 'admin' ? 'أدمن' : 'مساعد') + ' لـ ' + email, '');
    return { ok: true, registered: !!u };
  };

  API.adminRevokeAccess = async (ctx, token, email) => {
    const me = (await auth(ctx, token, true)).u; email = norm(email);
    if ((await ownerEmails()).indexOf(email) > -1) throw new Error('لا يمكن إزالة صلاحية المالك.');
    if (email === norm(me.email)) throw new Error('لا يمكنك إزالة صلاحيتك بنفسك.');
    await del('team', { email });
    const u = await one('profiles', { email }); if (u) await upd('profiles', { id: u.id }, { role: 'student' });
    await logAct(me, 'admin_action', 'إزالة صلاحية ' + email, '');
    return true;
  };

  /* ---------------- dispatcher ---------------- */
  async function handle(req) {
    const fn = API[req.fn];
    if (!fn || typeof fn !== 'function') throw new Error('Unknown function: ' + req.fn);
    const ctx = { jwt: req.jwt, ua: req.ua, newVisit: null };
    const data = await fn.apply(null, [ctx].concat(req.args || []));
    return { data: data === undefined ? null : data, visit: ctx.newVisit };
  }
  return { handle, API };
}
