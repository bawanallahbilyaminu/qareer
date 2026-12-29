// Which jobs suit this person? Follows the idea in ai-job-search (MIT, see vendor/ai-job-search-LICENSE.txt): compare the
// kind of work, not only the job title; count skills, experience and career wishes; treat place, certificate and
// language as checks. The person's AI can then look at the best ones and give its own score and reason.
(function () {
  // [name, words in a job title or course, MyJobMag category, titles to suggest]
  var KINDS = [
    ['health', /\b(nurs(?:e|es|ing)|midwi\w*|pharmac\w*|health\w*|medic\w*|clinic\w*|doctor|laborator\w*|radiograph\w*|physio\w*|nutrition\w*|j?chew|dent\w*|optom\w*|surg\w*|caregiver)\b/, 'medical', ['Community Health Worker', 'Health Officer']],
    ['ngo', /\b(field (officer|assistant|staff|supervisor)|program(me)? \w+|project (officer|assistant)|humanitarian|protection|wash|m ?& ?e|meal|monitoring|evaluation|community|gbv|livelihood\w*|social work\w*|mobili[sz]\w*|enumerator|development studies)\b/, 'ngo', ['Field Officer', 'Programme Assistant']],
    ['accounts', /\b(account\w*|audit\w*|bookkeep\w*|tax\w*|treasur\w*|financ\w*|cashier)\b/, 'accounting-audit', ['Accounts Officer', 'Audit Assistant']],
    ['bank', /\b(bank\w*|teller|credit|loan\w*|microfinance)\b/, 'banking', ['Bank Teller', 'Loan Officer']],
    ['teach', /\b(teach\w*|tutor|lectur\w*|school|education|instructor|principal|b ?ed)\b/, 'education', ['Teacher', 'Education Officer']],
    ['sales', /\b(sales\w*|marketer|business development|retail|merchandis\w*|shop)\b/, 'sales-marketing', ['Sales Representative', 'Marketer']],
    ['marketing', /\b(marketing|brand\w*|social media|communications?|content|public relations|digital|mass communication)\b/, 'marketing-communication', ['Social Media Officer', 'Communications Officer']],
    ['store', /\b(store|warehouse|inventory|procure\w*|purchas\w*|stock)\b/, 'procurement-store-keeping', ['Store Keeper', 'Procurement Officer']],
    ['logistics', /\b(driv\w*|dispatch\w*|rider|logistic\w*|fleet|transport\w*|supply chain|delivery)\b/, 'logistics', ['Driver', 'Logistics Assistant']],
    ['it', /\b(software|develop(er|ers)|programmer|web|ict|it (support|officer|manager|lead|specialist|technician)|network\w*|computer|cyber\w*|devops|systems? (admin\w*|engineer|analyst)|frontend|backend|full ?stack|mobile app)\b/, 'information-technology', ['IT Support Officer', 'Web Developer']],
    ['data', /\b(data|statistic\w*|research\w*|gis|survey\w*|analyst|mathematics|economics|demograph\w*)\b/, 'research-data-analysis', ['Data Officer', 'Research Assistant']],
    ['engineer', /\b(engineer\w*|technician|electric\w*|mechanic\w*|weld\w*|plumb\w*|maintenance|fitter|solar|mechatronic\w*)\b/, 'engineering', ['Technician', 'Maintenance Engineer']],
    ['build', /\b(civil|architect\w*|quantity survey\w*|construction|building|site (engineer|supervisor|manager)|mason|urban)\b/, 'building-and-construction', ['Site Engineer', 'Site Supervisor']],
    ['admin', /\b(admin\w*|secretar\w*|clerk|office|reception\w*|front desk|personal assistant|public administration|business administration)\b/, 'administration', ['Administrative Officer', 'Receptionist']],
    ['customer', /\b(customer|call cent(re|er)|client (service|relation\w*))\b/, 'customer-care', ['Customer Care Officer', 'Call Centre Agent']],
    ['hr', /\b(human (resources?|capital)|hr|recruit(er|ment officer)|talent|people)\b/, 'human-resources', ['HR Assistant', 'HR Officer']],
    ['food', /\b(cook|chef|cater\w*|kitchen|bak(er|ery)|waiter|waitress|hotel|hospitality|housekeep\w*|restaurant)\b/, 'hospitality', ['Cook', 'Hotel Receptionist']],
    ['farm', /\b(agric\w*|farm\w*|agronom\w*|veterin\w*|animal|crop|fisher\w*|poultry|livestock|soil)\b/, 'agriculture', ['Agricultural Officer', 'Farm Supervisor']],
    ['law', /\b(law|legal|lawyer|solicitor|counsel|compliance)\b/, 'legal', ['Legal Officer', 'Compliance Officer']],
    ['security', /\b(security|guard|cctv|criminology)\b/, 'security', ['Security Officer', 'Security Guard']],
    ['clean', /\b(clean\w*|janitor\w*|laundry)\b/, 'janitorial-services', ['Cleaner', 'Housekeeping Staff']],
    ['media', /\b(journalis\w*|reporter|editor\w*|graphics?|designer|video\w*|photograph\w*|writer|broadcast\w*)\b/, 'media', ['Graphic Designer', 'Video Editor']],
    ['factory', /\b(factory|production|machine operator|quality (control|assurance)|manufactur\w*|operator)\b/, 'manufacturing', ['Production Operator', 'Quality Control Officer']],
    ['science', /\b(chemist\w*|biolog\w*|microbiolog\w*|biochemist\w*|physics|geolog\w*|laboratory)\b/, 'science', ['Laboratory Technician', 'Quality Control Officer']],
    ['safety', /\b(safety|hse|environment\w*)\b/, 'safety-and-environment-hse', ['Safety Officer', 'HSE Officer']]
  ];
  var COMMON = /^(officer|assistant|manager|senior|junior|staff|worker|working|general|national|certificate|science|sciences|studies|applied|higher|education|basic|with|from|good|team|work|writing|report|reports|reading|microsoft|word|computer|skills?|management|leadership|communication|service|services|nigeria|limited|corper|nysc|head|lead|intern|trainee|executive|specialist|coordinator|administration|technology)$/;
  // Work that needs its own licence: a nurse is not a doctor, and a health worker is neither.
  var OWN = [/\b(nurs(e|es|ing)|midwi\w*)\b/, /\b(doctors?|medical (officers?|directors?)|physicians?|surge\w*|(cardi|neur|gyna?ec|dermat|onc|path|ur|nephr|haemat|radi)ologists?|mbbs|medicine)\b/, /\bpharmac\w*/, /\b(laborator\w*|lab) (scien\w*|techn\w*)|\bmedical lab\w*/, /\bradiograph\w*/, /\bphysio\w*/, /\b(dent(al|ist\w*))\b/, /\boptom\w*/, /\b(lawyers?|solicitors?|legal|law)\b/];
  // Countries in the job lists that are not Nigeria (not Niger, which is also a state).
  var ABROAD = /\b(papua new guinea|germany|democratic republic of (the )?congo|drc|congo|ghana|kenya|uganda|tanzania|rwanda|burundi|ethiopia|somalia|sudan|chad|cameroon|benin republic|burkina faso|mali|senegal|sierra leone|liberia|gambia|guinea|c[o\u00f4]te d.?ivoire|ivory coast|togo|zambia|malawi|mozambique|zimbabwe|south africa|botswana|namibia|angola|madagascar|central african republic|egypt|libya|tunisia|morocco|yemen|syria|iraq|jordan|lebanon|palestine|gaza|turkey|t[u\u00fc]rkiye|ukraine|poland|moldova|afghanistan|pakistan|india|bangladesh|nepal|myanmar|thailand|vietnam|cambodia|laos|philippines|indonesia|haiti|colombia|venezuela|peru|ecuador|honduras|guatemala|mexico|brazil|switzerland|geneva|france|belgium|netherlands|spain|italy|denmark|sweden|norway|austria|ireland|united kingdom|uk|london|usa|united states|washington|new york|canada|australia|fiji|solomon islands|vanuatu|qatar|dubai|uae|united arab emirates|saudi arabia)\b/i;
  function abroad(j) {
    if ((j.states || []).length || j.remote || j.src === 'jobicy') return '';
    var x = (j.where || '') + ' ' + (String(j.org || '').match(/[\u2013-]\s*([^\u2013-]+)$/) || ['', ''])[1]; if (/nigeria|\b(abuja|all)\b/i.test(x)) return '';
    return (x.match(ABROAD) || [''])[0];
  }
  // How many points a high post costs someone who has not worked that long. Not when they already hold such a post.
  function tooHigh(j, me) {
    var x = Match.norm(j.title), m = Match.months(me) || 0, mine = Match.norm((me.work || []).map(function (w) { return w.title; }).concat(me.wants || []).join(' ')), top = /\b(chief|director|head|country (manager|director|representative)|general manager|vice president|vp)\b/, high = /\b(senior|snr|sr|lead|principal|manager|consultant|specialist|architect)\b/;
    if (top.test(x)) return m >= 96 || top.test(mine) ? 0 : 24;
    return high.test(x) && m < 48 && !high.test(mine) ? 14 : 0;
  }
  function kinds(text) { var x = Match.norm(text); return KINDS.filter(function (k) { return k[1].test(x); }); }
  function names(l) { return l.map(function (k) { return k[0]; }); }
  function stems(text) { var w = String(text).toLowerCase().split(/[^a-z\u0253\u0257\u0199]+/); return w.filter(function (x, i) { return x.length > 3 && !COMMON.test(x) && w.indexOf(x) === i; }).map(function (x) { return x.length > 5 ? x.replace(/(ings?|ers?|ors?|ies|es|s|y)$/, '') : x.replace(/s$/, ''); }); }

  // What the person is, worked out once until their details change.
  var last = '', who = null;
  var hot = null; // asked for every job in the list: the details are compared once, not hundreds of times
  function person(me) {
    if (hot === me) return who;
    hot = me; Promise.resolve().then(function () { hot = null; });
    var key = JSON.stringify([me.edu, me.work, me.skills, me.wants, me.alike, me.relocate, me.stateHome, me.nysc, me.languages]);
    if (key === last) return who;
    last = key; var wants = me.wants || [], work = (me.work || []).map(function (w) { return w.title || ''; }), course = (me.edu || []).map(function (e) { return e.course || ''; });
    who = { key: key, wants: wants.concat(me.alike || []).map(function (w) { return Match.norm(w).split(' ').filter(function (x) { return x.length > 1; }); }).filter(function (l) { return l.length; }), wantKinds: names(kinds(wants.join(' ; '))), wantOwn: wants.length > 0 && wants.every(function (w) { return OWN.some(function (o) { return o.test(Match.norm(w)); }); }),
      workKinds: names(kinds(work.join(' ; '))), courseKinds: names(kinds(course.join(' ; '))), stems: stems(course.concat(work, me.skills || [], wants).join(' ')), all: Match.norm(course.concat(work, wants).join(' ; ')), seen: {} };
    return who;
  }
  function any(a, b) { return a.some(function (x) { return b.indexOf(x) >= 0; }); }
  function title(j) { return Match.norm(j.title + ' ' + (j.subs || []).map(function (s) { return s.title; }).join(' ')).replace(/\bnursing\b/g, 'nurse nursing').replace(/\bnursery\b/g, 'school'); }

  function minEdu(text) {
    var kinds = []; String(text).split(/[,;\/\n.()]| or | and /i).concat(String(text).split('\n')).forEach(function (p) { var k = Match.kindOf('qualification', p); if (k && k !== 'trade' && k !== 'primary') kinds.push(k); });
    return kinds.sort(function (a, b) { return Match.RANK.indexOf(b) - Match.RANK.indexOf(a); })[0] || '';
  }
  var LANGS = ['Hausa', 'Yoruba', 'Igbo', 'Kanuri', 'Fulfulde', 'French', 'Arabic', 'Tiv', 'Pidgin'];
  // What they have and what the advert wants that they lack, in words. null when there are no details yet.
  function check(j) {
    var me = Store.d.me, text = (j.title + '\n' + (j.text || j.brief || '')).replace(/how to apply[\s\S]*$/i, ''), yes = [], no = [], has = [], miss = [];
    if (!me.first || !me.last) return null;
    var top = Match.topEdu(me), want = minEdu(j.education || text.split('\n').filter(function (x) { return /\b(degree|b\.?sc|hnd|ond|ssce|waec|bachelor|master|diploma|o'? ?level|nce)\b/i.test(x); }).join('\n'));
    if (want) { var have = top ? Match.eduKind(top) : ''; if (have && Match.RANK.indexOf(have) <= Match.RANK.indexOf(want)) { yes.push(t('t_edu', top.qual)); has.push('edu'); } else { no.push(t('m_edu', Match.QUAL[want])); if (have) miss.push('edu'); } }
    if (/\bnysc\b|youth service/i.test(text)) { if (me.nysc === 'done' || me.nysc === 'exempt') yes.push(t('t_nysc')); else if (me.nysc !== 'none') { no.push(t('m_nysc')); miss.push('nysc'); } }
    if (j.states && j.states.length && !j.many) { if (j.states.indexOf(me.stateHome) >= 0) yes.push(t('t_live', me.stateHome)); else no.push(t('m_place', j.states.slice(0, 3).join(', '))); }
    else if (j.remote) yes.push(t('t_remote'));
    else if (abroad(j)) no.push(t('m_place', abroad(j)));
    var ex = (j.experience || '').match(/(\d+)/) || text.match(/(?:at least|minimum(?: of)?|not less than|over)?\s*\(?(\d{1,2})\)?\s*(?:\+|(?:-|\u2013|to)\s*\d{1,2})?\s*(?:years?|yrs)\b[^.\n]{0,40}(?:experience|work)/i);
    if (ex && +ex[1] <= 20) { var m = Match.months(me); if (m !== null && m >= +ex[1] * 12) { yes.push(t('t_exp')); has.push('exp'); } else { no.push(+ex[1] === 1 ? t('m_exp1') : t('m_exp', ex[1])); miss.push('exp'); } }
    var l = LANGS.filter(function (x) { return new RegExp('\\b' + x + '\\b', 'i').test(text); }), mine = (me.languages || []).join(' ').toLowerCase(), k = l.filter(function (x) { return mine.indexOf(x.toLowerCase()) >= 0; }), nk = l.filter(function (x) { return k.indexOf(x) < 0; });
    if (k.length) yes.push(t('t_lang', k.join(', '))); if (nk.length) { no.push(t('m_lang', nk.join(', '))); miss.push('lang'); }
    var sk = (me.skills || []).filter(function (x) { return x.length > 2 && new RegExp('(^|[^a-z])' + x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-z])', 'i').test(text); }).slice(0, 4);
    if (sk.length) yes.push(t('t_skill', sk.join(', ')));
    var top2 = top && top.course && new RegExp('\\b' + Match.norm(top.course).replace(/[^a-z ]/g, '') + '\\b').test(Match.norm(text));
    var role = Fit.role(j, me);
    if (role >= 36) yes.unshift(t('t_want')); else if (role >= 18 || top2) yes.unshift(t('t_field')); else no.push(t('m_field'));
    return { yes: yes, no: no, has: has, miss: miss, skills: sk.length, title: !no.length && yes.length ? 'fits' : yes.length >= no.length && yes.length ? 'may_fit' : 'check_fit' };
  }

  window.Fit = {
    check: check,
    KINDS: KINDS,
    related: function (j, me) { var x = ' ' + title(j); return person(me).stems.some(function (w) { return x.indexOf(' ' + w) >= 0; }); },
    // The part about the kind of work: 0 to 45.
    role: function (j, me) {
      var p = person(me), x = ' ' + title(j) + ' ', k = names(kinds(title(j)));
      if (p.wants.some(function (w) { return w.every(function (y) { return x.indexOf(' ' + y) >= 0; }); })) return 45;
      if (!(j.subs || []).length && OWN.some(function (o) { return o.test(x) && !o.test(p.all); }) && !OWN.some(function (o) { return o.test(x) && o.test(p.all); })) return 0;
      if (any(p.wantKinds, k)) return p.wantOwn && !OWN.some(function (o) { return o.test(x); }) ? 20 : 36; // a nurse is not looking for a hospital's facility manager
      if (any(p.workKinds, k)) return p.wantKinds.length ? 20 : 34;
      if (any(p.courseKinds, k)) return p.wantKinds.length ? 18 : 30;
      return Fit.related(j, me) ? 20 : 0;
    },
    // 0 to 100. "f" is the list of what they have and lack, when the advert was read.
    score: function (j, me, f) {
      var p = person(me), pick = Store.d.picks && Store.d.picks[j.id], id = j.id + (j.opened ? '*' : '') + (j.states || []).length + (pick ? pick.s : '');
      if (p.seen[id] !== undefined) return p.seen[id];
      var r = Fit.role(j, me), s = r, st = j.states || [];
      f = typeof f === 'function' ? f(j) : f;
      if (r && Fit.related(j, me)) s += 10;
      if (st.indexOf(me.stateHome) >= 0) s += 18; else if (j.remote) s += 14; else if (j.many || !st.length) s += 8; else s += me.relocate === 'yes' ? 8 : me.relocate === 'no' ? -25 : -4;
      if (r) s -= tooHigh(j, me);
      if (abroad(j)) s -= 45;
      if (f) { s += Math.min(3, f.skills || 0) * 5; (f.miss || []).forEach(function (m) { s -= { edu: 25, exp: 15, lang: 10, nysc: 10 }[m] || 0; }); (f.has || []).forEach(function (m) { s += { edu: 4, exp: 7 }[m] || 0; }); }
      if (j.date && Date.now() - new Date(j.date) < 5 * 86400000) s += 6;
      if (!r) s = Math.min(s, 30); // living nearby does not make it the person's kind of work
      s = Math.max(0, Math.min(100, s));
      if (pick) s = Math.round((s + 2 * pick.s) / 3);
      return (p.seen[id] = s);
    },
    // Says in words what this job is close to, or '' when it is not close.
    near: function (j, me) {
      var k = names(kinds(title(j))), w = (me.work || [])[0], e = Match.topEdu(me);
      if (w && w.title && any(names(kinds(w.title)), k)) return w.now ? 'the work I do now' : 'work I have done before';
      if (e && e.course && any(names(kinds(e.course)), k)) return 'what I studied, ' + e.course;
      if (any(person(me).wantKinds, k)) return 'the work I want to do';
      return '';
    },
    suggest: function (me) {
      var l = kinds((me.work || []).map(function (w) { return w.title; }).join(' ; ')).concat(kinds((me.edu || []).map(function (e) { return e.course; }).join(' ; '))), out = [];
      (me.work || []).slice(0, 2).forEach(function (w) { if (w.title) out.push(w.title); });
      l.forEach(function (k) { out = out.concat(k[3]); });
      if (!out.length) out = ['Customer Care Officer', 'Sales Representative', 'Administrative Officer', 'Store Keeper', 'Data Officer'];
      return out.filter(function (x, i) { return out.map(function (y) { return y.toLowerCase(); }).indexOf(x.toLowerCase()) === i; }).slice(0, 6);
    },
    // The MyJobMag category that a search is about, or ''.
    field: function (words) { var k = kinds(words)[0]; return k ? k[2] : ''; },
    // MyJobMag categories to read for this person: what they want first, then what they did or studied.
    pages: function (me) {
      var l = kinds((me.wants || []).join(' ; ')).concat(kinds((me.work || []).map(function (w) { return w.title; }).join(' ; ')), kinds((me.edu || []).map(function (e) { return e.course; }).join(' ; '))).map(function (k) { return k[2]; });
      return l.filter(function (x, i) { return l.indexOf(x) === i; }).slice(0, 2);
    }
  };
})();
