// Open questions, the job profile, job scores and the AI fallbacks.
const { start, check, ME } = require('./harness'), say = o => ({ status: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: typeof o === 'string' ? o : JSON.stringify(o) }] } }] }) });
const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10), J = (id, title, states, x) => Object.assign({ id, src: 'myjobmag', title, org: 'Org ' + id, where: states.join(', '), states, date: day(1), url: 'https://www.myjobmag.com/job/' + id }, x);
const LIST = [J('a', 'Senior Petroleum Geologist', ['Rivers']), J('b', 'Truck Driver', ['Lagos']), J('c', 'Community Health Worker', ['Kano'], { date: day(3) }), J('d', 'Community Mobiliser', ['Kano'], { date: day(2) }), J('e', 'Software Developer', ['Kano']), J('f', 'Health Programme Officer', ['Borno']), J('g', 'Accountant', ['Lagos'])];
const store = (o, me) => Object.assign({ v: 1, lang: 'en', aiOk: false, me: Object.assign({}, ME, me), apps: [], links: [], answers: {}, practiceDone: true, goalAsked: true, jobs: { at: Date.now(), list: JSON.parse(JSON.stringify(LIST)), src: {} } }, o);
const quest = a => JSON.parse(JSON.parse(a.body).contents[0].parts[0].text.split('QUESTIONS:\n')[1].split('\n\nThese questions')[0]), text = a => JSON.parse(a.body).contents[0].parts[0].text;
const TAILOR = { headline: 'Field officer', summary: 'Public health graduate.', work: [], skills: [], letter: ['I hold a B.Sc. in Public Health.'], subject: 'Application', pitch: { why: '', hire: '', about: '' }, gaps: [] };
const WHY = 'I visit homes in Kano each week, so this work is close to what I do now.';

