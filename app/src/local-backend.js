// EngliVerse on-device engine: a tiny local database (localStorage) that stands in for the
// old server, so the app runs entirely on the phone with no account and no internet.
(function () {
  var K = 'ev_localdb_v1';
  function uuid() { return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }); }
  function load() {
    var d = JSON.parse(localStorage.getItem(K) || 'null');
    if (!d) {
      d = { t: { settings: [], secrets: [], team: [], profiles: [], visits: [], activity: [], progress: [], quiz: [], ielts: [], activities: [], user_data: [] }, auth: [], seq: 1 };
      [['ownerEmail', ''], ['platformName', 'EngliVerse'], ['announcement', ''], ['lockLevels', 'true'], ['allowRegistration', 'true'], ['passMark', '70'], ['dailyGoal', '2'], ['aiEnabled', 'false']].forEach(function (x) { d.t.settings.push({ key: x[0], value: x[1] }); });
    }
    return d;
  }
  function save(d) {
    var cap = { activity: 300, visits: 100, quiz: 400 };
    Object.keys(cap).forEach(function (t) { if (d.t[t].length > cap[t]) d.t[t] = d.t[t].slice(-cap[t]); });
    localStorage.setItem(K, JSON.stringify(d));
  }
  var PK = { settings: ['key'], secrets: ['key'], team: ['email'], profiles: ['id'], visits: ['id'], activity: ['id'], progress: ['user_id', 'item_id'], quiz: ['id'], ielts: ['id'], activities: ['id'], user_data: ['user_id', 'k'] };
  function defaults(t, r, d) {
    var now = Date.now(), D = {
      profiles: { name: '', role: 'student', status: 'active', created_at: now, last_login: 0, xp: 0, level: 0, streak: 0, last_active_day: 0, device: '', placement_level: null },
      visits: { id: uuid(), logout_at: 0, duration_sec: 0, status: 'active' }, activity: { id: d.seq++ }, quiz: { id: d.seq++, level: null }, ielts: { id: d.seq++, band: null, review_band: null, feedback: '', ai_feedback: '', text: '', words: 0 },
      activities: { id: uuid(), created_at: now, active: true, level: null, lesson_id: '' }, team: { created_at: now, granted_by: '' }, progress: { level: null }
    }[t] || {};
    return Object.assign({}, D, r);
  }
  function trigger(d, au) {
    var owner = (d.t.settings.filter(function (x) { return x.key === 'ownerEmail'; })[0] || {}).value;
    var tm = d.t.team.filter(function (x) { return x.email === au.email.toLowerCase(); })[0];
    var role = tm ? tm.role : (owner && owner.toLowerCase() === au.email.toLowerCase() ? 'admin' : 'student');
    d.t.profiles.push(defaults('profiles', { id: au.id, email: au.email.toLowerCase(), name: (au.user_metadata && au.user_metadata.name) || au.email.split('@')[0], role: role }, d));
  }
  function QB(t) { this.t = t; this.f = []; this.op = 'select'; }
  QB.prototype.select = function (c, o) { if (this.op === 'select') this.op = 'select'; this.ret = true; this.copt = o || {}; return this; };
  QB.prototype.match = function (m) { var s = this; Object.keys(m).forEach(function (k) { s.f.push(['eq', k, m[k]]); }); return this; };
  QB.prototype.eq = function (k, v) { this.f.push(['eq', k, v]); return this; };
  QB.prototype.gte = function (k, v) { this.f.push(['gte', k, v]); return this; };
  QB.prototype.order = function (k, o) { this.ord = [k, !o || o.ascending !== false]; return this; };
  QB.prototype.limit = function (n) { this.lim = n; return this; };
  QB.prototype.range = function (a, b) { this.rng = [a, b]; return this; };
  QB.prototype.insert = function (x) { this.op = 'insert'; this.rows = [].concat(x); return this; };
  QB.prototype.update = function (p) { this.op = 'update'; this.patch = p; return this; };
  QB.prototype.delete = function () { this.op = 'delete'; return this; };
  QB.prototype.upsert = function (x, o) { this.op = 'upsert'; this.rows = [].concat(x); return this; };
  QB.prototype.then = function (res, rej) { var self = this; return Promise.resolve().then(function () { return self.exec(); }).then(res, rej); };
  QB.prototype.exec = function () {
    var d = load(), T = d.t[this.t], s = this;
    if (!T) return { data: null, error: { message: 'no table ' + this.t } };
    var ok = function (r) { return s.f.every(function (f) { return f[0] === 'eq' ? r[f[1]] === f[2] : r[f[1]] >= f[2]; }); };
    var out;
    if (this.op === 'select') {
      out = T.filter(ok);
      if (this.copt && this.copt.count) return { data: this.copt.head ? null : out, count: out.length, error: null };
      if (this.ord) { var k = this.ord[0], asc = this.ord[1]; out = out.slice().sort(function (a, b) { return (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * (asc ? 1 : -1); }); }
      if (this.rng) out = out.slice(this.rng[0], this.rng[1] + 1);
      if (this.lim) out = out.slice(0, this.lim);
    } else if (this.op === 'insert') {
      out = this.rows.map(function (r) { var n = defaults(s.t, r, d); T.push(n); return n; });
    } else if (this.op === 'update') {
      out = T.filter(ok); out.forEach(function (r) { Object.assign(r, s.patch); });
    } else if (this.op === 'delete') {
      out = T.filter(ok); d.t[this.t] = T.filter(function (r) { return !ok(r); });
      if (this.t === 'profiles') out.forEach(function (p) { ['visits', 'progress', 'quiz', 'ielts'].forEach(function (x) { d.t[x] = d.t[x].filter(function (r) { return r.user_id !== p.id; }); }); });
    } else if (this.op === 'upsert') {
      var pk = PK[this.t];
      out = this.rows.map(function (r) { var ex = T.filter(function (x) { return pk.every(function (k) { return x[k] === r[k]; }); })[0]; if (ex) { Object.assign(ex, r); return ex; } var n = defaults(s.t, r, d); T.push(n); return n; });
    }
    save(d);
    return { data: JSON.parse(JSON.stringify(out)), error: null };
  };
  var SESS = 'ev_local_session';
  function client() {
    return {
      from: function (t) { return new QB(t); },
      rpc: function (fn, p) {
        return Promise.resolve().then(function () {
          var d = load(), u = d.t.profiles.filter(function (x) { return x.id === p.uid; })[0];
          if (u) { u.xp += p.amt; if (p.new_level !== null && p.new_level !== undefined) u.level = Math.max(u.level, p.new_level); }
          save(d); return { data: u ? [JSON.parse(JSON.stringify(u))] : [], error: null };
        });
      },
      auth: {
        getUser: function (jwt) { var d = load(); var id = String(jwt || '').replace(/^local\./, ''); var u = d.auth.filter(function (x) { return x.id === id; })[0]; return Promise.resolve(u ? { data: { user: u }, error: null } : { data: { user: null }, error: { message: 'invalid jwt' } }); },
        getSession: function () { var s = JSON.parse(localStorage.getItem(SESS) || 'null'); return Promise.resolve({ data: { session: s }, error: null }); },
        onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; },
        signUp: function (o) { var d = load(), e = o.email.toLowerCase(); if (d.auth.some(function (x) { return x.email === e; })) return Promise.resolve({ data: {}, error: { message: 'User already registered' } }); if (String(o.password).length < 6) return Promise.resolve({ data: {}, error: { message: 'Password should be at least 6 characters' } }); var au = { id: uuid(), email: e, pw: o.password, user_metadata: (o.options && o.options.data) || {} }; d.auth.push(au); trigger(d, au); save(d); var s = { access_token: 'local.' + au.id, user: au }; localStorage.setItem(SESS, JSON.stringify(s)); return Promise.resolve({ data: { session: s, user: au }, error: null }); },
        signInWithPassword: function (o) { var d = load(), au = d.auth.filter(function (x) { return x.email === o.email.toLowerCase() && x.pw === o.password; })[0]; if (!au) return Promise.resolve({ data: {}, error: { message: 'Invalid login credentials' } }); var s = { access_token: 'local.' + au.id, user: au }; localStorage.setItem(SESS, JSON.stringify(s)); return Promise.resolve({ data: { session: s }, error: null }); },
        signOut: function () { localStorage.removeItem(SESS); return Promise.resolve({ error: null }); },
        resetPasswordForEmail: function () { return Promise.resolve({ data: {}, error: null }); },
        updateUser: function (o) { var s = JSON.parse(localStorage.getItem(SESS) || 'null'); var d = load(); d.auth.forEach(function (x) { if (s && x.id === s.user.id && o.password) x.pw = o.password; }); save(d); return Promise.resolve({ data: {}, error: null }); },
        admin: {
          createUser: function (o) { var d = load(), e = o.email.toLowerCase(); if (d.auth.some(function (x) { return x.email === e; })) return Promise.resolve({ data: null, error: { message: 'A user with this email address has already been registered' } }); var au = { id: uuid(), email: e, pw: o.password, user_metadata: o.user_metadata || {} }; d.auth.push(au); trigger(d, au); save(d); return Promise.resolve({ data: { user: au }, error: null }); },
          updateUserById: function (id, o) { var d = load(); d.auth.forEach(function (x) { if (x.id === id && o.password) x.pw = o.password; }); save(d); return Promise.resolve({ data: {}, error: null }); },
          deleteUser: function (id) { var d = load(); d.auth = d.auth.filter(function (x) { return x.id !== id; }); save(d); return new QB('profiles').delete().eq('id', id).then(function () { return { data: {}, error: null }; }); }
        }
      }
    };
  }
  window.__localClient = client();
  window.supabase = { createClient: function () { return window.__localClient; } };
  var noNet = function () { return Promise.reject(new Error('offline app')); };
  window.__apiReady = import('./backend/core.js').then(function (m) { window.__api = m.createApi(window.__localClient, { fetch: noNet, appUrl: '', dbUrl: '' }); });
  var realFetch = window.fetch.bind(window);
  window.fetch = function (url, o) {
    if (String(url).indexOf('/functions/v1/api') > -1) {
      return window.__apiReady.then(function () {
        var b = JSON.parse(o.body), tok = (o.headers.Authorization || '').slice(7);
        return window.__api.handle({ fn: b.fn, args: b.args, ua: b.ua, jwt: tok }).then(function (out) { return new Response(JSON.stringify({ ok: true, data: out.data, visit: out.visit })); }, function (e) { console.warn('API error', b.fn, e.message); return new Response(JSON.stringify({ ok: false, error: e.message })); });
      });
    }
    if (/^https?:/.test(String(url)) && String(url).indexOf(location.origin) !== 0) return Promise.reject(new TypeError('No internet in this app'));
    return realFetch(url, o);
  };
})();
