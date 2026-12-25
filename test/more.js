// Jobs in one state, and the free AI services besides Google.
const { start, check, ME } = require('./harness'), fs = require('fs');
const today = new Date().toISOString().slice(0, 10), J = (id, title, states, x) => Object.assign({ id, src: 'myjobmag', title, org: 'Org ' + id, where: states.join(', '), states, url: 'https://www.myjobmag.com/job/' + id, date: today, text: 'Work', apply: { type: 'page', url: '', email: '' } }, x);
const LIST = [J('a', 'Kano Nurse', ['Kano']), J('b', 'Lagos Clerk', ['Lagos']), J('c', 'Many States Officer', [], { many: true }), J('d', 'Both Teacher', ['Kano', 'Lagos']), J('e', 'Remote Writer', [], { remote: true })];
const chatSay = o => ({ status: 200, body: JSON.stringify({ choices: [{ message: { content: typeof o === 'string' ? o : JSON.stringify(o) } }] }) }), quota = { status: 429, body: '{"error":{"message":"Rate limit reached"}}' };
(async () => {
  const shots = process.argv[2], store = me => ({ v: 1, lang: 'en', me, apps: [], links: [], answers: {}, practiceDone: true, goalAsked: true, jobs: { at: Date.now(), list: LIST, src: {} } });
  const jobs = () => { throw new Error('offline'); }; // so only LIST is shown
  let S = await start({ store: store(ME), jobs, shots });
  const chips = () => S.ui.evaluate(() => [...document.querySelectorAll('.chip')].map(c => c.innerText)), seen = () => S.ui.evaluate(() => document.getElementById('list').innerText);
  check('chip shows the state', (await chips())[1] === 'Kano', await chips()); await S.tap('Kano', true);
  let t = await seen(); check('only jobs in Kano', /Kano Nurse/.test(t) && /Both Teacher/.test(t) && !/Lagos Clerk|Many States|Remote Writer/.test(t), t); await S.shot('40-state');
  await S.tap('See another state'); await S.shot('41-pick-state'); await S.tap('Lagos', true); t = await seen(); check('another state', /Lagos Clerk/.test(t) && /Both/.test(t) && !/Kano Nurse/.test(t), t); check('home state is kept', await S.ui.evaluate(() => Store.d.me.stateHome === 'Kano' && Store.d.seeState === 'Lagos'));
  await S.tap('See another state'); await S.tap('Yobe', true); await S.until(async () => /No job in Yobe/.test(await seen()), 'kind words'); check('kind words when there is none', true); await S.tap('All', true); check('all jobs again', /Many States/.test(await seen()));
  check('no errors', !S.errors.length, S.errors); await S.stop();

  S = await start({ store: store({ edu: [], work: [], refs: [], skills: [] }), jobs }); check('no state yet: My state', (await S.ui.evaluate(() => document.querySelectorAll('.chip')[1].innerText)) === 'My state');
  await S.tap('My state'); await S.tap('Kano', true); check('first pick is their state', await S.ui.evaluate(() => Store.d.me.stateHome === 'Kano' && !Store.d.seeState)); await S.stop();

  let mode = 'ok'; const log = [];
  S = await start({ store: store(ME), jobs, shots, chatModels: a => { const k = S.keys[a.provider]; if (/bad/.test(k)) return { status: 401, body: '{}' }; return { status: 200, body: JSON.stringify({ data: { groq: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'whisper-large-v3'], mistral: ['mistral-large-latest', 'mistral-small-latest'], openrouter: ['openai/gpt-oss-120b:free', 'openai/gpt-5.2', 'google/gemma-4-31b-it:free', 'x/vision-qwen3-vl:free'] }[a.provider].map(id => ({ id, context_length: 131072 })) }) }; },
    chat: a => { const b = JSON.parse(a.body); log.push([a.provider, b.model, !!b.response_format]); if (mode === 'groq-out' && a.provider === 'groq') return quota; if (mode === 'plain' && b.response_format) return { status: 400, body: '{}' }; return chatSay(mode === 'plain' ? '<think>hmm {no}</think>\n```json\n{"titles":["Health Worker"]}\n```' : { titles: ['Field Officer'] }); }, aiReply: () => { log.push(['google']); return quota; } });
  const alike = () => S.ui.evaluate(() => AI.alike(Store.d.me).catch(e => 'ERR ' + e.code));
  await S.tap('My details'); await S.tap('Your AI'); await S.shot('42-ai-first', true); await S.tap('Groq'); await S.shot('43-ai-groq', true);
  await S.set('key', 'gsk_bad_bad_bad_bad_bad_bad'); await S.tap('Connect', true); await S.until(async () => /did not accept/.test(await S.text()), 'bad key'); check('bad key is not kept', !S.keys.groq);
  await S.set('key', 'gsk_good1234567890abcdefgh'); await S.tap('Connect', true); await S.until(async () => S.keys.groq && /Groq/.test(await S.text()) && !(await S.ui.$('#key')), 'groq on'); check('Groq connected', true);
  check('Groq answers', JSON.stringify(await alike()) === '["Field Officer"]'); check('small model for small work', log[0][1] === 'openai/gpt-oss-20b' && log[0][2], log); mode = 'plain'; check('works without JSON mode and with thinking text', (await alike())[0] === 'Health Worker', log.slice(-2));
  await S.tap('Your AI'); await S.shot('44-ai-list', true); await S.tap('Mistral'); await S.set('key', 'sk-or-v1-1234567890abcdefghijkl'); await S.tap('Connect', true); await S.until(() => S.keys.openrouter, 'openrouter'); check('a key pasted on the wrong screen finds its own service', !S.keys.mistral);
  check('OpenRouter: free models only', await S.until(() => S.ui.evaluate(() => (Store.d.aiModels || {}).openrouter && Store.d.aiModels.openrouter.every(m => /:free$|^openrouter\/free$/.test(m)) && Store.d.aiModels.openrouter.length === 3), 'free'));
  mode = 'groq-out'; log.length = 0; check('next service takes over', (await alike())[0] === 'Field Officer' && log[log.length - 1][0] === 'openrouter', log); log.length = 0; await alike(); check('a used up service rests', log[0][0] === 'openrouter', log);
  await S.ui.evaluate(() => AI.connect('AIza' + 'x'.repeat(30))); check('Google joins, first in line', (await S.ui.evaluate(() => AI.linked().join())) === 'google,groq,openrouter' && !!S.key); log.length = 0; await alike(); check('Google used up: others answer', log[0][0] === 'google' && log[log.length - 1][0] === 'openrouter', log);
  check('nothing personal is sent', !S.ai.some(a => /Amina|Sani|0803|amina\.sani|Zoo Road/.test(a.body))); check('no key in the saved data', !/gsk_|sk-or|AIza/.test(JSON.stringify(S.store)));
  await S.ui.evaluate(() => AI.disconnect('groq')); check('removing one keeps the others', !S.keys.groq && !!S.keys.openrouter && (await S.ui.evaluate(() => AI.ready())));
  check('no errors', !S.errors.length, S.errors); await S.stop();

  S = await start({ key: 'x'.repeat(30), store: Object.assign(store(ME), { aiOk: true, models: ['gemini-3.8-flash'] }), jobs, aiReply: () => quota }); await S.sleep(400); check('Google key from the older version still counts', (await S.ui.evaluate(() => AI.linked().join())) === 'google'); await S.stop();
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
