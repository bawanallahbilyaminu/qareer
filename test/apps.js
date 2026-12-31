// The Applied list: what closes first comes first, in plain words; what has closed goes last.
const { start, check, ME } = require('./harness');
const iso = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const job = (i, title, o) => Object.assign({ id: 'link:' + i, src: 'link', title, org: 'Example Ltd', where: 'Kano', states: ['Kano'], date: iso(-12), url: 'https://jobs.example.com/' + i, text: 'We need a ' + title + '.', opened: true, apply: { type: 'email', email: 'hr@example.org', url: '' } }, o);
const app = (i, j, o) => Object.assign({ id: 'a' + i, tag: 'x' + i, job: j, state: 'ready', made: iso(-10), ai: true, letter: 'Dear', cv: 'c.pdf', letterFile: 'l.pdf', pitch: {} }, o);
(async () => {
  const apps = [app(1, job(1, 'Teacher', { closes: iso(-3) })), app(2, job(2, 'Clerk')), app(3, job(3, 'Nurse', { closes: iso(20) })), app(4, job(4, 'Driver', { closes: iso(5) })), app(5, job(5, 'IT Officer', { closes: iso(1) })), app(6, job(6, 'Cashier', { closes: iso(0) })), app(7, job(7, 'Guard'), { state: 'sent', sent: iso(-2) })];
  for (const lang of ['en', 'ha']) {
    const S = await start({ shots: process.argv[2], store: { v: 1, lang, aiOk: true, ais: ['google'], models: ['gemini-3.5-flash-lite'], me: ME, apps, links: [], answers: {}, practiceDone: true, goalAsked: true, count: { ok: true, told: iso(0), off: true }, jobs: { at: Date.now(), list: [], src: {} } }, key: 'AIzaTEST' });
    await S.sleep(500); await S.ui.evaluate(() => document.querySelectorAll('nav button, .tabs button, [role=tab]')[1].click()).catch(() => {}); await S.sleep(400);
    const cards = await S.ui.evaluate(() => [...document.querySelectorAll('.card')].map(c => [c.querySelector('.t').textContent, (c.querySelector('.f span') || {}).textContent || '', (c.querySelector('.f span') || {}).className || '']));
    const order = cards.map(c => c[0]).join(), by = t => (cards.filter(c => c[0] === t)[0] || [])[1];
    check(lang + ': what closes first is first, no date after those, closed last, sent after that', order === 'Cashier,IT Officer,Driver,Nurse,Clerk,Teacher,Guard', order);
    if (lang === 'en') { check('today, tomorrow and days left in plain words', by('Cashier') === 'Closes today' && by('IT Officer') === 'Closes tomorrow' && by('Driver') === '5 days left', cards); check('far off shows the date, and a closed job says so', /^Closes \d/.test(by('Nurse')) && /^Closed \d/.test(by('Teacher')), cards); check('the near ones stand out', cards[0][2] === 'soon' && cards[1][2] === 'soon' && !cards[2][2] && !cards[5][2], cards); if (process.argv[2]) await S.shot('98-applied', true); }
    else check('Hausa words', by('Cashier') === 'Za a rufe yau' && by('IT Officer') === 'Za a rufe gobe' && /^An rufe/.test(by('Teacher')), cards);
    check(lang + ': no errors', !S.errors.length, S.errors); await S.stop();
  }
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
