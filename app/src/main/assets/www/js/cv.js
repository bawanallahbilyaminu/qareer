// Reads the person's own CV file on the phone. Nothing is uploaded here.
(function () {
  function bytes(b64) { var s = atob(b64), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }

  async function pdfText(u) {
    await window.LIBS; pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    // isEvalSupported off: a harmful font inside a PDF must not be able to run code.
    var doc = await pdfjsLib.getDocument({ data: u, isEvalSupported: false, disableFontFace: true }).promise, out = [];
    for (var p = 1; p <= Math.min(doc.numPages, 12); p++) {
      var c = await (await doc.getPage(p)).getTextContent(), y = null, line = '';
      c.items.forEach(function (it) {
        var ny = Math.round(it.transform[5]);
        if (y !== null && Math.abs(ny - y) > 3) { out.push(line); line = ''; }
        line += it.str; y = ny;
        if (it.hasEOL) { out.push(line); line = ''; y = null; }
      });
      out.push(line);
    }
    doc.destroy();
    return out.join('\n');
  }
  function docxText(u) {
    var z = fflate.unzipSync(u, { filter: function (f) { return /^word\/(document|header\d*|footer\d*)\.xml$/.test(f.name) && f.originalSize < 20000000; } });
    if (!z['word/document.xml']) throw new Error('not a Word file');
    var keys = Object.keys(z).sort(function (a, b) { return /header/.test(a) ? -1 : /header/.test(b) ? 1 : /footer/.test(a) ? 1 : -1; });
    return keys.map(function (k) {
      var x = new TextDecoder().decode(z[k]).replace(/<w:tab\/>/g, '\t').replace(/<w:br[^>]*\/>/g, '\n').replace(/<\/w:p>/g, '\n').replace(/<\/w:tc>/g, '\t').replace(/<[^>]+>/g, '');
      var t = document.createElement('textarea'); t.innerHTML = x.replace(/</g, '&lt;'); return t.value;
    }).join('\n');
  }
  // Word and PDF files draw bullets with private symbols that show as empty boxes everywhere else.
  function tidy(t) { return t.replace(/\r/g, '').replace(/[\ue000-\uf8ff\u25a0-\u25ff\u2610-\u2612\u27a2\u2756\u2713\u2714\ufffd]/g, '\u2022').replace(/[\u200b-\u200f\ufeff]/g, '').replace(/[ \u00a0]+/g, ' ').split('\n').map(function (l) { return l.trim(); }).join('\n').replace(/\n{3,}/g, '\n\n').trim(); }

  var HEAD = {
    work: /^(work|working|professional|employment|job|career|relevant)?\s*(experiences?|history|employment)( history)?\s*:?$/i, edu: /^(education|educational|academic)( (background|qualifications?|history|and qualifications?|institutions? attended.*|record))*( with dates?)?\s*:?$|^(schools?|institutions?) attended.*$/i,
    skills: /^(key |core |technical |professional |soft |computer )?(skills|competenc(e|ies))( (and|&) \w+)*\s*:?$/i, certs: /^(professional )?(certifications?|certificates?|trainings?|courses|licen[sc]es)( (and|&|obtained|attended) ?\w*)*\s*:?$/i,
    languages: /^languages?( spoken| proficiency)?\s*:?$/i, about: /^(career |professional |personal )?(summary|profile|objectives?|statement|about me)\s*:?$/i, refs: /^refer(ees?|ences?)\s*:?$/i, other: /^(hobbies|interests|personal (data|information|details)|bio ?-?data|achievements?|awards?|volunteer.*|publications?|contact.*)\s*:?$/i
  };
  var SCHOOL = /((?:[A-Z][\w'.&]*,? |of |and |the ){0,7}(?:University|Polytechnic|Poly|College|School|Institute|Academy)\b(?:(?: of| for)(?: [A-Z][\w']*| and)+|(?: [A-Z][\w']+){0,3})?)/;
  // One school per qualification. Its lines run from the previous qualification to the next one.
  function schools(a) {
    var at = [], out = [];
    a.forEach(function (l, i) { if (Match.kindOf('qualification', l) && !(SCHOOL.test(l) && !/\b(b\.?sc|hnd|ond|nce|waec|ssce|neco|m\.?sc|diploma|degree)\b/i.test(l) && i > 0 && at.length)) at.push(i); });
    at.slice(0, 6).forEach(function (i, n) {
      var l = a[i], k = Match.kindOf('qualification', l), own = SCHOOL.test(l), before = !own && n === 0 && i > 0 && SCHOOL.test(a[i - 1]) || !own && n > 0 && i - 1 > at[n - 1] && SCHOOL.test(a[i - 1]) && !(at[n + 1] === undefined ? a.slice(i + 1) : a.slice(i + 1, at[n + 1])).some(function (x) { return SCHOOL.test(x); });
      if (out.some(function (e) { return e.qual === Match.QUAL[k]; })) return;
      var end = at[n + 1] === undefined ? a.length : at[n + 1], text = a.slice(before ? i - 1 : i, Math.min(end, i + 4)).join('\n');
      var yrs = text.match(/\b(19|20)\d\d\b/g) || [], sc = text.match(SCHOOL), gr = text.match(/(first class|second class (?:honou?rs )?\(?(?:upper|lower)(?: division)?\)?|third class|2[:.][12]|distinction|upper credit|lower credit|merit)/i);
      var bare = l.replace(sc ? sc[1] : '', '').replace(/\b(19|20)\d\d\b/g, '').replace(/\([^)]*\)/g, ' ');
      var co = bare.match(/\bin\s+([A-Z][A-Za-z&,\- ]{2,50})/) || bare.match(/(?:B\.? ?Sc\.?|B\.? ?A\.?|B\.? ?Ed\.?|B\.? ?Eng\.?|B\.? ?Tech\.?|LL\.?B\.?|M\.? ?Sc\.?|HND|OND|NCE|ND|PGD|Diploma)\s*[:,\-\u2013]?\s*([A-Z][A-Za-z& ]{3,45})/);
      out.push({ qual: Match.QUAL[k], course: co ? co[1].replace(/[\s,\-]+$/, '').trim() : '', school: sc ? sc[1].replace(/[\s,]+$/, '').trim() : '', grade: gr ? gr[1] : '', from: yrs.length > 1 ? yrs[0] : '', to: yrs.length ? yrs[yrs.length - 1] : '' });
    });
    return out;
  }
  var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  var DATE = '((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?,? ?(?:19|20)\\d\\d|\\d{1,2}\\/(?:19|20)\\d\\d|(?:19|20)\\d\\d)', RANGE = new RegExp('[(\\[]?\\s*' + DATE + '\\s*(?:-|\\u2013|\\u2014|to|till)+\\s*(' + DATE + '|present|now|date|till date|to date|current)\\s*[)\\]]?', 'i');
  function when(s) { var y = String(s).match(/(19|20)\d\d/), m = MON[String(s).slice(0, 3).toLowerCase()] || +(String(s).match(/^(\d{1,2})\//) || [])[1] || 0; return y ? y[0] + (m >= 1 && m <= 12 ? '-' + (m < 10 ? '0' : '') + m : '') : ''; }
  // Jobs are found by their dates. The words around the date give the job and the employer; the lines after it are the duties.
  var ROLE = /\b(officer|manager|specialist|analyst|engineer|developer|assistant|teacher|tutor|lecturer|coordinator|supervisor|accountant|nurse|consultant|administrator|technician|intern|trainee|lead|head|director|clerk|secretary|driver|representative|executive|associate|designer|writer|editor|volunteer|enumerator|facilitator|cashier|auditor|programmer|trainer|instructor|support)\b/i;
  function end(s) { return String(s || '').replace(/^[\s,;:.|\-\u2013]+|[\s,;:.|\-\u2013]+$/g, ''); }
  function jobs(a) {
    var out = [], bullet = /^[\s]*[\-\u2013\u2022\u25cf\uf0b7*\u2713\u27a2\u00a7]\s*/, cur = null, loose = [];
    a.forEach(function (l) {
      var m = l.match(RANGE);
      if (m) {
        var here = l.replace(m[0], ' ').replace(/^[\s,|\-\u2013:]+|[\s,|\-\u2013:]+$/g, ''), heads = [];
        if (cur && !here && cur.last) { heads = [cur.last]; cur.tasks.pop(); } else if (!cur) heads = loose.slice(-2);
        if (here) heads.push(here);
        var p = heads.join(' | ').split(/\s*\|\s*|\s+(?:at|with)\s+|\s*,\s+|\s+[\u2013\-]\s+/).filter(Boolean);
        if (p[1] && ROLE.test(p[1]) && !ROLE.test(p[0])) p = [p[1], p[0]].concat(p.slice(2)); // "SCA | IT Support Specialist": the employer came first
        cur = { title: end(p[0]).slice(0, 80), org: end(p[1]).slice(0, 90), place: '', from: when(m[1]), to: /\d/.test(m[2]) ? when(m[2]) : '', now: !/\d/.test(m[2]), tasks: [], last: '' };
        out.push(cur); loose = []; return;
      }
      if (!cur) { loose.push(l); return; }
      if (!cur.org && !cur.tasks.length && !bullet.test(l) && l.length < 80) { if (ROLE.test(l) && !ROLE.test(cur.title)) { cur.org = cur.title; cur.title = end(l); } else cur.org = end(l); return; }
      // The rest of a long duty that went over to the next line.
      var k = cur.tasks.length - 1;
      if (k >= 0 && !bullet.test(l) && cur.tasks[k].length > 30 && !/[.;!?]$/.test(cur.tasks[k]) && (/^[a-z(&]/.test(l) || /(,|&|\b(and|or|of|the|a|an|for|to|in|on|with|by|from|between|state|utilizing))$/i.test(cur.tasks[k]) || cur.tasks[k].length > 65 && !ROLE.test(l) && l !== l.toUpperCase())) { cur.tasks[k] += ' ' + l; cur.last = ''; return; }
      cur.last = bullet.test(l) || l.length > 90 ? '' : l;
      cur.tasks.push(l.replace(bullet, ''));
    });
    return out.slice(0, 8).map(function (j) { return { title: j.title, org: j.org, place: '', from: j.from, to: j.to, now: j.now, tasks: j.tasks.slice(0, 10).join('\n') }; });
  }

  // The CV as the AI may see it: without the lines that say who the person is and where they live, and without the referees.
  // The name, phone, email and address are read by guess() on the phone, and never leave it.
  function forAi(text) {
    var n = 0, skip = false, top = true, addr = false;
    return String(text || '').split('\n').filter(function (l) {
      var x = l.trim(), k = '', i; if (!x) return !skip;
      for (i in HEAD) if (HEAD[i].test(x)) { k = i; break; }
      if (k) { skip = k === 'refs'; top = false; addr = false; return !skip; }
      if (skip) return false;
      if (addr) { addr = false; if (!/:/.test(x)) return false; }
      if (/^(?:(?:contact|home|residential|permanent|postal) )?address\s*[:\-]?\s*$/i.test(x)) { addr = true; return false; }
      if (/^(?:(?:contact|home|residential|permanent|postal) )?address\s*[:\-]/i.test(x) || /^(?:(?:full|first|last|middle|other|family|maiden) names?|names?|surname)\s*[:\-]/i.test(x)) return false;
      if (!top || /^(curriculum vitae|resume|cv)$/i.test(x)) return true;
      n++;
      if (n <= 3 && x.length < 90) return false;
      return !(n <= 12 && x.length < 160 && (/@|\d{7}/.test(x) || /^(no\.?|plot|block|flat|house)\s*\d|\b(street|road|close|avenue|quarters|estate|crescent|p\.? ?o\.? ?box)\b/i.test(x)));
    }).join('\n');
  }

  // Rules that work without AI: contact details, and rough lists the person then corrects.
  function guess(text) {
    var me = {}, lines = text.split('\n').map(function (l) { return l.trim(); }).filter(Boolean), m;
    var em = text.match(/[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}/i); if (em) me.email = em[0];
    m = text.match(/(?:\+?234|\b0)[\s().\-]*[789][\s().\-]*[01](?:[\s().\-]*\d){8}\b/); if (m) me.phone = Match.localPhone(m[0]);
    // Their own website, when it stands with the contact details at the top.
    m = text.slice(0, 500).match(/https?:\/\/(?!\S*(linkedin|facebook|twitter|x\.com|instagram|wa\.me))[\w.\-]+\.[a-z]{2,}[^\s,;|)]*/i); if (m) me.website = m[0].replace(/[.\/]+$/, '');
    m = text.match(/linkedin\.com\/in\/[\w\-%]+/i); if (m) me.linkedin = 'https://www.' + m[0];
    function line(re) { var x = text.match(re); return x ? x[1].trim() : ''; }
    var nm = line(/^\s*(?:full )?name\s*[:\-]\s*(.+)$/im);
    if (!nm) nm = lines.slice(0, 6).filter(function (l) { return /^[A-Za-z\u00c0-\u024f\u0181-\u01b4\u0253\u0257\u1e00-\u1eff'.,\- ]{5,45}$/.test(l) && l.split(/\s+/).length >= 2 && l.split(/\s+/).length <= 5 && !/curriculum|vitae|resume|\bcv\b|address|profile|summary|objective|nigeria|street|road|officer|manager|engineer|developer|teacher|accountant|analyst/i.test(l); })[0] || '';
    if (nm) {
      nm = nm.replace(/\b(mr|mrs|miss|ms|dr|engr|mallam|malam|alhaji|hajiya|barr|pharm|arc)\b\.?/gi, '').replace(/\s+/g, ' ').trim();
      if (nm === nm.toUpperCase()) nm = nm.toLowerCase().replace(/(^|[\s\-'])(\S)/g, function (a, b, c) { return b + c.toUpperCase(); });
      var cm = nm.split(','), p;
      p = cm.length === 2 ? cm[1].trim().split(' ').concat(cm[0].trim()) : nm.split(' ');
      if (p.length > 2 && /^allah$/i.test(p[p.length - 1])) p.splice(-2, 2, p.slice(-2).join(' ')); // "Abd Allah" is one name
      me.first = p[0]; me.last = p.length > 1 ? p[p.length - 1] : ''; me.middle = p.slice(1, -1).join(' ');
    }
    if (!nm) { // each part of the name on its own line, as on a form
      me.first = line(/^\s*first name\s*[:\-]\s*(.+)$/im); me.last = line(/^\s*(?:surname|last name|family name)\s*[:\-]\s*(.+)$/im); me.middle = line(/^\s*(?:middle|other) names?\s*[:\-]\s*(.+)$/im);
    }
    var g = line(/^\s*(?:sex|gender)\s*[:\-]\s*(\w+)/im); if (/^f/i.test(g)) me.gender = 'female'; else if (/^m/i.test(g)) me.gender = 'male';
    var ms = line(/^\s*marital status\s*[:\-]\s*(\w+)/im); if (ms) me.marital = Match.kindOf('marital', ms);
    var so = line(/^\s*state(?: of origin)?\s*[:\-]\s*(.+)$/im); if (so) me.stateOrigin = Places.inText(so + ' state')[0] || '';
    var lg = line(/^\s*(?:l\.?g\.?a\.?|local gov\w*(?: area)?)(?: of origin)?\s*[:\-]\s*(.+)$/im); if (lg && me.stateOrigin) me.lga = Places.lgas(me.stateOrigin).filter(function (x) { return Match.norm(lg).indexOf(Match.norm(x)) >= 0; })[0] || '';
    var ad = line(/^\s*(?:(?:contact|home|residential|permanent) )?address\s*[:\-]\s*(.+)$/im); if (ad) { me.address = ad; me.stateHome = Places.inText(ad)[0] || ''; }
    else { // "No. 10 Wamakko, Sokoto State" beside the phone number, with no word in front of it
      var top = lines.slice(0, 6).map(function (l) { var x = l.match(/([A-Z][^@|\u2022]{0,70}?[\s,])([A-Z][a-z]+(?: [A-Z][a-z]+)?) State\b/); return x && Places.inText(x[2] + ' State')[0] ? x : null; }).filter(Boolean)[0];
      if (top) { me.stateHome = Places.inText(top[2] + ' State')[0]; if (!/https?:|\d{7}/.test(top[0]) && /\d|street|road|close|avenue|quarters|estate/i.test(top[0])) me.address = top[0].trim(); }
    }
    var db = line(/^\s*(?:date of birth|d\.?o\.?b\.?)\s*[:\-]\s*(.+)$/im); if (db) { var dm = db.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/), dt = dm ? new Date(+dm[3], dm[2] - 1, +dm[1], 12) : new Date(db.replace(/(\d)(st|nd|rd|th)/i, '$1').replace(/,/g, ' ') + ' 12:00'); if (!isNaN(dt) && dt.getFullYear() > 1930) me.dob = Jobs.iso(dt); }
    if (/nysc|national youth service/i.test(text)) { var nl = lines.filter(function (l) { return /nysc|national youth service/i.test(l); }).join(' '); me.nysc = /exempt/i.test(nl) ? 'exempt' : /serving|ongoing|in progress|present/i.test(nl) ? 'serving' : 'done'; }
    var sec = {}, cur = 'top'; sec.top = [];
    lines.forEach(function (l) { for (var k in HEAD) if (HEAD[k].test(l)) { cur = k; sec[k] = sec[k] || []; return; } sec[cur].push(l); });
    function items(a) { var s = (a || []).join('\n'), dots = (s.match(/\u2022/g) || []).length > 1; return s.split(dots ? /\u2022/ : /\n|[,;|]|\s{3,}/).map(function (x) { return x.replace(/\s*\n\s*/g, ' ').replace(/^[\s\-\u2013*\u2713o]+(?=\s|[A-Z])/, '').replace(/[\s.,;]+$/, '').trim(); }).filter(function (x) { return x.length > 1 && x.length < 60; }); }
    me.skills = items(sec.skills).slice(0, 20); me.languages = items(sec.languages).map(function (x) { return x.replace(/\s*[(\-:\u2013].*$/, ''); }).filter(Boolean).slice(0, 6); me.certs = (sec.certs || []).map(function (x) { return x.replace(/^[\s\-\u2022*]+/, ''); }).filter(function (x) { return x.length > 3 && x.length < 140; }).slice(0, 10);
    if (sec.about) me.about = sec.about.join(' ').slice(0, 600);
    me.edu = schools(sec.edu || []);
    me.work = jobs(sec.work || []);
    return me;
  }

  window.Cv = {
    read: async function (file) { // { name, type, data } -> text, '' when it is a picture or an old .doc
      var u = bytes(file.data), n = file.name.toLowerCase(), t = '';
      try {
        if (u[0] === 0x25 && u[1] === 0x50) t = await pdfText(u);
        else if (u[0] === 0x50 && u[1] === 0x4b) { await window.LIBS; t = docxText(u); }
        else if (/\.txt$/.test(n) || file.type === 'text/plain') t = new TextDecoder().decode(u);
      } catch (e) { console.warn('cv not readable', e); }
      t = tidy(t);
      return t.replace(/\s/g, '').length > 80 ? t : '';
    },
    guess: guess, forAi: forAi, bytes: bytes, role: function (x) { return ROLE.test(String(x || '')); },
    // Puts new details in without wiping what the person already typed.
    merge: function (me, got) {
      for (var k in got) {
        var v = got[k], old = me[k];
        if (v === undefined || v === '' || v === null || (Array.isArray(v) && !v.length)) continue;
        if (old === undefined || old === '' || old === null || (Array.isArray(old) && !old.length)) me[k] = v;
      }
      return me;
    }
  };
})();
