// A job link whose page is still loading, one that never loads, and one that carries its details for search engines.
const { start, check } = require('./harness');
const ad = '<h1>Data Clerk</h1><p>' + 'You will enter records and check them each day in our Kano office. '.repeat(12) + '</p>', shell = b => '<title>Job opening | Unguwa Foods</title><nav>Home About Careers Sign in</nav>' + b;
const pages = {
  'https://slow.example.com/job': shell('<main><h1>Loading…</h1></main><script>setTimeout(function(){document.querySelector("main").innerHTML=' + JSON.stringify(ad + '<p>Unguwa Foods is hiring.</p>') + '},4000)</script>'),
  'https://never.example.com/job': shell('<main><h1>Loading…</h1></main>'),
  'https://ld.example.com/job': '<title>x</title><h1>Careers</h1><main>' + ad + '</main><script type="application/ld+json">{"@type":"JobPosting","title":"Records Clerk","hiringOrganization":{"name":"Zaria Mills"},"validThrough":"2027-01-20T00:00"}</script>'
};
(async () => {
  await Promise.all(['slow', 'ld', 'never'].map(async n => {
    const S = await start({ pages, store: { v: 1, lang: 'en', me: {}, apps: [], links: [], answers: {}, goalAsked: true, practiceDone: true, jobs: { at: Date.now(), list: [], src: {} } } }); await S.sleep(300);
    await S.tap('Found a job'); await S.set('pt', 'https://' + n + '.example.com/job'); await S.tap('Continue', true); await S.until(() => S.bar && S.bar.button === 'Use this job', 'bar'); await S.event('jobButton');
    if (n === 'never') { await S.until(() => /not open fully/.test(S.bar.title), 'told', 26000); check('a page that never loads: the person is told', S.store === null || !(S.store.links || []).length); }
    else { const j = await S.until(() => S.ui.evaluate(() => Store.d.links[0]), 'job kept', 15000); check(n + ': title and employer', j.title === (n === 'ld' ? 'Records Clerk' : 'Data Clerk') && j.org === (n === 'ld' ? 'Zaria Mills' : 'Unguwa Foods'), [j.title, j.org]); check(n + ': the advert only, no menus', !/Sign in/.test(j.text)); if (n === 'ld') check('closing date', j.closes === '2027-01-20', j.closes); }
    await S.stop();
  }));
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
