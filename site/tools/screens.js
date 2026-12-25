// Takes the app screens shown on the website from the app's real code. All people, employers and jobs here are made up.
// Run from the repository root, with the packages from README "Test" installed: CHROME=/path/to/chrome node site/tools/screens.js <output folder>
const { start, ME } = require('../../test/harness');
const out = process.argv[2], day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const J = (id, title, org, states, closes, x) => Object.assign({ id, src: 'myjobmag', title, org, where: states.join(', '), states, url: 'https://www.myjobmag.com/job/' + id, date: day(0), closes: day(closes), text: title + ' in ' + states.join(', '), apply: { type: 'page', url: '', email: '' } }, x);
const LIST = [J('a', 'Community Health Officer', 'Zumunci Health Trust', ['Kano'], 9), J('b', 'Field Data Collector', 'Arewa Survey Group', ['Kano', 'Jigawa'], 12, { src: 'ngojobsite' }), J('c', 'Programme Assistant', 'Hadin Kai Foundation', ['Kano'], 15, { src: 'hotnigerianjobs' }), J('d', 'Records Clerk', 'Dala Family Clinic', ['Kano'], 18), J('e', 'Store Officer', 'Kurmi Foods Ltd', ['Kano'], 20)];
const reply = { headline: 'Community health worker with field experience', pitch: { why: '', hire: '', about: '' }, gaps: ['Motorcycle licence'], summary: 'Public health graduate with field experience in Kano, home visits and weekly reporting.', work: [{ i: 0, bullets: ['Visited 40 homes each week to talk with mothers about vaccines.', 'Wrote weekly reports in Microsoft Excel.'] }], skills: ['Community outreach', 'Microsoft Excel', 'Report writing'], letter: ['I am applying for the Field Officer position.', 'I hold a B.Sc. in Public Health and have completed my NYSC. In Kano I visit 40 homes each week and talk with mothers about vaccines.', 'I am ready for an interview.'], subject: 'Application for Field Officer' };
const aiReply = a => {
  const p = JSON.parse(a.body).contents[0].parts[0].text; let r = reply;
  if (/QUESTIONS:/.test(p)) r = { answers: JSON.parse(p.split('QUESTIONS:\n')[1].split('\n\nThese questions')[0]).map(x => ({ id: x.id, answer: /why/i.test(x.question) ? 'I visit homes in Kano and talk with mothers about vaccines, so this work is close to what I do now.' : '', pick: [] })) };
  return { status: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(r) }] } }] }) };
};
(async () => {
  const me = Object.assign({}, ME, { wants: ['Community Health Worker'], stateHome: 'Kano' });
  const open = async practiceDone => { const S = await start({ aiReply, jobs: () => { throw new Error('offline'); }, store: { v: 1, lang: 'en', me, apps: [], links: [], answers: {}, practiceDone, goalAsked: true, jobs: { at: Date.now(), list: LIST, src: {} } } }); await S.ui.setViewport({ width: 390, height: 800, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); return S; };
  const shot = async (S, n) => { await S.sleep(500); await S.ui.screenshot({ path: out + '/' + n + '.png' }); };
  let S = await open(true);
  await S.tap('Kano', true); await shot(S, 'jobs'); await S.tap('Hausa', true); await shot(S, 'hausa'); await S.tap('English', true); await S.tap('See another state'); await shot(S, 'states'); await S.stop();
  S = await open(false); await S.tap('Field Officer'); await shot(S, 'fit');
  await S.tap('Prepare my application'); await S.set('key', 'TEST-KEY-1234567890-abcdefghij'); await S.tap('Connect', true); await S.until(async () => /are ready/.test(await S.text()), 'ready', 25000); await S.sleep(700); await shot(S, 'ready');
  await S.tap('Fill the form for me'); await S.until(() => S.bar && / answers filled/.test(S.bar.title), 'filled', 30000);
  const p = S.jobPage(); await p.setViewport({ width: 390, height: 760, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await p.evaluate(() => document.getElementById('b3').previousElementSibling.scrollIntoView()); await S.sleep(500); await p.screenshot({ path: out + '/form.png' });
  await p.evaluate(() => scrollTo(0, 0)); await S.sleep(300); await p.screenshot({ path: out + '/form-top.png' });
  await S.stop();
})().catch(e => { console.error(e.message); process.exit(1); });
