// "Make my answer better": the person types a few words on the form itself, and one tap gives them back well written.
const { start, check, ME } = require('./harness'), today = new Date().toISOString().slice(0, 10);
const say = o => ({ status: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] } }] }) });
const Q = 'How will your computer stay powered during an outage?', GOOD = 'I have solar power at home, so my computer stays on during an outage.';
const F = 'https://form.example.com/apply', G = 'https://short.example.com/question';
const FORM = `<html><body><h1>Form</h1><form><label for=n>Full name</label><input id=n><label for=e>Email</label><input id=e><label for=m>Phone</label><input id=m><label for=p>${Q}</label><textarea id=p></textarea></form></body></html>`;
const SHORT = `<html><body><h1>One more thing</h1><p>Hello.</p><label for=p>${Q}</label><textarea id=p></textarea></body></html>`;
(async () => {
  const shots = process.argv[2], seen = [];
  const job = (id, url) => ({ id: 'a' + id, tag: id, job: { id, src: 'link', title: 'Assistant ' + id, org: 'Example Ltd', where: 'Kano', states: ['Kano'], date: today, url, text: 'We need an assistant.', opened: true, apply: { type: 'page', url, email: '' } }, state: 'ready', made: today, ai: true, letter: 'Dear', cv: 'cv.pdf', letterFile: 'le.pdf', pitch: {} });
  const S = await start({ store: { v: 1, lang: 'en', aiOk: true, ais: ['google'], models: ['gemini-3.5-flash-lite'], me: ME, apps: [job('F', F), job('G', G)], links: [], answers: {}, practiceDone: true, goalAsked: true, jobs: { at: Date.now(), list: [], src: {} } }, key: 'AIzaTEST',
    pages: { [F]: FORM, [G]: SHORT },
    aiReply: a => { const x = JSON.parse(a.body).contents[0].parts[0].text; seen.push(x);
      if (/ready to paste into the form/.test(x)) return say({ kind: 'about_me', answer: GOOD, note_has_fact: true });
      if (/QUESTIONS:/.test(x)) return say({ answers: JSON.parse(x.split('QUESTIONS:\n')[1].split('\n\nThese questions')[0]).map(f => ({ id: f.id, kind: 'only_me', detail: '', answer: '', pick: [], missing: '' })) });
      return say({}); } });
  S.files['cv.pdf'] = Buffer.from('%PDF-1.4'); S.files['le.pdf'] = Buffer.from('%PDF-1.4');
  const open = async n => { await S.tap('Applied', true); await S.ui.evaluate(n => { document.querySelectorAll('.card')[n].querySelector('button').click(); }, n); await S.sleep(300); S.bar = null; await S.tap('Open the job page'); };
  const J = f => S.jobPage().evaluate(f);
  await open(0); await S.until(() => S.bar && S.bar.button === 'Fill it', 'form'); await S.event('jobButton'); await S.until(() => S.bar && /answers filled/.test(S.bar.title), 'filled', 25000);
  await S.until(() => /AI can help you write/.test(S.bar.help), 'hint'); check('the button is there before a question is chosen', !S.bar.helpOn);
  await S.event('jobHelp'); await S.until(() => S.bar.helpOn, 'goes to the question'); check('pressing it goes to the question that needs words', /Help me write/.test(S.bar.help) && !S.peek, S.bar);
  await S.jobPage().focus('#p'); await S.jobPage().keyboard.type('i hav solar no problem');
  await S.until(() => /Make my answer better/.test(S.bar.help), 'better'); check('with words typed it offers to make them better', S.bar.helpOn);
  await S.event('jobHelp'); await S.until(() => S.ui.$('#ha'), 'improved');
  check('one tap gives the improved answer', (await S.ui.evaluate(() => ha.value)) === GOOD); const t = await S.text(); check('their own words stay on screen', /You wrote:\s*i hav solar no problem/.test(t), t); await S.shot('70-better', true);
  const ask = seen.filter(x => /ready to paste/.test(x)).pop(); check('the AI got their words and their work history', /i hav solar no problem/.test(ask) && /already typed/.test(ask) && /Unguwa/.test(ask));
  check('the form keeps their words until they agree', (await J(() => p.value)) === 'i hav solar no problem');
  await S.tap('Use this answer'); await S.until(() => S.peek === false, 'back'); check('the improved answer is in the form', (await J(() => p.value)) === GOOD);
  await S.until(() => /Change this answer/.test(S.bar.help), 'change'); await S.event('jobHelp'); await S.until(() => S.ui.$('#ha'), 'again'); check('after that it is not rewritten by itself', (await S.ui.evaluate(() => ha.value)) === GOOD && seen.filter(x => /ready to paste/.test(x)).length === 1);
  await S.ui.evaluate(() => NB.event('back')); await S.until(() => S.peek === false, 'back key'); await S.event('jobClosed'); await S.tap('Not yet'); await S.ui.evaluate(() => NB.event('back'));
  // a page that we never filled
  await open(1); await S.until(() => S.bar && /No form/.test(S.bar.title), 'short page'); await S.jobPage().focus('#p'); await S.jobPage().keyboard.type('solar dey');
  await S.until(() => S.bar.helpOn && /better/.test(S.bar.help), 'better on a page we did not fill'); await S.event('jobHelp'); await S.until(() => S.ui.$('#ha'), 'improved'); await S.tap('Use this answer'); await S.until(() => S.peek === false, 'back');
  check('it works on a page that was not filled', (await J(() => p.value)) === GOOD); await S.sleep(1500); check('and the bar does not pretend it filled a form', /No form/.test(S.bar.title), S.bar);
  check('nothing private went to the AI', !/Amina|0803|Zoo Road|amina\.sani/.test(seen.join())); check('no errors', !S.errors.length, S.errors); await S.stop();
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
