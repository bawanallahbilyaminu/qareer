// What was typed on a details screen is still there after Android closed the app.
const { start, check } = require('./harness');
(async () => {
  const again = async S => { await S.sleep(900); await S.ui.reload(); await S.ui.waitForSelector('#app'); await S.sleep(700); }, v = (S, id) => S.ui.evaluate(id => (document.getElementById(id) || {}).value, id);
  const S = await start({ shots: process.argv[2] }); await S.tap('Add your CV'); await S.tap('Skip for now'); await S.tap('No, ask me questions');
  await S.set('f_first', 'Zainab'); await S.set('f_phone', '0803'); await again(S); let x = await S.text();
  check('the same screen opens with what was typed', /1 \/ 8/.test(x) && await v(S, 'f_first') === 'Zainab' && await v(S, 'f_phone') === '0803' && /We kept what you typed/.test(x), x.slice(0, 200)); check('nothing half-typed is used as a detail', await S.ui.evaluate(() => !Store.d.me.first));
  await S.set('f_last', 'Example'); await S.set('f_phone', '08031234567'); await S.tap('Next', true); check('saved with Next', await S.ui.evaluate(() => Store.d.me.first === 'Zainab' && !Store.d.typing));
  await S.set('f_stateOrigin', 'Kano'); await S.sleep(100); await S.set('f_lga', 'Gwale'); await S.set('f_city', 'Kano'); await again(S); check('state and local government', /2 \/ 8/.test(await S.text()) && await v(S, 'f_stateOrigin') === 'Kano' && await v(S, 'f_lga') === 'Gwale', [await v(S, 'f_stateOrigin'), await v(S, 'f_lga')]);
  await S.tap('Next', true); await S.ui.evaluate(() => document.querySelector('[data-opt=gender] [data-v=female]').click()); await again(S); check('a tapped choice', await S.ui.evaluate(() => document.querySelector('[data-opt=gender] [data-v=female]').getAttribute('aria-pressed') === 'true'));
  await S.tap('Next', true); await S.set('f_course0', 'Economics'); await S.ui.evaluate(() => document.querySelector('[data-add]').click()); await S.set('f_course1', 'Nursing'); await again(S); check('two schools', /4 \/ 8/.test(await S.text()) && await v(S, 'f_course0') === 'Economics' && await v(S, 'f_course1') === 'Nursing', [await v(S, 'f_course0'), await v(S, 'f_course1')]);
  await S.tap('Next', true); check('kept in the details', await S.ui.evaluate(() => Store.d.me.edu.length === 2));
  await S.ui.evaluate(() => { NB.event('back'); NB.event('back'); NB.event('back'); NB.event('back'); NB.event('back'); NB.event('back'); NB.event('back'); }); await S.sleep(200); await S.ui.evaluate(() => { Store.d.typing = null; [...document.querySelectorAll('nav button')][2].click(); }); await S.sleep(200);
  await S.ui.evaluate(() => { [...document.querySelectorAll('button')].filter(b => /Change|Your name|contact/i.test(b.innerText))[0].click(); }); await S.sleep(300);
  if (await v(S, 'f_wants') !== undefined) { await S.set('f_wants', 'Wrong'); await S.sleep(700); await S.event('back'); await again(S); check('going back throws a change away', !/We kept/.test(await S.text()) && await S.ui.evaluate(() => !(Store.d.me.wants || []).length && !Store.d.typing), 0); } else check('opened a section', false, (await S.text()).slice(0, 300));
  check('no errors', !S.errors.length, S.errors); await S.stop();
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
