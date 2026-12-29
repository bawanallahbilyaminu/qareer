// What happens around an application: jobs kept for later, what the employer said, a follow-up message, interview practice,
// and which reminders are due. Only the logic; the screens are in plus.js. The daily look (alerts.js) uses it too.
(function () {
  var DAY = 86400000;
  function today() { return Jobs.iso(new Date()); }
  function days(iso) { return Math.round((new Date(iso + 'T12:00:00') - new Date(today() + 'T12:00:00')) / DAY); } // from today; less than 0 is past
  function longDate(iso) { var p = iso.split('-'); return +p[2] + ' ' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][p[1] - 1] + ' ' + p[0]; }
  function name(me) { return [me.first, me.last].filter(Boolean).join(' '); }

  window.After = {
    days: days, WAIT: 7,
    // ---------- jobs kept for later ----------
    kept: function (id) { return (Store.d.saved || []).filter(function (j) { return j.id === id; })[0]; },
    keep: function (j) { Store.d.saved = [Object.assign({}, j, { keptAt: today() })].concat((Store.d.saved || []).filter(function (x) { return x.id !== j.id; })).slice(0, 60); Store.save(); },
    unkeep: function (id) { Store.d.saved = (Store.d.saved || []).filter(function (x) { return x.id !== id; }); Store.save(); },

    // ---------- what the employer said ----------
    // One of: ready, wait (sent, nothing heard), late (a week and nothing heard), talk (interview), offer, no.
    stage: function (a) { return a.state !== 'sent' ? 'ready' : a.status || (After.quiet(a) ? 'late' : 'wait'); },
    // Sent long enough ago for a polite question, and not asked yet.
    quiet: function (a) { return a.state === 'sent' && !a.status && !a.chased && !a.job.sample && !!a.sent && days(a.sent) <= -After.WAIT && days(a.sent) >= -45; },
    past: function (a) { return a.status === 'talk' && !!a.when && new Date(a.when.length > 10 ? a.when : a.when + 'T18:00') < new Date(); },
    // A short message in English. The person reads it, changes it and sends it.
    message: function (a, me) {
      var j = a.job, what = 'the ' + j.title + (/\b(position|role|job|recruitment)\b/i.test(j.title) ? '' : ' position') + (Match.firm(j.org) ? ' at ' + Match.firm(j.org).replace(/\s*\(.*?\)/g, '') : ''), end = '\n\nYours faithfully,\n' + name(me) + (me.phone ? '\n' + me.phone : '');
      if (After.past(a)) return { subject: 'Thank you: interview for ' + j.title, body: 'Dear Hiring Manager,\n\nThank you for the interview for ' + what + ' on ' + longDate(a.when.slice(0, 10)) + '. I enjoyed learning more about the work, and I am still very interested in it.\n\nPlease let me know if you need anything else from me.' + end };
      return { subject: 'My application for ' + j.title, body: 'Dear Hiring Manager,\n\nI applied for ' + what + (a.sent ? ' on ' + longDate(a.sent) : '') + '. I am still very interested in this job.\n\nPlease, is there any news about the next step? I am happy to send anything else you need.\n\nThank you for your time.' + end };
    },

    // ---------- interview practice without AI ----------
    // [question in English, key of the tip, words for the tip]. The tips use only what the person entered.
    questions: function (j, me) {
      var e = Match.topEdu(me), w = (me.work || [])[0], org = (j.org || '').replace(/\s*\(.*?\)/g, ''), text = j.title + '\n' + (j.text || j.brief || ''), l = [];
      var sk = (me.skills || []).filter(function (x) { return x.length > 2 && new RegExp('(^|[^a-z])' + x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-z])', 'i').test(text); }).slice(0, 2);
      l.push(['Tell us about yourself.', 'tp_self', [e && [e.qual, e.course].filter(Boolean).join(' '), w && w.title].filter(Boolean).join(', ')]);
      l.push(['Why do you want this job?', me.like ? 'tp_why' : 'tp_why0', me.like]);
      if (org) l.push(['What do you know about ' + org + '?', 'tp_org']);
      if (w && w.title) l.push(['Tell us about your work as ' + w.title + (w.org ? ' at ' + w.org : '') + '.', w.tasks ? 'tp_work' : 'tp_work0', String(w.tasks || '').split('\n')[0].slice(0, 120)]);
      sk.forEach(function (x) { l.push(['How have you used ' + x + '?', 'tp_skill', x]); });
      l.push(['Tell us about a problem you solved.', me.proud ? 'tp_hard' : 'tp_hard0', String(me.proud || '').slice(0, 160)]);
      l.push(['What is your weakness?', 'tp_weak']);
      l.push(['When can you start, and what salary do you expect?', 'tp_pay', [me.notice, me.salary].filter(Boolean).join(', ')]);
      l.push(['Do you have any question for us?', 'tp_ask']);
      return l.map(function (x) { return { q: x[0], k: x[1], v: x[2] || '' }; });
    },

    // ---------- reminders ----------
    // Each one is said once. "said" holds the keys that were said before.
    due: function (d, said) {
      var out = [], seen = {};
      function add(key, kind, x, title, n) { if (!said[key] && !seen[key]) { seen[key] = 1; out.push({ key: key, kind: kind, title: title, n: n, go: x }); } }
      (d.apps || []).forEach(function (a) {
        if (a.job.sample) return;
        var n;
        if (a.status === 'talk' && a.when) { n = days(a.when.slice(0, 10)); if ((n === 1 || n === 0) && !After.past(a)) add('talk:' + a.id + a.when.slice(0, 10) + n, 'talk', 'app:' + a.id, a.job.title, n); }
        if (a.state !== 'sent' && a.job.closes) { n = days(a.job.closes); if (n >= 0 && n <= 2) add('ends:' + a.job.id, 'ends', 'app:' + a.id, a.job.title, n); }
        if (After.quiet(a) && days(a.sent) >= -21) add('late:' + a.id, 'late', 'app:' + a.id, a.job.title, -days(a.sent));
      });
      (d.saved || []).forEach(function (j) {
        if (!j.closes || (d.apps || []).some(function (a) { return a.job.id === j.id; })) return;
        var n = days(j.closes); if (n >= 0 && n <= 2) add('ends:' + j.id, 'ends', 'job:' + j.id, j.title, n);
      });
      return out;
    }
  };
})();
