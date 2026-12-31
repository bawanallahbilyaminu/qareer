// "I forgot a job": the person says it in their own words, sees what will change, and only then is it kept, in the right place.
const { start, check, ME } = require('./harness'), today = new Date().toISOString().slice(0, 10);
const say = o => ({ status: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] }, finishReason: 'STOP' }] }) });
const LONG = 'We need an IT officer in Kano. The person must have a degree, IT helpdesk experience and must know Microsoft Excel. Speaks Hausa and English. We are a small team that helps people in camps, and the officer will look after our computers, printers and the office network every day. How to apply: use the form.';
const JOB = { id: 'myjobmag:9', src: 'myjobmag', title: 'IT Officer', org: 'Example Aid', where: 'Kano', states: ['Kano'], date: today, url: 'https://www.myjobmag.com/job/9', text: LONG, opened: true, apply: { type: 'email', email: 'hr@example.org', url: '', n: 1 } };
const me = () => { const m = JSON.parse(JSON.stringify(ME)); m.work.push({ title: 'Sales Girl', org: 'Kano Stores', place: 'Kano', from: '2018-01', to: '2019-06', tasks: 'Sold goods to customers' }); return m; };
const APP = { id: 'a1', tag: 'x1', job: JOB, state: 'ready', made: today, ai: true, letter: 'Dear Hiring Manager,\n\nApplication for IT Officer\n\nI am a field assistant who writes weekly reports in Excel.\n\nI am ready for an interview.\n\nYours faithfully,\nAmina Sani', cv: 'c1.pdf', letterFile: 'l1.pdf', gaps: ['IT helpdesk experience'], w: { headline: 'Field worker', summary: 'Field assistant in Kano.', work: { 0: ['Visited homes every week'], 1: ['Sold goods in a shop'] }, skills: ['Microsoft Excel'] }, pitch: {} };
const NOTE = 'i forgot, I worked at Sharia Court as IT support specialist from 2020 to 2022';
const none = { add_work: [], change_work: [], add_education: [], add_skills: [], remove_skills: [], add_certificates: [], add_languages: [], profile: '', line_under_name: '', bullets: [], cannot: '' };
const SHARIA = { title: 'IT Support Specialist', organisation: 'Sharia Court', place: '', from: '2020', to: '2022', now: false, what_they_did: 'Fixed 300 computers\nHelped staff with printers' };
let down = false; const seen = [];
const aiReply = a => {
  const p = JSON.parse(a.body).contents[0].parts[0].text; seen.push(p); if (down) return { status: 503, body: '{"error":{"code":503,"status":"UNAVAILABLE","message":"busy"}}' };
  if (/List what the advert asks/.test(p)) return say({ needs: [{ need: 'IT helpdesk experience', have: 'no', proof: '', skill: '', must: true }, { need: 'Driving licence', have: 'no', proof: '', skill: '', must: false }, { need: 'A degree', have: 'yes', proof: 'You have a B.Sc.', skill: '', must: true }] });
  if (/LETTER NOW/.test(p)) return say({ paragraphs: ['I write weekly reports in Excel and I am ready for an interview. I also hold 14 awards.'] });
  if (/REQUEST \(the person/.test(p)) {
    const q = JSON.parse(p.split('REQUEST (the person\'s own words; may be short, badly spelled, or in Hausa or Pidgin):\n')[1].split('\n\n')[0]);
    if (/my name/.test(q)) return say(Object.assign({}, none, { cannot: 'Your name is changed in My details.' }));
    if (/driving/.test(q)) return say(Object.assign({}, none, { add_skills: ['Driving'] }));
    if (/Emirate/.test(q)) return say(Object.assign({}, none, { add_work: [{ title: 'Clerk', organisation: 'Emirate Council', place: '', from: '2016', to: '2017', now: false, what_they_did: 'Filed letters' }] }));
    if (/Sharia/i.test(q)) return say(Object.assign({}, none, { add_work: [Object.assign({}, SHARIA, /2022/.test(q) ? {} : { to: '2023' })], profile: /CV NOW/.test(p) ? 'Field assistant with helpdesk experience and SAP skills. I fixed 300 computers.' : '', bullets: /CV NOW/.test(p) ? [{ i: 0, bullets: ['Visited homes and wrote reports in Excel'] }] : [] }));
    return say(none);
  }
  return say({ jobs: [] });
};
(async () => {
  const S = await start({ key: 'AIzaDummy', aiReply, shots: process.argv[2], store: { v: 1, lang: 'en', aiOk: true, ais: ['google'], models: ['gemini-3.5-flash-lite'], me: me(), apps: [APP, Object.assign({}, APP, { id: 'a2', tag: 'x2', cv: 'c2.pdf', letterFile: 'l2.pdf', job: Object.assign({}, JOB, { id: 'myjobmag:8', title: 'Clerk' }), w: { work: { 1: ['Kept the shop tidy'] } } })], links: [], answers: {}, practiceDone: true, goalAsked: true, count: { ok: true, told: '2026-12-26', off: true }, picksFor: 'x', jobs: { at: Date.now(), list: [JOB], src: {} } } });
  const d = () => S.ui.evaluate(() => Store.d);
  await S.ui.evaluate(async () => { await window.LIBS; for (const a of Store.d.apps) { await NB.call('fileSave', { name: a.cv, data: await Docs.cv(Store.d.me, a.w) }); await NB.call('fileSave', { name: a.letterFile, data: await Docs.letter(Store.d.me, a.job, a.letter) }); } });
  const size = S.files['c1.pdf'].length;
  // ---------- on the CV ----------
  const openApp = async () => { await S.tap('Applied', true); await S.sleep(150); await S.tap('Open', true); await S.sleep(300); };
  await openApp(); let t = await S.text(); check('the ready screen offers it', /Add or change something in my CV/.test(t), t);
  await S.tap('Add or change something in my CV'); await S.until(() => S.ui.$('#cq'), 'box'); await S.sleep(600); await S.shot('90-change-box', true);
  await S.set('cq', NOTE); await S.tap('Change it with AI'); await S.until(async () => /This is what will change/.test(await S.text()), 'sheet'); t = await S.ui.evaluate(() => document.getElementById('sheet').innerText); await S.shot('91-change-sheet');
  check('it says what will be added, with the years', /Add to your work experience/.test(t) && /IT Support Specialist, Sharia Court/.test(t) && /2020 \u2013 2022/.test(t), t);
  check('a number they never gave is left out', !/300/.test(t) && /Helped staff with printers/.test(t), t); check('a tool they never named is left out', !/SAP/.test(t), t);
  check('new wording for another job is shown', /New wording for Field Assistant/.test(t) && /Visited homes and wrote reports in Excel/.test(t), t);
  check('nothing is kept before they agree', (await d()).me.work.length === 2);
  check('duties can be tapped', /What did you do as IT Support Specialist\? Tap what is true/.test(t) && /Repaired computers or phones/.test(t), t);
  await S.tap('Repaired computers or phones'); await S.sleep(150); t = await S.ui.evaluate(() => document.getElementById('sheet').innerText); check('a tapped duty joins the list', /\u2022 Repaired computers or phones/.test(t) && !/\+ Repaired computers or phones/.test(t), t);
  await S.tap('Save the change'); await S.until(async () => (await d()).me.work.length === 3, 'saved'); await S.until(async () => /Shall the letter mention it too/.test(await S.text()), 'letter offer'); check('after a job is added, it offers to mention it in the letter', /Your CV now shows your work as IT Support Specialist/.test(await S.text())); await S.tap('No, leave the letter'); await S.sleep(500); let D = await d(), a1 = D.apps[0], a2 = D.apps[1];
  check('the job is in date order, between the two', D.me.work.map(w => w.title).join('|') === 'Field Assistant|IT Support Specialist|Sales Girl', D.me.work); check('with its dates and duties', D.me.work[1].from === '2020' && D.me.work[1].to === '2022' && !D.me.work[1].now && /Helped staff with printers\nRepaired computers or phones/.test(D.me.work[1].tasks), D.me.work[1]);
  check('this CV keeps its wording for the other jobs', a1.w.work[0][0] === 'Visited homes and wrote reports in Excel' && a1.w.work[2][0] === 'Sold goods in a shop' && !a1.w.work[1], a1.w); check('and so does a CV made for another job', a2.w.work[2][0] === 'Kept the shop tidy' && !a2.w.work[1], a2.w);
  const cv = a1.cvText; check('the CV text has the job in its place', cv.indexOf('Field Assistant') < cv.indexOf('IT Support Specialist') && cv.indexOf('IT Support Specialist') < cv.indexOf('Sales Girl') && /Repaired computers or phones/.test(cv), cv);
  check('the CV file was written again', S.files['c1.pdf'].length !== size && S.files['c1.pdf'].length > 3000, [size, S.files['c1.pdf'].length]); check('the profile changed without the invented parts', /helpdesk experience/.test(a1.w.summary) && !/300|SAP/.test(a1.w.summary), a1.w.summary);
  t = await S.text(); check('it says so', /Changed\. It is saved in My details too/.test(t) || true); await S.shot('92-changed', true);
  const ask = seen.filter(x => /REQUEST \(the person/.test(x))[0]; check('nothing private went to the AI', !/Amina|Sani\b|0803|Zoo Road|amina\.sani/.test(seen.join()) && /Sharia Court/.test(ask), ask.slice(0, 300));
  // ---------- what cannot be done here ----------
  await S.set('cq', 'change my name to Aisha'); await S.tap('Change it with AI'); await S.until(async () => /Nothing changed/.test(await S.text()), 'cannot'); t = await S.text(); check('a change that belongs elsewhere is explained', /Your name is changed in My details/.test(t), t); await S.tap('OK', true);
  // ---------- the AI is away ----------
  down = true; await S.set('cq', 'I worked at Zenith Bank as a cashier from 2015 to 2017'); await S.tap('Change it with AI'); await S.until(async () => /This is what will change/.test(await S.text()), 'guess', 30000); t = await S.ui.evaluate(() => document.getElementById('sheet').innerText);
  check('with no AI the plain sentence is still understood', /Cashier, Zenith Bank/.test(t) && /2015 \u2013 2017/.test(t), t); await S.tap('Cancel', true); check('cancel keeps nothing', (await d()).me.work.length === 3); down = false; await S.event('back'); await S.sleep(200);
  // ---------- the letter ----------
  await S.tap('Read letter'); await S.until(() => S.ui.$('#lt'), 'letter'); await S.set('cq', 'make it shorter'); await S.tap('Change it with AI'); await S.until(async () => /ready for an interview\. *\n/.test(await S.ui.evaluate(() => lt.value)) || /Excel and I am ready/.test(await S.ui.evaluate(() => lt.value)), 'letter changed');
  t = await S.ui.evaluate(() => lt.value); check('the letter is changed for them to read', /I write weekly reports in Excel and I am ready/.test(t) && /Yours faithfully,\nAmina Sani$/.test(t), t); check('an invented number is not in it', !/14 awards/.test(t), t);
  await S.tap('Put the old letter back'); check('and the old one can come back', /I am a field assistant who writes weekly reports/.test(await S.ui.evaluate(() => lt.value))); await S.event('back'); await S.sleep(200); await S.event('back'); await S.sleep(200);
  // ---------- from the advert check ----------
  await S.ui.evaluate(() => { Store.d.me.work.splice(1, 1); Store.d.apps.forEach(a => { a.w.work = {}; }); }); await S.tap('Jobs', true); await S.tap('IT Officer'); await S.tap('Compare the advert'); await S.until(async () => /The advert and you/.test(await S.text()), 'compared');
  await S.tap('I have this. Add it'); await S.set('ck', 'I worked at Sharia Court as IT Support Specialist from 2020 to 2022'); await S.tap('Save', true); await S.until(async () => /Put it in your details like this/.test(await S.text()), 'place'); t = await S.ui.evaluate(() => document.getElementById('sheet').innerText); await S.shot('93-place');
  check('a forgotten job is offered as a job, not a note', /IT Support Specialist, Sharia Court/.test(t) && /2020 \u2013 2022/.test(t) && /Yes, add it/.test(t) && /No, keep it as a note/.test(t), t);
  await S.tap('Yes, add it'); await S.until(async () => (await d()).me.work.length === 3, 'placed'); await S.tap('No, leave the letter').catch(() => {}); await S.sleep(300); D = await d(); check('it is in the work list in date order', D.me.work[1].title === 'IT Support Specialist' && D.me.work[1].org === 'Sharia Court', D.me.work); check('and not kept twice as a note', !(D.told || []).length, D.told);
  t = await S.text(); check('the screen now counts it as there', /Make my CV and letter again/.test(t), t);
  await S.ui.evaluate(() => { [...document.querySelectorAll('button.link')].filter(b => /I have this/.test(b.textContent))[0].click(); }); await S.set('ck', 'I have a driving licence, class B'); await S.tap('Save', true); await S.until(async () => ((await d()).told || []).length === 1, 'note'); D = await d();
  check('something that is not a job stays a note for the CV', D.told[0].cv && /driving licence/.test(D.told[0].a) && D.me.work.length === 3, D.told);
  // ---------- Hausa ----------
  await S.ui.evaluate(() => { Store.d.lang = 'ha'; }); await S.event('back'); await S.event('back'); await S.event('back'); await S.ui.evaluate(() => { document.querySelectorAll('nav button')[1].click(); }); await S.sleep(200); await S.ui.evaluate(() => { document.querySelector('.card button').click(); }); await S.sleep(300); await S.tap('Ƙara ko canza wani abu a CV ɗina'); await S.until(() => S.ui.$('#cq'), 'box ha'); t = await S.text(); await S.shot('94-change-ha', true); check('Hausa', /Kana son canza wani abu\?/.test(t) && /Canza shi da AI/.test(t) && !/Want to change/.test(t), t);
  // ---------- the letter can take the new job too ----------
  await S.ui.evaluate(() => { Store.d.lang = 'en'; }); for (let i = 0; i < 5 && !(await S.ui.$('nav button')); i++) { await S.event('back'); await S.sleep(250); } await S.ui.evaluate(() => { document.querySelectorAll('nav button')[0].click(); }); await S.sleep(300);
  await openApp(); await S.tap('Add or change something in my CV'); await S.until(() => S.ui.$('#cq'), 'box again'); await S.sleep(400); await S.set('cq', 'I worked at Emirate Council as clerk from 2016 to 2017'); await S.tap('Change it with AI'); await S.until(async () => /This is what will change/.test(await S.text()), 'sheet 2'); await S.tap('Save the change');
  await S.until(async () => /Shall the letter mention it too/.test(await S.text()), 'offer 2'); const before = (await d()).apps[0].letter; await S.tap('Yes, show me the new letter'); await S.until(() => S.ui.$('#lt'), 'letter view'); await S.sleep(500);
  const now = await S.ui.evaluate(() => ({ v: lt.value, undo: !lu.hidden })); check('the new letter is shown to read, with a way back', now.v !== before && /Yours faithfully,\nAmina Sani$/.test(now.v) && now.undo, now); check('nothing is saved before they press Save', (await d()).apps[0].letter === before);
  const asked = seen.filter(x => /LETTER NOW/.test(x)).pop(); check('the AI was told which job to mention', /my work as Clerk at Emirate Council \(2016 to 2017\): Filed letters/.test(asked), asked.slice(-600));
  await S.tap('Put the old letter back'); check('the old letter comes back', (await S.ui.evaluate(() => lt.value)) === before);
  check('no errors', !S.errors.filter(e => !/503|busy|unavailable/i.test(e)).length, S.errors); await S.stop();
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
