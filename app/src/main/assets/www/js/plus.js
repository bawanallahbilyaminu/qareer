// More screens: follow-up, interview practice, the check against an advert, and alerts. app.js hands over its small helpers (u).
window.Plus = function (u) {
  var h = u.h, on = u.on, btn = u.btn, head = u.head, D = function () { return Store.d; };
  function el(id) { return document.getElementById(id); }
  function area(id, label, v, rows) { return '<label class="fld">' + h(label) + '<textarea class="in" id="' + id + '" rows="' + (rows || 6) + '">' + h(v) + '</textarea></label>'; }
  // Runs something that asks the AI, with the button showing that it works.
  async function wait(b, word, fn) { var was = b.textContent; b.disabled = true; b.textContent = t(word); try { return await fn(); } finally { b.disabled = false; b.textContent = was; } }
  function when(a) { return u.nice(a.when.slice(0, 10)) + (a.when.length > 10 ? ', ' + a.when.slice(11, 16) : ''); }

  // ---------- applied: what the employer said ----------
  function setStatus(app, s) { app.status = s; if (s !== 'talk') delete app.when; Store.save(); }
  function news(app) {
    function pick(k, fn) { return '<button class="pick"' + on(fn) + '>' + h(t(k)) + '</button>'; }
    u.openSheet('<h2>' + h(t('nw_q')) + '</h2><p class="grey" style="margin-top:4px">' + h([app.job.title, app.job.org].filter(Boolean).join(', ')) + '</p>'
      + pick('nw_talk', function () { askWhen(app); }) + pick('nw_offer', function () { setStatus(app, 'offer'); u.closeSheet(); u.draw(true); u.toast(t('nw_yay')); })
      + pick('nw_no', function () { setStatus(app, 'no'); u.closeSheet(); u.draw(true); u.toast(t('nw_sorry')); }) + pick('nw_none', function () { setStatus(app, ''); u.closeSheet(); u.draw(true); }));
  }
  function askWhen(app) {
    var w = app.when || '';
    u.openSheet('<h2>' + h(t('wh_t')) + '</h2><p class="grey" style="margin-top:4px">' + h(t('wh_s')) + '</p><div class="two"><label class="fld">' + h(t('wh_day')) + '<input class="in" type="date" id="wd" min="' + (w && w < Jobs.iso(new Date()) ? '' : Jobs.iso(new Date())) + '" value="' + h(w.slice(0, 10)) + '"></label><label class="fld">' + h(t('wh_time')) + '<input class="in" type="time" id="wt" value="' + h(w.slice(11, 16)) + '"></label></div><div style="margin-top:18px">'
      + btn(t('save'), function () { var d = el('wd').value, c = el('wt').value; app.status = 'talk'; delete app.chased; if (d) app.when = d + (c ? 'T' + c : ''); else delete app.when; Store.save(); u.closeSheet(); u.draw(true); offer('al_talk'); }) + btn(t('wh_later'), function () { setStatus(app, 'talk'); u.closeSheet(); u.draw(true); }, 'plain') + '</div>');
  }
  var ORDER = ['talk', 'late', 'ready', 'wait', 'offer', 'no'];
  // How long a job that is not sent yet stays open, in the words a person would use.
  function left(j) { return After.days(j.closes); }
  function ends(j) { var n = left(j); return n < 0 ? t('ap_closed', u.nice(j.closes)) : n === 0 ? t('ap_today') : n === 1 ? t('ap_tomorrow') : n <= 7 ? t('days_left', n) : t('closes', u.nice(j.closes)); }
  // Among those not sent yet: what closes first comes first, and what has closed goes last.
  function rank(a) { var s = After.stage(a), n = s === 'ready' && a.job.closes ? left(a.job) : null; return ORDER.indexOf(s) * 1000 + (s !== 'ready' ? 0 : n === null ? 500 : n < 0 ? 900 : Math.min(n, 400)); }
  function appCard(app) {
    var j = app.job, s = After.stage(app), past = After.past(app), line = s === 'ready' ? t('ap_ready') : s === 'talk' ? (app.when ? t(past ? 'st_had' : 'st_talk', when(app)) : t('st_talk0')) : s === 'offer' ? t('st_offer') : s === 'no' ? t('st_no') : t('ap_sent', u.nice(app.sent));
    function link(k, fn) { return '<button class="link"' + on(fn) + '>' + h(t(k)) + '</button>'; }
    var o = '<div class="card"><div class="t">' + h(j.title) + '</div><div class="o">' + h([j.org, j.where].filter(Boolean).join(', ')) + '</div><div class="f"><b' + (s === 'offer' ? ' class="good"' : '') + '>' + h(line) + '</b><span' + (s === 'ready' && j.closes && left(j) >= 0 && left(j) <= 3 ? ' class="soon"' : '') + '>' + h(s === 'ready' && j.closes ? ends(j) : j.sample ? t('practice') : '') + '</span></div>';
    if (s === 'late') o += '<p class="small" style="margin-top:8px">' + h(t('late', -After.days(app.sent))) + '</p>' + btn(t('fo_btn'), function () { u.go('follow', { id: app.id }); }, 'second');
    if (s === 'talk') o += btn(t('pr_btn'), function () { u.go('practise', { id: app.id }); }, past ? 'plain' : 'second') + (past && !app.chased ? btn(t('fo_thanks'), function () { u.go('follow', { id: app.id }); }, 'second') : '');
    return o + '<div class="acts">' + link('ap_open', function () { u.go('ready', { id: app.id }); }) + (s === 'ready' ? link('ap_mark', function () { u.sent(app); u.draw(true); }) : j.sample ? '' : link('nw_btn', function () { news(app); }))
      + link('remove', function () { u.openSheet('<h2>' + h(t('rm_q', j.title)) + '</h2><p class="grey" style="margin:8px 0 18px">' + h(t('rm_s')) + '</p>' + btn(t('remove'), function () { u.closeSheet(); return u.drop(app); }) + btn(t('cancel'), u.closeSheet, 'second')); }) + '</div></div>';
  }

  // ---------- alerts ----------
  function alertsOn() { return !!(D().alerts && D().alerts.on); }
  async function setAlerts(yes) {
    var r = await NB.call('alerts', { on: !!yes, name: t('al_t') });
    D().alerts = { on: !!yes && !!r.on, asked: true }; await Store.flush();
    u.draw(true);
    if (yes && !r.on) u.openSheet('<h2>' + h(t('al_no_t')) + '</h2><p class="grey" style="margin:8px 0 18px">' + h(t('al_no_s')) + '</p>' + btn(t('al_set'), function () { u.closeSheet(); return NB.call('alertSettings'); }) + btn(t('cancel'), u.closeSheet, 'second'));
    else u.toast(t(yes ? 'al_done' : 'al_off'));
  }
  // Asked at a moment when a reminder is useful, and only until the person has answered once.
  function offer(why) {
    if (D().alerts && D().alerts.asked) return false;
    u.openSheet('<h2>' + h(t(why)) + '</h2><p class="grey" style="margin:8px 0 18px">' + h(t('al_s')) + '</p>' + btn(t('al_yes'), function () { u.closeSheet(); return setAlerts(true); }) + btn(t('al_no'), function () { D().alerts = { on: false, asked: true }; Store.save(); u.closeSheet(); }, 'second'));
    return true;
  }
  function alertCard() {
    var d = D(); if (d.alerts && d.alerts.asked || !u.hasMe() || !(d.me.wants || []).length && !(d.me.work || []).length && !(d.me.edu || []).length || !(d.count && d.count.ok) || !d.jobs.list.length) return ''; // one question at a time
    return '<div class="card"><div class="strong">' + h(t('al_card')) + '</div><div class="o">' + h(t('al_s')) + '</div><div class="two" style="margin-top:12px">' + btn(t('al_yes'), function () { return setAlerts(true); }, 'second') + btn(t('al_no'), function () { d.alerts = { on: false, asked: true }; Store.save(); u.draw(true); }, 'second') + '</div></div>';
  }
  function alertRow() {
    return '<button class="row2' + (alertsOn() ? ' on' : '') + '" role="switch" aria-checked="' + alertsOn() + '"' + on(function () { return setAlerts(!alertsOn()); }) + '><div><div class="strong">' + h(t('al_t')) + '</div><div class="v" style="white-space:normal">' + h(t('al_v')) + '</div></div><span class="sw"><i></i></span></button>';
  }
  // Jobs that the daily look found while the app was closed.
  async function takeFound() {
    var f; try { f = await NB.call('found'); } catch (e) { return; }
    if (f && f.jobs && f.jobs.list && f.jobs.at > (D().jobs.at || 0) && f.jobs.list.length) { D().jobs = f.jobs; Store.save(); }
  }

  // ---------- keep a job for later ----------
  function keepBtn(j) {
    if (j.sample || u.appFor(j)) return '';
    var k = After.kept(j.id);
    return '<div><button class="link" aria-pressed="' + !!k + '"' + on(function () { if (k) After.unkeep(j.id); else After.keep(j); u.draw(true); if (k) u.toast(t('kp_gone')); else if (!(j.closes && offer('al_ends'))) u.toast(t('kp_done')); }) + '>' + h(t(k ? 'kp_un' : 'kp')) + '</button></div>';
  }

  // ---------- screens ----------
  function noAi(k, job) { return '<div class="soft"><div>' + h(t(k)) + '</div>' + btn(t('ai_title'), function () { u.go('ai', {}); }, 'second') + '</div>'; }
  var S = {
    applied: function () {
      var l = D().apps.slice().sort(function (a, b) { return rank(a) - rank(b); }), was = '', groups = {};
      l.forEach(function (a) { groups[After.stage(a)] = 1; });
      return '<div class="screen"><div class="top"><h1>' + h(t('ap_title')) + '</h1></div><div class="body">' + (l.length ? l.map(function (a) { var s = After.stage(a), o = s !== was && Object.keys(groups).length > 1 ? '<h2 class="part">' + h(t('gr_' + s)) + '</h2>' : ''; was = s; return o + appCard(a); }).join('') : '<p class="grey" style="padding:16px 4px">' + h(t('ap_none')) + '</p>') + '</div>' + u.nav('applied') + '</div>';
    },
    follow: function (a) {
      var app = u.find(a.id), m = After.message(app, D().me), to = app.job.apply && app.job.apply.email, thanks = After.past(app);
      function done() { app.chased = Jobs.iso(new Date()); Store.save(); }
      function ask() { u.openSheet('<h2>' + h(t('fo_q')) + '</h2><div style="margin-top:18px">' + btn(t('q_yes'), function () { done(); u.closeSheet(); u.home('applied'); }) + btn(t('q_no'), u.closeSheet, 'second') + '</div>'); }
      return '<div class="screen white">' + head(t(thanks ? 'fo_thanks' : 'fo_btn')) + '<div class="body"><h1>' + h(t('fo_t')) + '</h1><p class="grey" style="margin-top:8px">' + h(t(to ? 'fo_mail' : 'fo_copy')) + '</p>' + area('fm', t('fo_lab'), a.text === undefined ? m.body : a.text, 13) + '</div><div class="foot">'
        + (to ? btn(t('fo_open'), async function () { a.text = el('fm').value; if (!await NB.call('email', { to: to, subject: m.subject, body: a.text.trim(), files: [] })) { u.toast(t('mail_none')); return; } ask(); }) : '')
        + btn(t('fo_cp'), async function () { a.text = el('fm').value; await NB.call('copy', { text: a.text.trim() }); u.toast(t('copied')); if (!to) ask(); }, to ? 'plain' : '') + '</div></div>';
    },

    practise: function (a) {
      var app = u.find(a.id), me = D().me, p = app.talk, o = '<div class="screen white">' + head(app.job.title) + '<div class="body"><h1>' + h(t('pr_t')) + '</h1><p class="grey" style="margin-top:8px">' + h(t('pr_s')) + '</p>';
      async function make(b) {
        await wait(b, 'pr_wait', async function () { try { app.talk = { ai: true, l: await AI.questions(app.job, me) }; } catch (e) { u.fail(e); return; } Store.save(); });
        if (u.is('practise')) u.draw(true);
      }
      if (!p) { p = app.talk = { ai: false, l: After.questions(app.job, me) }; Store.save(); }
      o += p.l.map(function (x, i) { return '<button class="row2"' + on(function () { u.go('question', { id: app.id, i: i }); }) + '><div><div class="strong">' + h(x.q) + '</div></div><span class="' + (x.a ? 'good' : 'link') + '">' + h(t(x.a ? 'pr_done' : 'pr_go')) + '</span></button>'; }).join('');
      if (!p.ai) o += AI.ready() ? '<div class="soft"><div>' + h(t('pr_ai')) + '</div>' + btn(t('pr_make'), make, 'second') + '</div>' : noAi('pr_noai');
      o += '<div class="soft"><div class="strong">' + h(t('pr_day')) + '</div>' + ['pr_d1', 'pr_d2', 'pr_d3', 'pr_d4'].map(function (k) { return '<div class="grey" style="margin-top:6px">' + h(t(k)) + '</div>'; }).join('') + '</div>';
      return o + '</div></div>';
    },
    question: function (a, s) {
      var app = u.find(a.id), l = app.talk.l, x = l[a.i], last = a.i === l.length - 1;
      function store() { var v = el('pa'); if (v && v.value.trim() !== (x.a || '')) { x.a = v.value.trim(); Store.save(); } }
      s.after = function () { el('pa').addEventListener('input', store); };
      var tip = x.tip || (x.k ? t(x.k, x.v) : ''), f = x.fb;
      var o = '<div class="screen white">' + head(t('pr_n', a.i + 1, l.length)) + '<div class="body"><h1 lang="en" style="font-size:24px">' + h(x.q) + '</h1>' + (tip ? '<div class="soft"><div class="strong">' + h(t('pr_tip')) + '</div>' + h(tip) + '</div>' : '')
        + '<label class="fld">' + h(t('pr_ans')) + '<small>' + h(t('pr_say')) + '</small><textarea class="in" id="pa" rows="6">' + h(x.a || '') + '</textarea></label>';
      if (AI.ready()) o += btn(t(f ? 'pr_again' : 'pr_check'), async function (b) {
        store(); if (!x.a || x.a.split(/\s+/).length < 3) { u.toast(t('pr_short')); el('pa').focus(); return; }
        await wait(b, 'pr_look', async function () { try { x.fb = await AI.mark(x.q, x.a, app.job, D().me); Store.save(); } catch (e) { u.fail(e); } });
        if (u.is('question')) { u.draw(true); var r = el('fb'); if (r && x.fb) r.scrollIntoView({ block: 'start' }); }
      }, 'second');
      if (f) o += '<div id="fb" class="soft" role="status">' + (f.good ? '<div class="strong good">' + h(t('pr_good')) + '</div><div>' + h(f.good) + '</div>' : '') + (f.fix ? '<div class="strong" style="margin-top:10px">' + h(t('pr_fix')) + '</div><div>' + h(f.fix) + '</div>' : '') + (f.better ? '<div class="strong" style="margin-top:10px">' + h(t('pr_better')) + '</div><div lang="en">' + h(f.better) + '</div><div class="small grey" style="margin-top:6px">' + h(t('pr_own')) + '</div>' : '') + '</div>';
      return o + '</div><div class="foot">' + btn(t(last ? 'done' : 'pr_next'), function () { store(); if (last) u.back(); else u.swap('question', { id: a.id, i: a.i + 1 }); }) + '</div></div>';
    },

    // The advert next to the person's details. What is missing can be added when it is true.
    check: function (a, s) {
      var j = a.job, d = D(), k = (d.checks = d.checks || {})[j.id], app = u.appFor(j);
      if (!k && !a.busy && !a.err) { a.busy = true; s.after = function () { run(); }; }
      async function run() {
        a.err = null; a.busy = true;
        try { var l = await AI.needs(j, d.me); d.checks[j.id] = { at: Date.now(), l: l }; Object.keys(d.checks).sort(function (x, y) { return d.checks[y].at - d.checks[x].at; }).slice(12).forEach(function (x) { delete d.checks[x]; }); Store.save(); } catch (e) { a.err = e; }
        a.busy = false; if (u.is('check')) u.draw(true);
      }
      if (a.busy) return u.busy(t('ck_wait'), t('ck_wait_s'));
      var o = '<div class="screen white">' + head(j.title) + '<div class="body"><h1>' + h(t('ck_t')) + '</h1>';
      if (a.err) return o + '<div class="warn">' + h(u.errText(a.err)) + '</div>' + btn(t('try_again'), function () { a.err = null; u.draw(); }, 'second') + '</div></div>';
      function part(have, title) {
        var l = k.l.filter(function (x) { return x.have === have; }); if (!l.length) return '';
        return '<h2 style="margin:22px 0 4px">' + h(t(title)) + '</h2>' + l.map(function (x) {
          return '<div class="saved"><div class="strong">' + h(x.need) + (have !== 'yes' && !x.must ? ' <span class="grey small">' + h(t('ck_nice')) + '</span>' : '') + '</div>' + (x.proof ? '<div class="grey">' + h(x.proof) + '</div>' : '') + (have === 'yes' ? '' : '<button class="link"' + on(function () { add(x); }) + '>' + h(t(have === 'part' ? 'ck_more' : 'ck_have')) + '</button>') + '</div>';
        }).join('');
      }
      function add(x) {
        function done(v, placed) {
          if (!placed) Memory.tell(x.need, v, true);
          if (x.skill && !/^(no|babu|not)\b/i.test(v) && !(d.me.skills || []).some(function (y) { return y.toLowerCase() === x.skill.toLowerCase(); })) d.me.skills = (d.me.skills || []).concat(x.skill);
          x.have = 'yes'; x.proof = v.slice(0, 160); a.added = true; Store.save(); u.closeSheet(); u.draw(true); u.toast(t(placed ? 'ck_placed' : 'ck_saved'));
        }
        u.openSheet('<h2>' + h(x.need) + '</h2><p class="grey" style="margin-top:4px">' + h(t('ck_say')) + '</p><textarea class="in" id="ck" rows="4" aria-label="' + h(t('ck_say')) + '" style="margin:14px 0"></textarea>' + btn(t('save'), async function (b) {
          var v = el('ck').value.trim(), c = null; if (v.length < 3) { el('ck').focus(); return; }
          // A job, a course or a certificate they forgot belongs in their details, where every CV finds it, and not only in a note.
          await wait(b, 'ch_busy', async function () { try { c = await AI.change(x.need + ': ' + v, d.me, null, null); } catch (e) { console.warn('place: ' + (e.code || e.message)); c = Change.guess(v); } });
          if (!u.is('check')) return;
          if (c) { c = Change.facts(c); c.change_work = c.change_work.filter(function (y) { return !y.remove; }); c.remove_skills = []; c.cannot = ''; }
          if (c && (c.add_work.length || c.change_work.length || c.add_edu.length || c.add_certs.length || c.add_langs.length)) u.confirmChange(c, { title: t('ck_place_t'), sub: t('ck_place_sub'), yes: t('ck_place_yes'), no: t('ck_place_no'), done: function () { done(v, true); }, onNo: function () { done(v, false); } });
          else done(v, false);
        }) + btn(t('cancel'), u.closeSheet, 'second'));
      }
      var no = k.l.filter(function (x) { return x.have === 'no' && x.must; }).length;
      o += '<p class="grey" style="margin-top:8px">' + h(t(no > 2 ? 'ck_s2' : no ? 'ck_s1' : 'ck_s0')) + '</p>' + part('no', 'ck_no') + part('part', 'ck_part') + part('yes', 'ck_yes') + '<p class="small grey" style="margin-top:18px">' + h(t('ck_note')) + '</p>'
        + btn(t('ck_again'), function () { delete d.checks[j.id]; u.draw(); }, 'plain') + '</div><div class="foot">' + (app && !a.added ? btn(t('continue_app'), function () { u.go('ready', { id: app.id }); }) : btn(t(app ? 'ck_remake' : 'prepare'), function () { return u.prepare(j); })) + '</div>';
      return o + '</div>';
    }
  };
  function checkBtn(j) { return AI.ready() && u.hasMe() && !j.sample && (j.text || '').length > 200 && !(j.subs && j.subs.length) ? btn(t('ck_btn'), function () { u.go('check', { job: j }); }, 'second') : ''; }
  return { screens: S, keepBtn: keepBtn, checkBtn: checkBtn, alertCard: alertCard, alertRow: alertRow, takeFound: takeFound };
};
