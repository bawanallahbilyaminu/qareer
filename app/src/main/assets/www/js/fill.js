// Runs inside an employer's page. It reads the questions, writes answers into them and attaches the CV.
// It never presses a submit, next or save button: there is no code here that clicks one.
(function () {
  if (window.__nemi) return;
  var left = [], fresh1 = [], fields = [], byId = {}, serial = 1, touched = new WeakSet(), known = new WeakMap(), state = { busy: false, step: '' };
  var tick = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  function txt(s) { return String(s || '').replace(/[\s\u00a0]+/g, ' ').trim(); }
  var optional = {}; // questions the page itself calls optional
  function label(s) { var l = label0(s); if (/\(optional\)|\boptional\s*$/i.test(txt(s))) optional[l] = 1; return l; }
  function label0(s) { return txt(txt(s).replace(/\*|\u2731|\((required|optional)\)|\brequired question\b|\b(this (field|question|information) is|this is a) (required|mandatory)( (field|question))?\b\.?|\bplease (fill (in|out)|complete|answer) this (field|question)\b\.?/gi, ' ')).replace(/\s*[:\uff1a]\s*$/, '').slice(0, 400); }

  function roots() {
    var out = [];
    (function add(doc) {
      out.push(doc);
      var all = doc.querySelectorAll('*');
      for (var i = 0; i < all.length; i++) {
        if (all[i].shadowRoot) add(all[i].shadowRoot);
        if (all[i].tagName === 'IFRAME') { try { if (all[i].contentDocument && all[i].contentDocument.body) add(all[i].contentDocument); } catch (e) { /* another site's frame */ } }
      }
    })(document);
    return out;
  }
  function win(el) { return el.ownerDocument.defaultView || window; }
  // A box for a file is often hidden behind a button. But one that is hidden together with other questions belongs to a step that is not open yet.
  function laterStep(el, holder) {
    for (var p = el.parentElement; p && p !== holder; p = p.parentElement) if (win(p).getComputedStyle(p).display === 'none' && (p.querySelector('h1,h2,h3,h4,legend') || Array.prototype.some.call(p.querySelectorAll('input,select,textarea'), function (x) { return x !== el && x.type !== 'hidden'; }))) return true;
    return false;
  }
  function shown(el) {
    if (!el || !el.isConnected) return false;
    var r = el.getBoundingClientRect(), s = win(el).getComputedStyle(el);
    if (r.width < 2 || r.height < 2 || s.visibility === 'hidden' || s.display === 'none') return false;
    var sx = win(el).pageXOffset || 0, sy = win(el).pageYOffset || 0;
    // A form inside its own scrolling box: what was scrolled past is still there.
    if (r.right + sx < 0 || r.bottom + sy < 0) for (var b = el.parentElement; b; b = b.parentElement) { sx += b === b.ownerDocument.scrollingElement ? 0 : b.scrollLeft; sy += b === b.ownerDocument.scrollingElement ? 0 : b.scrollTop; }
    if (r.right + sx < 0 || r.bottom + sy < 0) return false;   // parked off the page: a trap for robots
    for (var p = el, n = 0; p && p.nodeType === 1 && n < 6; p = p.parentElement, n++) if (win(p).getComputedStyle(p).opacity === '0') return false;
    return true;
  }
  function ref(el, attr) {
    var ids = txt(el.getAttribute(attr)).split(' ').filter(Boolean), root = el.getRootNode();
    return txt(ids.map(function (i) { var e = root.getElementById ? root.getElementById(i) : null; return e && !(el.matches('[role=combobox],[aria-haspopup]') && el.contains(e)) ? e.textContent : ''; }).join(' ')); // some menus name themselves too, which is their answer, not their question
  }
  function clone(el, drop) { var c = el.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll('input,select,textarea,button,script,style,option,[role=option],svg' + (drop ? ',' + drop : '')), function (x) { x.remove(); }); return txt(c.textContent); }
  function ownLabel(el) {
    if (el.labels && el.labels.length) { var t = txt(Array.prototype.map.call(el.labels, function (l) { return clone(l); }).join(' ')); if (t) return t; }
    return ref(el, 'aria-labelledby') || txt(el.getAttribute('aria-label'));
  }
  // The nearest words before a field, for pages that do not connect labels to fields.
  function near(el) {
    var p = el;
    for (var up = 0; p && up < 5; up++, p = p.parentElement) {
      for (var s = p.previousSibling, n = 0; s && n < 4; s = s.previousSibling, n++) {
        if (s.nodeType === 1 && (s.matches('input,select,textarea') || s.querySelector('input:not([type=hidden]),select,textarea'))) break;
        var t = s.nodeType === 3 ? txt(s.nodeValue) : s.nodeType === 1 && !/^(SCRIPT|STYLE)$/.test(s.tagName) ? clone(s) : '';
        if (/[a-z]{2}/i.test(t)) return t.slice(-300);
      }
      if (p.tagName === 'FORM' || p.tagName === 'BODY') break;
    }
    return '';
  }
  // The words inside a group that come before its first choice.
  function before(group, part) {
    if (!group || group === part || !group.contains(part)) return '';
    var l = part.closest('label') || part, fr = part.labels && part.labels[0];
    if (fr && group.contains(fr) && fr.compareDocumentPosition(l) & 4) l = fr;
    try { var g = group.ownerDocument.createRange(); g.setStart(group, 0); g.setEndBefore(l); var d = group.ownerDocument.createElement('div'); d.appendChild(g.cloneContents()); var t = clone(d); return /[a-z]{2}/i.test(t) ? t.slice(-300) : ''; } catch (e) { return ''; }
  }
  // Does this box hold only the choices of one question? A fieldset around half the form is a heading, not a question.
  function mineOnly(box, parts) {
    var other = Array.prototype.filter.call(box.querySelectorAll('input:not([type=hidden]),select,textarea,[role=combobox]'), function (x) { return parts.indexOf(x) < 0 && !parts.some(function (p) { return p.contains(x) || x.contains(p); }); });
    return !other.length || other.length === 1 && other[0].type === 'text'; // "Other: ____"
  }
  function question(el, group, parts, shell) {
    var box = el.closest('[role=listitem],fieldset,[role=radiogroup],[role=group]'), t = '';
    if (group) {
      if (box && parts && !mineOnly(box, parts)) box = null;
      if (box) {
        t = ref(box, 'aria-labelledby') || txt(box.getAttribute('aria-label'));
        if (!t) { var h = box.querySelector('legend,[role=heading]'); t = h ? clone(h) : ''; }
      }
      return label(t || before(box, el) || before(group, el) || near(group) || near(el));
    }
    t = ownLabel(el);
    if (!t || /^(your answer|choose|select|enter|type here|text|value)\b.{0,12}$/i.test(t)) {
      var li = el.closest('[role=listitem]'), hd = li && li.querySelector('[role=heading]');
      t = hd ? clone(hd) : near(shell || el) || t || el.getAttribute('placeholder') || el.tagName === 'SELECT' && el.options[0] && isBlank(txt(el.options[0].textContent), el.options[0]) && (txt(el.options[0].textContent).replace(/^[-\u2013\u2014\s]+|[-\u2013\u2014\s]+$/g, '').replace(/^(please )?(choose|select|pick)\b( (your|an?|the|one|option|here|from.*)\b)*/i, '').trim().match(/^[a-z].{2,}$/i) || [''])[0] || el.title || String(el.name || '').replace(/[_\-\[\]]+/g, ' ');
    }
    // "First" and "Last" under the word "Name" (WordPress forms), or "Referee name".
    if (/^(first|last|middle|other|given|family)$/i.test(label(t))) { var fs = (shell || el).closest('fieldset'), lg = fs && fs.querySelector('legend'), on = label(lg ? clone(lg) : near(shell || el)); if (/\bnames?\b/i.test(on) && on.length < 60) t = on.replace(/\b(full |your )?names?\b/i, label(t) + ' name'); }
    // A date split into three menus: "Month" alone means nothing without the words above it.
    if (/^(month|day|year|mm|dd|yyyy)$/i.test(label(t))) { var over = near(shell || el); if (over && !/^(month|day|year|mm|dd|yyyy)$/i.test(label(over))) t = label(over) + ' ' + label(t); }
    return label(t);
  }
  // Headings such as "Referee 1" or "Next of kin" change what "Name" means.
  function section(el) {
    var p = el, seen = 0;
    while (p && p.parentElement && seen < 60) {
      for (var s = p.previousElementSibling; s && seen < 60; s = s.previousElementSibling) {
        seen++;
        var h = /^H[1-6]$|^LEGEND$/.test(s.tagName) ? s : s.querySelector && (function () { var a = s.querySelectorAll('h1,h2,h3,h4,h5,h6,legend'); return a.length ? a[a.length - 1] : null; })();
        if (h && txt(h.textContent)) return txt(h.textContent).slice(0, 120);
      }
      p = p.parentElement;
      if (p.tagName === 'FIELDSET') { var l = p.querySelector('legend'); if (l) return txt(l.textContent).slice(0, 120); }
    }
    return '';
  }
  function must(el, raw) { return !!(el.required || el.getAttribute('aria-required') === 'true' || /\*|\brequired\b/i.test(raw || '')); }
  function rawLabel(el) { var l = el.labels && el.labels[0], b = el.closest('[role=listitem],fieldset,.field,.form-group,.form-field'); return txt((l ? l.textContent : '') + ' ' + (b && b.textContent.length < 400 ? b.textContent : '')); }

  function sideForm(el) {
    if (el.closest('[role=search],header nav,footer')) return true;
    var f = el.form || el.closest('form');
    if (!f) return false;
    var n = Array.prototype.filter.call(f.querySelectorAll('input,select,textarea'), function (x) { return !/^(hidden|submit|button|image|reset)$/.test(x.type) && shown(x); }).length;
    return n <= 3 && /subscribe|newsletter|job alert|search|inbox|filter|sort by/i.test(txt(f.textContent).slice(0, 600) + ' ' + f.className + ' ' + f.id + ' ' + (f.getAttribute('action') || '') + ' ' + (el.placeholder || ''));
  }

  function add(f) {
    var old = known.get(f.el);
    f.id = old || serial++;
    known.set(f.el, f.id);
    if (byId[f.id]) { var o = byId[f.id]; f.mark = o.mark; f.done = o.done; f.note = o.note; f.round = o.round; f.said = o.said; f.wrote = o.wrote; f.first = o.first; f.tip = o.tip; f.tipEl = o.tipEl; f.failed = o.failed; f.seen = o.seen; if (f.btn && !f.options) f.options = o.options; } else fresh1.push(f);
    fields.push(f); byId[f.id] = f;
    return f;
  }

  var DOCCV = /(^|[^a-z])(cv|c\.v\.?|resume|r\u00e9sum\u00e9|curriculum vitae)([^a-z]|$)/i, DOCMORE = /cover|motivation|letter|certificate|passport|transcript|diploma|other/i;
  function collect() {
    fields = [];
    // A form that opened over the page: what lies behind it cannot be reached by the person, so it is left alone.
    var over = Array.prototype.filter.call(document.querySelectorAll('[aria-modal=true],dialog[open]'), function (d) { return d.querySelector('input:not([type=hidden]),textarea,select') && Array.prototype.some.call(d.querySelectorAll('input,textarea,select,button'), shown); }).pop();
    roots().forEach(function (root) {
      var groups = {}, used = new Set();
      Array.prototype.forEach.call(root.querySelectorAll('input,select,textarea,[role=radiogroup],[role=listbox],[role=combobox],[role=checkbox],[contenteditable=true][role=textbox],[aria-haspopup=listbox],button,[role=button]'), function (el) {
        if (over && root === document && !over.contains(el)) return;
        if (used.has(el) || el.disabled || el.readOnly && !/date/i.test(el.className + el.name + el.id) && el.getAttribute('role') !== 'combobox') return;
        var tag = el.tagName, type = tag === 'INPUT' ? String(el.type).toLowerCase() : '', role = el.getAttribute('role');
        if (/^(hidden|submit|button|image|reset|search|range|color)$/.test(type)) return;
        if (/captcha/i.test((el.name || '') + (el.id || '') + (el.className || ''))) return;
        if (sideForm(el)) return;

        if (role === 'combobox' && el.closest('.select2-container,.chosen-container') || el.closest('.chosen-search,.select2-search')) return; // the real menu under it is filled instead
        if (tag === 'BUTTON' || role === 'button') { if (el.getAttribute('aria-haspopup') !== 'listbox' && role !== 'combobox' && role !== 'checkbox') { choices(el, used); return; } }

        if (type === 'file') {
          var holder = shown(el) ? el : el.closest('label') || (el.labels && el.labels[0]) || el.parentElement;
          for (var k = 0; holder && !shown(holder) && k < 3; k++) holder = holder.parentElement;
          if (!holder || !shown(holder) || laterStep(el, holder)) return;
          var q = ownLabel(el), nr = near(el);
          if (!q || /^(attach|upload|browse|choose|select|drag|drop|add)\b.{0,40}$/i.test(q)) q = nr || q;
          var fg = el.closest('[role=group],fieldset,.field,.form-group'); // Greenhouse: the group carries "Resume/CV"
          if (fg) { var gl = ref(fg, 'aria-labelledby') || txt(fg.getAttribute('aria-label')); if (gl) q = gl; }
          add({ el: el, show: holder, kind: 'file', label: label(q || el.name), accept: el.accept || '', required: must(el, rawLabel(el)) });
          return;
        }
        if (type === 'radio' || type === 'checkbox') {
          var key = type + '|' + (el.name || '') + '|' + (el.form ? Array.prototype.indexOf.call(root.querySelectorAll('form'), el.form) : -1);
          if (!el.name) { var fs = el.closest('fieldset,[role=group],[role=radiogroup],ul,tr'); key += '|' + (fs ? (known.has(fs) ? known.get(fs) : (known.set(fs, 'g' + serial++), known.get(fs))) : 'solo' + serial++); }
          if (type === 'checkbox' && el.name) { var fs2 = el.closest('fieldset,[role=group]'); if (fs2) { if (!known.has(fs2)) known.set(fs2, 'g' + serial++); key = 'cb|' + known.get(fs2); } }
          // Boxes with no shared name, drawn one after the other under a question.
          if (type === 'checkbox' && !el.closest('fieldset,[role=group]') && (!el.name || root.querySelectorAll('input[type=checkbox][name="' + String(el.name).replace(/["\\]/g, '\\$&') + '"]').length === 1)) {
            for (var a = el.parentElement, d = 0; a && d < 5 && !/^(FORM|BODY)$/.test(a.tagName); a = a.parentElement, d++) {
              var bs = Array.prototype.slice.call(a.querySelectorAll('input[type=checkbox]')); if (bs.length < 2) continue;
              if (mineOnly(a, bs) && bs.every(function (b) { var w = partText(b); return w && w.length < 60 && !/\b(agree|accept|confirm|certify|consent|declare|terms|subscribe|newsletter|receive)\b/i.test(w); }) && (before(a, bs[0]) || near(a))) { if (!known.has(a)) known.set(a, 'g' + serial++); key = 'cb|' + known.get(a); }
              break;
            }
          }
          (groups[key] = groups[key] || []).push(el);
          return;
        }
        if (role === 'radiogroup') {
          var rs = Array.prototype.filter.call(el.querySelectorAll('[role=radio]'), shown);
          if (!rs.length) return; // Real radio inputs inside are handled above.
          add({ el: el, show: el, kind: 'one', parts: rs, options: rs.map(partText), label: question(rs[0], el, rs), required: must(el, rawLabel(el)) });
          return;
        }
        if (role === 'checkbox' && tag !== 'INPUT') {
          // Each box can sit in its own list item, so climb to just below the element that holds the question's heading.
          var li = null, hd = null;
          for (var up = el; up.parentElement && up.parentElement.tagName !== 'BODY'; up = up.parentElement) { hd = up.parentElement.querySelector('[role=heading]'); if (hd) { li = up; break; } }
          if (!li) li = el.closest('[role=list],[role=group],[role=listitem]') || el.parentElement;
          var cs = Array.prototype.filter.call(li.querySelectorAll('[role=checkbox]'), shown);
          if (!cs.length && el === li) cs = [el];
          if (cs.indexOf(el) < 0) return;
          cs.forEach(function (c) { used.add(c); });
          add({ el: cs[0], show: li, kind: cs.length > 1 ? 'many' : 'tick', parts: cs, options: cs.map(partText), label: label(hd ? clone(hd) : cs.length > 1 ? question(el, li) : partText(el)), required: must(li, rawLabel(el)) });
          return;
        }
        if (role === 'listbox') { // Google Forms drop-down
          if (!shown(el) || el.closest('[role=combobox]') || el.getAttribute('aria-expanded') !== 'true' && menuOpen()) return; // the list of a menu that is open right now is not a question
          var os = Array.prototype.filter.call(el.querySelectorAll('[role=option]'), function (o) { return txt(o.getAttribute('data-value')) || !/^(choose|select)$/i.test(txt(o.textContent)) && txt(o.textContent); });
          if (!os.length) return;
          add({ el: el, show: el, kind: 'drop', options: uniq(os.map(function (o) { return txt(o.getAttribute('data-value') || o.textContent); })), label: question(el), required: must(el, rawLabel(el)) });
          return;
        }
        if (tag === 'SELECT') {
          var face = el; // Styled menus hide the real one and draw another beside or around it.
          if (!shown(el)) {
            var sib = el.nextElementSibling, prev = el.previousElementSibling, wrap = el.parentElement;
            if (el.getAttribute('aria-hidden') === 'true' && prev && prev.matches('[role=combobox],[aria-haspopup=listbox]')) return; // a copy kept for the browser: the button before it is the menu
            face = sib && shown(sib) ? sib : wrap && /select|dropdown/i.test(wrap.className) && shown(wrap) ? wrap : null;
            if (!face) return;
          }
          var opts = Array.prototype.map.call(el.options, function (o) { return txt(o.textContent); });
          add({ el: el, show: face, kind: el.multiple ? 'multi' : 'select', options: opts, blank: opts.map(function (o, i) { return isBlank(o, el.options[i]); }), label: question(el), required: must(el, rawLabel(el)) });
          return;
        }
        if ((role === 'combobox' || el.getAttribute('aria-haspopup') === 'listbox') && !(tag === 'INPUT' && el.getAttribute('aria-haspopup') === 'dialog' && !el.readOnly)) { // a box that opens a calendar can still be typed in // These menus make their own input see-through once something is chosen.
          var shell = shellOf(el); if (!shown(shell)) return;
          if (tag === 'BUTTON' && /\b(search|language|filter|sort)\b/i.test(ownLabel(el))) return;
          add({ el: el, show: shell, kind: 'combo', btn: tag !== 'INPUT' && tag !== 'TEXTAREA' || el.readOnly, options: null, hint: (txt(el.placeholder) || txt(el.textContent)).slice(0, 80), label: question(el, null, null, shell), required: must(el, rawLabel(el)) }); return; }
        if (!shown(el)) return;
        if (type === 'password') { add({ el: el, show: el, kind: 'secret', label: question(el), required: false }); return; }
        add({ el: el, show: el, kind: 'text', type: tag === 'TEXTAREA' ? 'textarea' : type || 'text', max: el.maxLength > 0 ? el.maxLength : 0, hint: txt(el.placeholder) || ref(el, 'aria-describedby').slice(0, 150),
          auto: el.getAttribute('autocomplete') || '', name: el.name || el.id || '', label: question(el), required: must(el, rawLabel(el)) });
      });
      Object.keys(groups).forEach(function (k) {
        var g = groups[k].filter(function (e) { return shown(e) || shown(e.closest('label')) || (e.labels && shown(e.labels[0])) || shown(e.parentElement); });
        if (!g.length) return;
        var one = g[0].type === 'radio', solo = !one && g.length === 1, holder = g[0].closest('fieldset,[role=group],[role=radiogroup]') || common(g);
        add({ el: g[0], show: solo ? g[0].closest('label') || g[0].parentElement : holder, kind: one ? 'one' : solo ? 'tick' : 'many', parts: g, options: g.map(partText),
          label: solo ? label(partText(g[0])) : question(g[0], holder, g), required: g.some(function (e) { return must(e, ''); }) || /\*/.test(rawLabel(g[0])) });
      });
    });
    fields.sort(function (a, b) { return a.el === b.el ? 0 : a.show.compareDocumentPosition(b.show) & 4 ? -1 : 1; });
    fields.forEach(function (f) { f.section = section(f.show); });
    // Many pages draw a question again after every answer: same words, new box. It is the same question, with what we knew about it.
    if (fresh1.length) {
      var gone = Object.keys(byId).map(function (k) { return byId[k]; }).filter(function (o) { return !o.el.isConnected; }); // also boxes we have not touched yet: a slow phone may draw them again before we get there
      fresh1 = fresh1.filter(function (f) {
        var l = gone.filter(function (x) { return x.kind === f.kind && x.label === f.label && x.section === f.section; }), o = l.filter(function (x) { return (x.name || '') === (f.name || ''); })[0] || l[0]; if (!o) return true;
        gone.splice(gone.indexOf(o), 1); delete byId[f.id]; f.id = o.id; known.set(f.el, f.id); byId[f.id] = f;
        f.mark = o.mark; f.done = o.done; f.note = o.note; f.tip = o.tip; f.round = o.round; f.said = o.said; f.wrote = o.wrote; f.first = o.first; f.failed = o.failed; f.seen = o.seen; if (f.btn && !f.options) f.options = o.options;
        if (touched.has(o.el)) touched.add(f.el); if (here === o.id) here = f.id;
        if (f.mark === 'need' && read(f)) f.mark = f.done ? 'ok' : '';
        if (f.mark) paint(f); return false;
      });
    }
    // Some forms ask what kind of document it is first, and take the file after. That choice and the file box go together.
    var kinds = fields.filter(function (f) { return (f.kind === 'select' || f.kind === 'one') && f.options && f.options.some(function (o) { return DOCCV.test(o); }) && (f.options.some(function (o) { return DOCMORE.test(o); }) || /document|attach|file|upload/i.test(f.label)); });
    fields.forEach(function (f, i) {
      f.doc = kinds.indexOf(f) >= 0; f.docOf = null; if (f.kind !== 'file' || !kinds.length) return;
      for (var a = i - 1; a >= 0 && fields[a].kind !== 'file'; a--) if (fields[a].doc) { f.docOf = fields[a].id; return; }
      for (var b = i + 1; b < fields.length && fields[b].kind !== 'file'; b++) if (kinds.indexOf(fields[b]) >= 0) { f.docOf = fields[b].id; return; }
    });
    fresh1.forEach(function (f) { f.first = read(f); }); fresh1 = []; // what the page itself had put there
    sweep();
    return fields;
  }
  // The advert without the website's own menus around it.
  function advert() {
    var m = Array.prototype.filter.call(document.querySelectorAll('main,[role=main],article'), shown).map(function (e) { return e.innerText || ''; }).sort(function (a, b) { return b.length - a.length; })[0] || '';
    return m.length > 300 ? m.slice(0, 30000) : '';
  }
  // Many websites write the job once more in the page for search engines: the cleanest place for its title and employer.
  function posting() {
    var out = null;
    Array.prototype.forEach.call(document.querySelectorAll('script[type="application/ld+json"]'), function (s) {
      try {
        var v = JSON.parse(s.textContent); (function look(x) { if (!x || typeof x !== 'object' || out) return; if (Array.isArray(x)) { x.forEach(look); return; } if (/JobPosting/.test(x['@type'])) { out = { title: txt(x.title || x.name).slice(0, 120), org: txt((x.hiringOrganization || {}).name || (typeof x.hiringOrganization === 'string' ? x.hiringOrganization : '')).slice(0, 90), closes: String(x.validThrough || '').slice(0, 10) }; return; } if (x['@graph']) look(x['@graph']); })(v);
      } catch (e) { /* not ours to repair */ }
    });
    return out;
  }
  // Links from an advert to the real application form. "sure" ones go to a website that only holds forms.
  var FORMS = /^(forms\.gle|docs\.google\.com|forms\.office\.com|forms\.cloud\.microsoft|form\.typeform\.com|[\w-]+\.typeform\.com|airtable\.com|(form\.)?jotform\.com|tally\.so|[\w.-]*\.(greenhouse\.io|lever\.co|workable\.com|bamboohr\.com|smartrecruiters\.com|ashbyhq\.com|zohorecruit\.com|breezy\.hr))$/;
  function ways() {
    var out = [];
    Array.prototype.forEach.call(document.querySelectorAll('a[href]'), function (a) {
      var u; try { u = new URL(a.href); } catch (e) { return; }
      if (!/^https?:$/.test(u.protocol) || !shown(a) || a.closest('nav,header,footer')) return;
      if (u.href.split('#')[0] === location.href.split('#')[0]) return;
      var h = u.hostname.replace(/^www\./, ''), w = txt(a.textContent), named = w.toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
      if (/^docs\.google\.com$/.test(h) && !/\/forms\//.test(u.pathname)) return;
      // Some job sites write the name of the form's website on a link that goes through their own address.
      var sure = FORMS.test(h) || FORMS.test(named) && !/\s/.test(named), text = w.length < 60 && /^(click here to )?(apply|start (your )?application|application (form|link|portal))\b(?!.*\b(later|filter|saved|cv|coupon)\b)/i.test(w);
      if ((sure || text) && !out.some(function (x) { return x.url === u.href; })) out.push({ url: u.href, to: FORMS.test(named) ? named : h === location.hostname.replace(/^www\./, '') ? '' : h, sure: sure });
    });
    return out.sort(function (a, b) { return b.sure - a.sure; }).slice(0, 5);
  }
  // A page that only checks whether a person is there. Nothing is read or changed on it.
  function wall() { return /^(just a moment|attention required|verify(ing)? (that )?you|security (check|verification)|checking your browser|are you (a )?(human|robot)|robot check|human verification)/i.test(document.title) || !!document.querySelector('#challenge-form,#challenge-running,#cf-challenge-running,script[src*="/cdn-cgi/challenge-platform/"][src*="orchestrate"]'); }
  // A check inside an advert that has opened and failed, or is waiting to be passed.
  function checking() { return !!document.querySelector('script[src*="challenges.cloudflare.com/turnstile"],iframe[src*="challenges.cloudflare.com"],iframe[src*="hcaptcha.com/captcha"],iframe[src*="recaptcha/api2/bframe"]'); }
  function menuOpen() { return !!document.querySelector('[aria-haspopup=listbox][aria-expanded=true],[role=combobox][aria-expanded=true]'); }
  function shellOf(el) {
    if (el.tagName !== 'INPUT') return el;
    var a = el.closest('.ant-select') || el.closest('[class*=control]') || el.parentElement && el.parentElement.closest('[class*=select]') || el;
    for (var n = 0; !shown(a) && a.parentElement && n < 3; n++) a = a.parentElement;
    return a;
  }
  // "Yes" and "No" drawn as two buttons.
  var CHOICE = /^(yes|no|maybe|not sure|n\/a|not applicable|male|female|prefer not to say|single|married)$/i;
  function choices(el, used) {
    var p = el.parentElement, bs = p && Array.prototype.filter.call(p.querySelectorAll('button,[role=button]'), shown);
    if (bs && bs.length === 1 && p.parentElement) { p = p.parentElement; bs = Array.prototype.filter.call(p.querySelectorAll('button,[role=button]'), shown); }
    if (!bs || bs.length < 2 || bs.length > 6 || bs[0] !== el || used.has(el)) return;
    var w = bs.map(function (b) { return txt(b.textContent).toLowerCase(); });
    if (!w.every(function (x) { return CHOICE.test(x); }) || !(w.indexOf('yes') >= 0 && w.indexOf('no') >= 0 || w.indexOf('male') >= 0 && w.indexOf('female') >= 0)) return;
    if (el.closest('dialog,[role=dialog],[role=alertdialog],[class*=cookie],[class*=consent],[class*=modal],nav,header') || !el.closest('form') && document.querySelectorAll('input,select,textarea').length < 3) return;
    if (bs.some(function (b) { return b.getAttribute('type') === 'submit'; })) return;
    var q = question(el, p, bs); if (!q || /\b(submit|sure|cookies?|delete|cancel|proceed|leave this page|discard)\b/i.test(q)) return;
    bs.forEach(function (b) { used.add(b); if (!plainLook.has(b)) plainLook.set(b, b.className); });
    add({ el: el, show: p, kind: 'one', btns: true, parts: bs, options: bs.map(function (b) { return txt(b.textContent); }), label: q, required: must(p, rawLabel(el)) || /\*\s*$/.test(txt((p.previousElementSibling || p).textContent)) });
  }
  var plainLook = new WeakMap();
  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }
  function common(g) { var p = g[0].parentElement; while (p && !g.every(function (e) { return p.contains(e); })) p = p.parentElement; return p || g[0]; }
  function partText(e) { return txt(ownLabel(e) || e.getAttribute('data-value') || e.getAttribute('data-answer-value') || (e.nextSibling && txt(e.nextSibling.textContent)) || clone(e.parentElement) || e.value).slice(0, 300); }
  function isBlank(t, o) { return !t || (o && o.value === '') || /^[-\u2013\u2014\s]*(please )?(choose|select|pick)\b.*$|^-+$/i.test(t); }

  // What a field holds now, as text.
  function read(f) {
    var e = f.el;
    if (f.kind === 'file') return e.files && e.files.length ? e.files[0].name : (f.done && !e.isConnected ? f.done : '');
    if (f.kind === 'text') return txt(e.value !== undefined ? e.value : e.textContent);
    if (f.kind === 'select') return e.selectedIndex < 0 || isBlank(txt(e.options[e.selectedIndex].textContent), e.options[e.selectedIndex]) ? '' : txt(e.options[e.selectedIndex].textContent);
    if (f.kind === 'multi') return Array.prototype.filter.call(e.options, function (o) { return o.selected; }).map(function (o) { return txt(o.textContent); }).join('; ');
    if (f.kind === 'one' || f.kind === 'many' || f.kind === 'tick') { var got = f.parts.filter(on); if (!got.length && f.btns && f.said !== undefined) got = [f.parts[f.said]]; return got.map(f.btns ? function (b) { return txt(b.textContent); } : partText).join('; '); }
    if (f.kind === 'drop') { var s = e.querySelector('[role=option][aria-selected=true]'), t = s ? txt(s.getAttribute('data-value') || '') : ''; return t; }
    if (f.kind === 'combo') {
      var c = f.show, v = c.querySelector('[class*=single-value],[class*=singleValue],[class*=multi-value],[class*=multiValue],.ant-select-selection-item,.ant-select-content-has-value');
      if (v) return txt(v.getAttribute('title') || v.textContent);
      if (!f.btn) return txt(e.value);
      if (e.tagName === 'INPUT') return txt(e.value);
      if (e.hasAttribute('data-placeholder') || e.querySelector('[class*=placeholder],[data-placeholder]')) return '';
      var w = txt(e.textContent).replace(/[\u200b\ufeff]/g, '');
      if (f.options && f.options.length) return f.options.indexOf(w) >= 0 && !isBlank(w) ? w : '';
      return isBlank(w) || w === f.look ? '' : w;
    }
    return '';
  }
  function on(p) {
    if (plainLook.has(p)) return p.getAttribute('aria-pressed') === 'true' || p.getAttribute('aria-checked') === 'true' || p.getAttribute('data-state') === 'on' || p.className !== plainLook.get(p) && /(^|[\s_-])(active|selected|checked|on|primary)([\s_-]|$)/i.test(p.className);
    return p.type === 'radio' || p.type === 'checkbox' ? p.checked : p.getAttribute('aria-checked') === 'true'; }

  // ---------- writing ----------
  function fire(el, type, E, init) { el.dispatchEvent(new (win(el)[E || 'Event'])(type, Object.assign({ bubbles: true, cancelable: true, composed: true }, init || {}))); }
  function press(el) {
    var r = el.getBoundingClientRect(), at = { view: win(el), clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 };
    if (win(el).PointerEvent) fire(el, 'pointerdown', 'PointerEvent', at);
    fire(el, 'mousedown', 'MouseEvent', at);
    if (win(el).PointerEvent) fire(el, 'pointerup', 'PointerEvent', at);
    fire(el, 'mouseup', 'MouseEvent', at);
    el.click();
  }
  function setValue(el, v) {
    var W = win(el), proto = el.tagName === 'TEXTAREA' ? W.HTMLTextAreaElement : el.tagName === 'SELECT' ? W.HTMLSelectElement : W.HTMLInputElement;
    if (el.focus) el.focus({ preventScroll: true });
    if (el.isContentEditable) el.textContent = v;
    else Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, v);
    fire(el, 'input', 'InputEvent', { inputType: 'insertText', data: String(v).slice(0, 1) });
    fire(el, 'change');
    fire(el, 'blur', 'FocusEvent', { bubbles: false }); fire(el, 'focusout', 'FocusEvent');
  }
  // A real press can also send the form when the page's maker forgot to mark a button. While we press, nothing can be sent.
  function noSend(e) { e.preventDefault(); e.stopImmediatePropagation(); }
  function guard(yes) { roots().forEach(function (r) { r[yes ? 'addEventListener' : 'removeEventListener']('submit', noSend, true); }); }
  // Controls the person can answer. all: also those in a section that is closed.
  function controls(root, all) {
    return Array.prototype.filter.call(root.querySelectorAll('input,select,textarea'), function (e) {
      return !/^(hidden|submit|button|image|reset|search|password)$/.test(String(e.type).toLowerCase()) && !/captcha/i.test((e.name || '') + (e.id || '')) && !sideForm(e) && (all || shown(e));
    });
  }
  // A button that still has to be pressed to send the application.
  function sendButton() {
    return roots().some(function (r) { return Array.prototype.some.call(r.querySelectorAll('button,input[type=submit],input[type=button],[role=button],a[class*=btn],a[class*=button],a[class*=Button]'), function (b) {
      return /^(apply|submit|send)( (my|your|this|the))?( (application|form|cv|resume))?$/i.test(txt(b.value && b.tagName === 'INPUT' ? b.value : b.textContent)) && !b.closest('nav,footer') && !sideForm(b) && shown(b);
    }); });
  }
  // Was it sent? Many forms carry words of thanks above questions that are still open, so the words alone are never enough.
  function thanks(body) {
    var re = /thank you for (applying|your application|submitting)|application (has been |was |is )?(successfully )?(submitted|received|sent)|response has been recorded|successfully (submitted|applied)/gi, t = body.slice(0, 6000), m, sure = false;
    while (!sure && (m = re.exec(t))) sure = !/\b(once|after|when|until|unless|if|before|not|cannot|will be|every|each|any|no)\b[^.!?\n]*$/i.test(t.slice(Math.max(0, m.index - 70), m.index));
    if (!sure && !/thank you for your interest/i.test(t) || sendButton()) return false;
    var n = 0, all = 0; roots().forEach(function (r) { n += controls(r).length; all += controls(r, true).length; });
    return sure ? n < 3 : !all;
  }
  // Sections of a form that are closed, such as "Profile Information >". Each is opened once; the person may close it again.
  var pressed = new WeakSet();
  function openSections() {
    var n = 0, all = roots().some(function (r) { return controls(r, true).length > 0; }) || sendButton();
    function press(e) { pressed.add(e); n++; if (e.tagName === 'DETAILS') e.open = true; else e.click(); }
    if (!all) return 0;
    guard(true);
    try {
      roots().forEach(function (r) {
        var whole = Array.prototype.filter.call(r.querySelectorAll('a,button,[role=button]'), function (e) { return /^\W*(expand|open|show) all( sections)?\W*$/i.test(txt(e.textContent)) && shown(e) && inPage(e); })[0];
        if (whole) { if (!pressed.has(whole)) press(whole); return; }
        Array.prototype.forEach.call(r.querySelectorAll('details:not([open])'), function (e) { if (!pressed.has(e) && controls(e, true).length) press(e); });
        Array.prototype.forEach.call(r.querySelectorAll('[aria-expanded=false]'), function (e) {
          if (pressed.has(e) || !shown(e) || !inPage(e) || e.hasAttribute('aria-haspopup') || /^(INPUT|SELECT|TEXTAREA|LI)$/.test(e.tagName) || /^(combobox|listbox|menuitem|treeitem|option)$/.test(e.getAttribute('role') || '') || e.closest('nav,header,footer,[role=navigation],[role=menu],[role=menubar],[class*=select]')) return;
          var id = e.getAttribute('aria-controls'), box = id && document.getElementById(id), p = e;
          for (var i = 0; !box && i < 3 && p; i++, p = p.parentElement) if (p.nextElementSibling && !p.nextElementSibling.matches('[aria-expanded]') && !p.nextElementSibling.querySelector('[aria-expanded]')) { box = p.nextElementSibling; }
          if (box && !box.contains(e) && controls(box, true).length && !controls(box).length) press(e);
        });
      });
    } finally { guard(false); }
    return n;
  }
  // A link that only works on this page, and does not go to another one.
  function inPage(e) { var a = e.closest('a[href]'); return !a || /^\s*(#|javascript:)/i.test(a.getAttribute('href')); }
  function openList(f) {
    var e = f.el, id = e.getAttribute('aria-controls') || e.getAttribute('aria-owns'), root = e.getRootNode(), l = id && root.getElementById && root.getElementById(id);
    var ant = e.closest('.ant-select') && Array.prototype.filter.call(document.querySelectorAll('.ant-select-dropdown'), function (d) { return !/dropdown-hidden|slide-up-leave/.test(d.className) && d.getBoundingClientRect().height > 2 && (!l || d.contains(l)); }).pop();
    if (e.closest('.ant-select')) return ant || null; // it also has a hidden list with only two or three of the choices, for screen readers
    if (l && l.querySelector('[role=option]')) return l;
    var shell = e.closest('[class*=container],[class*=select]');
    return shell && shell.querySelector('[role=listbox]') || Array.prototype.filter.call(root.querySelectorAll('[role=listbox]'), function (x) { return shown(x) && !fields.some(function (g) { return g.el === x; }); }).pop() || null;
  }
  function listOptions(f) {
    var l = openList(f); if (!l) return [];
    return Array.prototype.filter.call(l.querySelectorAll(l.matches('.ant-select-dropdown') ? '.ant-select-item-option' : '[role=option]'), function (o) { return txt(o.textContent) && o.getAttribute('aria-disabled') !== 'true'; });
  }
  function face(f) { return f.el.closest('.ant-select') ? f.el.closest('.ant-select').firstElementChild : f.el.closest('[class*=control]') || f.el; }
  function key(el, k, c) { fire(el, 'keydown', 'KeyboardEvent', { key: k, code: k, keyCode: c, which: c }); }
  async function openCombo(f) {
    f.el.focus({ preventScroll: true });
    if (!listOptions(f).length) { if (f.btn && f.el.tagName !== 'INPUT') press(f.el); else fire(face(f), 'mousedown', 'MouseEvent', { button: 0 }); }
    function opening() { return f.el.getAttribute('aria-expanded') === 'true'; } // pressing again would close it
    for (var i = 0; i < (opening() ? 25 : 10) && !listOptions(f).length; i++) {
      await tick(60);
      if (i === 3 && !listOptions(f).length && !opening()) { if (f.btn && f.el.tagName !== 'INPUT') key(f.el, 'ArrowDown', 40); else press(f.el); }
      if (i === 6 && !listOptions(f).length && !opening()) key(f.el, 'ArrowDown', 40);
    }
    return listOptions(f);
  }
  // Long lists draw only the part in view, so read them while scrolling.
  async function eachOption(f, seen) {
    var box = (openList(f) || f.el).querySelector('.ant-select-dropdown-list-holder,.rc-virtual-list-holder');
    // On a busy phone such a list can be half drawn, so its end counts only when nothing has changed for a while.
    for (var i = 0, still = 0, was = ''; i < 120; i++) {
      var l = listOptions(f), hit = seen(l); if (hit) return hit;
      if (!box) return null;
      if (box.scrollTop + box.clientHeight >= box.scrollHeight - 2) { var now = l.length + '/' + box.scrollHeight + '/' + box.clientHeight; still = now === was ? still + 1 : 0; was = now; if (still >= 5) return null; }
      else { box.scrollTop += Math.max(100, box.clientHeight - 40); still = 0; }
      await tick(40);
    }
    return null;
  }
  async function closeCombo(f) {
    var l = openList(f), had = l && shown(l);
    if (had) { var in1 = document.activeElement && l.contains(document.activeElement) ? document.activeElement : l; key(in1, 'Escape', 27); }
    if (!had || listOptions(f).some(shown)) key(f.el, 'Escape', 27);
    if (f.btn && f.el.tagName !== 'INPUT') { await tick(60); if (listOptions(f).some(shown) && f.el.getAttribute('aria-expanded') !== 'false') { f.el.click(); await tick(60); } }
    fire(f.el, 'blur', 'FocusEvent', { bubbles: false }); fire(f.el, 'focusout', 'FocusEvent'); f.el.blur();
  }
  function typeIn(el, v) { Object.getOwnPropertyDescriptor(win(el).HTMLInputElement.prototype, 'value').set.call(el, v); fire(el, 'input', 'InputEvent', { inputType: 'insertText', data: v }); }

  async function write(f, a) {
    var i, o;
    if (f.kind === 'text') { setValue(f.el, a.value); }
    else if (f.kind === 'select') {
      if (a.pick[0] === undefined || !f.el.options[a.pick[0]]) return false;
      setValue(f.el, f.el.options[a.pick[0]].value);
      var W = win(f.el), jq = (W.wrappedJSObject || W).jQuery; if (jq && /chosen|chzn/.test((f.el.nextElementSibling || {}).className || '')) jq(f.el).trigger('chosen:updated');
      if (f.el.selectedIndex !== a.pick[0]) { f.el.selectedIndex = a.pick[0]; fire(f.el, 'change'); }
    } else if (f.kind === 'multi') { a.pick.forEach(function (n) { f.el.options[n].selected = true; }); fire(f.el, 'input'); fire(f.el, 'change'); }
    else if (f.kind === 'one' || f.kind === 'many') {
      for (i = 0; i < a.pick.length; i++) { o = f.parts[a.pick[i]]; if (o && !on(o)) { if (o.tagName === 'INPUT') { o.click(); if (!o.checked && o.labels && o.labels[0]) o.labels[0].click(); } else press(o); await tick(20); if (f.btns) f.said = a.pick[i]; } }
    } else if (f.kind === 'drop') {
      var want = f.options[a.pick[0]];
      press(f.el); await tick(350);
      o = Array.prototype.filter.call(f.el.querySelectorAll('[role=option]'), function (x) { return txt(x.getAttribute('data-value') || x.textContent) === want && shown(x); }).pop();
      if (!o) { var l = Array.prototype.filter.call(f.el.getRootNode().querySelectorAll('[role=option]'), function (x) { return txt(x.getAttribute('data-value') || x.textContent) === want && shown(x); }); o = l[l.length - 1]; }
      if (!o) return false;
      press(o); await tick(350);
    } else if (f.kind === 'combo') {
      var opts = await openCombo(f), text = a.text || (f.options && f.options[a.pick[0]]) || a.value, hit = await eachOption(f, function (l) { return best(l, text); }) || best(opts, text);
      // It was on the list when the page was read, so it is only late.
      for (i = 0; i < 6 && !hit && !f.btn && (f.options || []).indexOf(txt(text)) >= 0; i++) { await tick(100); hit = await eachOption(f, function (l) { return best(l, text); }); }
      if (!hit && f.btn) { await closeCombo(f); return false; }
      if (!hit) { typeIn(f.el, text); for (i = 0; i < 20 && !hit; i++) { await tick(150); hit = best(listOptions(f), text); } }
      if (!hit) { typeIn(f.el, ''); await closeCombo(f); return false; }
      press(hit); await tick(80);
      for (i = 0; i < 24 && !read(f); i++) await tick(50); // a slow phone needs a moment to show it
      if (f.btn && listOptions(f).some(shown)) { key(hit, 'Enter', 13); await tick(60); if (listOptions(f).some(shown)) await closeCombo(f); }
    } else return false;
    await tick(15);
    return !!read(f);
  }
  function best1(words, text) { return best(words.map(function (w) { return { textContent: w }; }), text); }
  function best(opts, text) {
    var t = txt(text).toLowerCase();
    if (!t) return null;
    function find(fn) { return opts.filter(function (o) { return fn(txt(o.textContent).toLowerCase()); })[0]; }
    return find(function (x) { return x === t; }) || find(function (x) { return x.indexOf(t + ',') === 0; }) || find(function (x) { return x.indexOf(t) === 0 && t.length > 3; }) || null;
  }

  // ---------- colours: blue = filled, yellow = needs the person ----------
  // Why a yellow box is left to the person, in a line under it. The words are drawn by a style, so the page's own text stays as it was.
  var tips = [];
  function sweep() { tips = tips.filter(function (x) { var f = byId[x.id]; if (f && f.mark === 'need' && f.tipEl === x.el && x.el.isConnected && f.show.isConnected) return true; if (x.el.parentNode) x.el.parentNode.removeChild(x.el); if (f && f.tipEl === x.el) f.tipEl = null; return false; }); }
  function tip(f) {
    var words = f.mark === 'need' ? f.note || f.tip || '' : '';
    if (f.tipEl && (!words || !f.tipEl.isConnected)) { if (f.tipEl.parentNode) f.tipEl.parentNode.removeChild(f.tipEl); f.tipEl = null; }
    if (!words) return;
    if (f.tipEl) { f.tipEl.setAttribute('data-qareer-tip', words); return; }
    try {
      var at = f.show, W = win(at), row = function (p) { var c = W.getComputedStyle(p), d = c.display; return /flex/.test(d) && !/column/.test(c.flexDirection) || /grid|table-row|^inline$/.test(d); };
      if (/^(TD|TH|LI|TR|BODY|HTML)$/.test(at.tagName)) return;
      for (var i = 0; i < 3 && at.parentElement && row(at.parentElement); i++) at = at.parentElement;
      if (!at.parentElement || row(at.parentElement) || /^(TR|TBODY|TABLE|UL|OL|SELECT|BODY|HTML)$/.test(at.parentElement.tagName) || /^(TD|TH|LI|TR)$/.test(at.tagName)) return;
      var root = at.getRootNode(), home = root.head || root;
      if (!home.querySelector('style[data-qareer]')) { var st = document.createElement('style'); st.setAttribute('data-qareer', '1'); st.textContent = '[data-qareer-tip]{display:block!important;clear:both!important;float:none!important;position:static!important;width:auto!important;height:auto!important;margin:5px 0 8px!important;padding:0!important;border:0!important;background:none!important;font:13px/1.35 sans-serif!important;color:#7A4B00!important;text-align:left!important;white-space:normal!important}[data-qareer-tip]::after{content:"Qareer: " attr(data-qareer-tip)}'; home.appendChild(st); }
      var d = document.createElement('div'); d.setAttribute('data-qareer-tip', words); d.setAttribute('aria-hidden', 'true');
      at.parentElement.insertBefore(d, at.nextSibling); f.tipEl = d; tips.push({ id: f.id, el: d });
    } catch (e) { /* a page that will not take it still has the bar */ }
  }
  function paint(f) {
    tip(f);
    var s = f.show.style;
    if (f.mark === 'need') { s.setProperty('outline', '3px solid #FFB21A', 'important'); s.setProperty('outline-offset', '3px', 'important'); s.setProperty('background-color', '#FFF3D6', 'important'); }
    else if (f.mark === 'check') { s.setProperty('outline', '2px dashed #1E2A78', 'important'); s.setProperty('outline-offset', '3px', 'important'); s.setProperty('background-color', '#EEF0FF', 'important'); }
    else if (f.mark === 'ok') { s.removeProperty('outline'); s.removeProperty('outline-offset'); if (f.kind !== 'file') s.setProperty('background-color', '#EEF0FF', 'important'); }
    else { s.removeProperty('outline'); s.removeProperty('outline-offset'); s.removeProperty('background-color'); }
  }
  ['input', 'change', 'click'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      if (!e.isTrusted) return;
      var t = e.composedPath ? e.composedPath()[0] : e.target;
      fields.forEach(function (f) {
        if (f.el !== t && !(f.parts && f.parts.some(function (p) { return p === t || p.contains(t); })) && !(f.kind !== 'text' && f.show.contains(t))) return;
        if (ev !== 'click') touched.add(f.el);
        if (f.btns && ev === 'click') { var n = f.parts.findIndex(function (p) { return p === t || p.contains(t); }); if (n >= 0) { f.said = n; touched.add(f.el); } }
        setTimeout(function () { if ((f.mark === 'need' || f.mark === 'check') && read(f)) { f.mark = 'mine'; paint(f); } }, 60);
      });
    }, true);
  });

  var at = -1, round = 0, here = 0;
  window.__nemi = {
    scan: function () {
      state = { busy: true, step: 'scan' }; guard(true);
      (async function () {
        collect();
        var y = window.pageYOffset, n = 0;
        for (var i = 0; i < fields.length; i++) {
          var f = fields[i];
          if (f.kind !== 'combo' || read(f) || n++ > 40) continue;
          if (f.btn) f.look = txt(f.el.textContent);
          var all = []; await openCombo(f);
          await eachOption(f, function (l) { l.forEach(function (o) { var w = txt(o.textContent); if (all.indexOf(w) < 0) all.push(w); }); return null; });
          f.options = all.slice(0, 400); f.blank = f.options.map(function (o) { return isBlank(o); });
          await closeCombo(f);
          await tick(f.btn ? 120 : 30);
        }
        window.scrollTo(0, y);
        guard(false); state = { busy: false, step: 'scanned' };
      })().catch(function (e) { guard(false); state = { busy: false, step: 'scanned', error: String(e) }; });
      return true;
    },
    fields: function () {
      return fields.map(function (f) {
        return { id: f.id, kind: f.kind, type: f.type, label: f.label, section: f.section, options: f.options, blank: f.blank, required: f.required, optional: !f.required && !!optional[f.label], max: f.max, hint: f.hint, auto: f.auto, name: f.name, accept: f.accept,
          value: read(f), touched: touched.has(f.el), done: !!f.done, failed: !!f.failed, mark: f.mark || '', doc: !!f.doc, docOf: f.docOf };
      });
    },
    page: function () {
      var frames = [];
      roots().forEach(function (r) { Array.prototype.forEach.call(r.querySelectorAll('iframe[src]'), function (i) {
        var other = false; try { other = !i.contentDocument; } catch (e) { other = true; }
        var b = i.getBoundingClientRect();
        if (other && b.height > 250 && b.width > 200 && /^https?:/.test(i.src) && !/captcha|youtube|maps\.|doubleclick|googlesyndication|facebook|ads?\./i.test(i.src)) frames.push(i.src);
      }); });
      var body = document.body ? document.body.innerText || '' : '';
      // Long lists of choices are not part of the advert.
      Array.prototype.forEach.call(document.querySelectorAll('select'), function (x) { var l = x.options.length > 3 && x.innerText; if (l) body = body.replace(l, function () { return ''; }); });
      var h1 = document.querySelector('h1');
      return { ways: ways(), wall: wall(), checking: checking(), url: location.href, title: document.title, h1: h1 ? txt(h1.textContent).slice(0, 200) : '', advert: advert(), post: posting(), frames: frames, text: body.slice(0, 30000), count: fields.length,
        captcha: !!document.querySelector('iframe[src*=captcha],.g-recaptcha,.h-captcha,.cf-turnstile'),
        login: !!document.querySelector('input[type=password]') || /accounts\.google\.com|login\.microsoftonline/.test(location.host),
        thanks: thanks(body) };
    },
    fill: function (plan) {
      state = { busy: true, step: 'fill' }; guard(true);
      (async function () {
        var y = window.pageYOffset;
        for (var i = 0; i < plan.length; i++) {
          var a = plan[i], f = byId[a.id];
          if (!f) continue;
          // The page drew this box again while we worked: the reason is kept, and the new box takes it over.
          if (!f.el.isConnected) { if (a.need && !f.done) { f.note = a.note || ''; f.tip = a.tip || f.tip || ''; f.seen = 1; f.mark = 'need'; } continue; }
          if (touched.has(f.el) && !a.mine) continue;
          if (a.keep) { if (read(f) && !f.mark) { f.done = 1; f.wrote = f.wrote || read(f); f.mark = 'ok'; f.seen = 1; paint(f); } continue; }
          f.note = a.note || ''; f.tip = a.tip || f.tip || ''; f.seen = 1;
          if (a.need) { if (!read(f)) { f.mark = 'need'; } paint(f); continue; }
          if (a.fix && read(f)) { f.done = 1; f.wrote = read(f); f.mark = 'check'; paint(f); continue; }
          var ok = false;
          try {
            ok = await write(f, a);
            // On a slow phone a menu can open too late. When the answer is on its list, one more try.
            if (!ok && f.kind === 'combo' && f.el.isConnected && !touched.has(f.el) && f.options && best1(f.options, a.text || f.options[(a.pick || [])[0]] || a.value)) { await tick(400); ok = !!read(f) || await write(f, a); }
          } catch (e) { ok = false; }
          f.done = ok ? 1 : 0; f.failed = !ok; if (ok) f.wrote = read(f);
          f.mark = ok ? (a.mine ? 'mine' : a.check ? 'check' : 'ok') : 'need'; if (ok && a.mine) touched.add(f.el);
          paint(f);
        }
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        window.scrollTo(0, y);
        guard(false); state = { busy: false, step: 'filled' };
      })().catch(function (e) { guard(false); state = { busy: false, step: 'filled', error: String(e) }; });
      return true;
    },
    attach: function (id, name, mime, b64) {
      var f = byId[id];
      if (!f || !f.el.isConnected) return false;
      try {
        var bin = atob(b64), u = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        var W = win(f.el), dt = new W.DataTransfer();
        dt.items.add(new W.File([u], name, { type: mime }));
        f.el.files = dt.files;
        var ok = f.el.files.length === 1;
        fire(f.el, 'input'); fire(f.el, 'change');
        f.done = ok ? name : 0; f.round = round; f.mark = ok ? 'ok' : 'need'; paint(f);
        return ok;
      } catch (e) { f.mark = 'need'; paint(f); return false; }
    },
    // The page took the file we put in (its box is empty again): the next document can go in.
    docWait: function () { return fields.some(function (f) { return f.kind === 'file' && f.docOf != null && f.done && f.el.isConnected && !(f.el.files && f.el.files.length); }); },
    docNext: function (id) { var f = byId[id], s = f && byId[f.docOf]; if (f) { f.done = 0; f.mark = ''; paint(f); } if (s && !read(s)) { s.mark = ''; paint(s); } }, // the page emptied its own choice: that is not a question left for the person
    has: function (text) { return !!text && (document.body.innerText || '').toLowerCase().indexOf(String(text).toLowerCase()) >= 0; },
    state: function () { return state; },
    // Numbers for the bar at the top. "fresh" = visible questions that appeared after the last fill (a new page of the form).
    rewind: function () { at = -1; },
    begin: function () { round++; },
    count: function () {
      var done = 0, need = 0, check = 0; sweep();
      // Some pages remove the file box once a file is in it.
      Object.keys(byId).forEach(function (k) { var f = byId[k]; if (f.kind === 'file' && f.done && f.round === round && fields.indexOf(f) < 0 && !f.el.isConnected) done++; });
      fields.forEach(function (f) {
        if (!f.mark || !f.show.isConnected || !shown(f.show)) return;
        var v = f.done && f.kind === 'file' ? 1 : read(f);
        if (f.mark === 'need' && v) { f.mark = 'mine'; paint(f); }
        else if (f.mark !== 'need' && !v) { f.mark = 'need'; paint(f); }
        if (f.mark === 'need') need++; else done++;
        if (f.mark === 'check') check++;
      });
      return { done: done, need: need, check: check };
    },
    open: openSections,
    // Questions that are on the page, empty, and that nobody has marked: they are the person's, in yellow.
    rest: function (tipWords) { var n = 0; fields.forEach(function (f) { if (!f.mark && f.kind !== 'secret' && f.kind !== 'tick' && f.kind !== 'file' && shown(f.show) && !read(f)) { f.mark = 'need'; f.tip = tipWords || ''; f.seen = 1; paint(f); n++; } }); return n; },
    fresh: function () {
      var before = fields, n = 0, had = {};
      before.forEach(function (f) { had[f.id] = 1; });
      collect();
      fields.forEach(function (f) { if (!had[f.id] && f.kind !== 'secret') n++; });
      return n;
    },
    // Which questions are on screen, so that the same step is not filled over and over.
    sign: function () { return fields.map(function (f) { return f.label; }).join('|').slice(0, 1500); },
    typing: function () { var a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return menuOpen() || !!a && (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT' && !/^(radio|checkbox|button|submit|file)$/.test(a.type)); },
    next: function () {
      var l = fields.filter(function (f) { return f.mark === 'need' && shown(f.show); });
      if (!l.length) l = fields.filter(function (f) { return f.mark === 'check' && shown(f.show); });
      if (!l.length) return false;
      at = (at + 1) % l.length; here = l[at].id;
      l[at].show.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return { at: at + 1, of: l.length, need: l[at].mark === 'need', note: l[at].note || '', label: l[at].label };
    },
    goTo: function (id) { var f = byId[id]; if (!f || !f.el.isConnected) return false; here = id; f.show.scrollIntoView({ block: 'center', behavior: 'smooth' }); return true; },
    // The question the person is on: the box they tapped, or the one we scrolled to last.
    current: function () {
      var a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement;
      var f = fields.filter(function (x) { return x.el === a; })[0]; if (f) here = f.id;
      f = byId[here]; if (!f || !f.el.isConnected || !shown(f.show)) return null;
      return { id: f.id, kind: f.kind, type: f.type, label: f.label, section: f.section, max: f.max, hint: f.hint, note: f.note || '', need: f.mark === 'need', value: read(f), mine: touched.has(f.el) && read(f) !== f.wrote };
    },
    ways: ways, wall: wall, checking: checking,
    // Answers the person gave themselves: what a field holds now, when neither we nor the page put it there.
    learned: function () {
      var l = fields.filter(function (f) { return f.el.isConnected; }).map(answer).filter(own);
      // An answer finished just before the page showed its next step is no longer among the fields.
      return l.concat(left.filter(function (x) { return !fields.some(function (f) { return f.label === x.label && f.section === x.section; }); }));
    }
  };
  function answer(f) { return { label: f.label, section: f.section, value: read(f), was: f.wrote || '', first: touched.has(f.el) ? '' : f.first || '', kind: f.kind, type: f.type, options: (f.options || []).slice(0, 60), typing: document.activeElement === f.el && f.kind === 'text' }; }
  function own(x) { return !/^(secret|file|tick)$/.test(x.kind) && x.value && x.value !== x.was && x.value !== x.first; }
  // On "change" a box is finished: the person has left it.
  document.addEventListener('change', function (e) {
    var f = e.isTrusted && fields.filter(function (x) { return x.el === e.target; })[0]; if (!f || f.kind !== 'text' && f.kind !== 'select') return;
    var x = answer(f); x.typing = false; if (own(x)) left = left.filter(function (y) { return y.label !== x.label || y.section !== x.section; }).concat(x).slice(-60);
  }, true);
})();
