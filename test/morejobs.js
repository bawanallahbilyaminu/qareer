// Many pages of jobs: made-up MyJobMag lists where the wanted job sits on page 3, as the user found on 25 Dec 2026.
const { start, check, ME } = require('./harness'), M = 'https://www.myjobmag.com/', now = Date.now();
const MON = 'January February March April May June July August September October November December'.split(' ');
const day = n => { const d = new Date(now - n * 864e5); return ('0' + d.getDate()).slice(-2) + ' ' + MON[d.getMonth()]; }, isoDay = n => new Date(now - n * 864e5).toISOString().slice(0, 10);
const li = (id, title, org, st, n) => `<li class="job-list-li"><ul><li class="mag-b"><h2><a href="/job/${id}">${title} at ${org}</a></h2></li><li class="job-item"><ul><li id="job-date">${day(n)} <span><a href="/jobs-location/${st.toLowerCase()}">${st}</a></span></li></ul></li></ul></li>`;
let extra = '', asked = [], times = [], pages = 9;
function mjm(u) {
  const m = u.slice(M.length).match(/^(jobs-(?:location|by-field|by-date)\/[a-z-]+)(?:\/(\d+))?$/); if (!m) throw new Error('forbidden ' + u);
  const p = +(m[2] || 1), tag = m[1].split('/')[1]; if (p > pages) return '<ul></ul>';
  let l = p === 1 && extra ? extra : ''; for (let i = 0; i < 18; i++) l += li(tag + '-' + p + '-' + i, 'Work ' + tag + ' ' + p + ' ' + i, 'Org ' + tag + p + i, tag === 'sokoto' ? 'Sokoto' : 'Lagos', Math.min(p, 9));
  if (tag === 'information-technology' && p === 3) l += li('it-officer-drc', 'IT Officer', 'Danish Refugee Council (DRC)', 'Sokoto', 4);
  return '<ul>' + l + '</ul>';
}
const posts = n => JSON.stringify([...Array(n)].map((_, i) => ({ date: isoDay(i % 7) + 'T10:00:00', link: 'https://ngojobsite.com/p' + i + '/', title: { rendered: 'Officer &#8211; no ' + i + (i % 2 ? ' At ' : ' at ') + 'NGO ' + i }, content: { rendered: '<p>Location: Borno</p><p>Send your CV to a@example.org</p>' } })));
let ngoDown = false, hn = 0;
const rss = l => '<?xml version="1.0"?><rss><channel>' + l.map(i => `<item><title>Clerk ${i} at Shop ${i}</title><link>https://www.hotnigerianjobs.com/hotjobs/${i}/x.html</link><pubDate>${new Date(now - 864e5).toUTCString()}</pubDate><description>Located in Kano State.</description></item>`).join('') + '</channel></rss>';
const net = u => { asked.push(u); times.push(Date.now()); if (u.startsWith(M)) return mjm(u); if (/ngojobsite.*wp-json/.test(u)) { if (ngoDown) throw new Error('down'); return posts(100); } if (/hotnigerian/.test(u)) { hn += 100; return rss([...Array(100)].map((_, i) => hn + i)); } throw new Error('offline'); };
(async () => {
  const S = await start({ store: { v: 1, lang: 'en', me: Object.assign({}, ME, { wants: ['IT Officer'], work: [], edu: [], stateHome: 'Kano', stateOrigin: '' }), apps: [], links: [], answers: {}, practiceDone: true, goalAsked: true, jobs: { at: 0, list: [], src: {} } }, jobs: net, shots: process.argv[2] });
  await S.ui.evaluate(() => { const t = setTimeout; window.setTimeout = (f, ms, ...a) => t(f, ms === 1500 ? 15 : ms, ...a); }); // the test does not wait between pages
  const J = () => S.ui.evaluate(() => ({ at: Store.d.jobs.at, src: Store.d.jobs.src, list: Store.d.jobs.list.map(j => ({ id: j.id, states: j.states, src: j.src })), read: Object.keys(Store.d.jobs.read || {}) }));
  let j = await S.until(async () => { const x = await J(); return x.at ? x : null; }, 'first reading', 60000), n = k => asked.filter(u => u.includes(k)).length, drc = l => l.find(x => x.id === 'mjm:it-officer-drc');
  check('the job on page 3 is found', !!drc(j.list)); check('far more than 120 jobs', j.list.length > 500, j.list.length); check('NGO Job Site: a week of posts in one request', j.src.ngojobsite.n === 100 && n('ngojobsite') === 1, [j.src.ngojobsite, n('ngojobsite')]);
  check('only allowed pages', !asked.some(u => /myjobmag.*(\?|apply-now|job-application|\/search|\/learn)/.test(u))); check('no page asked twice', new Set(asked).size === asked.length); check('never more than 45 MyJobMag pages', n('myjobmag') <= 45, n('myjobmag'));
  // Searching for a state reads that state.
  asked = []; await S.ui.type('#q', 'sokoto'); await S.until(async () => (await J()).read.includes('jobs-location/sokoto'), 'Sokoto list read', 30000); j = await J();
  check('search for a state reads its list', n('jobs-location/sokoto') >= 9 && n('jobs-by-field') === 0, asked.slice(0, 5)); check('its jobs carry the state', j.list.filter(x => x.states.includes('Sokoto')).length > 150);
  await S.sleep(400); check('the DRC job shows in the search', /IT Officer|Work sokoto/.test(await S.text())); await S.ui.evaluate(() => { const q = document.getElementById('q'); q.value = 'IT officer DRC'; q.dispatchEvent(new Event('input')); }); await S.sleep(400); check('search finds the DRC job', /Danish Refugee Council/.test(await S.text())); await S.shot('60-more-jobs');
  // Next day: one page each, old jobs stay, new ones are added.
  await S.sleep(1800); asked = []; extra = li('brand-new', 'Brand New Work', 'New Org', 'Lagos', 0);
  const r = await S.ui.evaluate(async () => { const d = Store.d.jobs; for (const k in d.src) d.src[k].at -= 864e5; for (const k in d.read) d.read[k].at -= 864e5; const a = d.list.length; const r = await Jobs.refresh(false); return { a, b: d.list.length, r }; }); j = await J();
  check('next day: one page of each list', n('myjobmag') === j.read.length, [n('myjobmag'), j.read]); check('next day: the new job is added', j.list.some(x => x.id === 'mjm:brand-new')); check('next day: older jobs stay', !!drc(j.list) && r.b >= r.a && j.list.filter(x => x.src === 'hotnigerianjobs').length === 200, r);
  // Old and closed ones go; a site that is down loses nothing.
  ngoDown = true; const g = await S.ui.evaluate(async () => { const d = Store.d.jobs, x = d.list.find(j => j.id === 'mjm:it-officer-drc'), y = d.list.find(j => j.id === 'mjm:brand-new'); x.date = '2020-01-01'; y.closes = '2020-01-01'; d.src.ngojobsite.at = 0; await Jobs.refresh(false); return { x: d.list.includes(x), y: d.list.includes(y), ngo: d.src.ngojobsite }; });
  check('old and closed jobs go', !g.x && !g.y, g); check('a site that is down loses nothing', g.ngo.n === 100 && !!g.ngo.err, g.ngo);
  const ms = await S.ui.evaluate(() => { const a = performance.now(); Jobs.refresh(false); for (let i = 0; i < 5; i++) { const q = document.getElementById('q'); q.value = 'a' + i; } const l = JSON.stringify(Store.d).length; return { ms: Math.round(performance.now() - a), kb: Math.round(l / 1024) }; }); console.log('saved data ' + ms.kb + ' KB, ' + j.list.length + ' jobs');
  check('no errors', !S.errors.length, S.errors); await S.stop();
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
