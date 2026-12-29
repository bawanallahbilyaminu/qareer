// Makes the CV and cover letter as PDF files on the phone, with real text that job websites can read.
(function () {
  var fonts = null;
  async function loadFonts() {
    if (fonts) return fonts;
    async function one(n) { var u = new Uint8Array(await (await fetch('fonts/' + n)).arrayBuffer()), s = ''; for (var i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }
    return (fonts = [await one('NotoSans-400Regular.ttf'), await one('NotoSans-700Bold.ttf')]);
  }
  var L = 18, R = 192, TOP = 18, BOTTOM = 280, INK = [20, 24, 58], SOFT = [80, 86, 115], BLUE = [30, 42, 120];

  function Page(doc) { this.d = doc; this.y = TOP; }
  Page.prototype = {
    font: function (bold, size, color) { this.d.setFont('Noto', bold ? 'bold' : 'normal'); this.d.setFontSize(size); this.d.setTextColor.apply(this.d, color || INK); this.lh = size * 0.3528 * 1.42; },
    room: function (h) { if (this.y + h > BOTTOM) { this.d.addPage(); this.y = TOP; } },
    text: function (s, x, w) { var self = this; x = x || L; this.d.splitTextToSize(String(s), w || R - x).forEach(function (l) { self.room(self.lh); self.d.text(l, x, self.y + self.lh * 0.72); self.y += self.lh; }); },
    bullet: function (s) { this.room(this.lh); this.d.text('\u2022', L + 1, this.y + this.lh * 0.72); this.text(s, L + 5.5); this.y += 0.6; },
    pair: function (a, b, size) { // bold on the left, dates on the right
      this.room(size * 1.3); this.font(false, 9.5, SOFT); var bw = b ? this.d.getTextWidth(b) + 4 : 0, y = this.y;
      if (b) this.d.text(b, R, y + size * 0.3528 * 1.42 * 0.72, { align: 'right' });
      this.font(true, size); this.text(a, L, R - L - bw);
    },
    head: function (s) { this.y += 3.4; this.room(16); this.font(true, 11.5, BLUE); this.text(s); this.d.setDrawColor(200, 205, 230); this.d.setLineWidth(0.3); this.d.line(L, this.y + 0.3, R, this.y + 0.3); this.y += 2.4; }
  };
  // The same CV as plain text, for a form that wants it typed into a box.
  function Lines() { this.l = []; this.y = 0; }
  Lines.prototype = {
    font: function () {}, room: function () {},
    text: function (s) { this.l.push(String(s)); },
    bullet: function (s) { this.l.push('- ' + s); },
    pair: function (a, b) { if (!/^[A-Z ()&]+$/.test(this.l[this.l.length - 1])) this.l.push(''); this.l.push(a + (b ? ' (' + b + ')' : '')); },
    head: function (s) { this.l.push('', s.toUpperCase()); }
  };
  // The same again as a Word file (a zip with the text in XML), for employers who accept nothing else.
  function Word() { this.b = []; this.y = 0; this.s = { size: 10.5, bold: false, color: INK }; }
  function xml(s) { return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  Word.prototype = {
    room: function () {},
    font: function (bold, size, color) { this.s = { size: size, bold: bold, color: color || INK }; },
    run: function (s, o) { o = o || this.s; return '<w:r><w:rPr>' + (o.bold ? '<w:b/>' : '') + '<w:color w:val="' + o.color.map(function (n) { return ('0' + n.toString(16)).slice(-2); }).join('') + '"/><w:sz w:val="' + Math.round(o.size * 2) + '"/></w:rPr><w:t xml:space="preserve">' + xml(s) + '</w:t></w:r>'; },
    para: function (inner, extra, after) { this.b.push('<w:p><w:pPr>' + (extra || '') + '<w:spacing w:before="' + Math.round(this.y * 56.7) + '" w:after="' + (after || 0) + '" w:line="276" w:lineRule="auto"/>' + (this.ind || '') + '</w:pPr>' + inner + '</w:p>'); this.y = 0; this.ind = ''; },
    text: function (s) { this.para(this.run(s)); },
    bullet: function (s) { this.ind = '<w:ind w:left="340" w:hanging="260"/>'; this.para(this.run('\u2022') + '<w:r><w:tab/></w:r>' + this.run(s), '<w:tabs><w:tab w:val="left" w:pos="340"/></w:tabs>', 30); },
    pair: function (a, b, size) { this.para(this.run(a, { size: size, bold: true, color: INK }) + (b ? '<w:r><w:tab/></w:r>' + this.run(b, { size: 9.5, bold: false, color: SOFT }) : ''), '<w:keepNext/><w:tabs><w:tab w:val="right" w:pos="9860"/></w:tabs>'); },
    head: function (s) { this.y += 3.4; this.para(this.run(s, { size: 11.5, bold: true, color: BLUE }), '<w:pStyle w:val="Heading1"/><w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="1" w:color="C8CDE6"/></w:pBdr>', 80); },
    page: function () { this.b.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>'); this.y = 0; },
    file: function (title, author) {
      var H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/', M = 'application/vnd.openxmlformats-officedocument.wordprocessingml.', u = function (s) { return new TextEncoder().encode(H + s); };
      var z = fflate.zipSync({
        '[Content_Types].xml': u('<Types xmlns="' + NS + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="' + M + 'document.main+xml"/><Override PartName="/word/styles.xml" ContentType="' + M + 'styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'),
        '_rels/.rels': u('<Relationships xmlns="' + NS + 'package/2006/relationships"><Relationship Id="rId1" Type="' + NS + 'officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="' + NS + 'package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'),
        'word/_rels/document.xml.rels': u('<Relationships xmlns="' + NS + 'package/2006/relationships"><Relationship Id="rId1" Type="' + NS + 'officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'),
        'word/styles.xml': u('<w:styles xmlns:w="' + NS + 'wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="21"/><w:lang w:val="en-GB"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr></w:style></w:styles>'),
        'docProps/core.xml': u('<cp:coreProperties xmlns:cp="' + NS + 'package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>' + xml(title) + '</dc:title><dc:creator>' + xml(author) + '</dc:creator></cp:coreProperties>'),
        'word/document.xml': u('<w:document xmlns:w="' + NS + 'wordprocessingml/2006/main"><w:body>' + this.b.join('') + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1020" w:right="1020" w:bottom="1020" w:left="1020" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>')
      }), s = ''; for (var i = 0; i < z.length; i += 8192) s += String.fromCharCode.apply(null, z.subarray(i, i + 8192)); return btoa(s);
    }
  };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function when(s) { var m = String(s || '').match(/^(\d{4})(?:-(\d\d))?/); return m ? (m[2] ? MON[m[2] - 1] + ' ' : '') + m[1] : ''; }
  function span(a, b, now) { var x = when(a), y = now ? 'Present' : when(b); return x && y ? x + ' \u2013 ' + y : x || y; }
  function name(me) { return [me.first, me.middle, me.last].filter(Boolean).join(' '); }
  async function fresh(title, me) {
    await window.LIBS; var f = await loadFonts(), d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
    d.addFileToVFS('r.ttf', f[0]); d.addFont('r.ttf', 'Noto', 'normal'); d.addFileToVFS('b.ttf', f[1]); d.addFont('b.ttf', 'Noto', 'bold');
    d.setProperties({ title: title, author: name(me) });
    return new Page(d);
  }
  function out(p) { var s = p.d.output('datauristring'); return s.slice(s.indexOf(',') + 1); }
  function lines(s) { return String(s || '').replace(/[\ue000-\uf8ff\u25cf\u25aa]/g, '\u2022').replace(/;?\s*\u2022\s*/g, '\n').split(/\n|(?<!\b[A-Z])\.\s+(?=[A-Z])/).map(function (x) { return x.replace(/^[\s\u2022\-*]+/, '').replace(/\s+/g, ' ').trim(); }).filter(Boolean); }

  function write(p, me, d) {
    p.font(true, 21, BLUE); p.text(name(me)); p.y += 0.6;
    if (d.headline) { p.font(true, 11.5); p.text(d.headline); p.y += 0.4; }
    p.font(false, 9.5, SOFT); p.text(Docs.contact(me)); p.y += 1;
    var sum = d.summary || me.about;
    if (sum) { p.head('Profile'); p.font(false, 10.5); p.text(sum); }
    // Employers look for skills first, so the ones that match this job are near the top.
    var sk = d.skills && d.skills.length ? d.skills.concat((me.skills || []).filter(function (s) { return d.skills.map(function (x) { return x.toLowerCase(); }).indexOf(s.toLowerCase()) < 0; })).slice(0, 16) : me.skills || [];
    if (sk.length) { p.head('Key skills'); p.font(false, 10.5); p.text(sk.join(', ')); }
    if (me.proud) { p.head('Achievement'); p.font(false, 10.5); lines(me.proud).forEach(function (b) { p.bullet(b); }); }
    if (!(me.work || []).length) education();
    if ((me.work || []).length) {
      p.head('Work experience');
      me.work.forEach(function (w, i) {
        if (i) p.y += 2;
        p.pair(w.title || w.org, span(w.from, w.to, w.now), 11);
        p.font(false, 10, SOFT); var o = [w.title ? w.org : '', w.place].filter(Boolean).join(', '); if (o) p.text(o); p.y += 0.6;
        p.font(false, 10.5); ((d.work && d.work[i] && d.work[i].length ? d.work[i] : lines(w.tasks))).forEach(function (b) { p.bullet(b); });
      });
    }
    if ((me.work || []).length) education();
    function education() {
      if (!(me.edu || []).length) return;
      p.head('Education');
      me.edu.forEach(function (e, i) { if (i) p.y += 1.6; p.pair([e.qual, e.course].filter(Boolean).join(' ') || e.school, span(e.from, e.to), 11); p.font(false, 10, SOFT); p.text([e.school, e.grade].filter(Boolean).join(', ')); });
    }
    var ny = { done: 'Completed', exempt: 'Exempted', serving: 'Currently serving' }[me.nysc];
    if (ny) { p.head('National Youth Service (NYSC)'); p.font(false, 10.5); p.text(ny + (me.nyscYear ? ', ' + me.nyscYear : '')); }
    if ((me.certs || []).length) { p.head('Certificates and training'); p.font(false, 10.5); me.certs.forEach(function (c) { p.bullet(c); }); }
    if ((me.languages || []).length) { p.head('Languages'); p.font(false, 10.5); p.text(me.languages.join(', ')); }
    p.head('Referees'); p.font(false, 10.5);
    if ((me.refs || []).length) me.refs.forEach(function (r) { p.text([r.name, r.role, r.org, r.phone, r.email].filter(Boolean).join(', ')); }); else p.text('Available on request');
  }

  function note(p, me, job, text) {
    p.font(true, 14, BLUE); p.text(name(me)); p.font(false, 9.5, SOFT); p.text(Docs.contact(me)); p.y += 6;
    p.font(false, 11); var d = new Date(); p.text(d.getDate() + ' ' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][d.getMonth()] + ' ' + d.getFullYear()); p.y += 3;
    p.text('The Hiring Manager'); if (Match.firm(job.org)) p.text(Match.firm(job.org)); p.y += 4;
    text.split(/\n{2,}/).forEach(function (q) { var h = /^Application for /.test(q) && q.length < 160; p.font(h, 11); q.split('\n').forEach(function (l) { p.text(l); }); p.y += 3.4; });
  }

  window.Docs = {
    name: name,
    fileName: function (me, what) { return (name({ first: me.first, last: me.last }) || 'My').replace(/[^\w\u00c0-\u024f\u0253\u0257\u0199\u01b4\u0181\u018a\u0198\u01b3\u1e00-\u1eff]+/g, '-').replace(/^-|-$/g, '') + '-' + what + '.pdf'; },
    contact: function (me) { return [me.phone, me.email, [me.city, me.stateHome].filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join(', '), me.linkedin && me.linkedin.replace(/^https?:\/\/(www\.)?/, '')].filter(Boolean).join('   |   '); },

    // d: { summary, work: {i: [bullets]}, skills } from the AI, or {} to use the person's own words.
    cv: async function (me, d) { var p = await fresh(name(me) + ' CV', me); write(p, me, d); return out(p); },
    cvText: function (me, d) { var p = new Lines(); write(p, me, d); return p.l.join('\n'); },
    // Two finished PDFs as one, page by page. Throws when a file is locked or damaged.
    join: async function (parts, title, me) {
      if (!window.PDFLib) await new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'vendor/pdf-lib.min.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
      var all = await PDFLib.PDFDocument.create();
      for (var i = 0; i < parts.length; i++) { var d = await PDFLib.PDFDocument.load(parts[i], { parseSpeed: Infinity }); (await all.copyPages(d, d.getPageIndices())).forEach(function (p) { all.addPage(p); }); }
      all.setTitle(title); all.setAuthor(name(me));
      return all.saveAsBase64({ objectsPerTick: Infinity });
    },
    letterText: function (me, job, paras) {
      return 'Dear Hiring Manager,\n\nApplication for ' + job.title + '\n\n' + paras.join('\n\n') + '\n\nYours faithfully,\n' + name(me);
    },
    letter: async function (me, job, text) { var p = await fresh('Cover letter', me); note(p, me, job, text); return out(p); },
    // what: 'cv', 'letter' or 'both'. Saved beside the PDF with the same name; gives back the name.
    word: async function (app, what) {
      await window.LIBS;
      var me = Store.d.me, p = new Word(), n = (what === 'cv' ? app.cv : what === 'letter' ? app.letterFile : app.letterFile.replace(/-Letter-(?=[^/]*$)/, '-CV-and-Letter-')).replace(/\.pdf$/, '.docx');
      if (what === 'both' && !/-CV-and-Letter-/.test(n)) n = 'CV-and-' + n;
      if (what !== 'cv') note(p, me, app.job, app.letter); if (what === 'both') p.page(); if (what !== 'letter') write(p, me, app.w || {});
      await NB.call('fileSave', { name: n, data: p.file(what === 'letter' ? 'Cover letter' : name(me) + ' CV', name(me)) });
      app.words = (app.words || []).filter(function (x) { return x !== n; }).concat(n); return n;
    },
    // A letter from the person's facts alone, for when there is no AI key.
    plainLetter: function (me, job) {
      function brief(x) { if (x.length <= 110) return x; var c = x.slice(0, 110).lastIndexOf(','); return c > 35 ? x.slice(0, c) : x.slice(0, x.slice(0, 110).lastIndexOf(' ')).replace(/\s+(and|or|of|for|the|a|to|with|in|by|from|that)$/i, ''); } // long duties belong in the CV
      var e = Match.topEdu(me), w = (me.work || [])[0], a = [], ny = me.nysc === 'done' ? 'I have completed my NYSC.' : me.nysc === 'exempt' ? 'I have an NYSC exemption certificate.' : '';
      a.push('I am writing to apply for the position of ' + job.title + (Match.firm(job.org) ? ' at ' + Match.firm(job.org) : '') + '.');
      var b = [];
      if (e) b.push((Match.unfinished(e) ? 'I am studying for ' : 'I hold ') + (/^(hnd|ond|ssce|m)/i.test(e.qual) ? 'an ' : 'a ') + e.qual + (e.course ? ' in ' + e.course : '') + (e.school ? ' from ' + e.school : '') + '.');
      if (ny) b.push(ny);
      if (w) b.push((w.now ? 'I work as ' : 'I worked as ') + (/^[aeiou]/i.test(w.title) ? 'an ' : 'a ') + w.title + (w.org ? ' at ' + w.org : '') + (lines(w.tasks)[0] ? ', where my duties ' + (w.now ? 'include' : 'included') + ': ' + lines(w.tasks).map(brief).slice(0, 3).map(function (x) { return (/^[A-Z][a-z]/.test(x) ? x.charAt(0).toLowerCase() + x.slice(1) : x).replace(/[\s.,;]+$/, ''); }).join('; ') + '.' : '.'));
      if (b.length) a.push(b.join(' '));
      var c = []; if ((me.skills || []).length) c.push(Open.skills(me, job, 6)); if ((me.languages || []).length) c.push('I speak ' + me.languages.join(', ').replace(/, ([^,]*)$/, ' and $1') + '.'); if (c.length) a.push(c.join(' '));
      if (me.like) a.push(/^(i|my|we|as|when|because)\b/i.test(me.like) ? me.like.trim().replace(/^because/i, 'I like this work because').replace(/([^.!?])$/, '$1.') : 'I like this kind of work because ' + me.like.trim().charAt(0).toLowerCase() + me.like.trim().slice(1).replace(/([^.!?])$/, '$1.'));
      a.push('My CV is attached. I am available for an interview at your convenience. Thank you for your time.');
      return a.map(function (x) { return x.replace(/[\ue000-\uf8ff]\s*/g, '').replace(/\s+([,.;])/g, '$1').replace(/[,;]+\./g, '.').replace(/\.{2,}/g, '.').replace(/\.,/g, ','); });
    },
    lines: lines
  };
})();