async function practice(name, opt, me, ai) { // makes the CV, fills the practice form, gives back what is in the "why" box
  const S = await start(Object.assign({ store: store({ practiceDone: false, aiOk: !!ai, jobs: { at: 0, list: [], src: {} } }, me), key: ai ? 'x'.repeat(30) : null }, opt)); await S.sleep(300);
  await S.tap('Field Officer'); await S.tap('Prepare my application'); if (!ai) await S.tap('Make a simple one');
  await S.until(async () => /are ready/.test(await S.text()), name + ': ready', 25000); await S.tap('Fill the form for me'); await S.until(() => S.bar && / answers filled/.test(S.bar.title), name + ': filled', 30000);
  S.why = await S.jobPage().evaluate(() => document.getElementById('b3').value); return S;
}
const answers = f => a => /QUESTIONS:/.test(text(a)) ? say(f(quest(a))) : say(TAILOR);
const tests = {
  async old() { // a Google model that does not know the new setting
    const S = await practice('old', { oldGoogle: true, aiReply: answers(q => ({ answers: q.map(x => ({ id: x.id, answer: /why/i.test(x.question) ? WHY : '', pick: [] })) })) }, {}, true);
    check('older model: second way of asking works', S.why === WHY, S.why); await S.stop();
  },
  async bare() { // no JSON mode at all, and a reply without its outer name: what the person met in 0.1
    const S = await practice('bare', { oldGoogle: 'none', aiReply: answers(q => 'Here you go:\n```json\n' + JSON.stringify(q.filter(x => /why/i.test(x.question)).map(x => ({ id: String(x.id), text: WHY }))) + '\n```') }, {}, true);
    check('plain model, bare list: the answer still lands', S.why === WHY, S.why); await S.stop();
  },
  async down() {
    const S = await practice('down', { aiReply: a => /QUESTIONS:/.test(text(a)) ? { status: 503, body: '{}' } : say(TAILOR) }, { like: 'I enjoy helping mothers' }, true);
    check('AI down: a simple answer from the details', /Field Officer/.test(S.why) && /I enjoy helping mothers/.test(S.why) && /Field Assistant/.test(S.why), S.why); check('AI down: the bar says so', /did not answer/.test(S.bar.sub), S.bar); console.log('  ' + S.why); await S.stop();
  },
  async none() {
    const S = await practice('none', {}, {}, false); check('no AI: the question is not left empty', S.why.length > 60 && /Savannah Health Initiative/.test(S.why) && !/not real/.test(S.why), S.why); check('no AI: no errors', !S.errors.length, S.errors); await S.stop();
  },
  async list() {
    const S = await start({ store: store({ aiOk: true, goalAsked: false }), key: 'x'.repeat(30), shots: process.argv[2], aiReply: a => /Score every job/.test(text(a)) ? say({ jobs: JSON.parse(text(a).split('JOBS:\n')[1].split('\n\nScore')[0]).map(j => ({ n: j.n, score: /Mobiliser/.test(j.title) ? 95 : /Health/.test(j.title) ? 80 : 10, why: 'You already talk with mothers in Kano' })) }) : say({ titles: ['Health Promoter', 'Community Mobiliser'] }) });
    await S.until(async () => /Which jobs do you want/.test(await S.text()), 'goal card'); await S.sleep(500); await S.shot('20-goal-card', true);
    const T = () => S.ui.evaluate(() => [...document.querySelectorAll('#list .t')].map(e => e.textContent)); let l = await T(); check('jobs: health work in Kano before geology and software', l.indexOf('Community Health Worker') < 2 && l.indexOf('Health Programme Officer') < l.indexOf('Senior Petroleum Geologist'), l);
    await S.tap('Which jobs do you want'); await S.tap('Community Health Worker'); await S.tap('Yes', true); await S.shot('21-goal'); await S.tap('Save', true);
    await S.until(async () => /You already talk with mothers/.test(await S.text()), 'AI reason on the card'); await S.shot('22-best', true); l = await T(); const x = await S.text();
    check('jobs: two headings and a reason', /Best for you/.test(x) && /Other new jobs/.test(x) && /Good match/.test(x), x.slice(0, 400)); check('jobs: the other health jobs follow', l.slice(0, 3).sort().join('|') === 'Community Health Worker|Community Mobiliser|Health Programme Officer', l); check('goal card is gone', !/Which jobs do you want/.test(x));
    const n = S.ai.length; await S.tap('My details'); await S.tap('Jobs', true); await S.sleep(300); check('ranking is not asked again', S.ai.length === n && n <= 4, n); check('ranking: nothing private goes out', !/Amina|Sani\b|8031234567|Zoo Road/.test(S.ai.map(a => a.body).join())); check('list: no errors', !S.errors.length, S.errors); await S.stop();
  },
  async moved() { // a backup from the app when it was called Nemi Aiki
    const S = await start({ store: { v: 1, lang: 'en', me: {}, apps: [], links: [], answers: {}, jobs: { at: 0, list: [], src: {} } } }); S.pick = { name: 'Nemi-Aiki-backup.json', type: 'application/json', data: Buffer.from(JSON.stringify({ app: 'nemi-aiki', v: 1, data: { me: ME, answers: { 'can you ride': 'Yes' }, apps: [], links: [], lang: 'en' }, files: {} })).toString('base64') };
    await S.tap('My details'); await S.tap('Bring back a backup'); await S.until(() => S.store.me.first === 'Amina' && S.store.answers['can you ride'], 'restored'); check('a backup from the old app name comes back', true); await S.stop();
  },
  async units() {
    const S = await start({ store: store() }), r = await S.ui.evaluate(ME => {
      const K = l => Open.kind({ kind: 'text', type: 'textarea', label: l }), job = { title: 'Field Officer', org: 'Care Group', states: ['Kano'], text: 'Officers who can speak with families about clean water every single week are needed' }, me = Object.assign({}, ME, { wants: ['Nurse'], like: 'helping people makes me happy' }), A = (l, m, x) => { const g = Open.answer(Object.assign({ id: 1, kind: 'text', type: 'textarea', label: l }, x), Object.assign({}, me, m), job); return g && (g.text || g.value); };
      return { kinds: ['Why do you want this job?', 'Why do you need this job?', 'What motivated you to apply?', 'Why are you applying for this position?', 'Why should we hire you?', 'What makes you the best candidate for this role?', 'Tell us about yourself', 'Brief professional summary', 'What are your strengths?', 'What are your weaknesses?', 'Where do you see yourself in 5 years?', 'Describe a time you solved a problem', 'What is your greatest achievement?', 'Describe your work experience', 'Reason for leaving your last job', 'How did you hear about this job?', 'Position applying for', 'Years of experience', 'Name of organization', 'Do you have experience with Excel?', 'Full name', 'Describe your experience with SPSS'].map(K),
        weak: A('What are your weaknesses?'), story: A('What is your greatest achievement?'), story2: A('What is your greatest achievement?', { proud: 'Trained 30 mothers in one month' }), short: A('Why do you want this job? (max 40 words)'), chars: A('Why do you want this job?', {}, { max: 120 }), hire: A('Why should we hire you?'), about: A('Tell us about yourself'), goals: A('What are your career goals?'), empty: A('Why do you want this job?', { work: [], edu: [], like: '', wants: [], stateHome: '' }),
        lint: AI.review('I am passionate about health. I visit homes.\nI can speak with families about clean water every single week.', job.text).map(x => x.problem), fine: AI.review('I visit 40 homes each week and write reports in Excel.', job.text).length, pages: Fit.pages({ wants: ['Nurse'], work: [{ title: 'Driver' }], edu: [{ course: 'Accounting' }] }) };
    }, ME);
    check('kinds of question', r.kinds.join() === 'why,why,why,why,hire,hire,about,about,strength,weak,goals,story,story,experience,,,,,,,,', r.kinds);
    check('weakness and missing stories stay with the person', !r.weak && !r.story, [r.weak, r.story]); check('story from what they told us', /30 mothers/.test(r.story2), r.story2); check('word limit kept', r.short && r.short.split(/\s+/).length <= 40, r.short); check('letter limit kept', r.chars && r.chars.length <= 120, r.chars); check('nothing to say: left empty', !r.empty, r.empty);
    check('review finds empty and copied lines', r.lint.length === 2 && /empty/.test(r.lint[0]) && /copied/.test(r.lint[1]) && r.fine === 0, r.lint); check('reads the right MyJobMag pages', r.pages.join() === 'medical,logistics', r.pages); console.log('  ' + [r.hire, r.about, r.goals, r.story2].join('\n  ')); await S.stop();
  }
};
Promise.all(Object.keys(tests).map(k => tests[k]().catch(e => check(k + ': ' + e.message.slice(0, 600), false)))).then(() => process.exit());
