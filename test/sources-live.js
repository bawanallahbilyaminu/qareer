// Asks the real job sites once, exactly as the app does, and opens one advert from each.
// Usage: node test/sources-live.js [screenshots folder]. Be kind: do not run this over and over.
const { start, check, ME } = require('./harness'), { execFile } = require('child_process');
(async () => {
  const asked = [], fetchIt = u => new Promise((ok, no) => { asked.push([Date.now(), u]); execFile('curl', ['-sS', '--max-time', '40', '--fail', '-A', 'Qareer/0.2 (Android app; reads public job lists for its own user)', u], { maxBuffer: 3e7 }, (e, o) => e ? no(new Error(String(e.message).slice(-120))) : ok(o)); });
  const store = { v: 1, lang: 'en', me: ME, apps: [], links: [], answers: {}, practiceDone: true, jobs: { at: 0, list: [], src: {} } };
  const S = await start({ store, jobs: fetchIt, shots: process.argv[2] });
  const j = await S.until(() => S.ui.evaluate(() => Store.d.jobs.at ? { src: Store.d.jobs.src, n: Store.d.jobs.list.length, list: Store.d.jobs.list.map(j => [j.src, j.id, j.title, j.org, j.where, j.date, j.url]) } : null), 'job lists', 70000);
  for (const k in j.src) check('live: ' + k + ' (' + (j.src[k].n || 0) + ' jobs)', j.src[k].n > 0, j.src[k].err);
  console.log(j.n + ' jobs in all'); await S.sleep(300); await S.shot('30-live-jobs');
  const bad = j.list.filter(x => !x[2] || !/^https:/.test(x[6]) || !/^\d{4}-\d\d-\d\d$/.test(x[5])); check('live: every job has a title, date and link', !bad.length, bad.slice(0, 4));
  for (const k of ['myjobmag', 'hotnigerianjobs', 'ngojobsite', 'greenhouse', 'jobicy']) {
    const one = j.list.find(x => x[0] === k); if (!one) continue;
    const r = await S.ui.evaluate(async id => { const x = await Jobs.open(Jobs.find(id)); return { title: x.title, org: x.org, where: x.where, closes: x.closes, apply: x.apply, subs: (x.subs || []).length, text: (x.text || '').length }; }, one[1]).catch(e => ({ err: e.message.slice(0, 200) })); console.log(k, JSON.stringify(r));
    check('live: ' + k + ' advert opens', r.text > 150, r); await S.sleep(1500);
  }
  const fits = await S.ui.evaluate(() => [...document.querySelectorAll('#list .card')].slice(0, 12).map(c => c.innerText.replace(/\n+/g, ' | '))); console.log(fits.join('\n'));
  const mjm = asked.filter(a => /myjobmag/.test(a[1])).map(a => a[0]); check('live: MyJobMag asked slowly, no forbidden pages', mjm.every((t, i) => !i || t - mjm[i - 1] > 1200 || i >= 3) && !asked.some(a => /myjobmag.*(\?|\/apply-now|\/job-application|\/search)/.test(a[1])), asked.map(a => a[1])); console.log(asked.length + ' pages asked for');
  await S.ui.evaluate(() => { [...document.querySelectorAll('#list .card')][0].click(); }); await S.sleep(1500); await S.shot('31-live-job', true);
  await S.ui.evaluate(() => { NB.back(); }); await S.sleep(200); await S.ui.evaluate(() => { [...document.querySelectorAll('.chip')][1].click(); }); await S.sleep(300); await S.shot('32-near-me');
  check('no errors', !S.errors.length, S.errors); await S.stop();
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
