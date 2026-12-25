// Reads saved copies of each job site's pages and shows what the app gets from them.
// Usage: node test/sources.js <folder of saved pages>
const puppeteer = require('puppeteer-core'), fs = require('fs'), path = require('path');
const dir = process.argv[2], www = path.join(__dirname, '../app/src/main/assets/www/js');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), p = await b.newPage();
  p.on('pageerror', e => console.log('PAGE ERROR', e.message));
  for (const f of ['places.js', 'places2.js', 'jobs.js']) await p.evaluate(fs.readFileSync(path.join(www, f), 'utf8'));
  const F = {}; for (const f of fs.readdirSync(dir)) if (/\.(html|xml|json)$/.test(f)) F[f] = fs.readFileSync(path.join(dir, f), 'utf8');
  const out = await p.evaluate(F => {
    const S = Jobs.SOURCES, o = {}, short = j => [j.title, j.org, j.where, (j.states || []).join('/'), j.date, j.salary || ''].join(' | ').slice(0, 190);
    const lists = { mjm: S.myjobmag.parseList(F['mjm-kano.html']), hnj: S.hotnigerianjobs.parseList(F['hnj-feed.xml']), ngo: S.ngojobsite.parseList(F['ngo-feed.xml']).concat(S.ngojobsite.parseList(F['ngo-feed2.xml'])), gh: S.greenhouse.parseList(F['mp.json'], 'moniepoint'), jcy: S.jobicy.parseList(F['jobicy.json']) };
    for (const k in lists) o[k] = { n: lists[k].length, noState: lists[k].filter(j => !j.states.length && !j.remote).length, noOrg: lists[k].filter(j => !j.org).length, first: lists[k].slice(0, 9).map(short) };
    o.ngoApply = lists.ngo.slice(0, 20).map(j => [j.title.slice(0, 40), j.apply.type, j.apply.url || j.apply.email, j.closes].join(' | '));
    const d = (s, f, u) => { const r = S[s].parseJob(F[f], { url: u }); r.text = r.text.slice(0, 500) + ' ... ' + r.text.slice(-350); return r; };
    o.mjmJob = d('myjobmag', 'mjm-job.html', 'https://www.myjobmag.com/job/x'); o.hnjMany = d('hotnigerianjobs', 'hnj-job.html', 'https://www.hotnigerianjobs.com/hotjobs/1/x.html'); o.hnjOne = d('hotnigerianjobs', 'hnj-one.html', 'https://www.hotnigerianjobs.com/hotjobs/1/x.html');
    return o;
  }, F);
  console.log(JSON.stringify(out, null, 1)); await b.close();
})();
