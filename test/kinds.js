// Copies of the form tools people here meet most: two kinds of WordPress form, Microsoft Forms, Jotform and Kobo (Enketo).
const { start, check, ME } = require('./harness'), fs = require('fs'), path = require('path'), pdf = Buffer.from('%PDF-1.4 test');
const KIND = ['gravity', 'cf7', 'msforms', 'jotform', 'enketo'], url = k => 'https://' + k + '.example.com/apply';
const WANT = {
  gravity: { 'input_1.3': 'Amina', 'input_1.6': 'Sani', input_2: ME.email, input_3: ME.phone, input_4a: '4', input_4b: '12', input_4c: '1999', 'input_5.1': ME.address, 'input_5.3': 'Kano', 'input_5.4': 'Kano', 'input_5.5': '', 'input_5.6': 'Nigeria', 'input_6.1': 'Hausa', 'input_6.2': '', 'input_6.3': 'English', input_7: 'file', 'input_8.1': '' },
  cf7: { 'your-name': 'Amina Sani', 'your-email': ME.email, 'tel-1': ME.phone, 'menu-state': 'Kano', 'menu-qual': 'B.Sc/HND', 'radio-1': 'Female', 'menu-nysc': 'Yes', 'file-1': 'file', 'acceptance-1': '' },
  msforms: { r1: 'Sani Amina', r2: ME.phone, r3: ME.email, r4: 'Female', state: 'Kano', dob: '4/12/1999|04/12/1999', r7: 'English,Hausa', lk0: 'none|', lk1: '' },
  jotform: { 'q3_n[first]': 'Amina', 'q3_n[last]': 'Sani', 'q4[day]': '12', 'q4[month]': '04', 'q4[year]': '1999', 'q5[area]': '', 'q5[phone]': ME.phone, q6: ME.email, 'q7[addr_line1]': ME.address, 'q7[addr_line2]': '', 'q7[city]': 'Kano', 'q7[state]': 'Kano', q8: 'Driver' },
  enketo: { '/a/surname': 'Sani', '/a/other': '', '/a/phone': ME.phone, '/a/sex': 'f', '/a/dob': ME.dob, '/a/state': 'ng020', '/a/lga': 'Nassarawa', '/a/lang': 'ha,en', '/a/mail': ME.email }
};
(async () => {
  const pages = {}; KIND.forEach(k => { pages[url(k)] = fs.readFileSync(path.join(__dirname, 'pages/kinds', k + '.html'), 'utf8'); });
  const store = { v: 1, lang: 'en', aiOk: true, me: Object.assign({}, ME), answers: {}, links: [], practiceDone: true, jobs: { at: 0, list: [], src: {} }, apps: KIND.map(k => ({ id: k, tag: k, state: 'ready', made: '2026-12-24', letter: 'Dear', cv: 'cv.pdf', letterFile: 'letter.pdf', job: { id: 'link:' + k, src: 'link', title: 'Driver', org: 'Firm ' + k, where: '', url: url(k), apply: { type: 'form', url: url(k), email: '' } } })) };
  await Promise.all([0, 1].map(async n => { // two phones at once, to be quick
    const S = await start({ pages, store: JSON.parse(JSON.stringify(store)), key: 'x'.repeat(30) }); S.files = { 'cv.pdf': pdf, 'letter.pdf': pdf };
    for (const k of KIND.filter((x, i) => i % 2 === n)) {
      S.bar = null; await S.tap('Applied', true); await S.ui.evaluate(k => { [...document.querySelectorAll('.card')].find(c => c.textContent.includes('Firm ' + k)).querySelector('button').click(); }, k); await S.tap('Fill the form'); await S.until(() => S.bar && / answers filled/.test(S.bar.title), k, 25000); await S.sleep(700);
      const got = await S.jobPage().evaluate(() => { const o = Object.assign({ sent: !!window.SUBMITTED }, window.STATE); document.querySelectorAll('input:not([type=submit]),select,textarea').forEach(e => { const n = e.name || e.id || (e.getAttribute('aria-labelledby') || '').replace(/^QuestionId_| .*$/g, ''); if (/radio|checkbox/.test(e.type)) { o[n] = [o[n], e.checked ? e.value : ''].filter(Boolean).join(','); } else o[n] = e.type === 'file' ? (e.files.length ? 'file' : '') : e.value; }); return o; });
      const bad = Object.entries(WANT[k]).filter(([n, v]) => v.split('|').indexOf(got[n]) < 0); check(k + ': every answer in its place', !bad.length, bad.map(b => [b[0], b[1], got[b[0]]])); check(k + ': not sent', !got.sent);
      await S.event('jobClosed'); await S.sleep(300); await S.ui.evaluate(() => { const b = [...document.querySelectorAll('#sheet button')].find(x => /Not yet/.test(x.textContent)); if (b) b.click(); }); for (let i = 0; i < 4 && !await S.ui.evaluate(() => !!document.querySelector('nav') && document.querySelector('nav').offsetHeight > 0); i++) { await S.ui.evaluate(() => NB.back()); await S.sleep(200); }
    }
    if (n === 0) { const q = S.ai.map(a => a.body).join(' '); if (process.env.SHOW) console.log((q.match(/QUESTIONS:[\s\S]{0,1500}/) || [''])[0]);
      const r = await S.ui.evaluate(() => [Match.keyOf({ label: 'State', section: 'Origin', kind: 'text' }), Match.keyOf({ label: 'State', section: 'Contact address', kind: 'text' }), Match.keyOf({ label: 'State', section: '', kind: 'text' }), Match.keyOf({ label: 'Address Line 2', section: '', kind: 'text' })]); check('"State" alone follows its heading', r.join() === 'stateOrigin,stateHome,,follow', r); }
    check('no errors ' + n, !S.errors.length, S.errors); await S.stop();
  }));
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
