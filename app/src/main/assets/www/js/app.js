// Our screens. Text from job websites is always escaped with h() before it is shown.
(function () {
  var REPO = 'https://github.com/bawanallahbilyaminu/qareer', version = '', arm64 = false, light = false, play = false;
  var root = document.getElementById('app'), sheet = document.getElementById('sheet'), stack = [], acts = {}, serial = 0, limit = 30, filter = 'all', query = '', loading = false, loadErr = '', ownBrowser = false;
  var D = function () { return Store.d; };

  function h(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function on(fn) { var id = 'a' + serial++; acts[id] = fn; return ' data-a="' + id + '"'; }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    var r; try { r = acts[b.getAttribute('data-a')](b); } catch (x) { fail(x); }
    if (r && r.catch) r.catch(fail);
  });
  function fail(e) { console.error(e && (e.stack || e.message) || e); toast(errText(e)); }
  function clock(d) { var n = d.getHours(); return (n % 12 || 12) + ':' + ('0' + d.getMinutes()).slice(-2) + (n < 12 ? ' am' : ' pm'); }
  function errText(e) { var c = e && e.code; if (c === 'quota' && e.back && AI.linked().length === 1) return t('e_day', clock(new Date(e.back))); return t({ badkey: 'e_badkey', nokey: 'e_badkey', blocked: 'e_badkey', nomodel: 'e_badkey', offline: 'e_offline', quota: AI.linked().length > 1 ? 'e_quota2' : 'e_quota', policy: 'e_policy', credit: 'e_credit', busy: 'e_busy', empty: 'e_busy', refused: 'e_busy' }[c] || 'oops'); }
  var toastTimer; function toast(m) { var b = document.getElementById('toast'); b.textContent = m; b.className = 'on'; clearTimeout(toastTimer); toastTimer = setTimeout(function () { b.className = ''; }, 4200); b.stale = 0; }
  function hideOld() { var b = document.getElementById('toast'); if (b.stale) b.className = ''; b.stale = 1; } // a note belongs to the screen it was shown on, or the one right after it

  var P = { back: 'M15 5l-7 7 7 7', doc: 'M6 3h8l4 4v14H6zM14 3v4h4', search: 'M20 20l-4.500-4.500', tick: 'M5 12.500l4.500 4.500L19 7.500', shield: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z', bag: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16', list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01', user: 'M4 20c1-4 4-6 8-6s7 2 8 6', chat: 'M4 5h16v11H9l-5 4z', link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', dot: 'M12 8v5M12 16.500v.01' };
  function ic(n, size) { return '<svg aria-hidden="true" width="' + (size || 22) + '" height="' + (size || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (n === 'search' ? '<circle cx="11" cy="11" r="6"/>' : n === 'user' ? '<circle cx="12" cy="8" r="4"/>' : n === 'dot' ? '<circle cx="12" cy="12" r="9"/>' : '') + '<path d="' + P[n] + '"/></svg>'; }

  // ---------- moving between screens ----------
  function draw(keep) {
    var s = stack[stack.length - 1], y = keep ? window.pageYOffset : s.y || 0;
    acts = {}; document.documentElement.lang = D().lang;
    root.innerHTML = SCREENS[s.name](s.arg = s.arg || {}, s);
    window.scrollTo(0, y);
    if (s.after) { var f = s.after; s.after = null; f(); }
  }
  function go(name, arg) { hideOld(); var c = stack[stack.length - 1]; if (c) c.y = window.pageYOffset; stack.push({ name: name, arg: arg }); draw(); }
  function swap(name, arg) { stack.pop(); go(name, arg); }
  function home(name) { hideOld(); stack = [{ name: name }]; draw(); }
  function back() {
    if (!sheet.hidden) { closeSheet(); return true; }
    if (is('help')) { helped(''); return true; }
    if (stack.length > 1) { if (is('edit')) { untype(); Store.save(); } else if (is('quiz') && D().typing) { D().typing.left = true; Store.save(); } stack.pop(); draw(); return true; }
    if (stack[0].name !== 'jobs') { home('jobs'); return true; }
    return false;
  }
  NB.on('back', back);
  // Leaves the "Help me answer" screen and shows the employer's page again, with or without a new answer.
  function helped(text) { stack.pop(); draw(); return Form.back(text); }
  Form.onHelp = function (f, job, own) { // own: this employer says answers must not come from AI
    // Words the person typed on the form themselves are improved at once: that is what they pressed the button for.
    go('help', { f: f, job: job, own: own, note: '', typed: f.mine ? f.value : '', text: f.mine ? '' : f.value || '' });
    if (f.mine && AI.ready()) { var b = document.querySelector('[data-better] .btn'); if (b) b.click(); }
  };
  function is(name) { var s = stack[stack.length - 1]; return s && s.name === name; }

  function head(title) { return '<div class="bar"><button class="back" aria-label="' + h(t('close')) + '"' + on(back) + '>' + ic('back') + '</button><span>' + h(title) + '</span></div>'; }
  function nav(cur) {
    return '<nav aria-label="Main">' + [['jobs', 'bag'], ['applied', 'list'], ['me', 'user']].map(function (n) { return '<button' + (cur === n[0] ? ' aria-current="page"' : '') + on(function () { home(n[0]); }) + '>' + ic(n[1]) + h(t('nav_' + n[0])) + '</button>'; }).join('') + '</nav>';
  }
  function btn(text, fn, cls) { return '<button class="btn ' + (cls || '') + '"' + on(fn) + '>' + h(text) + '</button>'; }
  function busy(title, sub) { return '<div class="screen white"><div class="wait" role="status"><div class="dots"><i></i><i></i><i></i></div><h1>' + h(title) + '</h1><p class="grey" style="margin-top:10px">' + h(sub || '') + '</p></div></div>'; }
  var sheetEnd = null;
  function openSheet(html, end) { sheet.innerHTML = '<div class="box" role="dialog" aria-modal="true">' + html + '</div>'; sheet.hidden = false; sheetEnd = end; }
  function closeSheet() { sheet.hidden = true; sheet.innerHTML = ''; var e = sheetEnd; sheetEnd = null; if (e) e(); }
  sheet.addEventListener('click', function (e) { if (e.target === sheet) closeSheet(); });

  function nice(iso) { if (!iso) return ''; var p = iso.split('-'), M = D().lang === 'ha' ? ['Jan', 'Fab', 'Mar', 'Afi', 'May', 'Yun', 'Yul', 'Agu', 'Sat', 'Okt', 'Nuw', 'Dis'] : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; return +p[2] + ' ' + M[p[1] - 1]; }
  function daysTo(iso) { return Math.round((new Date(iso + 'T12:00:00') - new Date(Jobs.iso(new Date()) + 'T12:00:00')) / 86400000); }
  function hasMe() { var m = D().me; return !!(m.first && m.last); }
  function srcName(j) { return j.src === 'sample' ? t('practice') : (Jobs.SOURCES[j.src] || {}).name || j.site || ''; }
  function how(j) { var a = j.apply; return t(!a ? 'by_page' : a.type === 'form' ? 'by_form' : a.type === 'email' ? 'by_email' : 'by_page'); }

  // ---------- does the job fit? ----------
  var fit = Fit.check;
  function scam(j) {
    var out = [], text = j.text || '';
    var parts = text.split(/[.\n!]/).filter(function (p) { return !/\b(not|never|no|don'?t|free|without|beware)\b/i.test(p); });
    if (parts.some(function (p) { return /\b(registration|processing|application|training|form|medical|uniform|acceptance|screening|interview) (fee|charge|payment)s?\b|\b(pay|send|transfer|deposit)\b.{0,25}(\u20a6|\bngn\b|\bn ?\d|naira|money|fee)|\brefundable\b/i.test(p) && !/salary|monthly pay|net pay|account(s|ing|ant)|loan|customer|client|vendor|invoice/i.test(p); })) out.push('scam_pay');
    if (parts.some(function (p) { return /\b(your|provide|submit|send)\b.{0,30}\b(bvn|atm card|card number|bank details|account details|pin)\b/i.test(p); })) out.push('scam_bank');
    if (/\b(whatsapp|telegram)\b/i.test(text) && !Jobs.emails(text).length && (!j.apply || j.apply.type === 'page') && parts.some(function (p) { return /(contact|apply|send|message|chat|text).{0,40}(whatsapp|telegram)/i.test(p); }) && j.src === 'link') out.push('scam_chat');
    if (j.apply && j.apply.url && /^https?:\/\/(www\.)?(bit\.ly|tinyurl\.com|cutt\.ly|t\.co|shorturl\.at|rb\.gy|is\.gd|ow\.ly)\//i.test(j.apply.url)) out.push('scam_link');
    return out;
  }

  // ---------- screens ----------
  function card(j) {
    return '<button class="card"' + on(function () { openJob(j); }) + '>' + (j.sample ? '<div class="tag">' + h(t('practice')) + '</div>' : j._good && hasMe() ? '<div class="tag like">' + h(t('good_match')) + '</div>' : '') + '<div class="t">' + h(j.title) + '</div><div class="o">' + h([j.org, j.where].filter(Boolean).join(', ')) + '</div>'
      + (j.salary ? '<div class="o strong">' + h(j.salary) + '</div>' : '') + (j._good && pick(j) ? '<div class="o why">' + h(pick(j).why) + '</div>' : '') + '<div class="f"><b>' + h(j.sample ? how(j) : srcName(j)) + '</b><span>' + h(j.closes ? t('closes', nice(j.closes)) : j.date ? t('posted', nice(j.date)) : '') + '</span></div></button>';
  }
  function pick(j) { return (D().picks || {})[j.id]; }
  // The words of a job that a search looks at. Worked out once for each job, so that typing stays quick on a slow phone.
  var known = {};
  function words(j) {
    var all = [j.title, j.org, j.where, (j.states || []).join(' '), j.brief || '', j.salary].join(' '), k = known[j.id];
    if (!k || k[0] !== all) k = known[j.id] = [all, ' ' + Match.norm(all)];
    return k[1];
  }
  function visible() {
    var me = D().me, near = seen(), q = Match.norm(query).split(' ').filter(Boolean);
    if (filter === 'kept') return (D().saved || []).map(function (j) { j._good = false; return j; }).sort(function (a, b) { return (a.closes || '9') < (b.closes || '9') ? -1 : 1; }).filter(function (j) { return q.every(function (w) { return (' ' + Match.norm([j.title, j.org, j.where].join(' '))).indexOf(' ' + w) >= 0; }); });
    var real = D().links.concat(D().jobs.list), l = D().practiceDone ? real.concat(Samples()) : Samples().slice(0, 1).concat(real, Samples().slice(1));
    if (hasMe()) { // The jobs that suit the person come first, and a new one goes before an old one.
      var top = [], rest = [], good = [];
      l.forEach(function (j) {
        var n = j.sample ? 0 : Fit.score(j, me, fit), age = j.date ? Math.max(0, -daysTo(j.date)) : 7;
        j._good = n >= 55 && !(q.length); j._n = n - Math.min(age, 25);
        (j.sample && !D().practiceDone ? top : j._good ? good : rest).push(j);
      });
      top = top.concat(good.sort(function (a, b) { return b._n - a._n; }));
      rest = rest.filter(function (j) { return j._n >= 30; }).concat(rest.filter(function (j) { return !(j._n >= 30); })); // close ones, then the newest
      if (!D().practiceDone) { rest = rest.filter(function (j) { return !j.sample; }).concat(rest.filter(function (j) { return j.sample; })); }
      l = top.concat(rest);
    }
    return l.filter(function (j) {
      if (filter === 'near' && (j.states || []).indexOf(near) < 0) return false;
      if (filter === 'remote' && !j.remote) return false;
      if (!q.length) return true;
      var x = words(j);
      return q.every(function (w) { return x.indexOf(' ' + w) >= 0; });
    });
  }
  // The state whose jobs are shown: the one picked last, or the one the person lives in.
  function seen() { return D().seeState || D().me.stateHome || ''; }
  function pickState() {
    var home1 = D().me.stateHome, l = Places.states.slice().sort(function (a, b) { return (b === home1) - (a === home1) || (a < b ? -1 : 1); });
    openSheet('<h2>' + h(t('pick_state')) + '</h2><div class="states">' + l.map(function (s) {
      return '<button class="row2"' + (s === seen() ? ' aria-current="true"' : '') + on(function () {
        if (!home1) D().me.stateHome = s; // the first state they pick is most likely their own, and "My details" shows it
        D().seeState = s === D().me.stateHome ? '' : s; Store.save(); closeSheet(); filter = 'near'; limit = 30; draw(); refresh(false);
      }) + '><span class="strong">' + h(s) + '</span>' + (s === home1 ? '<span class="grey small">' + h(t('your_state')) + '</span>' : '') + '</button>';
    }).join('') + '</div>');
  }
  function listHtml() {
    var l = visible(), out = '';
    if (loading && !l.length) out += '<p class="grey" role="status" style="padding:6px 4px 14px">' + h(t('loading_jobs')) + '</p>';
    else if (loading) out += '<p class="grey small" role="status" style="padding:0 4px 10px">' + h(t('more_jobs')) + '</p>';
    if (loadErr && !loading) out += '<div class="warn" role="status">' + h(t(loadErr)) + '</div>';
    var g = hasMe() ? l.filter(function (j) { return j._good; }).length : 0, was = '';
    out += l.slice(0, limit).map(function (j) { // two headings, so it is clear where the best ones end
      var now = !g || j.sample && was === '' ? '' : j._good ? 'best_you' : 'other_jobs', o = now && now !== was ? '<h2 class="part">' + h(t(now)) + '</h2>' : '';
      if (now) was = now;
      return o + card(j);
    }).join('');
    if (!l.length && !loading) out += '<p class="grey" style="padding:20px 4px">' + h(filter === 'kept' && !query ? t('kp_none') : filter === 'near' && !query ? t('no_jobs_in', seen()) : t('no_jobs')) + '</p>';
    if (l.length > limit) out += btn(t('more'), function () { limit += 30; list(); }, 'second');
    else if (!loading) out += btn(t('refresh'), function () { refresh(true); }, 'plain');
    return out;
  }
  function list() { var e = document.getElementById('list'); if (e) e.innerHTML = listHtml(); }
  async function refresh(force) {
    var had = {}; D().jobs.list.forEach(function (j) { had[j.id] = 1; });
    // New jobs come page by page. They are shown as they come only while the person is at the top, so nothing moves under a finger.
    var drawn = 0, step = function () { if (is('jobs') && window.pageYOffset < 200 && (Date.now() - drawn > 4000 || !visible().length)) { drawn = Date.now(); list(); } };
    loading = true; loadErr = ''; if (is('jobs')) list();
    var r; try { r = await Jobs.refresh(force, step); } finally { loading = false; }
    if (r.asked && r.failed === r.asked) loadErr = 'no_net'; else if (r.failed) loadErr = 'some_failed';
    if (force) { var n = D().jobs.list.filter(function (j) { return !had[j.id]; }).length; if (!r.asked) toast(t('refresh_soon')); else if (n || r.failed < r.asked) toast(n > 1 ? t('got_n', n) : t('got_' + n)); }
    if (is('jobs')) list();
    think().catch(function (e) { console.warn('ranking skipped: ' + (e.code || e.message)); });
  }
  // Pull the list of jobs down from the top to look for new ones.
  (function () {
    var box = document.getElementById('pull'), x0, y0, far = 0, busy = false, NEED = 80;
    function show(d) { box.style.transform = 'translate(-50%,' + Math.round(d) + 'px)'; }
    function words(k) { var e = box.lastChild; if (e.textContent !== t(k)) e.textContent = t(k); }
    function move(e) {
      var p = e.touches[0], dy = p.clientY - y0, dx = Math.abs(p.clientX - x0);
      if (e.touches.length > 1 || !far && (dy < 0 || dx > Math.abs(dy)) || window.pageYOffset > 0) { stop(); return; }
      if (e.cancelable) e.preventDefault();
      far = Math.max(dy, 0.1); if (far < 12) return;
      box.className = 'on'; words(far > NEED ? 'pull_go' : 'pull'); show(Math.min(far, 130) * 0.6);
      box.firstChild.style.transform = 'rotate(' + Math.round(far * 3) + 'deg)';
    }
    function stop() { document.removeEventListener('touchmove', move); document.removeEventListener('touchend', end); document.removeEventListener('touchcancel', stop); far = 0; if (!busy) { box.className = ''; show(0); } }
    async function end() {
      var go = far > NEED && is('jobs') && !busy; if (!go) { stop(); return; }
      busy = true; stop(); box.firstChild.style.transform = ''; box.className = 'on spin'; words('loading_jobs'); show(56);
      try { await Promise.race([refresh(true), new Promise(function (r) { setTimeout(r, 6000); })]); } catch (e) { fail(e); } finally { busy = false; box.className = ''; show(0); }
    }
    document.addEventListener('touchstart', function (e) {
      if (busy || !is('jobs') || !sheet.hidden || e.touches.length !== 1 || window.pageYOffset > 0) return;
      stop(); x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
      document.addEventListener('touchmove', move, { passive: false }); document.addEventListener('touchend', end); document.addEventListener('touchcancel', stop);
    }, { passive: true });
  })();

  // With the free AI on: once every 12 hours, or when the details change, it looks at the best jobs and says why they suit.
  var thinking = false;
  async function think() {
    var d = D(), me = d.me;
    if (thinking || !hasMe() || !AI.ready()) return;
    var key = JSON.stringify([d.lang, me.edu, me.work, me.skills, me.wants, me.stateHome, me.relocate]), wants = (me.wants || []).join(',');
    if (d.picksFor === key && Date.now() - (d.picksAt || 0) < 12 * 3600000) return;
    var l = d.jobs.list.filter(function (j) { return d.picksFor !== key || !pick(j); }).map(function (j) { return [Fit.score(j, me, fit), j]; }).filter(function (x) { return x[0] >= 25; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 25).map(function (x) { return x[1]; });
    if (!l.length) return;
    thinking = true;
    try {
      if (d.picksFor !== key) d.picks = {};
      d.picksFor = key; d.picksAt = Date.now(); // set first, so a failure is not tried again and again
      if (wants && d.alikeFor !== wants) { me.alike = await AI.alike(me); d.alikeFor = wants; }
      var got = await AI.rank(l, me), all = {};
      d.jobs.list.forEach(function (j) { var x = got[j.id] || (d.picks || {})[j.id]; if (x) all[j.id] = x; });
      if (D() === d) { d.picks = all; Store.save(); if (is('jobs') && window.pageYOffset < 200) list(); }
    } finally { thinking = false; }
  }

  var SCREENS = {
    jobs: function (a, s) {
      var me = D().me;
      s.after = function () {
        var i = document.getElementById('q'), tm, tl;
        i.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(function () { query = i.value; limit = 30; list(); }, 180);
          clearTimeout(tl); tl = setTimeout(function () { if (is('jobs') && Jobs.look(i.value)) refresh(false); }, 1500); });
      };
      return '<div class="screen"><div class="top"><div class="row"><h1>' + h(filter === 'near' ? t('jobs_near', seen()) : filter === 'remote' ? t('jobs_remote') : filter === 'kept' ? t('jobs_kept') : t('jobs_ng')) + '</h1><button class="lang" lang="' + (D().lang === 'ha' ? 'en' : 'ha') + '"' + on(flip) + '>' + h(t('lang_btn')) + '</button></div>'
        + '<label class="search">' + ic('search') + '<input id="q" type="search" enterkeyhint="search" aria-label="' + h(t('search')) + '" placeholder="' + h(t('search')) + '" value="' + h(query) + '"></label>'
        + '<div class="chips">' + ['all', 'near', 'remote'].concat((D().saved || []).length || filter === 'kept' ? 'kept' : []).map(function (c) { return '<button class="chip" aria-pressed="' + (filter === c) + '"' + on(function () { if (c === 'near' && (!seen() || filter === 'near')) { pickState(); return; } filter = c; limit = 30; draw(); }) + '>' + (c === 'near' ? h(seen() || t('chip_near')) + '<span class="car" aria-hidden="true"></span>' : h(t('chip_' + c))) + '</button>'; }).join('') + '</div>' + (filter === 'near' ? '<button class="swap"' + on(pickState) + '>' + h(t('other_state')) + '</button>' : '') + '</div>'
        + '<div class="body">' + tellCount() + X.alertCard() + (update() ? '<button class="card"' + on(getNew) + '><div class="strong">' + h(t('up_new', update())) + '</div><div class="o">' + h(t('up_sub')) + '</div></button>' : '') + (hasMe() ? '' : '<button class="card mango"' + on(function () { go('start'); }) + '>' + ic('doc', 28) + '<span><span class="t">' + h(t('add_cv')) + '</span><br>' + h(t('add_cv_sub')) + '</span></button>')
        + (hasMe() && !(me.wants || []).length && !D().goalAsked ? '<button class="card mango"' + on(function () { edit('goal'); }) + '>' + ic('bag', 28) + '<span><span class="t">' + h(t('goal_card')) + '</span><br>' + h(t('goal_card_sub')) + '</span></button>' : '')
        + '<div id="list">' + listHtml() + '</div>'
        + '<button class="card"' + on(function () { go('paste'); }) + '><div class="strong">' + h(t('paste_link')) + '</div><div class="o">' + h(t('paste_sub')) + '</div></button></div>' + nav('jobs') + '</div>';
    },

    job: function (a) {
      var j = a.job, f = fit(j), sc = scam(j), n = j.closes ? daysTo(j.closes) : null, app = appFor(j), many = j.subs && j.subs.length;
      var o = '<div class="screen white">' + head(t('job')) + '<div class="body">' + (j.sample ? '<div class="tag">' + h(t('practice')) + '</div>' : '') + '<h1>' + h(j.title) + '</h1><p class="grey" style="margin-top:6px;font-size:17px">' + h([j.org, j.where].filter(Boolean).join(', ')) + '</p>' + (j.salary ? '<p class="strong" style="margin-top:4px">' + h(j.salary) + '</p>' : '');
      o += '<div class="hero"><div class="big">' + h(t(f ? f.title : 'fit_unknown')) + '</div>' + (n !== null ? '<div style="margin-top:4px">' + h(t('closes', nice(j.closes)) + ', ' + (n > 0 ? t(n === 1 ? 'days_left1' : 'days_left', n) : t('last_day')).toLowerCase()) + '</div>' : '') + '</div>';
      o += X.keepBtn(j);
      if (a.loading) o += '<p class="grey" role="status">' + h(t('b_loading')) + '</p>';
      if (a.err) o += '<div class="warn">' + h(t('not_opened')) + '</div>';
      if (f && f.yes.length) o += '<ul class="ticks">' + f.yes.map(function (x) { return '<li>' + ic('tick') + '<span>' + h(x) + '</span></li>'; }).join('') + '</ul>';
      if (f && f.no.length) o += '<div class="soft"><div class="strong">' + h(t('they_want')) + '</div>' + f.no.map(function (x) { return '<div class="grey">' + h(x) + '</div>'; }).join('') + '</div>';
      if (!a.loading) o += X.checkBtn(j);
      if (many) o += '<h2 style="margin-top:18px">' + h(t('roles')) + '</h2><p class="grey">' + h(t('pick_role')) + '</p>' + j.subs.map(function (s) { return '<button class="pick"' + on(function () { openJob(subJob(j, s)); }) + '>' + h(s.title) + '</button>'; }).join('');
      if (sc.length) o += '<div class="warn"><div class="strong">' + h(t('scam')) + '</div>' + sc.map(function (x) { return '<div>' + h(t(x)) + '</div>'; }).join('') + '</div>';
      else if (j.text && !many) o += '<ul class="ticks" style="margin-top:14px"><li>' + ic('shield') + '<span>' + h(t('no_scam')) + '</span></li></ul>';
      if (j.text || j.brief) o += '<h2 style="margin-top:18px">' + h(t('read_advert')) + '</h2><div class="advert' + (a.full ? '' : ' short') + '">' + h(j.text || j.brief) + '</div>' + (a.full ? '' : '<button class="link"' + on(function () { a.full = true; draw(true); }) + '>' + h(t('read_advert')) + '</button>');
      if (j.url && !j.sample) o += '<div><button class="link"' + on(function () { NB.call('openUrl', { url: j.url }); }) + '>' + h(t('open_site', srcName(j) || host(j.url))) + '</button></div>';
      o += '</div>';
      if (!many) o += '<div class="foot">' + btn(t(app ? 'continue_app' : 'prepare'), function () { return app ? go('ready', { id: app.id }) : prepare(j); }) + '<div class="note">' + h(app ? '' : t('prepare_sub')) + '</div></div>';
      return o + '</div>';
    },

    start: function (a) {
      // The AI comes first, because it reads the CV far better than the app can alone.
      if (!AI.ready() && !a.noai) return '<div class="screen white">' + head(t('st_1')) + '<div class="body"><h1>' + h(t('st_title')) + '</h1><p class="grey" style="margin:10px 0 14px">' + h(t('st_sub')) + '</p><div class="soft">' + h(t('st_safe')) + '</div></div>'
        + '<div class="foot">' + btn(t('st_go'), function () { go('ai', {}); }) + btn(t('st_skip'), function () { a.noai = true; if (a.only) return addCv(null, true); draw(); }, 'plain') + '</div></div>';
      return '<div class="screen white">' + head(t(a.noai ? 'nav_me' : 'st_2')) + '<div class="body"><h1>' + h(t('d_title')) + '</h1><p class="grey" style="margin:10px 0 14px">' + h(t(AI.ready() ? 'd_sub_ai' : 'd_sub')) + '</p>'
        + '<button class="pick on"' + on(function () { return addCv(a.job, a.only); }) + '>' + ic('doc', 28) + '<span>' + h(t('d_yes')) + '<small>' + h(t('d_yes_sub')) + '</small></span></button>'
        + (a.only ? '' : '<button class="pick"' + on(function () { go('quiz', { step: 0, job: a.job }); }) + '>' + ic('chat', 28) + '<span>' + h(t('d_no')) + '<small>' + h(t('d_no_sub')) + '</small></span></button>') + '</div></div>';
    },

    quiz: function (a, s) {
      var key = STEPS[a.step];
      s.after = function () { bind(key); typedBefore(key); };
      return '<div class="screen white">' + head((a.step + 1) + ' / ' + STEPS.length) + '<div class="progress"><i style="width:' + (100 * (a.step + 1) / STEPS.length) + '%"></i></div><div class="body">' + (a.note ? '<div class="soft">' + h(a.note) + (a.again ? btn(t('cv_again'), function () { return aiAgain(a, key); }, 'second') : '') + '</div>' : '') + section(key) + '</div>'
        + '<div class="foot">' + btn(t(a.step === STEPS.length - 1 ? 'done' : 'next'), function () {
          var bad = keep(key); if (bad) { toast(bad); return; }
          if (a.step < STEPS.length - 1) { go('quiz', { step: a.step + (key === 'edu' && noNysc() ? 2 : 1), job: a.job }); return; }
          Store.flush();
          stack = stack.filter(function (x) { return x.name !== 'quiz' && x.name !== 'start'; });
          if (!stack.length) stack = [{ name: 'jobs' }];
          if (a.job) prepare(a.job); else if (is('me')) draw(); else home('jobs');
          refresh(false);
        }) + '</div></div>';
    },
    edit: function (a, s) {
      s.after = function () { bind(a.key); typedBefore(a.key); };
      return '<div class="screen white">' + head(t('me_title')) + '<div class="body">' + section(a.key) + '</div><div class="foot">' + btn(t('save'), function () { var old = JSON.parse(JSON.stringify(D().me)), bad = keep(a.key); if (!bad) forgetOld(old); if (bad) { toast(bad); return; } Store.flush(); toast(t('saved')); back(); if (/^(home|goal|work|edu)$/.test(a.key)) refresh(false); }) + '</div></div>';
    },

    me: function () {
      var m = D().me, top = Match.topEdu(m), d = D();
      function row(title, val, fn) { return '<button class="row2"' + on(fn) + '><div><div class="strong">' + h(title) + '</div><div class="v">' + h(val || t('none_yet')) + '</div></div><span class="link">' + h(t('edit')) + '</span></button>'; }
      var o = '<div class="screen white"><div class="body" style="padding-top:24px"><h1>' + h(t('me_title')) + '</h1>';
      if (!hasMe()) o += '<p class="grey" style="margin:10px 0 16px">' + h(t('me_none')) + '</p>' + btn(t('add_cv'), function () { go('start'); });
      var na = Object.keys(d.answers).length + (d.told || []).length + Memory.fromForms().length;
      o += '<button class="row2"' + on(function () { go('answers'); }) + '><div><div class="strong">' + h(t('saved_t')) + '</div><div class="v">' + h(na ? t(na === 1 ? 'saved_1' : 'saved_n', na) : t('saved_see')) + '</div></div><span class="link">' + h(t('see')) + '</span></button>';
      o += '<div>' + row(t('s_goal'), (m.wants || []).join(', '), function () { edit('goal'); }) + row(t('s_name'), [m.first, m.last].filter(Boolean).join(' ') + (m.phone ? ', ' + m.phone : ''), function () { edit('name'); }) + row(t('s_home'), [m.city, m.stateHome].filter(Boolean).join(', '), function () { edit('home'); })
        + row(t('s_edu'), top && [top.qual, top.course, top.school].filter(Boolean).join(', '), function () { edit('edu'); }) + row('NYSC', m.nysc && t('ny_' + m.nysc), function () { edit('nysc'); }) + row(t('s_work'), (m.work || []).map(function (w) { return w.title; }).join(', '), function () { edit('work'); })
        + row(t('s_skills'), (m.skills || []).concat(m.languages || []).join(', '), function () { edit('skills'); }) + row(t('s_about'), [m.gender && t(m.gender), m.dob && nice(m.dob) + ' ' + m.dob.slice(0, 4)].filter(Boolean).join(', '), function () { edit('about'); }) + row(t('s_more'), [m.salary, m.notice].filter(Boolean).join(', '), function () { edit('more'); })
        + row(t('s_refs'), (m.refs || []).map(function (r) { return r.name; }).join(', '), function () { edit('refs'); }) + row(t('my_cv'), d.cv && d.cv.name, function () { if (AI.ready()) return addCv(null, true); go('start', { only: true }); }) + (d.cv && AI.ready() ? '<button class="row2"' + on(async function () { go('reading'); try { var ok = await readAgain(true); } finally { stack.pop(); draw(); } toast(t(ok ? 'cv_fixed' : 'cv_unread')); }) + '><div><div class="strong">' + h(t('cv_again')) + '</div><div class="v">' + h(t('cv_again_sub')) + '</div></div></button>' : '') + '</div>';
      o += '<h2 style="margin:26px 0 4px">' + h(t('free_ai')) + '</h2>' + row(t('free_ai'), AI.linked().map(function (w) { return AI.WHO[w].name; }).join(', ') || t('ai_off'), function () { go('ai', {}); });
      if (hasMe()) o += X.alertRow();
      o += '<h2 style="margin:26px 0 4px">' + h(t('sites')) + '</h2><p class="grey small">' + h(t('sites_sub')) + '</p>' + Object.keys(Jobs.SOURCES).map(function (k) {
        var off = (d.off || {})[k], m2 = (d.jobs.src || {})[k] || {};
        return '<button class="row2' + (off ? '' : ' on') + '" role="switch" aria-checked="' + !off + '"' + on(function () { d.off = d.off || {}; d.off[k] = !off; Store.save(); draw(true); refresh(false); }) + '><div><div class="strong">' + h(Jobs.SOURCES[k].name) + '</div><div class="v">' + h(off ? '' : m2.err ? t('site_err') : m2.n ? t('found_n', m2.n) : '') + '</div></div><span class="sw"><i></i></span></button>';
      }).join('');
      o += '<div style="margin-top:22px">' + '<button class="row2"' + on(backup) + '><div><div class="strong">' + h(t('backup')) + '</div><div class="v">' + h(t('backup_sub')) + '</div></div></button><button class="row2"' + on(restore) + '><div class="strong">' + h(t('restore')) + '</div></button><button class="row2"' + on(wipe) + '><div class="strong" style="color:#A3201D">' + h(t('wipe')) + '</div></button></div>'
        + '<button class="row2"' + on(function () { go('about'); }) + '><div><div class="strong">' + h(t('about')) + '</div><div class="v">' + h(t('ab_sub')) + '</div></div><span class="link">' + h(t('see')) + '</span></button>';
      return o + '</div>' + nav('me') + '</div>';
    },
    help: function (a, s) {
      var f = a.f, el = function (id) { return document.getElementById(id); }, has = !!a.text;
      function stay() { a.note = el('hn').value.trim(); if (el('ha')) a.text = el('ha').value.trim(); }
      function write(how) {
        return async function (b) {
          stay(); if (!AI.ready()) { go('ai', {}); return; }
          Array.prototype.forEach.call(root.querySelectorAll('.btn,.opt'), function (x) { x.disabled = true; }); b.textContent = t('h_busy');
          try { var r = await AI.draft(f, a.job, D().me, { note: [a.typed, a.note].filter(Boolean).join('\n'), was: a.text, how: how, better: !!a.typed && !a.text }); a.text = r.text; a.made = true; if (r.fact && !how) Memory.tell(f.label, a.note || a.typed); }
          catch (e) { if (s === stack[stack.length - 1]) { draw(true); toast(errText(e)); } return; }
          if (s === stack[stack.length - 1]) { draw(true); el('ha').scrollIntoView({ block: 'center' }); }
        };
      }
      var gap = has && /\[[^\]]+\]/.test(a.text);
      return '<div class="screen white">' + head(t('h_title')) + '<div class="body"><h2>' + h(f.label) + '</h2>' + (f.note ? '<p class="grey" style="margin-top:6px">' + h(f.note) + '</p>' : '')
        + (a.own ? '<div class="warn">' + h(t('h_own')) + '</div>' : '')
        + (a.typed ? '<p class="grey" style="margin-top:12px"><b>' + h(t('h_typed')) + '</b> ' + h(a.typed) + '</p>' : '')
        + '<label class="fld">' + h(t(has ? 'h_change' : a.typed ? 'h_more' : 'h_note')) + '<small>' + h(t('h_note_sub')) + '</small><textarea class="in" id="hn" style="min-height:84px" placeholder="' + h(t('h_eg')) + '">' + h(a.note) + '</textarea></label>'
        + '<div style="margin-top:12px"' + (a.typed ? ' data-better="1"' : '') + '>' + btn(!AI.ready() ? t('ai_title') : t(has ? 'h_again' : a.typed ? 'h_better' : 'h_write'), write(''), has ? 'second' : '') + '</div>' + (has || a.typed ? '' : '<p class="grey small" style="margin-top:8px">' + h(t('h_empty')) + '</p>')
        + (has ? '<label class="fld" style="margin-top:22px">' + h(t(a.made ? 'h_check' : 'h_now')) + '<textarea class="in" id="ha" style="min-height:190px">' + h(a.text) + '</textarea></label>' + (gap ? '<div class="warn">' + h(t('h_gap')) + '</div>' : '')
          + '<div class="opts"><button class="opt"' + on(write('shorter')) + '>' + h(t('h_short')) + '</button><button class="opt"' + on(write('longer')) + '>' + h(t('h_long')) + '</button></div>' : '')
        + '</div>' + (has ? '<div class="foot">' + btn(t('h_use'), function () { stay(); if (!a.text) { el('ha').focus(); return; } if (/\[[^\]]+\]/.test(a.text)) { toast(t('h_gap')); el('ha').focus(); return; } return helped(a.text); }) + '</div>' : '') + '</div>';
    },
    // For websites that let only a normal browser through their "are you a person" check.
    outside: function (a) {
      var app = find(a.id);
      return '<div class="screen white">' + head(app.job.title) + '<div class="body"><h1>' + h(t('o_title')) + '</h1><p class="grey" style="margin-top:10px">' + h(t('o_sub', host(a.url))) + '</p><ol class="steps">' + ['o_1', 'o_2', 'o_3'].map(function (k) { return '<li><span>' + h(t(k)) + '</span></li>'; }).join('') + '</ol></div><div class="foot">'
        + btn(t('o_open'), function () { D().waiting = { id: app.id, at: Date.now() }; Store.flush(); NB.call('openUrl', { url: a.url }); }) + btn(t('menu'), function () { go('copy', { id: app.id }); }, 'plain') + '</div></div>';
    },
    answers: function () {
      var d = D(), DN = { linkedin: 'linkedin', nin: 'nin', whatsapp: 'whatsapp', address: 'address', city: 'city', middleName: 'middle', middle: 'middle', notice: 'notice', salary: 'salary', nyscYear: 'nyscYear', relocate: 'relocate', gender: 'gender', marital: 'marital', stateHome: 'stateHome', stateOrigin: 'stateOrigin' };
      function del(fn) { return '<button class="link" style="color:#A3201D"' + on(function () { fn(); toast(t('deleted')); draw(true); }) + '>' + h(t('delete')) + '</button>'; }
      function part(title, sub, rows) { return rows.length ? '<h2 style="margin:24px 0 2px">' + h(t(title)) + '</h2><p class="grey small">' + h(t(sub)) + '</p>' + rows.join('') : ''; }
      function line(q, v, btns) { return '<div class="saved"><div class="strong">' + h(q.charAt(0).toUpperCase() + q.slice(1)) + '</div><div class="grey" style="white-space:pre-line">' + h(v) + '</div><div>' + btns + '</div></div>'; }
      var list = Memory.fromForms(), o = part('answers_saved', 'answers_sub', Object.keys(d.answers).map(function (k) { return line(k, d.answers[k], '<button class="link"' + on(function () { change(k); }) + '>' + h(t('edit')) + '</button><span style="display:inline-block;width:16px"></span>' + del(function () { Memory.forget(k); })); }))
        + part('told_t', 'told_sub', (d.told || []).map(function (x) { return line(x.q, x.a, del(function () { Memory.untell(x); })); }))
        + part('from_t', 'from_sub', list.map(function (x) { return line(DN[x[0]] ? t(DN[x[0]]) : x[0], WORDS[x[1]] ? t(x[1]) : x[1], del(function () { Memory.dropDetail(x[0]); })); }));
      return '<div class="screen white">' + head(t('saved_t')) + '<div class="body">' + (o || '<p class="grey" style="margin-top:12px">' + h(t('saved_none')) + '</p>') + '</div>' + (o ? '<div class="foot">' + btn(t('saved_all'), function () {
        openSheet('<h2>' + h(t('saved_all_q')) + '</h2><p class="grey" style="margin:8px 0 18px">' + h(t('saved_all_sub')) + '</p>' + btn(t('saved_all'), function () { Memory.clear(); closeSheet(); toast(t('deleted')); draw(); }) + btn(t('cancel'), closeSheet, 'second'));
      }, 'second') + '</div>' : '') + '</div>';
    },

    ai: function (a) {
      var have = AI.linked(), p = a.p || (have.length ? '' : 'google'), o = '<div class="screen white">' + head(t('free_ai')) + '<div class="body">';
      function rows(skip, paid) {
        return AI.ORDER.filter(function (w) { return w !== skip && !AI.WHO[w].paid === !paid; }).map(function (w) {
          var yes = have.indexOf(w) >= 0;
          return '<button class="row2"' + on(function () { if (a.p || !have.length) swap('ai', { p: w, job: a.job }); else go('ai', { p: w, job: a.job }); }) + '><div><div class="strong">' + h(AI.WHO[w].name) + '</div><div class="v">' + h(t('ai_' + w)) + '</div></div><span class="' + (yes ? 'good' : 'link') + '">' + h(t(yes ? 'ai_on' : 'ai_connect')) + '</span></button>';
        }).join('');
      }
      function paidRows(skip) { var l = rows(skip, true); return l && '<h2 style="margin:26px 0 4px">' + h(t('ai_paid')) + '</h2>' + l; }
      // Which Claude writes, with what one application costs about.
      function pickClaude() {
        return '<h2 style="margin:26px 0 4px">' + h(t('cl_which')) + '</h2>' + AI.CLAUDE.map(function (m) {
          return '<button class="row2" aria-pressed="' + (AI.chosen() === m.id) + '"' + on(function () { var k = document.getElementById('key'), v = k && k.value; AI.choose(m.id); draw(true); if (v) document.getElementById('key').value = v; }) + '><div><div class="strong">' + h(m.name) + '</div><div class="v">' + h(t('cl_' + m.id.split('-')[1])) + '</div></div><span class="good">' + (AI.chosen() === m.id ? h(t('cl_on')) : '') + '</span></button>';
        }).join('') + '<p class="grey small" style="margin-top:8px">' + h(t('cl_about')) + '</p><div style="height:14px"></div>';
      }
      // What the last request did, and a way to see with your own eyes that the AI answers.
      function last(p) {
        var la = D().aiLast; if (!la || have.indexOf(la.who) < 0 || a.p && la.who !== p) return '';
        var when = new Date(la.at), hm = (Jobs.iso(when) === Jobs.iso(new Date()) ? '' : nice(Jobs.iso(when)) + ' ') + ('0' + when.getHours()).slice(-2) + ':' + ('0' + when.getMinutes()).slice(-2);
        return '<p class="' + (la.code ? 'warn' : 'good') + '" role="status" style="margin-top:18px">' + h(la.code ? t('ai_last_bad', errText({ code: la.code }), hm) : t('ai_last_ok', AI.WHO[la.who].name, hm)) + '</p>';
      }
      function tester(p) {
        return '<div id="aitest" role="status"></div>' + btn(t('ai_test'), async function (b) {
          var box = document.getElementById('aitest'); b.disabled = true; b.textContent = t('ai_testing');
          try { var said = await AI.test(p); box.innerHTML = '<div class="soft"><div class="strong good">' + h(t('ai_says')) + '</div>' + h(said) + '</div>'; }
          catch (e) { box.innerHTML = '<div class="warn">' + h(errText(e)) + '</div>'; }
          b.disabled = false; b.textContent = t('ai_test');
        }, 'second');
      }
      if (!p) return o + '<h1>' + h(t('ai_ok')) + '</h1><p class="grey" style="margin:10px 0 14px">' + h(t('ai_many')) + '</p>' + rows() + paidRows() + last((D().aiLast || {}).who) + tester(have[0]) + '</div></div>';
      var W = AI.WHO[p], on1 = have.indexOf(p) >= 0 && !a.job;
      o += '<h1>' + h(on1 ? t('ai_ok1', W.name) : p === 'google' ? t('ai_title') : t('ai_title1', W.name)) + '</h1><p class="grey" style="margin-top:10px">' + h(t('ai_sub')) + ' ' + h(t('ai_' + p)) + '</p>';
      var note = '<div class="soft small">' + h(t('ai_note', W.name)) + ' ' + (W.paid ? '' : h(t('ai_nocard')) + ' ') + h(t('ai_p_' + p)) + '</div>';
      if (on1) return o + (W.paid ? '<p class="strong" style="margin-top:18px">' + h(t('cl_spent', '$' + AI.spent().toFixed(2))) + '</p><p class="grey small">' + h(t('cl_spent_sub')) + '</p>' + pickClaude() : '') + last(p) + tester(p) + note + '</div><div class="foot">' + btn(t('ai_remove'), async function () { await AI.disconnect(p); if (stack.length > 1) back(); else draw(); }, 'second') + '</div></div>';
      o += '<ol class="steps"><li><span>' + h(t('ai_1', W.name)) + '</span></li><li><span>' + h(t(p === 'google' ? 'ai_2' : 'ai_2x')) + '</span></li>' + (W.paid ? '<li><span>' + h(t('cl_buy')) + '</span></li>' : '') + (p === 'mistral' || p === 'openrouter' ? '<li><span>' + h(t('ai_x_' + p)) + '</span></li>' : '') + '<li><span>' + h(t('ai_3')) + '</span></li></ol>' + btn(t('ai_open', W.name), function () { NB.call('openUrl', { url: W.url }); }, 'second')
        + (W.paid ? pickClaude() : '') + '<label class="fld">' + h(t('ai_key')) + '<input class="in" id="key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false"></label>' + note + '<h2 style="margin:26px 0 4px">' + h(t(W.paid ? 'ai_frees' : 'ai_others')) + '</h2>' + rows(p) + paidRows(p) + '</div>';
      return o + '<div class="foot">' + btn(t('ai_connect'), async function (b) {
        var v = document.getElementById('key').value.trim(); if (!v) { document.getElementById('key').focus(); return; }
        b.disabled = true; b.textContent = t('ai_checking');
        try { await AI.connect(v, p); } catch (e) { b.disabled = false; b.textContent = t('ai_connect'); toast(errText(e)); return; }
        toast(t('ai_ok')); if (a.job) { stack.pop(); make(a.job, true); } else back();
      }) + (a.job ? btn(t('ai_without'), function () { stack.pop(); make(a.job, false); }, 'plain') : '') + '</div></div>';
    },
    about: function () {
      function link(k, url) { return '<button class="row2"' + on(function () { return NB.call('openUrl', { url: url }); }) + '><div><div class="strong">' + h(t('ab_' + k)) + '</div><div class="v">' + h(t('ab_' + k + '_v')) + '</div></div><span class="link">' + h(t('ab_open')) + '</span></button>'; }
      return '<div class="screen white">' + head(t('about')) + '<div class="body"><h1>Qareer</h1><p class="grey">' + h(t('ab_ver', version || '?')) + '</p><p style="margin-top:14px">' + h(t('ab_what')) + '</p><p class="strong" style="margin:14px 0 18px">' + h(t('ab_by')) + '</p>'
        + (play ? '' : '<button class="row2"' + on(async function () { if (update()) return getNew(); toast(t('up_wait')); var ok = await look(true); draw(true); toast(t(!ok ? 'up_fail' : update() ? 'up_new' : 'up_ok', update())); }) + '><div><div class="strong">' + h(update() ? t('up_new', update()) : t('up_check')) + '</div><div class="v">' + h(t(update() ? 'up_sub' : 'up_check_v')) + '</div></div><span class="link">' + h(t(update() ? 'up_get' : 'up_look')) + '</span></button>')
        + '<button class="row2' + (counting() ? ' on' : '') + '" role="switch" aria-checked="' + counting() + '"' + on(function () { setCount(!counting()); draw(true); }) + '><div><div class="strong">' + h(t('cnt_sw')) + '</div><div class="v">' + h(t('cnt_sw_v')) + '</div></div><span class="sw"><i></i></span></button>'
        + link('guide', REPO + '/blob/main/docs/guide.md') + link('privacy', REPO + '/blob/main/docs/privacy.md') + link('new', REPO + '/blob/main/CHANGELOG.md') + link('bug', REPO + '/issues') + link('code', REPO) + link('help', REPO + '/blob/main/CONTRIBUTING.md') + link('gpl', REPO + '/blob/main/LICENSE')
        + (ownBrowser ? link('engine', 'https://github.com/mozilla-firefox/firefox') : '') + '</div></div>';
    },
    making: function () { return busy(t('making'), t('making_sub')); },
    reading: function () { return busy(t('reading'), AI.ready() ? t('reading_ai') : ''); },

    ready: function (a, s) {
      var app = find(a.id), j = app.job, d = D(), ty = j.apply ? j.apply.type : 'page';
      s.after = function () { preview(app); };
      var o = '<div class="screen white">' + head(j.title) + '<div class="body"><h1>' + h(t('ready')) + '</h1><p class="grey" style="margin-top:8px">' + h((app.ai ? '' : t('simple_used') + ' ') + t('ready_sub')) + '</p>'
        + '<button class="thumb" style="display:block;width:100%" aria-label="' + h(t('read_cv')) + '"' + on(function () { go('view', { id: app.id, what: 'cv' }); }) + '><div id="pv"></div></button>'
        + '<div class="two">' + btn(t('read_cv'), function () { go('view', { id: app.id, what: 'cv' }); }, 'second') + btn(t('read_letter'), function () { go('view', { id: app.id, what: 'letter' }); }, 'second') + '</div>';
      if (d.cv) o += '<button class="row2' + (app.useOwn ? ' on' : '') + '" role="switch" aria-checked="' + !!app.useOwn + '"' + on(function () { app.useOwn = !app.useOwn; Store.save(); draw(true); }) + '><div><div class="strong">' + h(t('use_own')) + '</div><div class="v">' + h(d.cv.name) + '</div></div><span class="sw"><i></i></span></button>';
      // One file with both, for employers who ask for that. On by itself when the advert says so.
      var asked = Match.oneFile(j.text), one = wantsOne(app);
      if (Match.wordFile(j.text)) o += '<button class="row2' + (wantsWord(app) ? ' on' : '') + '" role="switch" aria-checked="' + wantsWord(app) + '"' + on(function () { app.word = !wantsWord(app); Store.save(); draw(true); }) + '><div><div class="strong">' + h(t('word_file')) + '</div><div class="v">' + h(t('word_asked')) + '</div></div><span class="sw"><i></i></span></button>';
      o += '<button class="row2' + (one ? ' on' : '') + '" role="switch" aria-checked="' + one + '"' + on(function () { app.one = !one; Store.save(); draw(true); }) + '><div><div class="strong">' + h(t('one_file')) + '</div><div class="v">' + h(t(asked ? 'one_asked' : 'one_sub')) + '</div></div><span class="sw"><i></i></span></button>';
      if (one) o += btn(t('one_read'), async function () { if (!await joined(app)) return toast(t('one_fail')); if (app.useOwn && !app.bothOwn) toast(t('one_notown')); go('view', { id: app.id, what: 'both' }); }, 'second');
      if ((app.gaps || []).length) o += '<div class="soft"><div class="strong">' + h(t('gaps')) + '</div>' + app.gaps.map(function (x) { return '<div class="grey">' + h(x) + '</div>'; }).join('') + '<div class="small" style="margin-top:6px">' + h(t('gaps_sub')) + '</div></div>';
      if (!app.useOwn) o += btn(t('cv_change_open'), function () { go('view', { id: app.id, what: 'cv', ask: true }); }, 'plain');
      o += btn(t('pr_btn'), function () { go('practise', { id: app.id }); }, 'plain') + btn(t('remake'), function () { stack.pop(); return prepare(j); }, 'plain') + '</div><div class="foot">';
      var mail = function () { return sendMail(app, j.apply.email, ''); }, form = function () { return visit(app, j.apply.url || j.url, ty === 'form'); };
      if (ty === 'email') o += btn(t('send_email'), mail) + '<div class="note">' + h(t('email_sub')) + '</div>';
      else if (ty === 'form') o += btn(t('fill_form'), form) + '<div class="note">' + h(j.apply.to ? t('fill_on', j.apply.to) : t('fill_sub')) + '</div>' + (j.apply.email ? btn(t('other_way', t('send_email')), mail, 'plain') : '');
      else if (j.url) o += btn(t('open_page'), form) + '<div class="note">' + h(t('page_sub')) + '</div>';
      return o + btn(t('menu'), function () { go('copy', { id: app.id }); }, 'plain') + '</div></div>';
    },
    view: function (a, s) {
      var app = find(a.id), cv = a.what !== 'letter', name = a.what === 'both' ? app.both : cv ? app.cv : app.letterFile, ask = a.what !== 'both';
      s.after = function () { if (cv) pages(document.getElementById('pp'), name, 99); if (!cv && a.now) { a.old = app.letter; document.getElementById('lt').value = a.now; a.now = ''; document.getElementById('lu').hidden = false; toast(t('lt_changed')); } if (a.ask) { a.ask = false; var q = document.getElementById('cq'); if (q) { q.scrollIntoView({ block: 'center' }); q.focus(); } } };
      // What was just typed is in every copy that is saved.
      async function keep() { var b = document.getElementById('lt'); if (!b) return; app.letter = b.value.trim(); await NB.call('fileSave', { name: app.letterFile, data: await Docs.letter(D().me, app.job, app.letter) }); Store.save(); }
      // "I also worked at ... as ...": the AI works out where it goes, and the person sees it before it is kept.
      async function change(b) {
        var q = document.getElementById('cq'), v = q.value.trim(); a.q = v;
        if (!AI.ready()) { go('ai', {}); return; }
        if (v.length < 4) { q.focus(); return; }
        var was = b.textContent, c = null; b.disabled = true; b.textContent = t('ch_busy');
        try {
          if (!cv) { var old = document.getElementById('lt').value, now = await AI.reletter(v, old, D().me, app.job); if (s !== stack[stack.length - 1]) return; a.old = old; a.q = ''; document.getElementById('lt').value = now; q.value = ''; document.getElementById('lu').hidden = false; document.getElementById('lt').scrollIntoView({ block: 'start' }); toast(t('lt_changed')); return; }
          c = await AI.change(v, D().me, app.w || {}, app.job);
        } catch (e) { c = cv ? Change.guess(v) : null; if (!c) { if (s === stack[stack.length - 1]) toast(errText(e)); return; } }
        finally { b.disabled = false; b.textContent = was; }
        if (s !== stack[stack.length - 1]) return;
        if (Change.empty(c)) { openSheet('<h2>' + h(t('ch_none_t')) + '</h2><p class="grey" style="margin:8px 0 18px">' + h(c.cannot || t('ch_none')) + '</p>' + btn(t('ok'), closeSheet)); return; }
        confirmChange(c, { app: app, done: function () { a.q = ''; draw(true); toast(t('ch_done')); } });
      }
      var box = !ask ? '' : '<div class="soft" style="margin-top:18px"><label class="fld" style="margin-top:0">' + h(t(cv ? 'cv_change' : 'lt_change')) + '<small>' + h(t(cv ? 'cv_change_sub' : 'lt_change_sub')) + '</small><textarea class="in" id="cq" rows="3">' + h(a.q || '') + '</textarea></label>' + btn(AI.ready() ? t('cv_change_btn') : t('ai_title'), change, 'second')
        + (cv ? '' : '<button class="link" id="lu" hidden' + on(function () { if (a.old) { document.getElementById('lt').value = a.old; document.getElementById('lu').hidden = true; } }) + '>' + h(t('lt_undo')) + '</button>') + '</div>';
      return '<div class="screen white">' + head(t(a.what === 'both' ? 'f_both' : cv ? 'f_cv' : 'f_letter')) + '<div class="body">' + (cv ? '<div id="pp"></div>' : '<label class="fld" style="margin-top:4px">' + h(t('letter_edit')) + '<textarea class="in" id="lt" style="min-height:56vh">' + h(app.letter) + '</textarea></label>') + box + '</div><div class="foot">'
        + (cv ? btn(t('done'), back) : btn(t('save'), async function () { await keep(); toast(t('saved')); back(); }))
        + btn(t('save_copy'), async function () { await keep(); if (await NB.call('fileExport', { name: name })) toast(t('saved')); }, 'plain')
        + btn(t('save_word'), async function () { await keep(); if (await NB.call('fileExport', { name: await Docs.word(app, a.what || 'cv') })) toast(t('saved')); Store.save(); }, 'plain') + '</div></div>';
    },
    copy: function (a) {
      var app = find(a.id), m = D().me, e = Match.topEdu(m) || {}, w = (m.work || [])[0] || {};
      var l = [[t('first'), m.first], [t('middle'), m.middle], [t('last'), m.last], [t('phone'), m.phone], [t('email'), m.email], [t('address'), m.address], [t('stateHome'), m.stateHome], [t('stateOrigin'), m.stateOrigin], [t('lga'), m.lga], [t('dob'), m.dob && m.dob.split('-').reverse().join('/')], [t('qual'), e.qual], [t('course'), e.course], [t('school'), e.school], [t('grade'), e.grade], ['NYSC', m.nysc && t('ny_' + m.nysc)], [t('w_title'), w.title], [t('w_org'), w.org], [t('linkedin'), m.linkedin], [t('f_letter'), app && app.letter]].filter(function (x) { return x[1]; });
      return '<div class="screen white">' + head(t('copy_title')) + '<div class="body"><p class="grey">' + h(t('copy_sub')) + '</p>' + l.map(function (x) { return '<button class="row2"' + on(function () { NB.call('copy', { text: x[1] }); toast(t('copied')); }) + '><div><div class="grey small">' + h(x[0]) + '</div><div class="strong">' + h(x[1].length > 90 ? x[1].slice(0, 90) + '...' : x[1]) + '</div></div></button>'; }).join('') + '</div>'
        + (app && app.job.url && !app.job.sample ? '<div class="foot">' + btn(t('open_page'), function () { NB.call('openUrl', { url: app.job.apply && app.job.apply.url || app.job.url }); }) + '</div>' : '') + '</div>';
    },

    paste: function (a) {
      return '<div class="screen white">' + head(t('job')) + '<div class="body"><h1>' + h(t('p_title')) + '</h1><p class="grey" style="margin-top:10px">' + h(t('p_sub')) + '</p><label class="fld"><span hidden>' + h(t('p_title')) + '</span><textarea class="in" id="pt" style="min-height:200px" aria-label="' + h(t('p_title')) + '">' + h(a.text || '') + '</textarea></label></div><div class="foot">' + btn(t('p_go'), function () { var v = document.getElementById('pt').value.trim(); if (!v) { toast(t('p_empty')); return; } return incoming(v); }) + '</div></div>';
    },
    named: function (a) { // A job message with no link: ask only for what we could not find.
      return '<div class="screen white">' + head(t('job')) + '<div class="body"><label class="fld">' + h(t('p_what')) + '<input class="in" id="jt" value="' + h(a.job.title) + '"></label><label class="fld">' + h(t('p_org')) + '<input class="in" id="jo" value="' + h(a.job.org) + '"></label><div class="advert soft">' + h(a.job.text) + '</div></div><div class="foot">' + btn(t('p_go'), function () { var v = document.getElementById('jt').value.trim(); if (!v) { document.getElementById('jt').focus(); return; } a.job.title = v; a.job.org = document.getElementById('jo').value.trim(); keepLink(a.job); swap('job', { job: a.job }); }) + '</div></div>';
    }
  };
  var X = Plus({ h: h, on: on, btn: btn, head: head, nav: nav, busy: busy, go: go, swap: swap, home: home, back: back, draw: draw, is: is, toast: toast, fail: fail, errText: errText, openSheet: openSheet, closeSheet: closeSheet, nice: nice, hasMe: hasMe, find: find, appFor: appFor, prepare: prepare, sent: sent, drop: drop, confirmChange: confirmChange });
  Object.assign(SCREENS, X.screens);
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
  function flip() { D().lang = D().lang === 'ha' ? 'en' : 'ha'; Store.save(); draw(true); }

  // ---------- the person's details ----------
  // NYSC is only for people with a degree or an HND. The others are not asked.
  function noNysc() {
    var m = D().me, l = (m.edu || []).map(Match.eduKind).filter(Boolean), out = l.length > 0 && !l.some(function (k) { return /^(phd|msc|pgd|bsc|hnd)$/.test(k); });
    if (out && !m.nysc) { m.nysc = 'none'; m.nyscAuto = 1; } else if (!out && m.nyscAuto) { m.nysc = ''; delete m.nyscAuto; }
    return out && m.nysc === 'none';
  }
  var STEPS = ['name', 'home', 'about', 'edu', 'nysc', 'work', 'skills', 'goal'];
  function edit(key) { go('edit', { key: key }); }
  function fld(id, label, val, o) {
    o = o || {};
    var sm = o.hint ? '<small>' + h(o.hint) + '</small>' : '', at = ' class="in" id="f_' + id + '" name="' + id + '"' + (o.mode ? ' inputmode="' + o.mode + '"' : '') + (o.cap ? ' autocapitalize="' + o.cap + '"' : '');
    if (o.list) return '<label class="fld">' + h(t(label)) + sm + '<select' + at + '><option value="">' + h(t('choose')) + '</option>' + o.list.map(function (x) { var v = x[0] !== undefined && Array.isArray(x) ? x : [x, x]; return '<option value="' + h(v[0]) + '"' + (v[0] === val ? ' selected' : '') + '>' + h(v[1]) + '</option>'; }).join('') + '</select></label>';
    if (o.area) return '<label class="fld">' + h(t(label)) + sm + '<textarea' + at + '>' + h(val) + '</textarea></label>';
    return '<label class="fld">' + h(t(label)) + sm + '<input type="' + (o.type || 'text') + '"' + at + ' value="' + h(val) + '"' + (o.max ? ' max="' + o.max + '"' : '') + ' autocomplete="off"></label>';
  }
  function opts(id, label, val, list) { return '<div class="fld" style="margin-top:16px"><div class="strong" style="font-size:15px" id="l_' + id + '">' + h(t(label)) + '</div><div class="opts" role="group" aria-labelledby="l_' + id + '" data-opt="' + id + '">' + list.map(function (x) { return '<button class="opt" data-v="' + x[0] + '" aria-pressed="' + (x[0] === val) + '">' + h(x[1]) + '</button>'; }).join('') + '</div></div>'; }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.opt'); if (!b || b.classList.contains('sug') || b.classList.contains('tapin')) return;
    var was = b.getAttribute('aria-pressed') === 'true'; Array.prototype.forEach.call(b.parentNode.children, function (x) { x.setAttribute('aria-pressed', 'false'); }); b.setAttribute('aria-pressed', String(!was));
  });
  function optVal(id) { var b = document.querySelector('[data-opt="' + id + '"] [aria-pressed=true]'); return b ? b.getAttribute('data-v') : ''; }
  function val(id) { var e = document.getElementById('f_' + id); return e ? e.value.trim() : ''; }
  var QUALS = ['SSCE', 'OND', 'NCE', 'HND', 'B.Sc.', 'B.A.', 'B.Eng.', 'B.Ed.', 'B.Tech.', 'LL.B.', 'MBBS', 'PGD', 'M.Sc.', 'M.A.', 'MBA', 'PhD', 'Trade certificate', 'Primary school certificate'];
  var GRADES = ['First Class', 'Second Class Upper', 'Second Class Lower', 'Third Class', 'Pass', 'Distinction', 'Upper Credit', 'Lower Credit', 'Credit', 'Merit'];
  function withOwn(list, v) { return v && list.indexOf(v) < 0 ? [v].concat(list) : list; }

  function section(key) {
    var m = D().me, o = '<h1>' + h(t({ name: 's_name', home: 's_home', about: 's_about', edu: 's_edu', nysc: 's_nysc', work: 's_work', skills: 's_skills', goal: 's_goal', more: 's_more', refs: 's_refs' }[key])) + '</h1>';
    if (key === 'name') return o + fld('first', 'first', m.first, { cap: 'words' }) + fld('middle', 'middle', m.middle, { cap: 'words', hint: t('optional') }) + fld('last', 'last', m.last, { cap: 'words' }) + fld('phone', 'phone', m.phone, { type: 'tel' }) + fld('email', 'email', m.email, { type: 'email', cap: 'off' });
    if (key === 'home') return o + fld('stateHome', 'stateHome', m.stateHome, { list: Places.states }) + fld('city', 'city', m.city, { cap: 'words' }) + fld('address', 'address', m.address, { cap: 'words' }) + fld('stateOrigin', 'stateOrigin', m.stateOrigin, { list: Places.states }) + '<div id="lgabox">' + lga(m.stateOrigin, m.lga) + '</div>';
    if (key === 'about') return o + opts('gender', 'gender', m.gender, [['female', t('female')], ['male', t('male')]]) + fld('dob', 'dob', m.dob, { type: 'date', max: Jobs.iso(new Date()) }) + opts('marital', 'marital', m.marital, ['single', 'married', 'divorced', 'widowed'].map(function (x) { return [x, t(x)]; }));
    if (key === 'nysc') return o + '<div data-opt="nysc" role="group">' + ['done', 'serving', 'exempt', 'notyet', 'none'].map(function (x) { return '<button class="opt" style="display:block;width:calc(100% - 8px);min-height:56px;margin-top:12px;border-radius:16px;font-size:17px" data-v="' + x + '" aria-pressed="' + (m.nysc === x) + '">' + h(t('ny_' + x)) + '</button>'; }).join('') + '</div>' + fld('nyscYear', 'nyscYear', m.nyscYear, { mode: 'numeric', hint: t('optional') });
    if (key === 'skills') return o + fld('skills', 'skills', (m.skills || []).join(', '), { area: true, hint: t('skills_hint') }) + '<div id="cando">' + tapList(Duties.skills(m, m.skills || [])) + '</div>' + fld('languages', 'languages', (m.languages || []).join(', '), { cap: 'words' }) + '<div id="speak">' + tapList(Duties.languages(m.languages || [])) + '</div>' + fld('certs', 'certs', (m.certs || []).join('\n'), { area: true, hint: t('certs_hint') });
    if (key === 'goal') return o + fld('wants', 'wants', (m.wants || []).join(', '), { cap: 'words', hint: t('wants_hint') }) + '<div class="opts" id="sug">' + Fit.suggest(m).map(function (x) { return '<button class="opt sug" type="button">+ ' + h(x) + '</button>'; }).join('') + '</div>'
      + opts('relocate', 'relocate', m.relocate, [['yes', t('yes')], ['no', t('no')]]) + fld('like', 'like_q', m.like, { area: true, hint: t('like_hint') }) + fld('proud', 'proud_q', m.proud, { area: true, hint: t('proud_hint') });
    if (key === 'more') return o + fld('salary', 'salary', m.salary) + fld('notice', 'notice', m.notice) + fld('whatsapp', 'whatsapp', m.whatsapp, { type: 'tel' }) + fld('linkedin', 'linkedin', m.linkedin, { type: 'url' }) + fld('website', 'website', m.website, { type: 'url' }) + fld('nin', 'nin', m.nin, { mode: 'numeric', hint: t('nin_hint') });
    return o + (key === 'work' ? '<p class="grey" style="margin-top:8px">' + h(t('work_sub')) + '</p>' : '') + '<div id="rows">' + rows(key) + '</div>';
  }
  function lga(state, v) { return fld('lga', 'lga', v, { list: withOwn(Places.lgas(state), Places.lgas(state).length ? '' : v) }); }

  // Repeating parts: schools, jobs, referees. "drafts" holds them while the screen is open.
  var drafts = [];
  function one(key, x, i) {
    var o = '<div class="soft" data-row="' + i + '">';
    function f(id, label, v, p) { return fld(id + i, label, v, p); }
    if (key === 'edu') o += f('qual', i ? 'qual2' : 'qual', x.qual, { list: withOwn(QUALS, x.qual) }) + f('course', 'course', x.course, { cap: 'words' }) + f('school', 'school', x.school, { cap: 'words' }) + f('grade', 'grade', x.grade, { list: withOwn(GRADES, x.grade), hint: t('optional') }) + '<div class="two">' + f('from', 'from_y', x.from, { mode: 'numeric' }) + f('to', 'to_y', x.to, { mode: 'numeric' }) + '</div>';
    if (key === 'work') o += f('title', 'w_title', x.title, { cap: 'words' }) + f('org', 'w_org', x.org, { cap: 'words' }) + f('place', 'city', x.place, { cap: 'words', hint: t('optional') }) + '<div class="two">' + f('from', 'w_from', month(x.from), { type: 'month' }) + (x.now ? '' : f('to', 'w_to', month(x.to), { type: 'month' })) + '</div><button class="opt lite" style="margin-top:12px" data-now="' + i + '" aria-pressed="' + !!x.now + '">' + h(t('w_now')) + '</button>' + f('tasks', 'w_tasks', x.tasks, { area: true, hint: t('w_tasks_hint') }) + '<div data-duty="' + i + '">' + duty(x) + '</div>';
    if (key === 'refs') o += f('name', 'ref_name', x.name, { cap: 'words' }) + f('role', 'ref_role', x.role) + f('org', 'ref_org', x.org) + f('phone', 'phone', x.phone, { type: 'tel' }) + f('email', 'email', x.email, { type: 'email' });
    return o + '<div><button class="link" data-del="' + i + '">' + h(t('remove')) + '</button></div></div>';
  }
  // Things to tap instead of typing: what they did in this job, and what they can do.
  function tapList(l) { return l.length ? '<p class="grey" style="margin:12px 0 0">' + h(t('tap_true')) + '</p><div class="opts">' + l.map(function (c) { return '<button class="opt tapin" type="button" style="text-align:left" data-text="' + h(c.text) + '">+ ' + h(c.label) + '</button>'; }).join('') + '</div>' : ''; }
  function duty(x) { return tapList(Duties.tasks(x)); }
  function tapIn(b, id, sep) {
    var i = document.getElementById(id), v = i.value.replace(/[\s,]+$/, ''); i.value = (v ? v + sep : '') + b.getAttribute('data-text');
    b.parentNode.removeChild(b); i.dispatchEvent(new Event('input', { bubbles: true })); // saved like typed words
  }
  function month(s) { return s && /^\d{4}$/.test(s) ? s + '-01' : s || ''; }
  function rows(key) {
    drafts = JSON.parse(JSON.stringify(D().me[key] || [])); if (!drafts.length && key !== 'refs') drafts.push({});
    return rowHtml(key);
  }
  function rowHtml(key) { return drafts.map(function (x, i) { return one(key, x, i); }).join('') + '<button class="btn second" data-add="1">' + h(t(key === 'edu' ? 'add_edu' : key === 'refs' ? 'add_ref' : drafts.length ? 'add_work2' : 'add_work')) + '</button>' + (key === 'work' && drafts.length === 1 && !drafts[0].title ? '<button class="btn plain" data-del="0">' + h(t('no_work')) + '</button>' : ''); }
  function readRows(key) {
    var F = { edu: ['qual', 'course', 'school', 'grade', 'from', 'to'], work: ['title', 'org', 'place', 'from', 'to', 'tasks'], refs: ['name', 'role', 'org', 'phone', 'email'] }[key];
    drafts.forEach(function (x, i) { F.forEach(function (f) { if (document.getElementById('f_' + f + i)) x[f] = val(f + i); }); if (x.now) x.to = ''; });
    return drafts.filter(function (x) { return F.some(function (f) { return x[f]; }); });
  }
  function bind(key) {
    var so = document.getElementById('f_stateOrigin'); if (so) so.addEventListener('change', function () { document.getElementById('lgabox').innerHTML = lga(so.value, ''); });
    var sg = document.getElementById('sug'); if (sg) sg.addEventListener('click', function (e) { var b = e.target.closest('.sug'), i = document.getElementById('f_wants'); if (!b) return; i.value = split(i.value).concat(b.textContent.slice(2)).join(', '); b.parentNode.removeChild(b); });
    var cd = document.getElementById('cando'); if (cd) cd.addEventListener('click', function (e) { var b = e.target.closest('.tapin'); if (b) tapIn(b, 'f_skills', ', '); });
    var sp = document.getElementById('speak'); if (sp) sp.addEventListener('click', function (e) { var b = e.target.closest('.tapin'); if (b) tapIn(b, 'f_languages', ', '); });
    var r = document.getElementById('rows');
    if (r && key === 'work') r.addEventListener('input', function (e) { // the list follows the job title
      var n = /^f_title(\d+)$/.exec(e.target.id), x = n && drafts[+n[1]], box = n && r.querySelector('[data-duty="' + n[1] + '"]'); if (box) box.innerHTML = duty({ title: e.target.value, now: x && x.now, tasks: val('tasks' + n[1]) });
    });
    if (r) r.addEventListener('click', function (e) {
      var p = e.target.closest('.tapin'); if (p) { tapIn(p, 'f_tasks' + p.closest('[data-row]').getAttribute('data-row'), '\n'); return; }
      var b = e.target.closest('[data-add],[data-del],[data-now]'); if (!b) return;
      e.stopPropagation(); readRows(key);
      if (b.hasAttribute('data-add')) drafts.push({}); else if (b.hasAttribute('data-del')) drafts.splice(+b.getAttribute('data-del'), 1); else { var x = drafts[+b.getAttribute('data-now')]; x.now = !x.now; x.tasks = Duties.retell(x); }
      r.innerHTML = rowHtml(key);
      if (b.hasAttribute('data-add')) { var l = r.querySelectorAll('[data-row]'); l[l.length - 1].scrollIntoView({ block: 'start' }); }
    });
  }
  // A cheap phone closes the app the moment another one is opened. What was typed on a details screen is kept, and shown again.
  var typed = 0, snap = null;
  function typing(e) {
    var s = stack[stack.length - 1], key = s && (s.name === 'edit' ? s.arg.key : s.name === 'quiz' ? STEPS[s.arg.step] : ''); if (!key || !e.target.closest('.body') || !e.target.isConnected && !e.target.hasAttribute('data-add') || e.type === 'click' && !e.target.closest('.opt,[data-add],[data-del]')) return;
    clearTimeout(typed); snap = function () {
      snap = null; clearTimeout(typed); if (stack[stack.length - 1] !== s) return;
      var x = { key: key, step: s.name === 'quiz' ? s.arg.step : -1, at: Date.now(), v: {}, o: {} };
      if (document.getElementById('rows')) { readRows(key); x.rows = JSON.parse(JSON.stringify(drafts)); }
      else { document.querySelectorAll('[id^="f_"]').forEach(function (i) { x.v[i.id] = i.value; }); document.querySelectorAll('[data-opt]').forEach(function (b) { x.o[b.getAttribute('data-opt')] = optVal(b.getAttribute('data-opt')); }); }
      D().typing = x; Store.save();
    }; typed = setTimeout(snap, 400);
  }
  ['input', 'change', 'click'].forEach(function (n) { document.addEventListener(n, typing); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { if (snap) snap(); Store.flush(); } }); // the app goes to the back: save at once
  function typedBefore(key) {
    var x = D().typing; if (!x || x.key !== key) return;
    if (x.rows) { drafts = x.rows; document.getElementById('rows').innerHTML = rowHtml(key); return; }
    if (x.v.f_stateOrigin !== undefined && document.getElementById('lgabox')) document.getElementById('lgabox').innerHTML = lga(x.v.f_stateOrigin, x.v.f_lga);
    for (var k in x.v) { var i = document.getElementById(k); if (i) i.value = x.v[k]; }
    document.querySelectorAll('[data-opt] [data-v]').forEach(function (b) { var n = b.parentNode.getAttribute('data-opt'); if (x.o[n] !== undefined) b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === x.o[n])); });
  }
  function untype() { clearTimeout(typed); snap = null; delete D().typing; }
  // Saves one section. Returns a message when something must be corrected.
  function keep(key) {
    var m = D().me;
    if (key === 'name') {
      var p = val('phone'), l = Match.localPhone(p), e = val('email');
      if (!val('first') || !val('last')) return t('need_name');
      if (p && !/^0[789][01]\d{8}$/.test(l) && !/^\+(?!234)\d{8,15}$/.test(p.replace(/[\s\-]/g, ''))) return t('bad_phone');
      if (e && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e)) return t('bad_email');
      m.first = val('first'); m.middle = val('middle'); m.last = val('last'); m.phone = /^0\d{10}$/.test(l) ? l : p; m.email = e;
    } else if (key === 'home') ['stateHome', 'city', 'address', 'stateOrigin', 'lga'].forEach(function (k) { m[k] = val(k); });
    else if (key === 'about') { m.gender = optVal('gender'); m.dob = val('dob'); m.marital = optVal('marital'); }
    else if (key === 'nysc') { delete m.nyscAuto; m.nysc = optVal('nysc'); m.nyscYear = val('nyscYear'); }
    else if (key === 'skills') { m.skills = split(val('skills')); m.languages = split(val('languages')); m.certs = val('certs').split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }
    else if (key === 'more') { ['salary', 'notice', 'whatsapp', 'linkedin', 'website'].forEach(function (k) { m[k] = val(k); }); m.nin = val('nin').replace(/\D/g, ''); }
    else if (key === 'goal') { m.wants = split(val('wants')).slice(0, 5); m.like = val('like'); m.proud = val('proud'); m.relocate = optVal('relocate'); if (!m.wants.length) m.alike = []; D().goalAsked = true; }
    else { m[key] = readRows(key); if (key === 'edu') noNysc(); }
    untype(); Store.save();
    return '';
  }
  // A detail changed here must win over an older answer from a form.
  function forgetOld(old) {
    var m = D().me, K = { first: 'firstName', middle: 'middleName', last: 'lastName' }, l = Object.keys(m).filter(function (k) { return JSON.stringify(m[k]) !== JSON.stringify(old[k]); }).map(function (k) { return K[k] || k; });
    if (l.length) Memory.fresh(l);
  }
  function change(k) {
    openSheet('<h2>' + h(k.charAt(0).toUpperCase() + k.slice(1)) + '</h2><textarea class="in" id="ans" rows="3" style="margin:14px 0">' + h(D().answers[k]) + '</textarea>' + btn(t('save'), function () { var v = document.getElementById('ans').value.trim(); if (v) { D().answers[k] = v; Store.save(); } else Memory.forget(k); closeSheet(); draw(true); }) + btn(t('cancel'), closeSheet, 'second'));
  }
  function split(s) { return s.split(/[,\n;]/).map(function (x) { return x.trim(); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }); }

  async function addCv(job, only) {
    var f; try { f = await NB.call('pickFile'); } catch (e) { toast(t('cv_big')); return; }
    if (!f) return;
    var ext = (f.name.match(/\.(pdf|docx?|txt|png|jpe?g)$/i) || [])[0] || ({ 'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png' }[f.type]);
    if (!ext) { toast(t('cv_big')); return; }
    go('reading');
    var note = t('cv_unread'), again = false;
    try {
      var safe = (f.name.replace(/\.[^.]*$/, '').replace(/[^\w\u00c0-\u024f\u0253\u0257\u0199\u01b4 \-]+/g, '-').replace(/^[.\-\s]+/, '').slice(0, 60) || 'my-cv') + ext.toLowerCase();
      if (D().apps.some(function (a) { return a.cv === safe || a.letterFile === safe || a.both === safe; })) safe = 'own-' + safe;
      await NB.call('fileSave', { name: safe, data: f.data });
      if (D().cv && D().cv.file !== safe) await NB.call('fileDelete', { name: D().cv.file });
      D().cv = { name: f.name, file: safe };
      var text = await Cv.read(f); D().cv.text = text.slice(0, 20000);
      if (text) {
        var g = Cv.guess(text), m = D().me;
        note = t('cv_read');
        if (AI.ready()) { try { fromAi(await AI.readCv(text, Object.assign({}, m, g)), g); D().cv.ai = true; note = t('cv_read_ai'); } catch (e) { console.warn('cv: ' + (e.code || e.message)); toast(errText(e)); note = t('cv_read_no'); again = true; } }
        Cv.merge(m, g);
      }
      Store.save();
    } finally { stack.pop(); }
    if (only) stack = stack.filter(function (x) { return x.name !== 'start'; });
    if (only && hasMe()) { draw(); toast(again ? note : t('saved')); return; }
    go('quiz', { step: 0, job: job, note: note, again: again });
  }
  // What the AI found, on top of what the phone read. Who the person is and how to reach them always comes from the phone.
  function fromAi(r, g) {
    if (!r.edu.length && !r.work.length && !r.skills.length) { var e = new Error('nothing found'); e.code = 'empty'; throw e; }
    ['edu', 'work', 'skills', 'certs', 'languages'].forEach(function (k) { g[k] = r[k]; });
    ['about', 'nysc'].forEach(function (k) { if (r[k]) g[k] = r[k]; });
    ['gender', 'marital', 'stateHome', 'city', 'stateOrigin', 'wants'].forEach(function (k) { if (!g[k] || !g[k].length) g[k] = r[k]; });
    if (!g.lga && g.stateOrigin === r.stateOrigin) g.lga = r.lga;
    return g;
  }
  // The AI was busy when the CV was read: the person can ask it again without choosing the file again.
  async function aiAgain(a, key) {
    keep(key); go('reading'); var ok = false;
    try { ok = await readAgain(true); } catch (e) { console.warn('cv: ' + (e.code || e.message)); toast(errText(e)); } finally { stack.pop(); }
    if (ok) { a.again = false; a.note = t('cv_read_ai'); } draw();
  }

  // A CV that was read without the AI often has its jobs and duties mixed up. Once an AI is connected it is read again.
  async function readAgain(force) {
    var d = D(), m = d.me; if (!d.cv || !AI.ready() || d.cv.ai && !force) return false;
    if (!d.cv.text) { var data = await NB.call('fileRead', { name: d.cv.file }); d.cv.text = (await Cv.read({ name: d.cv.file, type: '', data: data })).slice(0, 20000); }
    if (!d.cv.text) { d.cv.ai = true; Store.save(); return false; }
    var g = Cv.guess(d.cv.text), rough = function (k) { return !(m[k] || []).length || JSON.stringify(m[k]) === JSON.stringify(g[k]) || k === 'work' && m.work.some(function (w) { return !w.title || !w.org || /[;|]/.test(w.org + w.title) || Cv.role(w.org) && !Cv.role(w.title); }) || k === 'skills' && m.skills.some(function (x) { return /[\n.]\s*$|\n/.test(x); }); };
    var r = await AI.readCv(d.cv.text, m), n = 0;
    ['edu', 'work', 'skills', 'certs', 'languages'].forEach(function (k) { if (r[k] && r[k].length && (force || rough(k))) { m[k] = r[k]; n++; } });
    ['nysc', 'about', 'gender', 'marital', 'stateHome', 'city', 'stateOrigin', 'wants'].forEach(function (k) { if (r[k] && r[k].length && !(m[k] && m[k].length)) m[k] = r[k]; });
    if (r.lga && !m.lga && m.stateOrigin === r.stateOrigin) m.lga = r.lga;
    d.cv.ai = true; Store.save(); return n > 0;
  }

  // ---------- jobs ----------
  async function openJob(j) {
    var a = { job: j, loading: !j.sample && (!j.opened || Jobs.stale(j)) && !!Jobs.SOURCES[j.src] };
    go('job', a);
    if (!a.loading) return;
    try { await Jobs.open(j); } catch (e) { console.warn('open: ' + e.message); a.err = !j.text; }
    a.loading = false; var k = After.kept(j.id); if (k && k !== j) { Object.assign(k, j); Store.save(); }
    if (is('job') && stack[stack.length - 1].arg === a) draw(true);
  }
  function subJob(j, s) {
    var old = D().jobs.list.filter(function (x) { return x.id === s.id; })[0]; if (old) return old;
    return { id: s.id, src: j.src, title: s.title, org: j.org, where: j.where, states: j.states, date: j.date, closes: j.closes, url: s.url };
  }
  function appFor(j) { return D().apps.filter(function (a) { return a.job.id === j.id; })[0]; }
  function find(id) { return D().apps.filter(function (a) { return a.id === id; })[0]; }

  async function prepare(j) {
    if (!hasMe()) { go('start', { job: j }); return; }
    if (!AI.ready()) { go('ai', { job: j }); return; }
    return make(j, true);
  }
  async function make(j, useAi) {
    var me = D().me, w = {}, paras = null;
    go('making');
    try {
      if (!j.opened && !j.sample && Jobs.SOURCES[j.src]) { try { await Jobs.open(j); } catch (e) { /* the short advert will do */ } }
      if (useAi && D().cv && !D().cv.ai) { try { if (await readAgain()) toast(t('cv_fixed')); } catch (e) { console.warn('cv again: ' + (e.code || e.message)); } }
      if (useAi) { try { w = await AI.tailor(j, me); if (w.letter.length) paras = w.letter; } catch (e) { stack.pop(); draw(); aiFailed(j, e); return; } }
      var letter = Docs.letterText(me, j, paras || Docs.plainLetter(me, j)), was = appFor(j), id = was ? was.id : 'a' + Date.now(), base = Docs.fileName(me, 'CV'), n = (Match.firm(j.org) || j.title).replace(/\(.*?\)/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (n.length > 26) n = n.slice(0, 27).replace(/-[^-]*$/, '').slice(0, 26);
      // Employers see these names, so they stay clean. A number is added only when two jobs share an employer.
      var tag = n; for (var k = 2; D().apps.some(function (a) { return a.job.id !== j.id && a.tag === tag; }); k++) tag = n + '-' + k;
      var app = { id: id, tag: tag, job: slim(j), state: 'ready', made: Jobs.iso(new Date()), ai: !!useAi, letter: letter, cvText: Docs.cvText(me, w), subject: (w.subject || '').replace(/[\[(<]?\b(YOUR|FULL|APPLICANT'?S?)( FULL)? NAME\b[\])>]?/gi, [me.first, me.last].filter(Boolean).join(' ')), w: { headline: w.headline, summary: w.summary, work: w.work, skills: w.skills }, pitch: w.pitch, gaps: w.gaps, cv: base.replace(/-CV\.pdf$/, '-CV-' + tag + '.pdf'), letterFile: base.replace(/-CV\.pdf$/, '-Letter-' + tag + '.pdf') };
      if (was) ['state', 'sent', 'status', 'when', 'chased', 'talk', 'one', 'useOwn'].forEach(function (k) { if (was[k] !== undefined) app[k] = was[k]; }); // made again: what happened to it stays
      await NB.call('fileSave', { name: app.cv, data: await Docs.cv(me, w) });
      await NB.call('fileSave', { name: app.letterFile, data: await Docs.letter(me, j, letter) });
      D().apps = [app].concat(D().apps.filter(function (a) { return a.job.id !== j.id; }));
      After.unkeep(j.id);
      await Store.flush();
      swap('ready', { id: id });
    } catch (e) { if (is('making')) { stack.pop(); draw(); } throw e; }
  }
  function slim(j) { var x = {}; ['id', 'src', 'site', 'sample', 'title', 'org', 'where', 'states', 'remote', 'closes', 'url', 'apply', 'text', 'brief', 'salary', 'opened'].forEach(function (k) { if (j[k] !== undefined) x[k] = j[k]; }); return x; }
  function aiFailed(j, e) {
    console.warn('ai: ' + e.code + ' ' + String(e.detail || e.message).slice(0, 200));
    if (e.back && AI.linked().length === 1) { // used up for the day: trying again would only disappoint
      openSheet('<h2>' + h(errText(e)) + '</h2><div style="margin-top:18px">' + btn(t('ai_without'), function () { sheetEnd = null; closeSheet(); return make(j, false); }) + btn(t('ai_second'), function () { sheetEnd = null; closeSheet(); go('ai', { job: j }); }, 'second') + '</div>'); return;
    }
    openSheet('<h2>' + h(errText(e)) + '</h2><div style="margin-top:18px">' + btn(e.code === 'badkey' || e.code === 'nokey' || e.code === 'blocked' ? t('ai_title') : t('try_again'), function () { sheetEnd = null; closeSheet(); if (/key|blocked/.test(e.code)) { go('ai', { job: j, p: e.who || 'google' }); } else return make(j, true); }) + btn(t('ai_without'), function () { sheetEnd = null; closeSheet(); return make(j, false); }, 'plain') + '</div>');
  }

  // ---------- showing PDFs ----------
  async function pages(box, name, max) {
    if (!box) return;
    await window.LIBS; // still loading just after the app starts
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    var doc = await pdfjsLib.getDocument({ data: Cv.bytes(await NB.call('fileRead', { name: name })), isEvalSupported: false }).promise;
    for (var p = 1; p <= Math.min(doc.numPages, max); p++) {
      var pg = await doc.getPage(p), v = pg.getViewport({ scale: Math.min(2, window.devicePixelRatio || 1) * box.clientWidth / pg.getViewport({ scale: 1 }).width }), c = document.createElement('canvas');
      c.width = v.width; c.height = v.height; c.className = max > 1 ? 'paper' : ''; c.style.width = '100%';
      await pg.render({ canvasContext: c.getContext('2d'), viewport: v }).promise;
      if (!box.isConnected) break;
      box.appendChild(c);
    }
    doc.destroy();
  }
  function preview(app) { pages(document.getElementById('pv'), app.useOwn && /\.pdf$/.test(D().cv.file) ? D().cv.file : app.cv, 1).catch(function (e) { console.warn('preview: ' + e.message); }); }

  // ---------- the CV and letter as one file ----------
  function wantsWord(app) { return app.word === undefined ? Match.wordFile(app.job.text) : app.word; }
  function wantsOne(app) { return app.one === undefined ? Match.oneFile(app.job.text) : app.one; }
  // Made again each time from the two files, so a changed letter or another CV is always in it.
  async function joined(app) {
    var d = D(), own = app.useOwn && d.cv && /\.pdf$/.test(d.cv.file), read = async function (n) { return Cv.bytes(await NB.call('fileRead', { name: n })); }, name = app.letterFile.replace(/-Letter-(?=[^/]*$)/, '-CV-and-Letter-'), data = '';
    if (name === app.letterFile) name = 'CV-and-' + name;
    app.bothOwn = false;
    try {
      var letter = await read(app.letterFile);
      if (own) { try { data = await Docs.join([letter, await read(d.cv.file)], Docs.name(d.me) + ' CV', d.me); app.bothOwn = true; } catch (e) { console.warn('own cv cannot be joined: ' + e.message); } }
      if (!data) data = await Docs.join([letter, await read(app.cv)], Docs.name(d.me) + ' CV', d.me);
      await NB.call('fileSave', { name: name, data: data }); app.both = name;
    } catch (e) { console.warn('join: ' + e.message); app.both = ''; app.bothOwn = false; }
    Store.save(); return app.both;
  }

  // Shows what the AI understood from the person's words, before anything is kept. o: { app, title, sub, yes, no, onNo, done }
  function confirmChange(c, o) {
    (function show() {
      var taps = c.add_work.map(function (w, n) {
        var l = Duties.tasks(w).slice(0, 6); if (!l.length) return '';
        return '<p class="grey" style="margin:12px 0 0">' + h(t('ch_tap', w.title)) + '</p><div class="opts">' + l.map(function (x) { return '<button class="opt tapin" type="button" style="text-align:left"' + on(function () { w.tasks = (w.tasks ? w.tasks + '\n' : '') + x.text; c.bullets = c.bullets.filter(function (b) { return b.i !== -n - 1; }); show(); }) + '>+ ' + h(x.label) + '</button>'; }).join('') + '</div>';
      }).join('');
      openSheet('<h2>' + h(o.title || t('ch_title')) + '</h2>' + (o.sub ? '<p class="grey" style="margin-top:4px">' + h(o.sub) + '</p>' : '') + (c.cannot ? '<div class="warn">' + h(c.cannot) + '</div>' : '') + Change.html(c, D().me, h) + taps
        + '<div style="margin-top:16px">' + btn(o.yes || t('ch_save'), async function (b) { b.disabled = true; var added = Change.apply(c, D(), o.app || null); try { if (o.app) await remade(o.app); } catch (e) { console.warn('cv again: ' + e.message); } Store.save(); closeSheet(); if (o.done) o.done(added); if (o.app) alsoLetter(o.app, c); })
        + btn(o.no || t('cancel'), function () { closeSheet(); if (o.onNo) o.onNo(); }, 'second') + '</div>');
    })();
  }
  // A job was just added to the CV. The letter was written before that, so it does not know. Offer once to mention it; the person reads the new letter before it is kept.
  function alsoLetter(app, c) {
    var w = (c.add_work || [])[0]; if (!w || !app.letter || !AI.ready() || app.job.sample) return;
    var what = w.title + (w.org ? ' at ' + w.org : '') + (w.from ? ' (' + w.from + (w.to ? ' to ' + w.to : w.now ? ' to now' : '') + ')' : '') + (w.tasks ? ': ' + w.tasks.split('\n').join('; ') : '');
    openSheet('<h2>' + h(t('lt_also')) + '</h2><p class="grey" style="margin:8px 0 18px">' + h(t('lt_also_sub', w.title)) + '</p>' + btn(t('lt_also_yes'), async function (b) {
      b.disabled = true; b.textContent = t('ch_busy');
      try { var now = await AI.reletter('Mention, where it helps for this job, my work as ' + what + '. Keep the rest as it is and do not make the letter longer than 260 words.', app.letter, D().me, app.job); closeSheet(); if (now && now !== app.letter) go('view', { id: app.id, what: 'letter', now: now }); else toast(t('ch_none_t')); }
      catch (e) { closeSheet(); toast(errText(e)); }
    }) + btn(t('lt_also_no'), closeSheet, 'second'));
  }
  // The CV file of one application, written again after its words or the person's details changed.
  async function remade(app) { var me = D().me; app.cvText = Docs.cvText(me, app.w || {}); await NB.call('fileSave', { name: app.cv, data: await Docs.cv(me, app.w || {}) }); if (app.both) await joined(app); }

  // ---------- sending ----------
  async function visit(app, url, auto, plainOnly) {
    if (Jobs.stale(app.job)) { try { await Jobs.open(app.job); if (app.job.apply.type === 'form') { url = app.job.apply.url; auto = true; } } catch (e) { console.warn('stale: ' + e.message); } }
    // Its Apply button checks for a person, and that check fails in the phone's own web view. The browser inside the app gets a try first.
    if (!ownBrowser && /^https?:\/\/(www\.)?jobicy\.com\//.test(url)) { go('outside', { id: app.id, url: url }); return; }
    if (!AI.ready() && !app.job.sample && !plainOnly) {
      openSheet('<h2>' + h(t('fill_noai')) + '</h2><p class="grey" style="margin:8px 0 18px">' + h(t('fill_noai_sub')) + '</p>' + btn(t('ai_title'), function () { closeSheet(); go('ai', {}); }) + btn(t('fill_plain'), function () { closeSheet(); return visit(app, url, auto, true); }, 'second'));
      return;
    }
    await joined(app);
    var r = await Form.open({ app: app, job: app.job, url: url, auto: auto });
    if (r.outside) { go('outside', { id: app.id, url: r.outside }); return; }
    if (r.browser) { go('copy', { id: app.id }); return; }
    if (r.mail) { return sendMail(app, r.mail.to, r.mail.subject); }
    if (!r.count && !r.thanks) return; // Nothing was filled, so there is nothing to ask.
    var kept = r.saved || [], box = kept.length ? '<div class="soft small" style="margin-top:14px"><span class="strong">' + h(t(kept.length === 1 ? 'kept_1' : 'kept_n', kept.length)) + '</span>' + kept.slice(0, 12).map(function (x) { return '<span style="display:flex;justify-content:space-between;align-items:center"><span style="min-width:0">' + h(x.label.slice(0, 60)) + ': ' + h(x.value.slice(0, 50)) + '</span><button class="link" style="color:#A3201D;margin-left:12px"' + on(function (b) { Memory.forget(x.key); b.parentNode.parentNode.removeChild(b.parentNode); }) + '>' + h(t('delete')) + '</button></span>'; }).join('') + '</div>' : '';
    if (app.job.sample) { D().practiceDone = true; openSheet('<h2>' + h(t('q_practice')) + '</h2>' + box + '<div style="margin-top:18px">' + btn(t('done'), function () { closeSheet(); home('jobs'); }) + '</div>'); Store.save(); return; }
    openSheet('<h2>' + h(t('q_sent')) + '</h2>' + box + '<div style="margin-top:18px">' + btn(t('q_yes'), function () { sent(app); closeSheet(); home('applied'); }) + btn(t('q_no'), function () { closeSheet(); }, 'second') + '</div>');
  }
  async function sendMail(app, to, subject) {
    var d = D(), files = [app.useOwn && d.cv ? d.cv.file : app.cv, app.letterFile];
    if (wantsOne(app) && await joined(app)) { files = [app.both]; if (app.useOwn && !app.bothOwn) toast(t('one_notown')); }
    if (wantsWord(app)) { var one = files.length === 1, own = app.useOwn && d.cv; if (one && own) toast(t('one_notown')); files = one ? [await Docs.word(app, 'both')] : [own ? d.cv.file : await Docs.word(app, 'cv'), await Docs.word(app, 'letter')]; Store.save(); }
    var ok = await NB.call('email', { to: to, subject: subject || app.subject || t0('Application for ' + app.job.title), body: app.letter.replace(/\n\nApplication for [^\n]+\n/, '\n'), files: files });
    if (!ok) { toast(t('mail_none')); go('copy', { id: app.id }); return; }
    openSheet('<h2>' + h(t('q_sent_mail')) + '</h2><div style="margin-top:18px">' + btn(t('q_yes'), function () { sent(app); if (app.job.sample) { d.practiceDone = true; Store.save(); } closeSheet(); home('applied'); }) + btn(t('q_no'), closeSheet, 'second') + '</div>');
  }
  function t0(s) { return s; }
  function sent(app) { app.state = 'sent'; app.sent = Jobs.iso(new Date()); Store.save(); }
  async function drop(app) { D().apps = D().apps.filter(function (a) { return a !== app; }); await NB.call('fileDelete', { name: app.cv }); await NB.call('fileDelete', { name: app.letterFile }); for (var i = 0, l = (app.words || []).concat(app.both || []); i < l.length; i++) await NB.call('fileDelete', { name: l[i] }); Store.save(); draw(true); }

  // ---------- a job the person found somewhere else ----------
  async function incoming(text) {
    var url = (text.match(/https?:\/\/[^\s<>"']+/i) || [])[0], rest = text.replace(url || '', '').trim();
    if (url) url = url.replace(/[).,;!]+$/, '');
    if (url && rest.length < 400) {
      var known = D().jobs.list.concat(D().links).filter(function (j) { return j.url && j.url.replace(/\/$/, '') === url.replace(/[?#].*$/, '').replace(/\/$/, ''); })[0];
      // They went to their own browser for one job, passed the check there, and now share the form.
      var w = D().waiting, wa = w && Date.now() - w.at < 7200000 && find(w.id);
      if (wa && !known && !/(^|\.)jobicy\.com$/.test(host(url))) {
        openSheet('<h2>' + h(t('o_is', wa.job.title)) + '</h2><p class="grey" style="margin:8px 0 18px">' + h(host(url)) + '</p>' + btn(t('o_yes'), function () { D().waiting = null; closeSheet(); if (is('outside')) stack.pop(); wa.job.apply = { type: 'form', url: url, email: '' }; Store.save(); if (!is('ready')) go('ready', { id: wa.id }); else draw(); return visit(wa, url, true); }) + btn(t('o_no'), function () { D().waiting = null; closeSheet(); return incoming(text); }, 'second'));
        return;
      }
      if (known) { if (is('paste')) stack.pop(); return openJob(known); }
      var r = await Form.open({ grab: true, url: url });
      if (!r.grabbed) return;
      var j = fromPage(r.grabbed, url);
      if (is('paste')) stack.pop();
      if (!j.title) { go('named', { job: j }); return; }
      keepLink(j); go('job', { job: j }); return;
    }
    var mail = Jobs.emails(text), first = text.split('\n').map(function (l) { return l.replace(/[*_~]/g, '').trim(); }).filter(function (l) { return l && !/^https?:/.test(l); }), ti = (text.replace(/[*_~]/g, '').match(/(?:job title|position|role|vacancy|title)\s*[:\-\u2013]\s*(.{3,80})/i) || [])[1] || first[0] || '';
    var org = (text.replace(/[*_~]/g, '').match(/(?:company|organi[sz]ation|employer)\s*(?:name)?\s*[:\-\u2013]\s*(.{2,80})/i) || [])[1] || '';
    if (is('paste')) stack.pop();
    go('named', { job: { id: 'link:' + Date.now(), src: 'link', opened: true, title: ti.replace(/[,.;|]\s*(send|apply|email|forward|kindly|please|interested|call|whatsapp|submit)\b.*$/i, '').slice(0, 90).trim(), org: org.replace(/[,.;|]\s*(send|apply|email|forward|kindly|please|interested|location)\b.*$/i, '').trim(), where: Places.inText(text).slice(0, 3).join(', '), states: Places.inText(text), date: Jobs.iso(new Date()), closes: Jobs.closing(text), text: text.slice(0, 15000), url: url || '', apply: url ? { type: 'form', url: url, email: mail[0] || '' } : mail.length ? { type: 'email', email: mail[0], url: '' } : { type: 'page', url: '', email: '' } } });
  }
  function fromPage(p, url) {
    var po = p.post || {}, ti = po.title || (/^(careers?|jobs?|vacanc(y|ies)|home|loading.*|open (roles|positions))$/i.test(p.h1) ? '' : p.h1) || p.title.split(/\s[|\u2013\u00bb]\s|\s-\s(?=[^-]*$)/)[0] || '', m = ti.match(/^(.+?)\s+at\s+(.+)$/i), text = (p.advert || p.text).split('\n').map(function (l) { return l.trim(); }).filter(Boolean).join('\n').slice(0, 15000);
    var cut = text.search(/how to apply|method of application/i), mail = Jobs.emails(cut >= 0 ? text.slice(cut, cut + 2500) : text), loc = (text.match(/^locations?\s*[:\-]?\s*\n?(.{3,80})$/im) || [])[1] || '';
    // "Job opening | Virtual Nation": the last part is the employer when the advert names it too.
    var parts = p.title.split(/\s[|\u2013\u2014\u00bb-]\s/), by = parts.length > 1 ? parts.pop().replace(/^(careers?|jobs?) (at|in) /i, '').replace(/\s+(careers?|jobs?)$/i, '').trim() : ''; if (by.length < 3 || by.length > 60 || /\b(jobs?|careers?|vacanc|recruit|linkedin|indeed)\b/i.test(by) || text.indexOf(by) < 0 || by === ti) by = '';
    return { id: 'link:' + Date.now(), src: 'link', site: host(p.url), opened: true, title: (m ? m[1] : ti).replace(/^job application for\s+/i, '').slice(0, 120), org: po.org || (m ? m[2].slice(0, 90) : '') || by, where: Places.inText(loc).join(', '), states: Places.inText(loc), date: Jobs.iso(new Date()), closes: /^\d{4}-\d\d-\d\d$/.test(po.closes) ? po.closes : Jobs.closing(text), text: text, url: p.url,
      apply: p.count >= 3 || /forms\.gle|docs\.google\.com\/forms|forms\.office|forms\.cloud\.microsoft/.test(p.url) ? { type: 'form', url: p.url, email: '' } : mail.length ? { type: 'email', email: mail[0], url: '' } : { type: 'page', url: p.url, email: '' } };
  }
  function keepLink(j) { D().links = [j].concat(D().links).slice(0, 40); Store.save(); }
  // A shared advert waits while the person is still on an employer's page, so a half-filled form is never lost.
  NB.on('shared', function (e) {
    (function go() { if (Form.isOpen()) { setTimeout(go, 700); return; } if (!sheet.hidden) closeSheet(); incoming(e.text).catch(fail); })();
  });

  // ---------- backup and delete ----------
  async function backup() {
    var d = JSON.parse(JSON.stringify(D())); d.aiOk = false; d.ais = []; d.models = null; d.aiModels = {}; delete d.typing; delete d.update; delete d.count; delete d.alerts; d.jobs = { at: 0, list: [] };
    var files = {}, names = d.apps.reduce(function (a, x) { return a.concat([x.cv, x.letterFile]); }, d.cv ? [d.cv.file] : []);
    for (var i = 0; i < names.length; i++) { try { files[names[i]] = await NB.call('fileRead', { name: names[i] }); } catch (e) { /* a missing file is left out */ } }
    var s = JSON.stringify({ app: 'qareer', v: 1, data: d, files: files }), u = new TextEncoder().encode(s), b = ''; for (var k = 0; k < u.length; k += 8192) b += String.fromCharCode.apply(null, u.subarray(k, k + 8192));
    await NB.call('fileSave', { name: 'Qareer-backup.json', data: btoa(b) });
    try { if (await NB.call('fileExport', { name: 'Qareer-backup.json' })) toast(t('saved')); } finally { await NB.call('fileDelete', { name: 'Qareer-backup.json' }); }
  }
  async function restore() {
    var f = await NB.call('pickFile'); if (!f) return;
    var b; try { b = JSON.parse(new TextDecoder().decode(Cv.bytes(f.data))); } catch (e) { b = null; }
    if (!b || (b.app !== 'qareer' && b.app !== 'nemi-aiki') || // the second is the app's first name
       !b.data || !b.data.me) { toast(t('bad_backup')); return; }
    for (var n in b.files || {}) if (/^[^\/\\.][^\/\\]{0,118}$/.test(n)) await NB.call('fileSave', { name: n, data: b.files[n] });
    var ai = { aiOk: D().aiOk, ais: AI.linked(), models: D().models, aiModels: D().aiModels }; Store.d = Object.assign(Store.d, b.data, ai); await Store.flush(); toast(t('restored')); draw(); refresh(false);
  }
  function wipe() {
    openSheet('<h2>' + h(t('wipe_q')) + '</h2><p class="grey" style="margin:8px 0 18px">' + h(t('wipe_sub')) + '</p>' + btn(t('wipe'), async function () { var l = D().lang, no = !counting(); await Store.reset(); await NB.call('wipe'); D().lang = l; if (no) setCount(false); closeSheet(); toast(t('wiped')); home('jobs'); refresh(false); }) + btn(t('cancel'), closeSheet, 'second'));
  }

  // ---------- new versions ----------
  // The app is not in a store that updates it, so it looks once a day whether a newer version is out. The person decides.
  function newer(a, b) { a = String(a).split('.'); b = String(b).split('.'); for (var i = 0; i < 3; i++) { var d = (+a[i] || 0) - (+b[i] || 0); if (d) return d > 0; } return false; }
  function update() { var u = D().update; return version && !play && u && newer(u.v, version) ? u.v : ''; }
  async function look(now) {
    if (play) return true; var u = D().update || {}; if (!now && Date.now() - (u.at || 0) < 86400000) return true;
    try {
      var r = await NB.call('newest'), v = r.status === 200 && (String(JSON.parse(r.body).tag_name).match(/^v?(\d+\.\d+\.\d+)$/) || [])[1]; if (!v) return false;
      D().update = { at: Date.now(), v: v }; Store.save(); if (update() && is('jobs')) draw(true); return true;
    } catch (e) { return false; } // no internet: next time
  }
  function getNew() { return NB.call('openUrl', { url: REPO + '/releases/latest/download/' + (light ? 'Qareer-light.apk' : arm64 ? 'Qareer-arm64.apk' : 'Qareer.apk') }); }

  // ---------- how many phones use Qareer ----------
  // Once a day at most, and only after the notice on the jobs screen was shown. The phone works out by itself whether it is
  // the first time ever, this week and this month, so no ID is needed. Net.opened() is all that is sent; see docs/privacy.md.
  function counting() { return !(D().count && D().count.off); }
  function setCount(yes) { var c = D().count = D().count || {}; c.off = !yes; c.told = c.ok = true; delete c.wait; Store.save(); if (yes) countMe(); }
  function tellCount() {
    var c = D().count = D().count || {}; if (c.ok) return '';
    if (!c.told) { c.told = dates().day; seenNow = true; Store.save(); }
    return '<div class="card"><div class="strong">' + h(t('cnt_t')) + '</div><div class="o">' + h(t('cnt_s')) + '</div><div class="two" style="margin-top:12px">' + btn(t('cnt_ok'), function () { setCount(true); draw(true); }, 'second') + btn(t('cnt_no'), function () { setCount(false); draw(true); toast(t('cnt_off')); }, 'second') + '</div></div>';
  }
  function dates() { // Lagos dates, with weeks from Monday
    var n = new Date(Date.now() + 3600000), day = n.toISOString().slice(0, 10);
    return { day: day, week: new Date(n - (n.getUTCDay() + 6) % 7 * 86400000).toISOString().slice(0, 10), month: day.slice(0, 7) };
  }
  // Made new for every message, so that one sent twice on a bad connection is counted once.
  function once() { var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; return Array.from(b, function (x) { return (x + 256).toString(16).slice(1); }).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-'); }
  var seenNow = false, sending = false; // seenNow: the notice first appeared just now, so nothing is sent before the next opening or OK
  async function countMe() {
    var c = D().count, d = dates(); if (!c || !c.told || c.off || sending || (seenNow && !c.ok && c.told === d.day) || c.day === d.day) return;
    if (!c.wait || c.wait.day !== d.day) c.wait = { day: d.day, id: once() };
    sending = true; Store.save();
    try {
      var r = await NB.call('opened', { id: c.wait.id, first: !c.day, week: c.week !== d.week, month: c.month !== d.month });
      if (r.status === 204) { c.day = d.day; c.week = d.week; c.month = d.month; delete c.wait; Store.save(); }
    } catch (e) { /* no internet: next time */ }
    sending = false;
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && version) countMe(); });

  // ---------- from a notification ----------
  function follow(where) {
    if (Form.isOpen()) return; // never away from a half-filled form
    if (!sheet.hidden) closeSheet();
    var p = where.split(':'), id = p.slice(1).join(':'), j = p[0] === 'job' && (Jobs.find(id) || After.kept(id));
    if (j) { home('jobs'); openJob(j); } else if (p[0] === 'app' && find(id)) home('applied');
    else { filter = p[0] === 'saved' ? 'kept' : 'all'; home(p[0] === 'applied' ? 'applied' : 'jobs'); }
  }
  NB.on('go', function (e) { X.takeFound().then(function () { follow(e.to); }).catch(fail); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && version) { D().openAt = Date.now(); if (!loading) X.takeFound().then(function () { if (is('jobs') && window.pageYOffset < 200) list(); }); } });

  // ---------- start ----------
  (async function () {
    window.LIBS = ['vendor/fflate.js', 'vendor/pdf.min.js', 'vendor/jspdf.umd.min.js'].reduce(function (p, src) { return p.then(function () { return new Promise(function (r) { var e = document.createElement('script'); e.src = src; e.onload = e.onerror = r; document.body.appendChild(e); }); }); }, new Promise(function (r) { setTimeout(r, 50); }));
    await Store.load();
    home('jobs');
    await X.takeFound(); D().openAt = Date.now(); Store.save(); list();
    var r = await NB.call('ready'); ownBrowser = !!r.browser; version = r.version || ''; arm64 = !!r.arm64; light = !!r.light; play = !!r.play; // from Google Play: the store does the updates
    AI.check(r.keys);
    var c = (navigator.userAgent.match(/Chrome\/(\d+)/) || [])[1]; if (c && +c < 80) toast(t('old_web'));
    if (r.shared) incoming(r.shared).catch(fail); else if (r.go) follow(r.go);
    else if (D().typing && !D().typing.left && Date.now() - D().typing.at < 86400000) { var ty = D().typing; if (is('jobs') && stack.length === 1) { if (ty.step >= 0) go('quiz', { step: ty.step }); else { home('me'); go('edit', { key: ty.key }); } toast(t('typed_kept')); } } else if (D().typing && !D().typing.left) untype();
    refresh(false).catch(fail); look(); countMe();
    if ((D().alerts || {}).on) NB.call('alerts', { on: true, quiet: true, name: t('al_t') }).then(function (x) { if (!x.on) { D().alerts.on = false; Store.save(); } }, function () {});
  })().catch(fail);
})();
