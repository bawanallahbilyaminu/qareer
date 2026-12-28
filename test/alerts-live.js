// The daily look on the real job sites, for five made-up people, then one matching advert each. Every page is fetched once and kept in the
// folder given, so the test can run again without asking the sites. Usage: node test/alerts-live.js <folder>. Be kind: do not empty the folder often.
const { start, check } = require('./harness'), P = require('./people'), fs = require('fs'), { execFile } = require('child_process'), dir = process.argv[2], asked = [];
let line = Promise.resolve();
const get = u => { const f = dir + '/' + encodeURIComponent(u).slice(0, 180); if (fs.existsSync(f)) return Promise.resolve(fs.readFileSync(f, 'utf8'));
  if (/myjobmag.*(\?|\/apply-now|\/job-application|\/search|\/learn)/.test(u)) { check('no forbidden page', false, u); return Promise.reject(new Error('forbidden')); }
  return line = line.catch(() => {}).then(() => new Promise((ok, no) => { asked.push(u); execFile('curl', ['-sS', '--max-time', '25', '--fail', '-A', 'Qareer (Android app; reads public job lists for its own user)', u], { maxBuffer: 3e7 }, (e, o) => { setTimeout(() => { if (e) return no(new Error(String(e.message).slice(-120))); fs.writeFileSync(f, o); ok(o); }, 700); }); })); };
(async () => {
  const pick = {};
  for (const k in P) {
    const seen = [], S = await start({ path: 'blank.html', pages: { 'https://app.qareer.invalid/blank.html': '<html></html>' }, store: { v: 1, lang: 'en', me: P[k], apps: [], links: [], answers: {}, alerts: { on: true }, openAt: Date.now(), jobs: { at: 1, list: [{ id: 'z', src: 'myjobmag', title: 'Old', date: '2026-01-01', url: 'https://www.myjobmag.com/job/z' }], src: {} } }, jobs: u => { seen.push(u); return get(u); } });
    await S.ui.goto('https://app.qareer.invalid/alerts.html'); S.found = null; S.notes.length = 0; seen.length = 0; const t = Date.now();
    const l = await S.ui.evaluate(async () => { const d = new Date(); d.setHours(12, 0, 0, 0); return Look.run(d); });
    const f = S.found || { jobs: { list: [], src: {} } }; console.log('\n== ' + k + ': ' + f.jobs.list.length + ' jobs, ' + seen.length + ' pages, ' + Math.round((Date.now() - t) / 1000) + ' s', JSON.stringify(f.jobs.src)); console.log(JSON.stringify(l));
    check(k + ': finds jobs, few pages', f.jobs.list.length > 20 && seen.length <= 20, seen.length); check(k + ': no errors', !S.errors.length, S.errors);
    const top = await S.ui.evaluate(jobs => { Store.d.jobs = jobs; const me = Store.d.me; return jobs.list.map(j => [Fit.score(j, me, Fit.check), j.title, j.org, j.where, j.date, j.id]).sort((a, b) => b[0] - a[0]).slice(0, 12); }, f.jobs); console.log(top.map(x => x.slice(0, 5).join(' | ')).join('\n'));
    if (top.length) pick[k] = await S.ui.evaluate(async id => { try { return await Jobs.open(Jobs.find(id)); } catch (e) { return { err: e.message }; } }, top[0][5]);
    await S.stop();
  }
  fs.writeFileSync(dir + '/picked.json', JSON.stringify(pick, null, 1)); console.log('\nnew pages asked for: ' + asked.length); for (const k in pick) console.log(k, pick[k].title, '|', (pick[k].text || pick[k].err || '').length);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
