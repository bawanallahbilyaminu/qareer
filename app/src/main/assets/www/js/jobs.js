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

  var SOURCES = {
    myjobmag: {
      key: function (me) { return Fit.pages(me).concat(Store.d.seeState || me.stateHome || '').join(','); },
      name: 'MyJobMag', home: 'https://www.myjobmag.com/', every: 3 * HOUR,
      list: async function (me) {
        var paths = [];
        [Store.d.seeState, me.stateHome, me.stateOrigin].forEach(function (s) {
          var p = s && (s === 'FCT Abuja' ? 'abuja' : s.toLowerCase().replace(/ /g, '-'));
          if (p && paths.indexOf(p) < 0) paths.push(p);
        });
        // The person's own kind of work first, then where they live, then the two biggest cities.
        var urls = Fit.pages(me).map(function (c) { return 'jobs-by-field/' + c; }).concat(paths.slice(0, 1).map(function (p) { return 'jobs-location/' + p; }), paths.slice(0, 1).map(function (p) { return 'jobs-location/' + p + '/2'; }));
        ['lagos', 'abuja'].forEach(function (p) { if (urls.length < 5 && urls.indexOf('jobs-location/' + p) < 0) urls.push('jobs-location/' + p); });
        var out = [], err = null;
        for (var i = 0; i < Math.min(urls.length, 5); i++) {
          if (i) await wait(1500);
          try {
            var l = SOURCES.myjobmag.parseList(await get('https://www.myjobmag.com/' + urls[i])), at = (urls[i].match(/^jobs-location\/([a-z-]+)/) || [])[1], st = at && Places.states.filter(function (s) { return (s === 'FCT Abuja' ? 'abuja' : s.toLowerCase().replace(/ /g, '-')) === at; })[0];
            if (st) l.forEach(function (j) { if ((j.states || []).indexOf(st) < 0) j.states = (j.states || []).concat(st); }); // the site lists it under this state
            out = out.concat(l);
          } catch (e) { err = e; }
        }
        if (!out.length && err) throw err;
        return out;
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
        return rss(xml).slice(0, 200).map(function (r) {
          if (!on(r.link, 'hotnigerianjobs.com') || /career news|list of successful|recruitment exercise/i.test(r.title)) return null;
          var t = splitTitle(r.title), id = (r.link.match(/hotjobs\/(\d+)/) || [])[1], sal = r.text.match(/salary:\s*(.+?)(?:\.\s|$)/i);
          if (!id) return null;
          var place = r.text.match(/(?:located|positions? (?:below |are |is )?(?:located )?|based|duty station)[^.]*?\bin\b\s+([^.:]{3,140})/i);
          return make({ id: 'hnj:' + id, src: 'hotnigerianjobs', title: t[0], org: t[1], where: place ? clean(place[1]) : '', states: Places.inText(place ? place[1] : r.text),
            date: r.date, salary: sal ? clean(sal[1]).slice(0, 60) : '', brief: clean(r.text), url: r.link });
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
      list: async function () {
        var a = SOURCES.ngojobsite.parseList(await get('https://ngojobsite.com/feed/'));
        await wait(1500);
        try { a = a.concat(SOURCES.ngojobsite.parseList(await get('https://ngojobsite.com/feed/?paged=2'))); } catch (e) { /* one page is enough */ }
        return a;
      },
      parseList: function (xml) {
        return rss(xml).map(function (r) {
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
      name: 'Company career pages', home: '', every: 6 * HOUR,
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
      name: 'Jobicy', home: 'https://jobicy.com/', every: 6 * HOUR,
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

  var busy = null;
  window.Jobs = {
    SOURCES: SOURCES, emails: emails, blockText: blockText, closing: closing, howToApply: howToApply, clean: clean, iso: iso, web: web,
    // Refreshes sources that are due. Saved jobs stay when a site cannot be reached.
    refresh: function (force, onStep) {
      if (busy) return busy;
      busy = (async function () {
        var st = Store.d.jobs; st.src = st.src || {}; var off = Store.d.off || {}, today = iso(new Date()), failed = 0, asked = 0;
        await Promise.all(Object.keys(SOURCES).map(async function (k) {
          var s = SOURCES[k], m = st.src[k] = st.src[k] || { at: 0 };
          if (off[k]) { st.list = st.list.filter(function (j) { return j.src !== k; }); m.at = 0; return; }
          var about = s.key ? s.key(Store.d.me) : ''; if (m.key !== about) { m.key = about; m.at = 0; } // the person now lives elsewhere or wants other work
          var age = Date.now() - m.at;
          if (age >= 0 && age < (force ? 10 * 60000 : s.every)) return;
          asked++;
          try {
            var got = await s.list(Store.d.me), old = {};
            if (!got.length) throw new Error('nothing found');
            st.list.forEach(function (j) { if (j.src === k) old[j.id] = j; });
            got.forEach(function (j) { var o = old[j.id]; if (o && o.opened) ['text', 'apply', 'closes', 'subs', 'roles', 'experience', 'education', 'opened', 'where'].forEach(function (f) { if (o[f] !== undefined) j[f] = o[f]; }); });
            st.list = st.list.filter(function (j) { return j.src !== k; }).concat(got);
            m.at = Date.now(); m.n = got.length; m.err = '';
          } catch (e) { failed++; m.err = String(e.message || e).slice(0, 80); console.warn('source ' + k + ' failed: ' + m.err); }
          if (onStep) onStep();
        }));
        // Many sites carry the same advert. Keep one, from the site that gives the most help.
        var seen = {}, RANK = ['ngojobsite', 'greenhouse', 'myjobmag', 'hotnigerianjobs', 'jobicy'];
        function plain(x) { return String(x || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/\b(limited|ltd|plc|nigeria|company|the|and)\b/g, ' ').replace(/ +/g, ' ').trim(); }
        st.list = st.list.sort(function (a, b) { return (b.opened ? 1 : 0) - (a.opened ? 1 : 0) || RANK.indexOf(a.src) - RANK.indexOf(b.src); }).filter(function (j) {
          var same = j.org && !/recruitment|positions/i.test(j.title) ? plain(j.title) + '|' + plain(j.org) + '|' + (j.src === 'greenhouse' || j.src === 'jobicy' ? j.id : '') : j.id;
          if (seen[j.id] || seen[same] || (j.closes && j.closes < today)) return false;
          seen[j.id] = seen[same] = 1; return true;
        }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.src === 'jobicy' ? 1 : 0) - (b.src === 'jobicy' ? 1 : 0); }).slice(0, 500);
        st.at = Date.now();
        Store.save();
        return { asked: asked, failed: failed };
      })();
      busy.then(function () { busy = null; }, function () { busy = null; });
      return busy;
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
