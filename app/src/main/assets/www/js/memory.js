// Remembers what the person types or chooses on forms, on this phone only, and offers it when a form asks the same thing again.
// Passwords, codes, bank details and promises ("I agree") are never kept. Nothing here is sent to the AI.
(function () {
  var norm = function (s) { return Match.norm(s); };
  // Answers that belong to one form or one day only.
  var ONCE = { never: 1, consent: 1, letter: 1, both: 1, cvText: 1, position: 1, age: 1, years: 1, dobPart: 1, follow: 1, fileCv: 1, fileLetter: 1, fileBoth: 1, fileOther: 1 };
  var SECRET = /\b(passwords?|passcode|pass phrase|pin|otp|cvv|bvn|token|captcha|signature|(verification|security|access|confirmation|sms|auth\w*|one time) (code|question|answer|number)|(credit|debit|atm|bank) card|card (no|number)|(bank )?account (no|number|name)|sort code|iban)\b/;
  var HERE = /\b(ever|previously|former|currently|before)\b.{0,40}\b(work|employ|appl|staff|volunteer|intern)\w*|\breferred\b|\b(relative|family|friend)s?\b.{0,40}\b(work|employ|staff|here)|\bconflict of interest\b|\bwho told you\b/; // true for one employer, not the next
  var OTHERS = /\brefer(ee|ence)s?\b|\bnext of kin\b|\bemergency\b|\bguarantor\b|\bspouse\b|\bfather\b|\bmother\b|\bparent\b|\bguardian\b|\bsupervisor\b|\bkin\b/;
  var SMALL = /^(your|the|a|an|please|enter|type|select|choose|provide|give|state|write|what|which|is|are|of|for|do|you|have|if|any|kindly|here|in|to|my|url|link|profile|username)$/;

  // "Make reference to your results" does not ask for a referee.
  function others(s) { return OTHERS.test(Match.noCite(norm(s))); }

  function keyFor(x) { return Match.qkey((others(x.section) && !others(x.label) ? x.section + ' ' : '') + x.label); }
  function soft(k) { return k.replace(/[.:/%&+]/g, ' ').split(/ +/).filter(function (w, i, a) { return w && !SMALL.test(w) && a.indexOf(w) === i; }).sort().join(' '); }
  function card(v) { // looks like a bank card number
    var d = String(v).replace(/[ -]/g, ''), sum = 0; if (!/^\d{13,19}$/.test(d)) return false;
    for (var i = 0; i < d.length; i++) { var n = +d[d.length - 1 - i]; if (i % 2) { n *= 2; if (n > 9) n -= 9; } sum += n; }
    return sum % 10 === 0;
  }
  function allowed(x) {
    var l = norm(x.label), key = Match.keyOf({ label: x.label, section: '', kind: x.kind || 'text', type: x.type, options: x.options });
    if (l.length < 3 || !x.value || x.value.length > 2500 || ONCE[key] || SECRET.test(l) || HERE.test(l) || card(x.value)) return false;
    if (/^(todays )?date$|\btodays date\b|\bdate (signed|of signing|of application)\b/.test(l)) return false;
    return true;
  }
  // Facts that also belong in "My details", so that a form with other words for them is filled too.
  function toMe(d, x) {
    if (others(x.section) || others(x.label)) return;
    var me = d.me, key = Match.keyOf({ label: x.label, section: '', kind: 'text', type: x.type }), v = x.value, f = d.fromForm = d.fromForm || {};
    function put(k, val) { if (val && (!me[k] || f[k])) { me[k] = val; f[k] = 1; } }
    if (key === 'linkedin') { if (/linkedin\.com\/|^[\w-]{4,}$/i.test(v)) put('linkedin', v); }
    else if (key === 'nin') { if (/^\d{11}$/.test(v)) put('nin', v); }
    else if (key === 'whatsapp') { if (Match.localPhone(v).length === 11) put('whatsapp', Match.localPhone(v)); }
    else if (/^(address|city|middleName|notice)$/.test(key)) put(key, v);
    else if (key === 'salary') { if (!/\$|usd|dollar|annual|year/i.test(x.label + v)) put('salary', v); }
    else if (key === 'nyscYear') { if (/^\d{4}$/.test(v)) put('nyscYear', v); }
    else if (key === 'relocate') { if (/^(yes|no)$/i.test(v)) put('relocate', v.toLowerCase()); }
    else if (key === 'gender' || key === 'marital') put(key, Match.kindOf(key, v));
    else if (key === 'stateHome' || key === 'stateOrigin') put(key, Places.states.filter(function (s) { return norm(s) === norm(v).replace(/ state$/, ''); })[0]);
  }

  window.Memory = {
    allowed: allowed,
    askable: function (f) { var l = norm(f.label); return !SECRET.test(l) && !others(l); }, // the AI may help with this question
    // What the person told the AI in their own words ("I have solar"). It goes to the AI again on other forms, and they can delete it.
    tell: function (q, a, cv) { // cv: may go in the CV and letter too
      var d = Store.d, k = Match.qkey(q); a = String(a || '').trim(); if (!a) return;
      d.told = [Object.assign({ q: q.slice(0, 200), a: a.slice(0, 600) }, cv ? { cv: true } : {})].concat((d.told || []).filter(function (x) { return Match.qkey(x.q) !== k; })).slice(0, 30); Store.save();
    },
    untell: function (x) { var d = Store.d; d.told = (d.told || []).filter(function (y) { return y !== x; }); Store.save(); },
    // Details in "My details" that came from a form: [[key, value]].
    fromForms: function () { var d = Store.d; return Object.keys(d.fromForm || {}).filter(function (k) { return d.me[k]; }).map(function (k) { return [k, d.me[k]]; }); },
    dropDetail: function (k) { var d = Store.d; d.me[k] = ''; delete d.fromForm[k]; Object.keys(d.answers).forEach(function (q) { if (Match.keyOf({ label: q, section: '', kind: 'text' }) === k) delete d.answers[q]; }); Store.save(); },
    clear: function () { Memory.fromForms().forEach(function (x) { Memory.dropDetail(x[0]); }); Store.d.answers = {}; Store.d.answerJob = {}; Store.d.told = []; Store.save(); },
    // Keeps new answers. Returns the ones that were kept.
    keep: function (list, job) {
      var d = Store.d, out = []; d.answerJob = d.answerJob || {};
      list.forEach(function (x) {
        if (!allowed(x)) return;
        var k = keyFor(x), org = String(job && job.org || '').replace(' (not real)', '');
        out.push({ key: k, label: x.label, value: x.value });
        if (d.answers[k] === x.value) return;
        d.answers[k] = x.value; delete d.answerJob[k];
        // "I want to work at Kurmi Foods" must not go to another employer as it is.
        var names = [org, job && job.title || ''].map(function (n) { return n.length > 2 && x.value.toLowerCase().indexOf(n.toLowerCase()) >= 0 ? n : ''; });
        if (names[0] || names[1]) d.answerJob[k] = names;
        toMe(d, x);
      });
      if (out.length) Store.save();
      return out;
    },
    // The answer they gave before to this question, or null. sure = the same words were used.
    recall: function (f, job) {
      var d = Store.d, a = d.answers || {}, k = keyFor(f), plain = Match.qkey(f.label), hit = a[k] !== undefined ? k : k === plain && a[plain] !== undefined ? plain : '', sure = !!hit;
      if (!hit) { var s = soft(k); if (s.length > 4) hit = Object.keys(a).filter(function (q) { return soft(q) === s; })[0] || ''; }
      if (!hit || !allowed({ label: f.label, value: a[hit], section: f.section, options: f.options })) return null;
      var text = a[hit], was = (d.answerJob || {})[hit];
      if (was) {
        var now = [String(job && job.org || '').replace(' (not real)', ''), job && job.title || ''];
        for (var i = 0; i < 2; i++) if (was[i]) { if (!now[i]) return null; text = text.replace(new RegExp(was[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), function () { return now[i]; }); }
      }
      return { text: text, sure: sure && !was };
    },
    forget: function (k) {
      var d = Store.d, v = d.answers[k], key = Match.keyOf({ label: k, section: '', kind: 'text' });
      if (key && (d.fromForm || {})[key] && String(d.me[key]).toLowerCase() === String(v).toLowerCase()) { d.me[key] = ''; delete d.fromForm[key]; } // the copy in "My details" goes too
      delete d.answers[k]; if (d.answerJob) delete d.answerJob[k]; Store.save(); },
    // When a detail is changed in "My details", an older answer to the same question must not win over it.
    fresh: function (keys) { Object.keys(Store.d.answers).forEach(function (k) { if (keys.indexOf(Match.keyOf({ label: k, section: '', kind: 'text' })) >= 0) Memory.forget(k); }); var f = Store.d.fromForm || {}; keys.forEach(function (x) { delete f[x]; }); }
  };
})();
