// The browser inside the app (GeckoPage.java): Jobicy opens there, and the person's own browser is still offered when the check fails.
const { start, check, ME } = require('./harness'), today = new Date().toISOString().slice(0, 10), U = 'https://jobicy.com/jobs/1-writer', F = 'https://forms.example.com/apply';
const page = '<html><body><h1>Writer</h1><p>We need a writer who can work from home and send clear reports every week to our small team.</p><button onclick="document.body.insertAdjacentHTML(\'beforeend\',\'<div class=cf-turnstile><iframe src=https://challenges.cloudflare.com/x width=300 height=65></iframe></div>\')">Apply</button></body></html>';
const form = '<html><body><h1>Apply</h1><form><label for=n>Full name</label><input id=n><label for=e>Email</label><input id=e><label for=p>Phone number</label><input id=p><button>Submit</button></form></body></html>';
const job = { id: 'j', src: 'jobicy', title: 'Writer', org: 'Example Ltd', where: 'Remote', states: [], date: today, url: U, opened: true, text: 'Write reports.', apply: { type: 'page', url: U, email: '' } };
(async () => {
  const S = await start({ browser: true, key: 'AIzaTEST', pages: { [U]: page, [F]: form }, aiReply: () => ({ status: 500, body: '{}' }), store: { v: 1, lang: 'en', aiOk: true, ais: ['google'], models: ['gemini-3.5-flash-lite'], me: ME, links: [], answers: {}, practiceDone: true, goalAsked: true, jobs: { at: Date.now(), list: [], src: {} },
    apps: [{ id: 'a1', tag: 'E', job, state: 'ready', made: today, ai: true, letter: 'Dear', cv: 'cv.pdf', letterFile: 'le.pdf', pitch: {} }] } });
  S.files['cv.pdf'] = S.files['le.pdf'] = Buffer.from('%PDF-1.4');
  await S.tap('Applied', true); await S.ui.evaluate(() => document.querySelector('.card button').click()); await S.sleep(300); S.bar = null;
  await S.tap('Open the job page'); await S.until(() => S.bar && /No form/.test(S.bar.title), 'advert inside');
  check('Jobicy opens inside the app', S.jobPage().url() === U && !S.opened.length);
  await S.jobPage().evaluate(() => { document.querySelector('button').click(); });
  await S.until(() => /checking that/.test(S.bar.title), 'check', 8000);
  check('their own browser is offered if the check fails', S.bar.button === 'Open' && /keeps coming back/.test(S.bar.sub), S.bar);
  await S.event('jobStarted'); await S.jobPage().goto(F); // the person passed the check and the site opened the form
  await S.until(() => S.bar.button === 'Fill it', 'form found', 9000); await S.event('jobButton');
  await S.until(() => /answers filled/.test(S.bar.title), 'form filled', 20000);
  check('after the check the form is filled', await S.jobPage().evaluate(() => document.querySelector('#n').value + '|' + document.querySelector('#e').value + '|' + document.querySelector('#p').value) === 'Amina Sani|amina.sani@example.com|08031234567', S.bar);
  check('no errors', !S.errors.length, S.errors); await S.stop();
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
