// Open questions such as "Why do you want this job?". The person's AI answers them best. When there is no AI, or it
// does not answer, this writes a short honest answer from the person's own details, so the box is not left empty.
// Every answer is marked for the person to check. Advice on form answers adapted from ai-job-search (MIT, see vendor/ai-job-search-LICENSE.txt).
(function () {
  function norm(s) { return Match.norm(s); }
  var KINDS = [
    ['weak', /\bweak(ness(es)?|est)?\b|\bareas? (of|for|to) improve/],
    ['story', /\b(describe|tell (us|me)|give|share|explain)\b.{0,40}\b(a time|an? (instance|occasion|example|situation|challenge|problem))\b|\b(biggest|greatest|proudest|major|key|best|significant)\b.{0,20}\b(achievements?|accomplishments?|success)\b|\bproud(est)? (of|moment)\b|^achievements?\b/],
    ['goals', /\bwhere do you see yourself\b|\bcareer (goals?|objectives?|aspirations?|plans?|ambitions?)\b|\b(short|long)[ -]?term goals?\b|\bin (the next )?(\d|two|three|five|ten) years( time)?\b.*\b(see|be|goal|plan)/],
    ['hire', /\bwhy (should|must|would|do you think) (we|you)\b.{0,40}\b(hire|choose|select|employ|consider|pick|suit|fit|right|best|qualif)|\bwhy are you (the |a )?(best|right|suitable|good|ideal|perfect|qualified|strong)\b|\bwhat (makes|qualifies) you\b|\bwhat (can|will|would|do) you (bring|offer|contribute|add)\b|\bhow (will|would|can) you (contribute|add value)\b|\b(your )?suitability\b|\bhow (do|are|would) you (a )?(fit|suit)/],
    ['why', /\bwhy\b.{0,60}\b(want|need|like|love|interest|appl|join|choose|chose|work|attract|this|us)|\bmotivat(e|es|ed|ion|ions|ing)\b|\bwhat (attracts?|interests?|draws?|drew|excites?)\b|\breasons? (for|why)\b.{0,40}\b(appl|interest|join|want)|\binterest(ed)? in (this|the|our|working|joining)\b|\bstatement of (purpose|interest)\b/, /\b(leave|leaving|left|gap|no longer)\b/],
    ['about', /\b(about|introduce|describe) (yourself|you)\b|\b(brief|short|professional|personal)\b.{0,12}\b(bio|biography|profile|introduction|summary|statement)\b|\bwho are you\b/],
    ['strength', /\bstrengths?\b|\bwhat\b.{0,20}\b(top|key|main|best|core)\b.{0,20}\bskills\b/],
    ['experience', /\b(describe|tell (us|me)|summari[sz]e|briefly|outline|explain|detail|share|give)\b.{0,50}\b(experiences?|work history|background|responsibilit\w+)\b|^(relevant|previous|past) (work )?experiences?$/, /\b(with|using|in) (?!the past|this)\w+/]
  ];
  function kind(f) {
    if (!f || f.kind !== 'text' || /^(number|date|email|tel|url|month|week|time|datetime-local)$/.test(f.type || '')) return '';
    var l = norm(f.label); if (l.length < 6) return '';
    for (var i = 0; i < KINDS.length; i++) if (KINDS[i][1].test(l) && !(KINDS[i][2] && KINDS[i][2].test(l))) return KINDS[i][0];
    return '';
  }

  // ---------- pieces of an answer, each one a fact the person gave us ----------
  function an(s) { return (/^([aeio]|u(?!ni|se)|h\.?n\.?d|l\.?l|m\.?sc|m\.?a\b|m\.?b\.?b|o\.?n\.?d|n\.?c\.?e|s\.?s\.?c)/i.test(s) ? 'an ' : 'a ') + s; }
  function end(s) { s = String(s || '').trim(); return s ? s.replace(/[\s,;:]+$/, '').replace(/([^.!?])$/, '$1.') : ''; }
  function and(l) { return l.join(', ').replace(/, ([^,]*)$/, ' and $1'); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function study(me) { var e = Match.topEdu(me); return e && e.qual ? 'I ' + (/ssce|school cert|trade/i.test(e.qual) ? 'have ' : Match.unfinished(e) ? 'am studying for ' : 'hold ') + an(e.qual) + (e.course ? ' in ' + e.course : '') + (e.school ? ' from ' + e.school : '') + '.' : ''; }
  function job1(me) { var w = (me.work || [])[0]; return w && (w.title || w.org) ? 'I ' + (w.now ? 'work' : 'worked') + (w.title ? ' as ' + an(w.title) : '') + (w.org ? ' at ' + w.org : '') + '.' : ''; }
  function duties(me, n) {
    var w = (me.work || [])[0], l = w ? Docs.lines(w.tasks).slice(0, n || 3).map(function (x) { return x.replace(/[.;,]+$/, ''); }) : [];
    if (!l.length) return '';
    return 'My work there ' + (w.now ? 'includes' : 'included') + ' the following: ' + l.map(function (x) { return x.charAt(0).toLowerCase() + x.slice(1); }).join('; ') + '.';
  }
  function skills(me, job, n) { // the ones the advert asks for come first
    var x = String(job.text || job.brief || '').toLowerCase(), l = (me.skills || []).slice().sort(function (a, b) { return (x.indexOf(b.toLowerCase()) >= 0 ? 1 : 0) - (x.indexOf(a.toLowerCase()) >= 0 ? 1 : 0); }).slice(0, n || 4);
    return l.length ? 'My skills include ' + and(l) + '.' : '';
  }
  function speaks(me) { return (me.languages || []).length ? 'I speak ' + and(me.languages) + '.' : ''; }
  function lives(me, job) { return me.stateHome && (job.states || []).indexOf(me.stateHome) >= 0 ? 'I live in ' + me.stateHome + ', where the job is.' : ''; }
  function nysc(me) { return me.nysc === 'done' ? 'I have completed my NYSC.' : me.nysc === 'exempt' ? 'I have an NYSC exemption certificate.' : ''; }
  function own(s, lead) { s = end(String(s || '').replace(/\s*\n+\s*/g, '. ').replace(/\.\.+/g, '.')); if (!s) return ''; return /^(i|my|we|as|when|while|in|during|at)\b/i.test(s) ? cap(s) : lead + s.charAt(0).toLowerCase() + s.slice(1); }

  function parts(k, me, job) {
    var org = String(job.org || '').replace(' (not real)', ''), title = /^\d+ jobs/.test(job.title || '') ? 'this position' : job.title ? 'the ' + job.title.replace(/\s*[:(|].*$/, '').replace(/\s+/g, ' ').trim() + ' position' : 'this position';
    var like = own(me.like, 'I like this kind of work because '), did = own(me.proud, 'One thing I did well: '), near = Fit.near(job, me);
    if (k === 'weak') return []; // Only the person can say this truthfully.
    if (k === 'story') return did ? [did] : [];
    if (k === 'goals') return (me.wants || []).length ? ['I want to build my career as ' + an(me.wants[0]) + (me.wants[1] ? ' or ' + an(me.wants[1]) : '') + '.', like, job1(me) && 'I want to use what I have learned so far and keep improving.', study(me)] : [];
    if (k === 'why') return ['I am applying for ' + title + (org ? ' at ' + org : '') + (near ? ' because it is close to ' + near + '.' : ' because I want to put my training and experience to use there.'), like, job1(me), duties(me, 2), !job1(me) && study(me), lives(me, job), did];
    if (k === 'hire') return [near ? 'This job is close to ' + near + '.' : '', job1(me), duties(me, 3), study(me), skills(me, job), did, speaks(me), lives(me, job)];
    if (k === 'about') return [study(me), nysc(me), job1(me), duties(me, 2), skills(me, job), speaks(me), did];
    if (k === 'strength') return [skills(me, job, 5), did, job1(me), duties(me, 2), speaks(me)];
    if (k === 'experience') return [job1(me), duties(me, 5), (me.work || []).slice(1, 3).map(function (w) { return w.title && w.org ? 'Before that I worked as ' + an(w.title) + ' at ' + w.org + '.' : ''; }).join(' ').trim(), did];
    return [];
  }
  // How long the answer may be. Forms say it in the label ("in 50 words") or on the box.
  function room(f) {
    var l = (f.label + ' ' + (f.hint || '')).toLowerCase(), w = l.match(/(\d{2,4})\s*(?:-\s*(\d{2,4})\s*)?words?/), c = l.match(/(\d{2,4})\s*char/);
    return { words: w ? +(w[2] || w[1]) : f.type === 'textarea' ? 130 : 60, chars: Math.min(c ? +c[1] : 99999, f.max || 99999) };
  }
  function fitIn(list, r) {
    var out = '';
    list.filter(Boolean).forEach(function (p) { var n = out ? out + ' ' + p : p; if (n.length <= r.chars && n.split(/\s+/).length <= r.words) out = n; });
    return out;
  }

  window.Open = { skills: skills,
    kind: kind, room: room, an: an,
    // "pitch" is what the AI wrote for this job when it made the CV and letter.
    answer: function (f, me, job, pitch) {
      var k = kind(f); if (!k) return null;
      var r = room(f), ready = pitch && { why: pitch.why, hire: pitch.hire, about: pitch.about, strength: pitch.hire }[k], text = '';
      if (ready) text = fitIn(ready.split(/(?<=[.!?])\s+/), r);
      if (!text) { var l = parts(k, me, job).filter(Boolean); if (l.length >= (k === 'story' || k === 'experience' ? 1 : 2)) text = fitIn(l, r); }
      return text.length > 20 ? Match.shape(f, { text: text, check: true }) : null;
    }
  };
})();
