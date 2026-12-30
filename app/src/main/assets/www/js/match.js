// Turns a question on a form into the person's own answer, without AI. Whatever it cannot answer is
// left for the AI (work questions) or for the person (promises, private questions, anything unsure).
(function () {
  // The employer's name as a letter should carry it: no "(4 Openings)", and nothing at all when the advert hides the name behind "a Reputable Company".
  function firm(s) {
    s = String(s || '').replace(' (not real)', '').replace(/\s*[-\u2013(]*\s*\d+ (openings?|positions?|vacanc(y|ies)|slots?)\)?/ig, '').trim();
    if (!/^(an? (reputable|renowned|reputed|leading|indigenous|fast|growing|new|well|top|major|large|big|private|multi\S*|foreign|nigerian|confidential|standard|prestigious|international|non\S*|\w+ing|\w+-\w+)\b|our client|confidential|anonymous|undisclosed|not disclosed)/i.test(s)) return s;
    var m = s.match(/\s[-\u2013]\s([^-\u2013]{3,60})$/); return m ? m[1].trim() : '';
  }
  function norm(s) { return String(s || '').toLowerCase().replace(/[\u2018\u2019']/g, '').replace(/[^a-z0-9+&/.:%\u0253\u0257\u0199\u01b4]+/g, ' ').trim(); }

  // [key, pattern, not-pattern]. First match wins, so narrow ones come first.
  var RULES = [
    ['never', /\b(bvn|bank verification|atm|card (number|pin)|cvv|pin\b|otp|one[ -]?time (code|password)|password|mothers maiden|account number|bank account|sort code)\b/],
    ['consent', /\b(i (hereby |have read|agree|accept|confirm|certify|declare|consent|understand|acknowledge|attest|authori[sz]e)|terms (and|&) conditions|privacy (policy|notice)|data (protection|processing)|by (submitting|clicking|checking)|declaration)\b/],
    ['private', /\b(disabilit|disabled|religio|ethnic|tribe|race\b|sexual|pregnan|hiv|genotype|blood group|medical condition|criminal|convicted|arrested|veteran|political)/],
    ['altPhone', /\b(alternat\w*|second(ary)?|other|additional) (phone|mobile|contact|telephone)/],
    ['altEmail', /\b(alternat\w*|second(ary)?|other) e ?mail/],
    ['whatsapp', /whats ?app/],
    ['email', /\be ?mail\b/],
    ['phone', /\b(phone|mobile|telephone|tel|gsm|cell|contact) ?(no|number|num)?\b/, /\b(contact (person|address)|preferred contact|how .*contact|smart ?phone|phone (interview|call|type|model))\b/],
    ['linkedin', /linked ?in/],
    ['website', /\b(website|portfolio|github|twitter|facebook|instagram|personal (site|url))\b/],
    ['nin', /\b(nin\b|national (identification|identity|id) (number|no))/],
    ['firstName', /\b(first|given|fore) ?name\b/, /\blast|surname\b/],
    ['middleName', /\b(middle|other) names?\b/],
    ['lastName', /\b(last|family) ?name\b|\bsur ?name\b/, /\bfirst\b/],
    ['school', /\b(name of )?(school|university|institution|college|polytechnic|alma mater)\b/, /\b(why|describe|with us|level|qualification|degree|grade|class|address|secondary|year|date|course|result)\b/],
    ['course', /\b(course|field|area|discipline|major|programme|program) (of study|studied|read)\b|^(your )?(course|major|discipline|programme)( name)?$|\bdiscipline\b|\bwhat did you study\b/, /\b(grade|class|duration|date|year|experience|interest|expertise|work|specializ|expert)\b/],
    ['gradYear', /\b(year|date) (of )?(graduat\w*|completion|obtained|awarded)\b|\bgraduation (year|date)\b/],
    ['grade', /\b(class (of )?(degree|grade|qualification)|degree class\w*|grade|cgpa|gpa|result class)\b/, /\bo ?level\b|\bwaec\b/],
    ['moreQual', /\b(additional|other|professional|further) (academic )?(qualification|certificat|degree)/],
    ['qualification', /\b(highest|level of|educational|academic|minimum)?\s*(qualifications?|education(al)? (level|attainment|background)|level of education|degree (obtained|type)|highest (degree|education|level))\b/, /\bprofessional\b|\bwhy\b|\bhow\b|\brelevant qualifications?\b/],
    ['nyscYear', /\bnysc\b.*\b(year|date)\b/],
    ['nyscNo', /\bnysc\b.*\b(number|no|call ?up|certificate (no|number))\b/],
    ['nysc', /\bnysc\b|national youth service|youth corps|\bcorp member\b/],
    ['lga', /\blga\b|\blgea\b|local gov\w*/],
    ['stateOrigin', /\bstate of origin\b|\borigin\b|\bindigen/, /\bcountry\b|\bcertificate\b|\bletter\b/],
    ['stateHome', /\b(state|region|province|county) (of |where you )?(residence|live|reside|location)?\b|\bcurrent state\b|\bresidential state\b|\bstate you (live|reside)\b/, /\b(your interest|briefly|why|employment|current state of (?!residen|origin)|marital)\b/],
    ['nationality', /\bnationality\b|\bcitizenship\b|\bpassport country\b/],
    ['country', /\bcountry\b/, /\bcode\b|\bwhich countries\b|\bright to work\b|\bauthori[sz]|\beligib|\bsponsor|\bvisa\b/],
    ['city', /\b(city|town)\b|\b(current|your|candidate) location\b|^location\b|\bwhere (do you (live|stay|reside)|are you (based|located))\b/],
    ['address', /\baddress\b/, /\bweb\b|\bip\b/],
    ['gender', /\b(gender|sex)\b/],
    ['dob', /\b(date of birth|birth ?date|dob|birthday)\b/],
    ['age', /\b(your age|age (range|group|bracket)|how old)\b|^age\b/],
    ['marital', /\bmarital\b/],
    ['salary', /\b(expected|desired|expectation|required|asking)\b.*\b(salary|pay|remuneration|compensation)\b|\bsalary (expectation|range|requirement)s?\b|\bhow much (would|do) you (like|want|expect)\b.*\b(paid|earn|pay)\b/],
    ['curSalary', /\b(current|present|last) (salary|pay|remuneration|compensation)\b/],
    ['notice', /\bnotice period\b|\b(how soon|when) (can|could|would|will|are) you (be )?(start|resume|join|available)\b|\bavailab(le|ility) (to|for)? ?(start|resume|resumption|join)?\b|\b(start|resumption) date\b/, /\b(weekend|travel|night|shift|interview)\b/],
    ['relocate', /\brelocat/],
    ['years', /\b(years?|yrs) of (\w+ ){0,3}experience\b|\bhow many years\b|\bexperience \(?(in )?years\b|\bwork experience years\b/, /\b(with|using|in|as) (?!total|general)\w+.*\?|\bin (a|an|the) /],
    ['jobTitle', /\b(current|present|last|recent|previous) (job|role|position|title|designation)( title)?\b|^job title\b/, /\bapply/],
    ['employer', /\b(current|present|last|recent|previous)( or \w+)? (employer|company|organi[sz]ation|place of work)\b|^(employer|company)( name)?$/],
    ['position', /\b(position|role|job|vacancy)( title)? (you are |being )?(appl\w+|of interest|interested|desired)|\bappl(y|ying|ied) for\b|\bpreferred (position|role)\b/],
    ['source', /\bhow did you (hear|learn|find|know|get to know)|\bwhere did you (hear|find|see)|\breferral source\b|\bsource of (information|vacancy)\b/],
    ['letter', /\bcover(ing)? letter\b|\bmotivation letter\b|\bletter of (motivation|interest|application)\b/],
    ['languages', /\blanguages?\b/, /\b(program|coding|computer)|\b(fluent|proficien\w*) in (the )?\w+ language|^(do|can) you speak/],
    ['skills', /\b(key |core |relevant |your )?skills\b/, /\b(rate|how|describe|do you|excel|computer|level|enable|why|perform)\b/],
    ['fullName', /\b(full|your|candidates?|applicants?|complete|legal) names?\b|^names?\b/, /\b(company|employer|school|user|referee|organi[sz]ation|father|mother|institution)\b|\b(names? of|of the)\b(?! (the )?(applicant|candidate|person applying))/]
  ];
  var OTHER_PERSON = /\brefer(ee|ence|rer)s?\b|\bnext of kin\b|\bemergency\b|\bguarantor\b|\bspouse\b|\bsupervisor\b|\bfather\b|\bmother\b|\bparent\b|\bguardian\b|\bline manager\b|\b(husband|wife|brother|sister|uncle|aunt|witness|surety|landlord|headmaster|contact person)\b|\b(village|ward|district|community|religious|family) (head|leader)\b|\btraditional ruler\b/;

  // Employers who want the CV and the cover letter together: in one box, or as one file.
  var CV = '(?:cv|resume|r sum|curriculum vitae)s?', LETTER = '(?:(?:cover|covering|motivation|motivational|application) letters?|letters? of (?:motivation|interest|application))';
  var JOIN = '\\W{1,3}(?:(?:and|or|with|plus|as well as|together with|along with)\\W{1,3})?(?:[\\w-]+ ){0,4}?';
  var BOTH = new RegExp('\\b' + CV + '\\b' + JOIN + LETTER + '\\b|\\b' + LETTER + '\\b' + JOIN + CV + '\\b');
  var NOT = /\b(not|dont|without|separate(ly)?|instead of|no need|link|url)\b/;
  // Help text after the question may say "do not share links", so only the words up to the match count.
  function clear(re, l) { var m = re.exec(l); return !!m && !NOT.test(l.slice(0, m.index + m[0].length)); }
  var PASTE = new RegExp('^(?:(?:please|kindly) )?(?:copy and paste|copy|paste|enter|type|insert|provide|add|put|write)\\b.{0,30}\\b' + CV + '\\b|^(?:your |full |text of )*' + CV + '(?:[ /]+' + CV + ')?(?: text| in full| here| below)?$');
  // Does an advert ask for the CV and the letter in one file?
  var ONE = /\b(one|single|same|1)\s+(\(\d\)\s*)?((ms|microsoft|pdf|word|combined|merged|\.?docx?|continuous)[\s-]+){0,3}(file|document|pdf|attachment)\b|\b(combine|combined|merge|merged)\b(\s+\w+){0,4}\s+(file|document|pdf|attachment|into|as)\b/;
  function oneFile(text) {
    var s = String(text || '').toLowerCase().replace(/\u00e9/g, 'e').replace(/[\u2018\u2019']/g, '').replace(/\s+/g, ' '), near = new RegExp('\\b' + CV + '\\b.{0,60}?\\b' + LETTER + '\\b|\\b' + LETTER + '\\b.{0,60}?\\b' + CV + '\\b', 'g'), m;
    while ((m = near.exec(s))) {
      var around = s.slice(Math.max(0, m.index - 70), m.index + m[0].length + 150);
      if (ONE.test(around) && !/\bseparate(ly)?\b|\b(not|dont|never)\b.{0,25}\b(combine|merge|one|single)/.test(around)) return true;
    }
    return false;
  }

  // Does an advert want a Word file and no PDF?
  function wordFile(text) {
    var s = String(text || '').toLowerCase().replace(/\s+/g, ' '), re = /(\b(ms|microsoft)[\s-]*word|\bword)[\s-]+(format|document|file|doc|version)\b|\.docx?\b[\s-]*(format|file)?/g, m;
    while ((m = re.exec(s))) {
      var before = s.slice(Math.max(0, m.index - 110), m.index), after = s.slice(m.index + m[0].length, m.index + m[0].length + 45);
      if (/\b(cv|cvs|resume|r\u00e9sum\u00e9|curriculum|letter|applications?|statement)\b/.test(before) && !/\bpdf\b/.test(before + after) && !/\b(not|never|knowledge|proficien\w*|skills?|abilit\w*|experience)\b/.test(before.slice(-60))) return true;
    }
    return false;
  }

  // "State your notice period" is an instruction, not a question about a state.
  function verbs(l) { return l.replace(/\b(kindly |please )?state (your|the|why|how|any|if|whether|when|what|which|clearly|briefly|below|here|in|a|all|expected|current|preferred)\b(?! of (origin|residence))/g, '$2'); }
  // "Make reference to your results" and "reference number" are not about a referee.
  function noCite(l) { return l.replace(/\breference (to|number|no|code|id)\b/g, ' '); }
  function keyOf(f) {
    var l = noCite(verbs(norm(f.label))), s = noCite(norm(f.section));
    if (f.kind === 'secret') return 'never';
    if (RULES[0][1].test(l)) return 'never';
    if (f.kind === 'tick' && (RULES[1][1].test(l) || /\b(agree|accept|confirm|consent|terms)\b/.test(l))) return 'consent';
    // "I agree" can also be a list with nothing but yes in it.
    if ((f.kind === 'one' || f.kind === 'many' || f.kind === 'combo' || f.kind === 'select') && agrees(f)) return 'consent';
    if (f.kind === 'file') {
      if (clear(BOTH, l)) return 'fileBoth';
      if (/cover(ing)? letter|motivation/.test(l) && !/\b(cv|resume)\b/.test(l)) return 'fileLetter';
      if (/\b(cv|resume|curriculum|r sum )\b/.test(l) || /r\u00e9sum\u00e9/i.test(f.label)) return 'fileCv';
      return 'fileOther';
    }
    if (f.kind === 'text' && clear(BOTH, l)) return 'both';
    if (f.kind === 'text' && f.type === 'textarea' && clear(PASTE, l)) return 'cvText';
    if (/^ref(eree)?s? ?\d?\b|\brefer(ee|ence)s?\b/.test(l) && !/how did|referred by|referral/.test(l) || /\brefer(ee|ence)s?\b/.test(s)) return 'referee';
    if (/^if\b.{0,60}\b(other|yes|no|so|specify|state|selected|chose|applicable|enter|provide|explain|give|share)\b/.test(l) && !/\bif (you are )?employed\b/.test(l)) return 'follow';
    if (/\b(former|previous|current|past|existing)( \w+){0,4} (staff|employee)\b|\b(ever|previously) (been )?(work|employ|applied|volunteer)\w*|\breferred\b|\b(relative|family member|friend)s? (work|in|at|employ)|\bright to work\b|\b(require|need)\b.{0,20}\bsponsor|\bconflict of interest\b|\bprimary assignment\b|\bppa\b/.test(l)) return 'yourself';
    if (/\bpreferred\b.{0,30}\b(location|cent(re|er)|venue|date|time)\b/.test(l) || /\bemail (updates|alerts|newsletter)\b|\breceive\b.{0,40}\b(updates|newsletter|email)/.test(l)) return 'yourself';
    if (/^(any )?(other|further|additional) (comments?|remarks?|information|notes?)\b/.test(l)) return 'follow';
    if (/\b(birth|dob)\b/.test(l) && /\b(day|month|year|dd|mm|yyyy)$/.test(l) && !/(dd|mm).{0,2}(mm|dd|yy)/.test(l)) return 'dobPart';
    if (OTHER_PERSON.test(l) || OTHER_PERSON.test(s)) return 'other';
    if (/\b(address )?line ?[23]\b|^address ?[23]$|\bzip\b|\bpostal code\b|\barea code\b/.test(l)) return 'code'; // the second line of an address, and codes most people here do not use
    // "State" alone: the words above it say which one.
    if (/^(your )?(state|region|province|county)( ?\/ ?(state|province|region|county))*$/.test(l)) { if (/origin|indigen/.test(s)) return 'stateOrigin'; if (l.indexOf('/') > 0 || /residen|address|location|contact|\bliv(e|ing)\b/.test(s)) return 'stateHome'; }
    for (var i = 0; i < RULES.length; i++) if (RULES[i][1].test(l) && !(RULES[i][2] && RULES[i][2].test(l))) return RULES[i][0];
    var au = { 'given-name': 'firstName', 'family-name': 'lastName', name: 'fullName', email: 'email', tel: 'phone', 'street-address': 'address', 'address-level2': 'city', 'address-level1': 'stateHome', bday: 'dob', 'country-name': 'country', sex: 'gender' }[f.auto];
    if (au && l.length < 40) return au;
    if (l.length < 3 && f.type === 'email') return 'email';
    if (l.length < 3 && f.type === 'tel') return 'phone';
    return '';
  }

  // A plain box such as "Phone number" can be filled by rule. A real question ("How many years have you done this exact
  // role?") has to be read and understood, so the AI gets it first and the rule is only the spare.
  var FILLER = /^(what|is|are|was|your|you|the|a|an|do|does|have|has|please|kindly|enter|select|choose|provide|give|type|in|of|to|and|or|for|current|full|optional|required|e\.?g\.?|number|no)$/;
  function plain(f) {
    var raw = String(f.label || '').replace(/\([^)]*\)/g, ' ').trim(), w = verbs(norm(raw)).split(' ').filter(function (x) { return x && !FILLER.test(x); });
    return w.length <= 4 && !/[?.!:]\s+\S+\s+\S/.test(raw) && !/\b(exact|this|similar|relevant|role|position|if|why|how would|describe|explain|example)\b/i.test(raw);
  }
  // Does this answer belong to this question at all? The last gate before anything is written on a form.
  function fits(f, text) {
    var l = norm(f.label), t = String(text || '').trim(), n = norm(t); if (!t) return false;
    if (f.kind !== 'text' && !(f.kind === 'combo' && !(f.options || []).length)) return true; // choices are checked against the list
    var place = Places.states.some(function (s) { return norm(s) === n || norm(s) + ' state' === n; });
    if (place && !/\b(state|region|province|where|location|located|live|living|reside|residence|origin|city|town|address|based|place|lga|area|from)\b/.test(verbs(l))) return false;
    if (/^when\b|\bnotice period\b|\bhow soon\b/.test(l) && !/\d|immediate|now|week|month|day|asap|soon|any ?time|today|january|february|march|april|may|june|july|august|september|october|november|december|\b(one|two|three|four|no|none)\b/.test(n)) return false;
    if (/^how many\b|^number of\b|\bhow many years\b/.test(l) && !/\d|\b(no|none|zero|one|two|three|four|five|six|seven|eight|nine|ten|less than)\b/.test(n)) return false;
    if (/^(link|url)\b|\b(link|url) (to|of|for)\b|\bpaste (a|the|your) link\b/.test(l) && !/https?:|www\.|[a-z0-9-]+\.[a-z]{2,}/i.test(t)) return false;
    if (/^(describe|explain|how would|how do|why|tell us|in words)\b/.test(l) && n.split(' ').length < 4) return false;
    return true;
  }

  // "See an example: 1. Illela 2. Tambuwal": an answer made only of the form's own example is no answer.
  function echo(f, text) {
    var m = /\b(examples?|e\.? ?g\b\.?|such as|for instance)(?![a-z])[\s:.,]*([\s\S]+)$/i.exec(String(f.label || '') + ' ' + (f.hint || '')), a = norm(text).replace(/[.:/]/g, ' ').split(/ +/).filter(function (w) { return w && !/^(\d+|and|or|the|a|in|state|town)$/.test(w); });
    if (!m || !a.length || a.length > 15) return false;
    var ex = ' ' + norm(m[2]).replace(/[.:/]/g, ' ').replace(/ +/g, ' ') + ' ';
    return a.every(function (w) { return ex.indexOf(' ' + w + ' ') >= 0; });
  }

  function agrees(f) { var o = (f.options || []).filter(function (x, i) { return x && !(f.blank && f.blank[i]); }); return o.length > 0 && o.length <= 2 && o.every(function (x) { return /\b(acknowledge|confirm|agree|consent|accept|understand|certify)\b/i.test(x); }); }

  // ---------- picking from a list ----------
  function same(a, b) { return norm(a) === norm(b); }
  function word(hay, needle) { return (' ' + norm(hay).replace(/[/.:]/g, ' ').replace(/ +/g, ' ') + ' ').indexOf(' ' + norm(needle).replace(/[/.:]/g, ' ').replace(/ +/g, ' ') + ' ') >= 0; }
  var KIND = {
    qualification: [
      ['phd', /\bph\.? ?d\b|doctor(ate|al)|\bd\.?phil/], ['msc', /\bm\.? ?sc\b|\bmaster|\bmba\b|\bm\.? ?a\b|\bm\.? ?eng\b|\bm\.? ?ed\b|post ?graduate degree/], ['pgd', /\bpgd\w?\b|post ?graduate diploma/],
      ['hnd', /\bh\.?n\.?d\b|higher national/], ['bsc', /\bb\.? ?sc\b|bachelor|first degree|\bb\.? ?a\b|\bb\.? ?eng\b|\bb\.? ?tech\b|\bb\.? ?ed\b|\bll\.? ?b\b|\bmbbs\b|university degree|\bundergraduate\b|^degree\b/],
      ['nce', /\bn\.?c\.?e\b|college of education/], ['ond', /\bo\.?n\.?d\b|\bn\.?d\b|ordinary national|national diploma|^diploma\b/], ['ssce', /\bssce\b|\bwaec\b|\bwassce\b|\bneco\b|o ?.?level|secondary|high school|\bnabteb\b/],
      ['trade', /trade|vocation|technical cert|artisan/], ['primary', /primary|fslc|first school/]
    ],
    grade: [
      ['first', /\b(first|1st)\b/], ['2:1', /upper|2 ?[:.] ?1|\b21\b/], ['2:2', /lower|2 ?[:.] ?2|\b22\b/], ['third', /\b(third|3rd)\b/], ['pass', /\bpass\b/],
      ['distinction', /distinction/], ['credit', /credit|merit/]
    ],
    nysc: [
      ['notyet', /\bnot (yet|completed|started|done|served)|\byet to|\bno\b|awaiting/], ['exempt', /exempt|exclu|not applicable|\bn\/?a\b/], ['serving', /serving|ongoing|in progress|current/], ['done', /complet|discharg|done|served|\byes\b|finished/]
    ],
    marital: [['single', /single|never/], ['married', /married/], ['divorced', /divorc|separat/], ['widowed', /widow/]],
    gender: [['female', /\bfemale\b|\bwoman\b|^f$/], ['male', /\bmale\b|\bman\b|^m$/]]
  };
  function kindOf(list, text) { text = String(text || '').toLowerCase(); for (var i = 0; i < KIND[list].length; i++) if (KIND[list][i][1].test(text)) return KIND[list][i][0]; return ''; }
  // Upper and lower credit are HND/OND words for the same idea as 2:1 and 2:2, and forms often list both.
  function pickKind(options, list, want, hintText) {
    var hits = []; options.forEach(function (o, i) { if (kindOf(list, o) === want) hits.push(i); });
    if (hits.length > 1 && hintText) {
      var cr = /credit/i.test(hintText), h2 = hits.filter(function (i) { return /credit/i.test(options[i]) === cr; });
      if (h2.length) return h2[0];
      var ex = hits.filter(function (i) { return same(options[i], hintText); }); if (ex.length) return ex[0];
    }
    // One choice can cover two answers: "HND/BSC".
    if (!hits.length && want) { var re = KIND[list].filter(function (k) { return k[0] === want; })[0]; options.forEach(function (o, i) { if (re && /[\/,&]| or /i.test(o) && String(o).split(/[\/,&]| or /i).some(function (x) { return kindOf(list, x) === want; })) hits.push(i); }); }
    return hits.length ? hits[0] : -1;
  }
  function pickText(options, wants) {
    var i, w;
    for (w = 0; w < wants.length; w++) for (i = 0; i < options.length; i++) if (wants[w] && same(options[i], wants[w])) return i;
    for (w = 0; w < wants.length; w++) for (i = 0; i < options.length; i++) if (wants[w] && norm(wants[w]).length > 2 && word(options[i], wants[w])) return i;
    for (w = 0; w < wants.length; w++) for (i = 0; i < options.length; i++) if (options[i] && norm(options[i]).length > 3 && word(wants[w], options[i])) return i;
    return -1;
  }
  // Local governments are spelt many ways: Nasarawa and Nassarawa, Birnin Gwari and Birnin-Gwari.
  function squash(x) { return norm(x).replace(/[^a-z]/g, '').replace(/h/g, '').replace(/(.)\1+/g, '$1').replace(/i$/, 'y'); }
  function pickSpelling(options, want) {
    var i = pickText(options, [want]); if (i >= 0) return i;
    var hits = []; options.forEach(function (o, k) { if (o && squash(o) === squash(want)) hits.push(k); });
    return hits.length === 1 ? hits[0] : -1;
  }
  function pickNumber(options, n) { // "1-3 years", "5+", "Less than 1 year", "18 - 25"
    for (var i = 0; i < options.length; i++) {
      var o = norm(options[i]).replace(/ to /g, '-').replace(/\s*[-\u2013]\s*/g, '-'), raw = String(options[i]).toLowerCase(), m;
      if ((m = raw.match(/(\d+)\s*(?:-|\u2013|to|and)\s*(\d+)/)) && n >= +m[1] && n <= +m[2]) return i;
      if ((m = raw.match(/(?:less than|below|under|<)\s*(\d+)/)) && n < +m[1]) return i;
      if ((m = raw.match(/(?:more than|above|over|>)\s*(\d+)/)) && n > +m[1]) return i;
      if ((m = raw.match(/(\d+)\s*(?:\+|(?:years? )?(?:and|or) (?:above|more|over))/)) && n >= +m[1]) return i;
      if ((m = raw.match(/^\D*(\d+)\D*$/)) && !/less|below|under|more|above|over|\+|</.test(raw) && +m[1] === n) return i;
      if (n === 0 && /^(none|no experience|nil|0)/.test(o)) return i;
    }
    return -1;
  }

  // ---------- the person ----------
  var QUAL = { phd: 'PhD', msc: 'M.Sc.', pgd: 'PGD', bsc: 'B.Sc.', hnd: 'HND', nce: 'NCE', ond: 'OND', ssce: 'SSCE', trade: 'Trade certificate', primary: 'Primary school certificate' };
  var RANK = ['phd', 'msc', 'pgd', 'bsc', 'hnd', 'nce', 'ond', 'ssce', 'trade', 'primary'];
  function eduKind(e) { return kindOf('qualification', e.qual) || ''; }
  // A course that is still going on does not count as a certificate they hold.
  function unfinished(e) {
    var y = new Date().getFullYear(), now = Jobs.iso(new Date()).slice(0, 7), to = String(e.to || '');
    return /\b(in view|in progress|on ?going|awaiting|current(ly)?|pending|not yet)\b/i.test(e.grade + ' ' + e.qual) || (to ? to.slice(0, 4) > String(y) || to.length > 4 && to > now : +String(e.from || 0).slice(0, 4) > y - 5);
  }
  function topEdu(me) {
    var all = me.edu || [], done = all.filter(function (e) { return !unfinished(e); });
    return (done.length ? done : all).slice().sort(function (a, b) { var x = RANK.indexOf(eduKind(a)), y = RANK.indexOf(eduKind(b)); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); })[0] || null;
  }
  function ym(s) { var m = String(s || '').match(/(\d{4})(?:-(\d\d))?/); return m ? +m[1] * 12 + (m[2] ? +m[2] - 1 : 6) : null; }
  // Months worked, counting overlapping jobs once. Null when any job has no dates.
  function months(me) {
    var now = new Date(), end = now.getFullYear() * 12 + now.getMonth(), spans = [];
    for (var i = 0; i < (me.work || []).length; i++) {
      var w = me.work[i], a = ym(w.from), b = w.now ? end : ym(w.to);
      if (a === null || b === null || b < a) return null;
      spans.push([a, b]);
    }
    spans.sort(function (x, y) { return x[0] - y[0]; });
    var total = 0, last = -1;
    spans.forEach(function (s) { var from = Math.max(s[0], last); if (s[1] > from) { total += s[1] - from; last = s[1]; } });
    return total;
  }
  function age(me) {
    if (!me.dob) return null;
    var d = new Date(me.dob + 'T12:00:00'), n = new Date();
    if (isNaN(d)) return null;
    var a = n.getFullYear() - d.getFullYear();
    if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--;
    return a;
  }
  function local(p) { var d = String(p || '').replace(/\D/g, ''); return d.indexOf('234') === 0 ? '0' + d.slice(3).replace(/^0/, '') : d; }
  function phone(p, f) {
    var l = local(p), h = (f.label + ' ' + (f.hint || '')).toLowerCase();
    if (/^0\d{10}$/.test(l) && (/\+234|country code|international/.test(h) || (f.max && f.max >= 13 && /\+/.test(h)))) return '+234' + l.slice(1);
    if (f.type === 'number') return l;
    return l || p;
  }
  function date(isoDay, f) {
    if (!isoDay) return '';
    if (f.type === 'date') return isoDay;
    var p = isoDay.split('-'), h = (f.hint + ' ' + f.label).toLowerCase();
    if (/yyyy[^a-z0-9]mm?[^a-z0-9]dd?\b/.test(h)) return isoDay;
    if (/\bmm?[^a-z0-9]dd?[^a-z0-9]yyyy/.test(h)) return [p[1], p[2], p[0]].join('/');
    return [p[2], p[1], p[0]].join(/dd-mm/.test(h) ? '-' : '/');
  }
  function stateNames(s) { return s === 'FCT Abuja' ? ['FCT Abuja', 'Abuja', 'FCT', 'Federal Capital Territory', 'Abuja FCT'] : [s, s + ' State']; }

  // What we would answer: { text, wants: [option words], pick: fn(options) }
  function answer(key, f, me, ctx) {
    var e = topEdu(me), w = (me.work || [])[0], n;
    switch (key) {
      case 'firstName': return T(me.first);
      case 'middleName': return T(me.middle);
      case 'lastName': return T(me.last);
      case 'fullName': return T(/surname (first|then)/.test(norm(f.label + ' ' + f.hint)) ? [me.last, me.first, me.middle].filter(Boolean).join(' ') : [me.first, me.middle, me.last].filter(Boolean).join(' '));
      case 'email': return T(me.email);
      case 'phone': return T(me.phone && phone(me.phone, f));
      case 'whatsapp': return /do you|have a|number same/.test(norm(f.label)) ? null : T((me.whatsapp || me.phone) && phone(me.whatsapp || me.phone, f), !me.whatsapp);
      case 'linkedin': return T(me.linkedin);
      case 'website': return /\b(twitter|facebook|instagram|github)\b/.test(norm(f.label)) && !/\b(website|portfolio)\b/.test(norm(f.label)) ? null : T(me.website, true);
      case 'nin': return T(me.nin);
      case 'gender': return me.gender ? { text: me.gender === 'female' ? 'Female' : 'Male', pick: function (o) { return pickKind(o, 'gender', me.gender); } } : null;
      case 'dob': return T(date(me.dob, f));
      case 'dobPart': {
        if (!me.dob) return null;
        var bp = me.dob.split('-'), part = /(month|mm)$/.test(norm(f.label)) ? 1 : /(year|yyyy)$/.test(norm(f.label)) ? 0 : 2, num = +bp[part], mon = MONTH[bp[1] - 1];
        return { text: part === 1 && f.max === 2 || part === 2 ? bp[part] : String(num), pick: function (o) { for (var k = 0; k < o.length; k++) { var x = norm(o[k]); if (x && (/^\d+$/.test(x) ? +x === num : part === 1 && x.slice(0, 3) === mon)) return k; } return -1; } };
      }
      case 'age': n = age(me); return n === null ? null : { text: String(n), pick: function (o) { return pickNumber(o, n); } };
      case 'marital': return me.marital ? { text: me.marital.charAt(0).toUpperCase() + me.marital.slice(1), pick: function (o) { return pickKind(o, 'marital', me.marital); } } : null;
      case 'nationality': return { text: me.nationality || 'Nigerian', wants: [me.nationality, 'Nigerian', 'Nigeria'], yes: /are you|do you/.test(norm(f.label)) && /nigerian/i.test(me.nationality || '') ? /nigeria/.test(norm(f.label)) : undefined };
      case 'country': if (/\b(origin|birth|citizenship)\b/.test(norm(f.label)) && !/nigeria/i.test(me.nationality || 'Nigerian')) return null;
        return { text: 'Nigeria', wants: ['Nigeria'], check: true };
      case 'stateOrigin': return me.stateOrigin ? { text: me.stateOrigin, wants: stateNames(me.stateOrigin) } : null;
      case 'stateHome': return me.stateHome ? { text: me.stateHome, wants: stateNames(me.stateHome) } : null;
      case 'lga': return me.lga && !(/residen|live|resid/.test(norm(f.label + ' ' + f.section)) && me.stateHome && me.stateOrigin && me.stateHome !== me.stateOrigin) ? { text: me.lga, pick: function (o) { return pickSpelling(o, me.lga); }, check: /residen|live/.test(norm(f.label)) } : null;
      case 'city': if (/\bcountry\b/.test(norm(f.hint || ''))) return { text: 'Nigeria', wants: ['Nigeria'], check: true }; // "Current location: Choose a country"
        return me.city || me.stateHome ? { text: [me.city, me.stateHome].filter(Boolean).filter(function (x, i, a) { return a.indexOf(x) === i; }).join(', '), wants: [me.city].concat(me.stateHome ? stateNames(me.stateHome) : []), short: me.city, check: !me.city } : null;
      case 'address': return T(me.address);
      case 'qualification': return e ? { text: e.qual + (e.course && f.kind === 'text' ? ' ' + e.course : ''), pick: function (o) { var i = pickText(o, [e.qual]); return i >= 0 ? i : pickKind(o, 'qualification', eduKind(e)); } } : null;
      case 'school': return e ? T(e.school) : null;
      case 'course': return e && e.course ? T(f.kind === 'text' && /\b(degree|qualification)\b/.test(norm(f.label)) ? e.qual + ' ' + e.course : e.course) : null;
      case 'gradYear': return e && e.to ? { text: f.type === 'date' ? '' : String(e.to).slice(0, 4), wants: [String(e.to).slice(0, 4)] } : null;
      case 'grade': return e && e.grade ? { text: e.grade, pick: function (o) { return pickKind(o, 'grade', kindOf('grade', e.grade), e.grade); } } : null;
      case 'nysc': {
        if (!me.nysc) return null;
        var full = { done: 'Completed', exempt: 'Exempted', serving: 'Currently serving', notyet: 'Not yet' }[me.nysc];
        return { text: full, pick: function (o) {
          var yn = o.filter(Boolean).length <= 3 && pickText(o, ['Yes']) >= 0 && !o.some(function (x) { return /exempt|serving|discharg/i.test(x); });
          if (yn) return me.nysc === 'exempt' && !/exempt/.test(norm(f.label)) ? -1 : pickText(o, [me.nysc === 'done' || me.nysc === 'exempt' ? 'Yes' : 'No']);
          return pickKind(o, 'nysc', me.nysc);
        } };
      }
      case 'nyscYear': return T(me.nyscYear);
      case 'salary': { // A monthly naira figure must not go in a box that wants dollars or a yearly sum.
        var sl = norm(f.label + ' ' + (f.hint || '')), raw = f.label + ' ' + (f.hint || ''), sv = String(me.salary || '');
        if (/\b(usd|dollars?|gbp|eur|euros?)\b/.test(sl) || /[$\u20ac\u00a3]/.test(raw)) { if (!/usd|\$|dollar|gbp|eur|\u20ac|\u00a3/i.test(sv)) return null; }
        if (/\b(annual|annually|yearly|per annum|per year)\b/.test(sl) && !/annual|year|annum/i.test(sv)) return null;
        if (/\b(monthly|per month)\b/.test(sl) && /annual|year|annum/i.test(sv)) return null;
      }
      return me.salary ? { text: f.type === 'number' ? String(me.salary).replace(/\D/g, '') : me.salary, wants: [me.salary], check: true } : null;
      case 'notice': return me.notice && f.type !== 'date' ? { text: me.notice, wants: [me.notice], check: true } : null;
      case 'relocate': return me.relocate ? { text: me.relocate === 'yes' ? 'Yes' : 'No', wants: [me.relocate === 'yes' ? 'Yes' : 'No'], check: true } : null;
      case 'years': n = months(me); return n === null ? null : { text: String(Math.floor(n / 12)), pick: function (o) { return pickNumber(o, Math.floor(n / 12)); }, check: true };
      case 'jobTitle': return w ? T(w.title) : null;
      case 'employer': return w ? T(w.org) : null;
      case 'position': return ctx.job && !/^\d+ jobs/.test(ctx.job.title) ? { text: ctx.job.title, wants: [ctx.job.title], check: true } : null;
      case 'source': {
        var site = ctx.source || '';
        return site ? { text: site, pick: function (o) {
          var i = pickText(o, [site]); if (i >= 0) return i;
          for (i = 0; i < o.length; i++) if (/\bjob ?(board|(career )?web ?site|site|portal)|\bjobs? (web ?sites?|sites?)|online job/i.test(o[i]) && !/\b(our|company|staff)\b/i.test(o[i])) return i;
          return pickText(o, ['Internet', 'Online', 'Internet search', 'Web search']);
        }, check: true } : null;
      }
      case 'letter': return f.kind === 'text' && ctx.letter ? { text: ctx.letter, check: true } : null;
      case 'cvText': return ctx.cvText ? { text: ctx.cvText, check: true } : null;
      case 'both': return ctx.cvText && ctx.letter ? { text: ctx.letter.replace(/\b(CV|résumé|resume) is attached\b/i, '$1 is below') + '\n\nCURRICULUM VITAE\n\n' + ctx.cvText, check: true } : null;
      case 'languages': return (me.languages || []).length ? { text: me.languages.join(', '), many: me.languages, check: /proficien|fluent|level/.test(norm(f.label)) } : null;
      case 'skills': return (me.skills || []).length ? { text: me.skills.join(', '), check: true } : null;
    }
    return null;
  }
  var MONTH = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  function T(v, check) { return v ? { text: String(v), wants: [String(v)], check: check } : null; }

  var PAPER = { letter: 1, both: 1, cvText: 1 }; // answered with the CV and letter made for this job
  function qkey(label) { return norm(label).slice(0, 160); }

  // Turns a value into something the page filler can do, or null when it does not fit the field.
  function shape(f, a) {
    var o = f.options || [], i;
    if (f.kind === 'text') {
      var v = a.short && /^(city|town)$/.test(norm(f.label)) ? a.short : a.text;
      if (!v) return null;
      if (f.type === 'number' && !/^\d+(\.\d+)?$/.test(v)) return null;
      if (f.type === 'date' && !/^\d{4}-\d\d-\d\d$/.test(v)) return null;
      if (/^(month|week|time|datetime-local)$/.test(f.type)) return null;
      var cut = PAPER[a.key] && f.max && v.length > f.max;
      if (f.max && v.length > f.max) { if (v.length < 60) return null; v = v.slice(0, f.max); v = v.slice(0, Math.max(v.lastIndexOf('.') + 1, v.lastIndexOf(' '))); }
      if (f.type !== 'textarea') v = v.replace(/\s*\n+\s*/g, ' ');
      return cut ? { id: f.id, value: v, check: true, note: t('b_cut') } : { id: f.id, value: v, check: a.check };
    }
    if (f.kind === 'combo' && !o.length) return a.text ? { id: f.id, pick: [], text: a.short || a.text, check: a.check } : null;
    if (f.kind === 'tick') return null;
    if (a.many && (f.kind === 'many' || f.kind === 'multi')) {
      var p = []; a.many.forEach(function (x) { var k = pickText(o, [x]); if (k >= 0 && p.indexOf(k) < 0) p.push(k); });
      return p.length ? { id: f.id, pick: p, check: a.check } : null;
    }
    if (a.many && f.kind === 'combo') { i = pickText(o, a.many); return i >= 0 ? { id: f.id, pick: [i], check: true } : null; }
    if (a.yes !== undefined) { i = pickText(o, [a.yes ? 'Yes' : 'No']); if (i >= 0) return { id: f.id, pick: [i], check: a.check }; }
    var opts = o.map(function (x, k) { return f.blank && f.blank[k] ? '' : x; });
    i = a.pick ? a.pick(opts) : pickText(opts, a.wants || [a.text]);
    return i >= 0 && opts[i] ? { id: f.id, pick: [i], check: a.check } : null;
  }

  window.Match = {
    oneFile: oneFile, wordFile: wordFile, firm: firm, norm: norm, noCite: noCite, plain: plain, fits: fits, echo: echo, detail: detail, qkey: qkey, keyOf: keyOf, kindOf: kindOf, shape: shape, topEdu: topEdu, unfinished: unfinished, months: months, age: age, eduKind: eduKind, QUAL: QUAL, RANK: RANK, pickText: pickText, localPhone: local,
    // Sorts the page's questions: plan = ready answers, ask = for the AI, need = only the person can answer.
    plan: function (fields, me, ctx) {
      var out = { plan: [], ask: [], need: [], files: [], danger: false, spare: {}, why: {} }, refN = {}, put = function (x) { out.plan.push(x); }, fit = function (f, a) { return a && (a.pick || fits(f, a.value || a.text)) ? a : null; };
      fields.forEach(function (f) {
        if (f.kind === 'secret') return;
        if (f.doc || f.kind === 'file' && f.docOf != null) return; // the kind of document is chosen first, then the file: Form does these in turn
        // Already answered. A menu may show a first choice nobody made, so only skip menus we or the person set.
        if (f.value && (f.done || f.touched || f.kind !== 'select' && f.kind !== 'drop')) return;
        var key = keyOf(f);
        if (key === 'never') { out.danger = true; out.need.push(f); return; }
        if (key !== 'consent' && key !== 'private' && key !== 'follow' && key !== 'code' && !PAPER[key] && key !== 'yourself' && (Open.kind(f) || f.type === 'textarea' && f.label.length > 120)) { // a whole paragraph is never a question for one word from the profile // "Why are you applying for this role?" is not a question about the role's name
          var mine = Memory.recall(f, ctx.job), ms = mine && fit(f, shape(f, { text: mine.text, check: true }));
          if (ms) out.plan.push(ms); else out.ask.push(f);
          return;
        }
        if (key === 'consent') { out.need.push(f); return; }
        // What they answered themselves the last time a form asked this comes first.
        var old = f.kind === 'file' || f.kind === 'tick' ? null : Memory.recall(f, ctx.job);
        if (key === 'private') { var ps = old && shape(f, { text: old.text, wants: [old.text], many: old.text.split('; '), check: true }); if (ps) out.plan.push(ps); else out.need.push(f); return; }
        if (key === 'code' && old) { var cs = shape(f, { text: old.text, wants: [old.text], check: true }); if (cs) { out.plan.push(cs); return; } }
        if (key === 'follow' || key === 'code') { if (f.required) out.need.push(f); return; } // "If yes, explain": depends on another answer
        if (f.kind === 'file') { out.files.push({ f: f, what: { fileCv: 'cv', fileLetter: 'letter', fileBoth: 'both' }[key] || '' }); return; }
        var a = null, s = null, mem = old && { text: old.text, wants: [old.text], many: old.text.split('; '), check: !old.sure };
        if (mem && old.sure) s = fit(f, shape(f, mem));
        if (!s) {
          if (key === 'referee') a = referee(f, me, refN);
          else if (key && key !== 'other') a = answer(key, f, me, ctx);
          if (a) { a.key = key; s = fit(f, shape(f, a)); }
          // Not a plain box: let the AI read the whole question. What the rule found waits as a spare.
          if (ctx.ai && !plain(f) && key !== 'referee' && key !== 'other' && !PAPER[key] && f.kind !== 'tick') { if (s) out.spare[f.id] = { id: s.id, value: s.value, pick: s.pick, text: s.text, check: true }; out.ask.push(f); return; }
        }
        if (!s && mem) s = fit(f, shape(f, mem));
        if (s) { if (!plain(f) && f.kind === 'text') s.check = true; put(s); return; }
        // Facts about the person that we do not have must come from the person, not from the AI.
        if (key && ['letter', 'both', 'cvText', 'years', 'skills', 'jobTitle'].indexOf(key) < 0) { if (a && f.kind !== 'text') out.why[f.id] = 'choice'; out.need.push(f); return; } // we know it, but it is not among the page's choices
        if (f.kind === 'tick') { out.need.push(f); return; }
        out.ask.push(f);
      });
      return out;
    }
  };
  // The AI may say "this asks for their phone number". The number itself is filled in here and never leaves the phone.
  var DETAILS = ['firstName', 'middleName', 'lastName', 'fullName', 'email', 'phone', 'whatsapp', 'linkedin', 'website', 'address', 'city', 'stateHome', 'stateOrigin', 'lga', 'country', 'nationality', 'gender', 'dob', 'age', 'marital', 'salary', 'notice', 'relocate', 'qualification', 'school', 'course', 'gradYear', 'grade', 'nysc', 'nyscYear', 'jobTitle', 'employer', 'position', 'source'];
  function detail(key, f, me, ctx) { if (DETAILS.indexOf(key) < 0) return null; var a = answer(key, f, me, ctx), s = a && shape(f, a); return s && (s.pick || fits(f, s.value || s.text)) ? s : null; }
  function referee(f, me, seen) {
    var l = norm(f.label), what = /mail/.test(l) ? 'email' : /phone|number|mobile|tel|contact/.test(l) ? 'phone' : /organi[sz]ation|company|employer|place/.test(l) ? 'org' : /position|title|designation|occupation|relation/.test(l) ? 'role' : /name/.test(l) ? 'name' : '';
    var refs = me.refs || [];
    if (refs[0] && /\b(and|&|with|plus)\b/.test(l) && f.kind === 'text') { var whole = /\b(name|refer\w+)\b.*\b(and|&|with|plus)\b.*\b(contact|phone|number|email|address)/.test(l); if (whole) { var w0 = refs[(seen.whole = (seen.whole || 0) + 1) - 1]; return w0 ? T([w0.name, w0.role, w0.org, w0.phone, w0.email].filter(Boolean).join(', ')) : null; } }
    if (!what) return f.type === 'textarea' && refs.length ? T(refs.map(function (r) { return [r.name, r.role, r.org, r.phone, r.email].filter(Boolean).join(', '); }).join('\n')) : null;
    var m = (l + ' ' + norm(f.section)).match(/\b([123]|one|two|three|first|second|third)\b/), n = m ? { one: 1, first: 1, two: 2, second: 2, three: 3, third: 3 }[m[1]] || +m[1] : (seen[what] = (seen[what] || 0) + 1);
    var r = refs[n - 1];
    return r && r[what] ? T(r[what]) : null;
  }
})();
