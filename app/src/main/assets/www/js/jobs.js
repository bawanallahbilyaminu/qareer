// Finds jobs. Each phone reads the public pages itself, for its own user, slowly, and keeps what it read.
// The rules each site publishes for automated readers (robots.txt) were checked on 23 Dec 2026:
//  - myjobmag.com: listing and job pages are open; search results, addresses with "?", /apply-now/
//    and /job-application/ are closed, so nothing here ever asks for those.
//  - hotnigerianjobs.com: open; we use the RSS feed the site offers.
//  - ngojobsite.com: open except /wp-admin/; we use the RSS feed the site offers.
//  - Greenhouse and Jobicy: public job list services made for this.
(function () {
  var HOUR = 3600000;

  function get(url) {
    return NB.call('jobsHttp', { url: url }).then(function (r) {
      if (r.status !== 200) throw new Error('status ' + r.status);
      return r.body;
    });
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function dom(html) { return new DOMParser().parseFromString(html, 'text/html'); } // never runs scripts
  function clean(s) { return String(s || '').replace(/[\s\u00a0]+/g, ' ').trim(); }

  // Page content as plain text, one line per paragraph or bullet.
  function blockText(el) {
    var out = [''];
    var BLOCK = /^(P|DIV|LI|UL|OL|H[1-6]|BR|TR|TABLE|SECTION|ARTICLE|BLOCKQUOTE)$/;
    (function walk(n) {
      if (n.nodeType === 3) { out[out.length - 1] += n.nodeValue.replace(/[\s\u00a0]+/g, ' '); return; }
      if (n.nodeType !== 1 || /^(SCRIPT|STYLE|INS|FORM|IFRAME|NOSCRIPT|SVG|BUTTON)$/i.test(n.nodeName)) return;
      var b = BLOCK.test(n.nodeName);
      if (b) out.push(n.nodeName === 'LI' ? '\u2022 ' : '');
      for (var c = n.firstChild; c; c = c.nextSibling) walk(c);
      if (b) out.push('');
    })(el);
    return out.map(clean).filter(function (l) { return l && l !== '\u2022'; }).join('\n');
  }

  var EMAIL = /[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}/gi;
  function emails(text) {
    var m = String(text || '').match(EMAIL) || [];
    return m.map(function (e) { return e.replace(/\.+$/, ''); })
      .filter(function (e, i, a) { return a.indexOf(e) === i && !/(myjobmag|hotnigerianjobs|ngojobsite|jobicy)\./i.test(e); });
  }
  function web(u, base) {
    try { var x = new URL(u, base); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch (e) { return ''; }
  }

  // Works out how to apply from the advert: an online form, an email address, or the advert page itself.
  function howToApply(el, text, base) {
    var links = Array.prototype.slice.call(el.querySelectorAll('a[href]')), form = '', own = new URL(base).hostname.replace(/^www\./, '');
    links.forEach(function (a) {
      var u = web(a.getAttribute('href'), base);
      if (!u) return;
      var h = new URL(u).hostname.replace(/^www\./, '');
      if (h === own || /(^|\.)(facebook|twitter|x|linkedin|instagram|whatsapp|telegram|t|youtube|wa)\.(com|me)$/.test(h) && !/linkedin\.com\/jobs/.test(u)) return;
      if (/apply|application|click here|form|portal/i.test(a.textContent) || /forms?\.|docs\.google\.com\/forms|forms\.gle|greenhouse|lever\.co|workable|bamboohr|smartrecruiters/i.test(u)) form = u;
    });
    var cut = text.search(/how to apply|method of application|application (method|procedure|process)/i);
    var near = emails(cut >= 0 ? text.slice(cut) : text);
    if (form) return { type: 'form', url: form, email: near[0] || '' };
    if (near.length) return { type: 'email', email: near[0], url: '' };
    return { type: 'page', url: base, email: '' };
  }

  function closing(text) {
    var m = String(text).match(/(?:closing date|deadline|closes?|expires?|not later than|latest by|before)[^\n0-9]{0,40}\n?\s*((?:\d{1,2}(?:st|nd|rd|th)?\s+[A-Z][a-z]+,?\s+20\d\d)|(?:[A-Z][a-z]+\s+\d{1,2}(?:st|nd|rd|th)?,?\s+20\d\d)|(?:\d{4}-\d\d-\d\d))/i);
    if (!m) return '';
    var s = m[1].replace(/(\d)(st|nd|rd|th)/i, '$1').replace(/,/g, ' ');
    var d = new Date(/^\d{4}-/.test(s) ? s + 'T12:00:00' : s + ' 12:00');
    return isNaN(d) ? '' : iso(d);
  }
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function day(s) { var d = new Date(s); return isNaN(d) ? '' : iso(d); }

  function splitTitle(t) {
    t = clean(t);
    var i = t.toLowerCase().lastIndexOf(' at ');
    if (i > 2) return [t.slice(0, i), t.slice(i + 4)];
    var m = t.match(/^(.+?)\s+((?:massive |nationwide |fresh |graduate |trainee |internship |exp\.? |entry[- ]level |ongoing |& )*(?:job )?recruitment.*)$/i);
    return m ? [clean(m[2]), m[1]] : [t, ''];
  }
  function make(j) {
    j.states = j.states || Places.inText(j.where || '');
    j.remote = !!j.remote || /\bremote\b/i.test((j.where || '') + ' ' + (j.title || ''));
    return j;
  }
  function rss(xml) {
    var d = new DOMParser().parseFromString(xml, 'text/xml');
    if (d.querySelector('parsererror')) d = new DOMParser().parseFromString(xml.replace(/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/gi, '&amp;'), 'text/xml');
    return Array.prototype.map.call(d.getElementsByTagName('item'), function (it) {
      function v(n) { var e = it.getElementsByTagName(n)[0]; return e ? e.textContent.trim() : ''; }
      return { title: clean(v('title')), link: v('link'), html: v('content:encoded') || v('description'), text: v('description'), date: day(v('pubDate')) };
    });
  }
  // The advert must still be on the site it claims to be from.
  function on(url, host) { try { var u = new URL(url); return u.protocol === 'https:' && u.hostname.replace(/^www\./, '') === host; } catch (e) { return false; } }

  var KEEP = 21; // days a job stays in the list when its closing date is not known
  function slug(s) { return s === 'FCT Abuja' ? 'abuja' : s.toLowerCase().replace(/ /g, '-'); }

  var SOURCES = {
    myjobmag: {
      name: 'MyJobMag', home: 'https://www.myjobmag.com/', every: 3 * HOUR,
      key: function (me) { return SOURCES.myjobmag.lists(me).map(function (l) { return l.p; }).join(','); },
      // The site's own lists this person needs, and how many pages of each to read the first time (about 18 jobs a page).
      lists: function (me) {
        var l = [];
        function add(p, deep, st) { if (p && !l.some(function (x) { return x.p === p; })) l.push({ p: p, deep: deep, st: st || '' }); }
        function state(s, deep) { if (s) add('jobs-location/' + slug(s), deep, s); }
        (Store.d.jobs.look || []).forEach(function (x) { if (x.st) state(x.st, 10); else add('jobs-by-field/' + x.f, 6); }); // what they searched for
        state(Store.d.seeState, 10);
        Fit.pages(me).forEach(function (c) { add('jobs-by-field/' + c, 6); });
        state(me.stateHome, 10); state(me.stateOrigin, 3);
        add('jobs-by-date/this-week', 8);
        return l;
      },
      // Reads one page at a time, a little of each list in turn, so the first screens fill quickly. After the first time
      // it stops at the first page that is mostly what it saw last time.
      list: async function (me, put, force) {
        var st = Store.d.jobs, read = st.read = st.read || {}, run = {}, n = 0, bad = 0, err = null, old = iso(new Date(Date.now() - KEEP * 86400000)), l, x;
        function due(x) {
          var r = run[x.p], b = read[x.p]; if (r) return !r.end;
          var age = Date.now() - (b ? b.at : 0); return age < 0 || age >= (force ? 10 * 60000 : 3 * HOUR);
        }
        // Asked again for every page: the person may pick another state, or turn the site off, meanwhile.
        while (n < Jobs.most && Store.d.jobs === st && !(Store.d.off || {}).myjobmag && (l = SOURCES.myjobmag.lists(Store.d.me).filter(due)).length) {
          x = l.sort(function (a, b) { return (run[a.p] || { n: 0 }).n - (run[b.p] || { n: 0 }).n; })[0];
          var r = run[x.p] = run[x.p] || { n: 0, seen: {}, ids: [] }, was = read[x.p] || {}, fresh = 0, known = 0;
          if (n++) await wait(1500);
          try {
            var got = SOURCES.myjobmag.parseList(await get('https://www.myjobmag.com/' + x.p + (r.n ? '/' + (r.n + 1) : '')));
            if (!got.length && !r.n) throw new Error('nothing found');
            bad = 0; r.n++;
            got.forEach(function (j) {
              if (x.st && j.states.indexOf(x.st) < 0) j.states.push(x.st); // the site lists it under this state
              if (!r.seen[j.id]) { fresh++; r.ids.push(j.id); } r.seen[j.id] = 1;
              if ((was.ids || []).indexOf(j.id) >= 0) known++;
            });
            put(got);
            var full = was.deep && Date.now() - was.deep < 5 * 86400000;
            if (!fresh || r.n >= x.deep || full && known * 2 >= got.length || got.every(function (j) { return j.date && j.date < old; })) {
              r.end = 1; read[x.p] = { at: Date.now(), deep: full ? was.deep : Date.now(), ids: r.ids.slice(0, 40) };
            }
          } catch (e) { err = e; r.end = 1; if (++bad > 1 || n === 1) break; }
        }
        for (var k in read) if (Date.now() - read[k].at > 10 * 86400000) delete read[k];
        if (err && (bad > 1 || n === 1)) throw err;
      },
      parseList: function (html) {
        return Array.prototype.map.call(dom(html).querySelectorAll('li.job-list-li'), function (li) {
          var a = li.querySelector('h2 a[href^="/job/"]');
          if (!a) return null;
          var t = splitTitle(a.textContent), item = li.querySelector('.job-item'), where = '';
          if (item) where = clean(Array.prototype.map.call(item.querySelectorAll('a[href^="/jobs-location/"]'), function (x) { return x.textContent; }).join(', '));
          var more = item && item.textContent.match(/and (\d+) other/), dt = li.querySelector('#job-date'), sal = li.querySelector('.job-salary');
          return make({ id: 'mjm:' + a.getAttribute('href').slice(5), src: 'myjobmag', title: t[0], org: t[1], where: where + (more ? ' +' + more[1] : ''),
            many: !!more, date: MjmDate(dt && dt.textContent), salary: sal ? clean(sal.textContent) : '', url: 'https://www.myjobmag.com' + a.getAttribute('href') });
        }).filter(Boolean);
      },
      open: async function (j) { return SOURCES.myjobmag.parseJob(await get(j.url), j); },
      parseJob: function (html, j) {
        var d = dom(html), main = d.querySelector('#printable');
        if (!main) throw new Error('layout');
        // The site writes the name of the form's website ("forms.gle") on a link of its own. We never read that address ourselves:
        // it opens only when the person taps "Fill the form", in the page they are looking at, as in any browser.
        var own = d.querySelector('#printable a[href^="/apply-now/"]') || d.querySelector('a[href^="/apply-now/"]') || d.querySelector('a.apply-but[href^="/job-application/"]'), to = '';
        if (own) { to = clean(own.textContent).replace(/^.*\bon\s+(?=[\w.-]+\.[a-z]{2,}$)/i, '').replace(/^www\./, ''); if (!/^[\w-]+(\.[\w-]+)+$/.test(to)) to = ''; }
        Array.prototype.forEach.call(main.querySelectorAll('#read-in-ad > p:first-child, .prompt-link, .read-learn-more, .apply-sec'), function (x) { x.remove(); });
        Array.prototype.forEach.call(main.querySelectorAll('a[href*="/course/"], a[href="/cv"]'), function (a) { var p = a.closest('p'); if (p) p.remove(); });
        var info = {};
        Array.prototype.forEach.call(main.querySelectorAll('.job-key-info li'), function (li) {
          var k = li.querySelector('.jkey-title'), v = li.querySelector('.jkey-info');
          if (k && v) info[clean(k.textContent)] = clean(v.textContent).replace(/ ,/g, ',');
        });
        var subs = Array.prototype.map.call(main.querySelectorAll('.subjob-title'), function (s) { return clean(s.textContent); });
        var text = blockText(main), dates = d.querySelector('.read-date-sec');
        var r = { text: text, apply: howToApply(main, text, j.url), closes: closing(dates ? clean(dates.textContent) : '') || closing(text) };
        r.apply.n = 1; if (own && r.apply.type === 'page') r.apply = { type: 'form', url: web(own.getAttribute('href'), j.url), email: '', to: to, n: 1 };
        if (info.Location) { r.where = info.Location; }
        if (info['Salary Range']) r.salary = info['Salary Range'];
        if (info.Experience) r.experience = info.Experience;
        if (info.Qualification) r.education = info.Qualification;
        if (subs.length > 1) r.roles = subs;
        return r;
      }
    },
    hotnigerianjobs: {
      name: 'Hot Nigerian Jobs', home: 'https://www.hotnigerianjobs.com/', every: 3 * HOUR,
      list: async function () { return SOURCES.hotnigerianjobs.parseList(await get('https://www.hotnigerianjobs.com/feed/rss.xml')); },
      parseList: function (xml) {
        return rss(xml).slice(0, 400).map(function (r) {
          if (!on(r.link, 'hotnigerianjobs.com') || /career news|list of successful|recruitment exercise/i.test(r.title)) return null;
          var t = splitTitle(r.title), id = (r.link.match(/hotjobs\/(\d+)/) || [])[1], sal = r.text.match(/salary:\s*(.+?)(?:\.\s|$)/i);
          if (!id) return null;
          var place = r.text.match(/(?:located|positions? (?:below |are |is )?(?:located )?|based|duty station)[^.]*?\bin\b\s+([^.:]{3,140})/i);
          return make({ id: 'hnj:' + id, src: 'hotnigerianjobs', title: t[0], org: t[1], where: place ? clean(place[1]) : '', states: Places.inText(place ? place[1] : r.text),
            date: r.date, salary: sal ? clean(sal[1]).slice(0, 60) : '', brief: years(clean(r.text)), url: r.link });
        }).filter(Boolean);
      },
      open: async function (j) { return SOURCES.hotnigerianjobs.parseJob(await get(j.url), j); },
      parseJob: function (html, j) {
        var d = dom(html), main = d.querySelector('.mycase .mycase4');
        if (!main) throw new Error('layout');
        var subs = [];
        Array.prototype.forEach.call(main.querySelectorAll('a[href*="/hotjobs/"]'), function (a) {
          if (!/view details/i.test(a.textContent)) return;
          var u = web(a.getAttribute('href'), j.url), p = a.closest('p'), name = '';
          while (p && !name) { p = p.previousElementSibling; if (p && p.querySelector('strong')) name = clean(p.textContent).replace(/^\d+\.?\)?\s*/, ''); }
          if (name && on(u, 'hotnigerianjobs.com')) subs.push({ title: name, url: u, id: 'hnj:' + (u.match(/hotjobs\/(\d+)/) || [])[1] });
        });
        // The site hides email addresses from automated readers. We leave them hidden: the person
        // sees the address when they open the page themselves.
        var hidden = !!main.querySelector('.__cf_email__, a[href*="email-protection"]');
        var text = blockText(main).replace(/\[email\s*protected\]/g, '(address on the job page)');
        var a = howToApply(main, text, j.url), loc = text.match(/^Locations?:\s*(.+)$/m);
        if (hidden && a.type !== 'form') a = { type: 'page', url: j.url, email: '', hiddenEmail: true };
        var r = { text: text, apply: a, closes: closing(text), subs: subs };
        if (loc && !subs.length) r.where = clean(loc[1]);
        return r;
      }
    },
    ngojobsite: {
      name: 'NGO Job Site', home: 'https://ngojobsite.com/', every: 3 * HOUR,
      // The site's own post list (WordPress) gives a week of jobs in one small request. The RSS feed is the spare way.
      list: async function () {
        var deep = !Store.d.jobs.list.some(function (j) { return j.src === 'ngojobsite'; }) || !(Store.d.jobs.src.ngojobsite || {}).wide;
        try {
          var a = SOURCES.ngojobsite.parsePosts(await get('https://ngojobsite.com/wp-json/wp/v2/posts?per_page=' + (deep ? 100 : 30) + '&_fields=date,link,title,content'));
          if (a.length) { Store.d.jobs.src.ngojobsite.wide = 1; return a; }
        } catch (e) { console.warn('ngojobsite post list: ' + e.message); await wait(1500); }
        return SOURCES.ngojobsite.parseList(await get('https://ngojobsite.com/feed/'));
      },
      parsePosts: function (json) {
        return SOURCES.ngojobsite.rows(JSON.parse(json).map(function (p) {
          return { title: clean(dom(p.title.rendered).body.textContent), link: p.link, html: p.content.rendered, date: String(p.date).slice(0, 10) };
        }));
      },
      parseList: function (xml) { return SOURCES.ngojobsite.rows(rss(xml)); },
      rows: function (l) {
        return l.map(function (r) {
          var t = splitTitle(r.title);
          if (!on(r.link, 'ngojobsite.com') || !t[1]) return null; // Posts without "at <organisation>" are articles.
          var body = dom(r.html).body, text = blockText(body).replace(/\nThe post .* appeared first on [\s\S]*$/, '');
          var last = body.querySelectorAll('p a');
          Array.prototype.forEach.call(last, function (a) { if (/appeared first/.test(a.parentNode.textContent)) a.parentNode.remove(); });
          var loc = text.match(/(?:location|duty station|based in)s?\s*[:\-\u2013]?\s*(.{3,90})/i), where = loc ? clean(loc[1]) : '';
          var st = Places.inText(where); if (!st.length) st = Places.inText(text.slice(0, 1500));
          return make({ id: 'ngo:' + r.link.replace(/^https:\/\/(www\.)?ngojobsite\.com\//, '').replace(/\/$/, ''), src: 'ngojobsite', title: t[0], org: t[1],
            where: st.length ? st.slice(0, 3).join(', ') : where, states: st, date: r.date, url: r.link, text: text, apply: howToApply(body, text, r.link), closes: closing(text) });
        }).filter(Boolean);
      },
      open: async function () { return {}; } // The feed already carries the whole advert.
    },
    greenhouse: {
      whole: true, name: 'Company career pages', home: '', every: 6 * HOUR,
      boards: { moniepoint: 'Moniepoint', oneacrefund: 'One Acre Fund', resolvetosavelives: 'Resolve to Save Lives', alxafrica: 'ALX Africa' },
      list: async function () {
        var out = [], err = null, b = SOURCES.greenhouse.boards;
        for (var k in b) {
          try { out = out.concat(SOURCES.greenhouse.parseList(await get('https://boards-api.greenhouse.io/v1/boards/' + k + '/jobs'), k)); } catch (e) { err = e; }
          await wait(400);
        }
        if (!out.length && err) throw err;
        return out;
      },
      parseList: function (json, board) {
        return JSON.parse(json).jobs.map(function (j) {
          var where = clean(j.location && j.location.name), all = where + ' ' + j.title;
          if (!/nigeria/i.test(all) && !Places.inText(where).length && !/^(remote|africa|remote,? africa)$/i.test(where)) return null;
          if (/city, country/i.test(where)) where = 'Nigeria';
          return make({ id: 'gh:' + board + ':' + j.id, src: 'greenhouse', title: clean(j.title), org: SOURCES.greenhouse.boards[board], where: where.replace(/, Nigeria/g, ''),
            states: Places.inText(where + ' ' + j.title), date: day(j.first_published || j.updated_at), closes: j.application_deadline ? day(j.application_deadline) : '',
            url: web(j.absolute_url), apply: { type: 'form', url: web(j.absolute_url), email: '' } });
        }).filter(Boolean);
      },
      open: async function (j) {
        var p = j.id.split(':'), d = JSON.parse(await get('https://boards-api.greenhouse.io/v1/boards/' + p[1] + '/jobs/' + p[2]));
        return SOURCES.greenhouse.parseJob(d);
      },
      parseJob: function (d) { var t = document.createElement('textarea'); t.innerHTML = d.content || ''; return { text: blockText(dom(t.value).body) }; }
    },
    jobicy: {
      whole: true, name: 'Jobicy', home: 'https://jobicy.com/', every: 6 * HOUR,
      list: async function () { return SOURCES.jobicy.parseList(await get('https://jobicy.com/api/jobs?count=50&geo=anywhere')); },
      parseList: function (json) {
        return (JSON.parse(json).jobs || []).filter(function (j) { return /anywhere|worldwide|nigeria|africa/i.test(j.jobGeo) && on(j.url, 'jobicy.com'); }).map(function (j) {
          var text = blockText(dom(j.jobDescription || '').body), t = document.createElement('textarea');
          t.innerHTML = j.jobTitle; var title = clean(t.value); t.innerHTML = j.companyName;
          return make({ id: 'jcy:' + j.id, src: 'jobicy', title: title, org: clean(t.value), where: 'Remote', remote: true, date: day(j.pubDate), url: j.url, text: text,
            salary: j.salaryMin ? [j.salaryCurrency, j.salaryMin, '-', j.salaryMax].join(' ') : '', apply: { type: 'page', url: j.url, email: '' } });
        });
      },
      open: async function () { return {}; }
    }
  };

  function MjmDate(s) {
    s = clean(s);
    var dm = s.match(/^\d{1,2} [A-Z][a-z]+/);
    if (!s) return '';
    if (dm) s = dm[0];
    if (/today/i.test(s)) return iso(new Date());
    var y = new Date().getFullYear(), d = new Date(s + ' ' + y + ' 12:00');
    if (isNaN(d)) return '';
    if (d - Date.now() > 3 * 86400000) d.setFullYear(y - 1);
    return iso(d);
  }

  // Adds what was just read to what the phone already has, and keeps what was learnt about a job before.
  function merge(st, k, got, whole) {
    var old = {}, now = {};
    st.list.forEach(function (j) { if (j.src === k) old[j.id] = j; });
    got.forEach(function (j) {
      var o = old[j.id]; now[j.id] = 1; if (!o) return;
      (o.states || []).forEach(function (s) { if (j.states.indexOf(s) < 0) j.states.push(s); });
      if (o.opened) ['text', 'apply', 'closes', 'subs', 'roles', 'experience', 'education', 'opened', 'where'].forEach(function (f) { if (o[f] !== undefined) j[f] = o[f]; });
    });
    st.list = st.list.filter(function (j) { return j.src !== k || !whole && !now[j.id]; }).concat(got);
    tidy(st);
  }
  var RANK = ['ngojobsite', 'greenhouse', 'myjobmag', 'hotnigerianjobs', 'jobicy'], MOST = { myjobmag: 900, hotnigerianjobs: 500, ngojobsite: 250 };
  function plain(x) { return String(x || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/\b(limited|ltd|plc|nigeria|company|the|and)\b/g, ' ').replace(/ +/g, ' ').trim(); }
  // The same firm written in two ways: every word of the shorter name is in the longer one.
  function firm(a, b) {
    function w(x) { return plain(x.replace(/\d+ (openings?|positions?)/ig, ' ')).split(' ').filter(function (y) { return y.length > 1; }).map(function (y) { return y.slice(0, 5); }); }
    a = w(a); b = w(b); if (a.length > b.length) { var c = a; a = b; b = c; }
    return a.length > 1 && a.every(function (x) { return b.indexOf(x) >= 0; });
  }
  // "Dangote" on one site and "Dangote Industries Limited" on another: a one-word name that the longer name begins with.
  function lead(a, b) {
    function w(x) { return plain(String(x || '').replace(/\(.*?\)/g, ' ')).split(' ').filter(Boolean); }
    a = w(a); b = w(b); if (a.length > b.length) { var c = a; a = b; b = c; }
    return a.length === 1 && b.length > 1 && a[0].length >= 6 && b[0] === a[0];
  }
  // One job site loses the dash in "3\u20135 years" and writes "35 years". Nobody asks for that.
  function years(s) {
    return String(s || '').replace(/(\b(?:at least|minimum(?: of)?|over|than|up to)\s+)?\b(\d{2,3}) ?(?=years?\b|yrs\b)/ig, function (all, before, n) {
      var a = n.length === 3 ? [n[0], n.slice(1)] : [n[0], n[1]], low = +a[0], high = +a[1], ok = low && low < high && high - low <= 5;
      if (n.length === 2 && +n < 23 && (before || +n > 13)) ok = false;
      return ok ? (before || '') + low + '-' + high + ' ' : all;
    });
  }
  function tidy(st) {
    var seen = {}, titles = {}, count = {}, today = iso(new Date()), old = iso(new Date(Date.now() - KEEP * 86400000)), me = Store.d.me, near = [Store.d.seeState, me.stateHome].concat((st.look || []).map(function (x) { return x.st; })).filter(Boolean);
    function newest(a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.src === 'jobicy' ? 1 : 0) - (b.src === 'jobicy' ? 1 : 0); }
    // Many sites carry the same advert. Keep one, from the site that gives the most help.
    var l = st.list.sort(function (a, b) { return (b.opened ? 1 : 0) - (a.opened ? 1 : 0) || RANK.indexOf(a.src) - RANK.indexOf(b.src); }).filter(function (j) {
      if ((j.closes && j.closes < today) || !(SOURCES[j.src] || {}).whole && !j.closes && j.date && j.date < old) return false;
      var same = j.org && !/recruitment|positions/i.test(j.title) ? plain(j.title) + '|' + plain(j.org) + '|' + (j.src === 'greenhouse' || j.src === 'jobicy' ? j.id : '') : j.id;
      var name = plain(j.title), twin = same === j.id || j.src === 'greenhouse' || j.src === 'jobicy' ? null : (titles[name] || []).filter(function (o) { return (o.src !== j.src || (o.states || []).join() === (j.states || []).join()) && (firm(o.org, j.org) || o.src !== j.src && (o.states || []).join() === (j.states || []).join() && lead(o.org, j.org)); })[0];
      if (twin && !seen[same]) seen[same] = twin;
      if (seen[j.id] || seen[same]) { // the other site may know one more state for it
        var o = seen[same]; if (o && o.id !== j.id) (j.states || []).forEach(function (s) { o.states = o.states || []; if (o.states.indexOf(s) < 0) o.states.push(s); });
        return false;
      }
      seen[j.id] = seen[same] = j; if (j.org) (titles[name] = titles[name] || []).push(j); return true;
    });
    // A phone should not hold everything. The ones in the person's state and kind of work stay before the others.
    function mine(j) { return (j.opened ? 4 : 0) + ((j.states || []).some(function (s) { return near.indexOf(s) >= 0; }) ? 2 : 0) + (Fit.role(j, me) ? 2 : 0); }
    if (l.length > 400) l = l.map(function (j) { return [mine(j), j]; }).sort(function (a, b) { return b[0] - a[0] || newest(a[1], b[1]); }).map(function (x) { return x[1]; })
      .filter(function (j) { count[j.src] = (count[j.src] || 0) + 1; return count[j.src] <= (MOST[j.src] || 200); });
    st.list = l.sort(newest);
    for (var k in st.src) st.src[k].n = l.filter(function (j) { return j.src === k; }).length;
  }
  function changed() { var m = (Store.d.jobs.src || {}).myjobmag, off = (Store.d.off || {}).myjobmag; return !!m && !off && !m.err && m.key !== SOURCES.myjobmag.key(Store.d.me); }

  var busy = null;
  window.Jobs = {
    most: 45, // pages of MyJobMag in one go; the daily look for alerts reads fewer
    SOURCES: SOURCES, emails: emails, blockText: blockText, closing: closing, howToApply: howToApply, clean: clean, iso: iso, web: web,
    // Refreshes sources that are due. Saved jobs stay when a site cannot be reached.
    refresh: function (force, onStep) {
      // Something else was asked for while it was reading: look again when it is done.
      if (busy) return busy.then(function (r) { return changed() ? Jobs.refresh(false, onStep) : r; });
      busy = (async function () {
        var st = Store.d.jobs; st.src = st.src || {}; var off = Store.d.off || {}, failed = 0, asked = 0;
        await Promise.all(Object.keys(SOURCES).map(async function (k) {
          var s = SOURCES[k], m = st.src[k] = st.src[k] || { at: 0 };
          if (off[k]) { st.list = st.list.filter(function (j) { return j.src !== k; }); m.at = 0; m.wide = 0; if (k === 'myjobmag') st.read = {}; return; }
          if (s.key && m.key !== s.key(Store.d.me)) m.at = 0; // the person now lives elsewhere or wants other work
          var age = Date.now() - m.at;
          if (age >= 0 && age < (force ? 10 * 60000 : s.every)) return;
          asked++;
          function put(got) { if (Store.d.jobs !== st || (Store.d.off || {})[k]) return; merge(st, k, got, s.whole); if (onStep) onStep(); }
          try {
            var got = await s.list(Store.d.me, put, force);
            if (got) { if (!got.length) throw new Error('nothing found'); put(got); }
            m.at = Date.now(); m.err = ''; if (s.key) m.key = s.key(Store.d.me);
          } catch (e) { failed++; m.err = String(e.message || e).slice(0, 80); console.warn('source ' + k + ' failed: ' + m.err); }
          if (onStep) onStep();
        }));
        tidy(st);
        st.at = Date.now();
        Store.save();
        return { asked: asked, failed: failed };
      })();
      busy.then(function () { busy = null; }, function () { busy = null; });
      return busy;
    },
    // What the person typed in the search box: MyJobMag has a list for each state and each kind of work, so the app reads
    // the one that fits. True when there is something new to read.
    look: function (words) {
      var st = Store.d.jobs, now = Date.now(), l = (st.look || []).filter(function (x) { return now - x.at < 5 * 86400000; }), add = [];
      if ((Store.d.off || {}).myjobmag || String(words).trim().length < 2) return false;
      Places.inText(words).slice(0, 1).forEach(function (s) { add.push({ st: s, at: now }); });
      var f = Fit.field(words); if (f) add.push({ f: f, at: now });
      if (!add.length) return false;
      st.look = add.concat(l.filter(function (x) { return !add.some(function (y) { return y.st === x.st && y.f === x.f; }); })).slice(0, 4);
      Store.save();
      return add.some(function (x) { var r = (st.read || {})[x.st ? 'jobs-location/' + slug(x.st) : 'jobs-by-field/' + x.f]; return !r || now - r.at > 3 * HOUR; });
    },
    // Reads one advert in full, once, when the person opens it.
    // Read before version 0.5, when the link to the form was missed.
    stale: function (j) { return j.src === 'myjobmag' && !!j.apply && j.apply.type === 'page' && !j.apply.n; },
    open: async function (j) {
      if (j.opened && !Jobs.stale(j) || j.sample || !SOURCES[j.src]) return j;
      Object.assign(j, await SOURCES[j.src].open(j));
      if (j.where && !(j.states && j.states.length)) j.states = Places.inText(j.where);
      j.opened = true;
      Store.save();
      return j;
    },
    find: function (id) {
      return Samples().filter(function (j) { return j.id === id; })[0] || Store.d.jobs.list.filter(function (j) { return j.id === id; })[0]
        || Store.d.links.filter(function (j) { return j.id === id; })[0] || null;
    }
  };

  // Made-up adverts for practice. Shown with a "Practice" label; nothing is ever sent.
  window.Samples = function () {
    var soon = new Date(Date.now() + 17 * 86400000);
    return [
      { id: 'sample:form', src: 'sample', sample: true, title: 'Field Officer', org: 'Savannah Health Initiative (not real)', where: 'Kano', states: ['Kano'], closes: iso(soon), url: 'https://practice.qareer.invalid/form.html',
        text: 'This is a made-up job for practice.\nSavannah Health Initiative needs a Field Officer to visit health centres in Kano, talk with mothers about vaccines, and write a short weekly report.\nWhat you need\n\u2022 OND, HND or degree in any field\n\u2022 NYSC discharge or exemption certificate\n\u2022 At least 1 year of field work, or volunteer work\n\u2022 Speaks Hausa and English\n\u2022 Can use a smartphone and Microsoft Excel',
        experience: '1 year', apply: { type: 'form', url: 'https://practice.qareer.invalid/form.html', email: '' } },
      { id: 'sample:email', src: 'sample', sample: true, title: 'Store Keeper', org: 'Kurmi Foods Ltd (not real)', where: 'Kano', states: ['Kano'], closes: iso(soon), url: '',
        text: 'This is a made-up job for practice. The email address goes nowhere.\nKurmi Foods Ltd needs a Store Keeper to receive goods, keep stock records and give out items.\nWhat you need\n\u2022 SSCE, OND or higher\n\u2022 Honest and careful with records\n\u2022 Can count stock and write it down each day\nHow to apply\nSend your CV and cover letter to jobs@example.com with the job title as the subject.',
        apply: { type: 'email', email: 'jobs@example.com', url: '' } }
    ];
  };
})();
