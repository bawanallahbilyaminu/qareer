// Changes the person asked for in their own words ("I also worked at ... as ..."). The AI says what to change (AI.change);
// here it is shown in plain words, and put into My details and the CV only when the person agrees.
(function () {
  function ym(s) { var m = String(s || '').match(/^(\d{4})(?:-(\d{2}))?/); return m ? +m[1] * 12 + (m[2] ? +m[2] - 1 : 0) : 0; }
  function key(w) { return w.now ? 1e6 : ym(w.to) || ym(w.from); }
  // Where a job goes among the others: the list keeps its order, newest first unless the person wrote it oldest first.
  function place(list, w) {
    var k = key(w), dated = list.filter(key), up = dated.length > 1 && dated.every(function (x, i) { return !i || key(dated[i - 1]) <= key(x); }) && key(dated[0]) < key(dated[dated.length - 1]);
    if (!k) return list.length;
    for (var i = 0; i < list.length; i++) { var o = key(list[i]); if (o && (up ? o > k : o < k)) return i; }
    return list.length;
  }
  function span(w) { var a = String(w.from || '').slice(0, 4), b = w.now ? t('ch_now') : String(w.to || '').slice(0, 4); return a && b ? a + ' \u2013 ' + b : a || b; }
  function has(l, x) { return (l || []).some(function (y) { return Match.norm(y) === Match.norm(x); }); }
  function cap(s) { return s.replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }).replace(/\b(It|Ict|Hr|Ngo|Ceo|Cctv|Gis|Hse|M&e)\b/g, function (x) { return x.toUpperCase(); }).replace(/\b(Of|And|The|For|In|At|To)\b/g, function (x, o, off) { return off ? x.toLowerCase() : x; }); }

  window.Change = {
    place: place,
    empty: function (c) { return !c || !(c.add_work.length || c.change_work.length || c.add_edu.length || c.add_skills.length || c.remove_skills.length || c.add_certs.length || c.add_langs.length || c.summary || c.headline || c.bullets.length); },
    // Only what belongs in My details, for when no CV is on screen.
    facts: function (c) { return Object.assign({}, c, { summary: '', headline: '', bullets: c.bullets.filter(function (b) { return b.i < 0; }) }); },
    // What will change, in words the person can check: [{ head, lines }].
    lines: function (c, me) {
      var out = [], work = me.work || [];
      function bul(i) { var b = c.bullets.filter(function (x) { return x.i === i; })[0]; return b ? b.bullets : null; }
      c.add_work.forEach(function (w, n) { out.push({ head: t('ch_addwork'), lines: [[w.title, w.org].filter(Boolean).join(', '), [w.place, span(w)].filter(Boolean).join(', ')].filter(Boolean).concat((bul(-n - 1) || Docs.lines(w.tasks)).map(function (x) { return '\u2022 ' + x; })) }); });
      c.change_work.forEach(function (x) {
        var o = work[x.i], who = [o.title, o.org].filter(Boolean).join(', ');
        if (x.remove) { out.push({ head: t('ch_delwork'), lines: [who] }); return; }
        var n = Object.assign({}, o, x.from ? { from: x.from } : {}, x.to ? { to: x.to, now: false } : {});
        out.push({ head: t('ch_editwork'), lines: [who + ':'].concat([x.title && t('w_title') + ': ' + x.title, x.org && t('w_org') + ': ' + x.org, x.place && t('city') + ': ' + x.place, (x.from || x.to) && span(n)].filter(Boolean), x.tasks ? Docs.lines(x.tasks).map(function (y) { return '\u2022 ' + y; }) : []) });
      });
      c.add_edu.forEach(function (e) { out.push({ head: t('ch_addedu'), lines: [[e.qual, e.course].filter(Boolean).join(' '), [e.school, e.grade, span(e)].filter(Boolean).join(', ')].filter(Boolean) }); });
      if (c.add_skills.length) out.push({ head: t('ch_addskill'), lines: [c.add_skills.join(', ')] });
      if (c.remove_skills.length) out.push({ head: t('ch_delskill'), lines: [c.remove_skills.join(', ')] });
      if (c.add_certs.length) out.push({ head: t('ch_addcert'), lines: c.add_certs });
      if (c.add_langs.length) out.push({ head: t('ch_addlang'), lines: [c.add_langs.join(', ')] });
      if (c.headline) out.push({ head: t('ch_headline'), lines: [c.headline] });
      if (c.summary) out.push({ head: t('ch_profile'), lines: [c.summary] });
      c.bullets.forEach(function (b) { if (b.i >= 0 && work[b.i]) out.push({ head: t('ch_bullets', work[b.i].title || work[b.i].org), lines: b.bullets.map(function (x) { return '\u2022 ' + x; }) }); });
      return out;
    },
    html: function (c, me, h) { return Change.lines(c, me).map(function (x) { return '<div class="soft"><div class="strong">' + h(x.head) + '</div>' + x.lines.map(function (l) { return '<div' + (l.charAt(0) === '\u2022' ? ' style="padding-left:14px;text-indent:-14px"' : '') + ' lang="en">' + h(l) + '</div>'; }).join('') + '</div>'; }).join(''); },
    // Puts the changes in. d: everything the app keeps. app: the application whose CV is on screen, or null.
    // Every CV made before keeps its own wording for each job, also when a job moves in the list.
    apply: function (c, d, app) {
      var me = d.me, was = (me.work = me.work || []).slice(), apps = (d.apps || []).filter(function (a) { return a.w && a.w.work; }), held = apps.map(function (a) { return Object.keys(a.w.work).map(function (k) { return [was[k], a.w.work[k]]; }).filter(function (x) { return x[0]; }); });
      c.change_work.forEach(function (x) { var o = was[x.i]; if (!o || x.remove) return; if (x.title) o.title = x.title; if (x.org) o.org = x.org; if (x.place) o.place = x.place; if (x.from) o.from = x.from; if (x.to) { o.to = x.to; o.now = false; } if (x.tasks) o.tasks = x.tasks; });
      c.change_work.forEach(function (x) { var n = x.remove ? me.work.indexOf(was[x.i]) : -1; if (n >= 0) me.work.splice(n, 1); });
      var added = c.add_work.map(function (w) { var x = { title: w.title, org: w.org, place: w.place, from: w.from, to: w.now ? '' : w.to, tasks: w.tasks }; if (w.now) x.now = true; me.work.splice(place(me.work, x), 0, x); return x; });
      apps.forEach(function (a, n) { var m = {}; held[n].forEach(function (x) { var i = me.work.indexOf(x[0]); if (i >= 0) m[i] = x[1]; }); a.w.work = m; });
      c.add_edu.forEach(function (e) { (me.edu = me.edu || []).push(e); });
      me.skills = (me.skills || []).filter(function (s) { return !has(c.remove_skills, s); }).concat(c.add_skills.filter(function (s) { return !has(me.skills, s); }));
      me.certs = (me.certs || []).concat(c.add_certs.filter(function (s) { return !has(me.certs, s); }));
      me.languages = (me.languages || []).concat(c.add_langs.filter(function (s) { return !has(me.languages, s); }));
      if (!app) return added;
      var w = app.w = app.w || {}; w.work = w.work || {};
      c.bullets.forEach(function (b) { var o = b.i < 0 ? added[-b.i - 1] : was[b.i], i = me.work.indexOf(o); if (i >= 0) w.work[i] = b.bullets; });
      c.change_work.forEach(function (x) { var i = me.work.indexOf(was[x.i]); if (x.tasks && i >= 0 && !c.bullets.some(function (b) { return b.i === x.i; })) delete w.work[i]; }); // new duties replace the old wording
      if (c.summary) w.summary = c.summary; if (c.headline) w.headline = c.headline;
      if (w.skills && w.skills.length) w.skills = w.skills.filter(function (s) { return !has(c.remove_skills, s); }).concat(c.add_skills.filter(function (s) { return !has(w.skills, s); }));
      return added;
    },
    // Without an AI: "I worked at X as Y from 2020 to 2022" is still understood.
    guess: function (text) {
      var s = ' ' + String(text || '').replace(/\s+/g, ' ').trim().replace(/[.!]+$/, '') + ' ', y = s.match(/\b(?:from|since|between|daga)\s+((?:19|20)\d\d)(?:\s*(?:to|till|until|and|zuwa|-|\u2013)\s*((?:19|20)\d\d|now|present|date|yanzu))?/i) || s.match(/\b((?:19|20)\d\d)\s*(?:to|-|\u2013|zuwa)\s*((?:19|20)\d\d|now|present|date|yanzu)\b/i) || s.match(/\bin\s+((?:19|20)\d\d)\b()/i);
      var core = (y ? s.replace(y[0], ' ') : s).replace(/\s+/g, ' ');
      var m = core.match(/\b(?:worked|work|working|served|was|am|i'm)\s+(?:at|in|with|for)\s+(?:the\s+)?(.{2,60}?)\s+as\s+(?:an?\s+|the\s+)?(.{2,60}?)\s*(?:,| and | where | but |$)/i), title, org;
      if (m) { org = m[1]; title = m[2]; }
      else if ((m = core.match(/\b(?:worked|work|working|served|was|am|i'm)\s+(?:as\s+)?(?:an?\s+|the\s+)?(.{2,60}?)\s+(?:at|with|for|in)\s+(?:the\s+)?(.{2,60}?)\s*(?:,| and | where | but |$)/i))) { title = m[1]; org = m[2]; }
      else if ((m = core.match(/\bna yi aiki a\s+(.{2,60}?)\s+a matsayin\s+(.{2,60}?)\s*(?:,| kuma |$)/i))) { org = m[1]; title = m[2]; }
      if (!title || !org || /\b(years?|months?|experience)\b/i.test(title)) return null;
      var now = y && /now|present|date|yanzu/i.test(y[2] || ''), w = { title: cap(title.trim()), org: cap(org.trim()), place: '', from: y ? y[1] : '', to: y && !now && y[2] ? y[2] : '', tasks: '' };
      if (now) w.now = true;
      return { add_work: [w], change_work: [], add_edu: [], add_skills: [], remove_skills: [], add_certs: [], add_langs: [], summary: '', headline: '', bullets: [], cannot: '' };
    }
  };
})();
