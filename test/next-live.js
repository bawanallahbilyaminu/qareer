// Real Google answers for the comparison with an advert, the interview questions and the advice. Read them: the test only checks the rules.
const { start, check, ME } = require('./harness'), G = require('./gemini');
const AD = 'Monitoring and Evaluation Officer\nLocation: Kano\nSavannah Relief is looking for an M&E Officer for a vaccine project in Kano and Jigawa.\nDuties: collect and clean field data with KoboToolbox; train 12 enumerators; write monthly reports for donors; visit health centres.\nRequirements: Degree in Public Health, Statistics or a related field. At least 3 years of experience in M&E. Must know KoboToolbox and Microsoft Excel. SPSS or Power BI is an advantage. NYSC certificate. Speaks Hausa and English. Able to ride a motorcycle.\nHow to apply: send your CV to a made-up address.';
(async () => {
  const S = await start({ real: G, key: G.KEY, store: { v: 1, lang: process.argv[2] || 'en', aiOk: true, ais: ['google'], me: ME, apps: [], links: [], answers: {}, practiceDone: true, goalAsked: true, picksFor: 'x', jobs: { at: Date.now(), list: [], src: {} } } });
  const j = { id: 'x', title: 'Monitoring and Evaluation Officer', org: 'Savannah Relief', where: 'Kano', text: AD };
  const run = (f, ...a) => S.ui.evaluate((f, a) => AI[f](...a, Store.d.me).catch(e => ({ err: e.code + ' ' + (e.detail || e.message) })), f, a);
  const [n, q, m, m2] = await Promise.all([run('needs', j), run('questions', j), run('mark', 'How do you make sure that field data is correct?', 'I check am every evening before I send. If something no correct I call the person back.', j), run('mark', 'Why do you want this job?', 'Ina son aikin lafiya saboda ina son taimaka wa mata da yara', j)]);
  console.log(JSON.stringify(n, null, 1)); console.log(JSON.stringify(q, null, 1)); console.log(JSON.stringify([m, m2], null, 1));
  const no = Array.isArray(n) ? n.filter(x => x.have === 'no').map(x => x.need + x.skill).join() : ''; check('Kobo and motorcycle are missing', /kobo/i.test(no) && /motor|ride|babur/i.test(no), n); check('the degree is there', Array.isArray(n) && n.some(x => x.have === 'yes' && /degree|digiri|public health/i.test(x.need)), 0); check('7 questions', q.length >= 6, q.length); check('advice', m.fix && m.better && m2.better, [m, m2]);
  await S.stop();
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
