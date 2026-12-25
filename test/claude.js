// A paid Claude key beside the free ones, and the About screen. The pretend service refuses what the real one refuses
// (platform.claude.com, API version 2026-10-21): unknown fields, a missing max_tokens, an object that is not closed.
const { start, check, ME } = require('./harness'), KEY = 'sk-ant-api03-' + 'x'.repeat(40);
const closed = s => s.type === 'array' ? closed(s.items) : s.type !== 'object' || s.additionalProperties === false && Object.keys(s.properties).every(k => s.required.includes(k) && closed(s.properties[k]));
const bad = m => ({ status: 400, body: JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: m } }) });
const fake = s => s.type === 'array' ? [fake(s.items)] : s.type === 'object' ? Object.fromEntries(Object.keys(s.properties).map(k => [k, fake(s.properties[k])])) : s.type === 'integer' ? 0 : s.type === 'boolean' ? true : 'I keep records in Excel.';
(async () => {
  let mode = 'ok', log = []; const job = { id: 'j', src: 'myjobmag', title: 'Records Officer', org: 'Example', where: 'Kano', url: 'https://x.example.com/1', text: 'Keep records in Excel. '.repeat(20), apply: { type: 'form', url: 'https://x.example.com/1' } };
  const S = await start({ shots: process.argv[2], store: { v: 1, lang: 'en', me: ME, apps: [], links: [], answers: {}, practiceDone: true, goalAsked: true, jobs: { at: Date.now(), list: [job], src: {} } },
    aiReply: a => { log.push('google'); return { status: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"answer":"free","titles":["Data Clerk"],"kind":"about_me","note_has_fact":false}' }] } }] }) }; },
    chatModels: a => a.provider !== 'anthropic' ? { status: 200, body: '{"data":[]}' } : /bad/.test(S.keys.anthropic) ? { status: 401, body: '{"type":"error","error":{"type":"authentication_error"}}' } : { status: 200, body: JSON.stringify({ data: ['claude-opus-5-6', 'claude-opus-5-5', 'claude-sonnet-5-6', 'claude-haiku-5-5'].map(id => ({ type: 'model', id })) }) },
    chat: a => {
      const b = JSON.parse(a.body), f = (b.output_config || {}).format; log.push(b.model.replace('claude-', '') + ':' + b.output_config.effort + (f ? '' : ':plain'));
      const odd = Object.keys(b).filter(k => !/^(model|max_tokens|system|messages|output_config)$/.test(k)); if (odd.length || !b.max_tokens || b.messages.some(m => m.role !== 'user')) return bad('odd ' + odd);
      if (mode === 'credit') return bad('Your credit balance is too low to access the Anthropic API.');
      if (mode === 'noschema' && f) return bad('schema'); if (f && !closed(f.schema)) return bad('additionalProperties');
      if (mode === 'busy' && /opus/.test(b.model)) return { status: 529, body: '{"type":"error","error":{"type":"overloaded_error"}}' };
      const text = JSON.stringify(f ? fake(f.schema) : { kind: 'about_me', answer: 'I keep records in Excel.', note_has_fact: true });
      return { status: 200, body: JSON.stringify({ type: 'message', content: [{ type: 'thinking', thinking: '', signature: 'x' }, { type: 'text', text }], stop_reason: mode === 'refusal' && /opus/.test(b.model) ? 'refusal' : 'end_turn', usage: { input_tokens: 10000, output_tokens: 5000 } }) };
    } });
  const draft = () => S.ui.evaluate(() => AI.draft({ label: 'Tell us how you keep records', type: 'textarea', kind: 'text', value: '' }, Store.d.jobs.list[0], Store.d.me, { note: 'I use excel' }).then(r => r.text, e => 'ERR ' + e.code)), run = async f => { log = []; await f(); return log.join(); };
  await S.tap('My details'); await S.tap('Your AI'); check('a free service comes first', /Google Gemini/.test(await S.ui.evaluate(() => document.querySelector('h1').textContent + document.body.innerText)) && !/\$/.test((await S.text()).split('Paid, for better answers')[0])); await S.shot('90-ai', true);
  await S.tap('Claude'); let t = await S.text(); check('the price is shown before the key', /\$0\.20/.test(t) && /\$5/.test(t) && !/Do not add a bank card/.test(t), t); await S.shot('91-claude', true);
  await S.tap('Sonnet 5.6'); check('the person picks which one writes', await S.ui.evaluate(() => AI.chosen()) === 'claude-sonnet-5-6'); await S.tap('Opus 5.6');
  await S.set('key', 'sk-ant-bad-' + 'b'.repeat(30)); await S.tap('Connect', true); await S.until(async () => /did not accept/.test(await S.text()), 'refused'); check('a wrong key is not kept', !S.keys.anthropic);
  await S.set('key', KEY); await S.tap('Connect', true); await S.until(() => S.keys.anthropic === KEY && S.ui.evaluate(() => AI.linked().join() === 'anthropic'), 'connected'); check('Claude connects', true);
  check('Claude writes', await run(async () => { const d = await draft(); if (!/Excel/.test(d)) log.push(d); }) === 'opus-5-6:medium', log); check('light work goes to the cheapest', await run(() => S.ui.evaluate(() => AI.alike(Store.d.me))) === 'haiku-5-5:low', log);
  check('what was spent is counted', Math.abs(await S.ui.evaluate(() => AI.spent()) - (0.14 + 0.0035)) < 1e-6, await S.ui.evaluate(() => AI.spent()));
  log = []; const made = await S.ui.evaluate(() => AI.tailor(Store.d.jobs.list[0], Store.d.me).then(r => !!r, e => 'ERR ' + e.code)), sent = S.ai.filter(a => a.provider === 'anthropic').map(a => a.body.length); check('CV and letter are made with it', made === true && /^opus-5-6:medium/.test(log[0]), [made, log]);
  mode = 'noschema'; check('works when the shape is refused', await run(draft) === 'opus-5-6:medium,opus-5-6:medium:plain', log); mode = 'busy'; check('busy: a cheaper one takes over', await run(draft) === 'opus-5-6:medium,sonnet-5-6:medium', log); mode = 'refusal'; check('no answer: a cheaper one takes over', await run(draft) === 'opus-5-6:medium,sonnet-5-6:medium', log);
  await S.ui.evaluate(() => AI.choose('claude-haiku-5-5')); mode = 'ok'; check('never a dearer one than chosen', await run(draft) === 'haiku-5-5:medium', log); await S.ui.evaluate(() => AI.choose('claude-opus-5-6'));
  mode = 'credit'; log = []; check('no credit left is said plainly', await draft() === 'ERR credit' && log.length === 1, log);
  await S.ui.evaluate(() => AI.connect('AIza' + 'x'.repeat(30))); check('with a free one connected, that answers when the credit is finished', await run(async () => { const d = await draft(); if (d !== 'free') log.push(d); }) === 'google', log);
  await S.ui.evaluate(() => Store.flush()); await S.ui.reload(); await S.sleep(900); mode = 'ok'; check('both connected: Claude writes', await run(draft) === 'opus-5-6:medium', log); check('both connected: light work stays free', await run(() => S.ui.evaluate(() => AI.alike(Store.d.me))) === 'google', log);
  await S.tap('My details'); await S.tap('Your AI'); await S.tap('Claude'); check('the screen shows what was used', /Used on this phone: about \$\d\.\d\d/.test(await S.text()), await S.text()); await S.shot('92-claude-on', true);
  await S.tap('Remove the key'); await S.until(() => !S.keys.anthropic, 'removed'); check('the key can be removed', await S.ui.evaluate(() => AI.linked().join()) === 'google');
  check('nothing personal is sent, and no key is in the saved data', !/Amina|Sani|0803|Zoo Road/.test(S.ai.map(a => a.body).join()) && !/sk-ant/.test(JSON.stringify(S.store)));
  await S.ui.evaluate(() => Store.flush()); await S.ui.reload(); await S.sleep(900); await S.tap('My details'); await S.tap('About Qareer'); t = await S.text(); check('About: version, maker, licence', /Version 1\.0\.0/.test(t) && /Made by Halal Numeriq Limited/.test(t) && /GPL 3\.0/.test(t), t); await S.shot('93-about', true);
  await S.tap('Source code'); check('About opens the code', S.opened.some(u => /github\.com\/bawanallahbilyaminu\/qareer$/.test(u.url || u)), S.opened);
  console.log('request sizes in characters: ' + sent); check('no errors', !S.errors.length, S.errors); await S.stop();
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
