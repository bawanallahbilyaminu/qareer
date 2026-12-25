// Installs an older debug build, saves details and an AI key, updates to the new build and looks whether they are still there.
// Usage: node test/upgrade.js <adb> <old debug apk> <new debug apk>
const { execFileSync } = require('child_process'); const [, , ADB, OLD, NEW] = process.argv, PKG = 'ng.com.halalnumeriq.qareer';
const adb = (...a) => execFileSync(ADB, a, { encoding: 'utf8' }).trim(), sleep = ms => new Promise(r => setTimeout(r, ms)), check = (n, ok, i) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '  -> ' + JSON.stringify(i))); if (!ok) process.exitCode = 1; };
async function run(code, again) {
  adb('shell', 'am', 'force-stop', PKG); adb('shell', 'am', 'start', '-n', PKG + '/.MainActivity'); let t, end = Date.now() + 60000;
  for (;;) { try { adb('forward', 'tcp:9334', 'localabstract:webview_devtools_remote_' + adb('shell', 'pidof', PKG)); t = (await (await fetch('http://127.0.0.1:9334/json')).json()).find(x => /app\.qareer/.test(x.url)); } catch (e) { t = null; } if (t) break; if (Date.now() > end) throw new Error('no page'); await sleep(700); }
  await sleep(5000); const w = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => { w.onopen = r; });
  const v = await new Promise(r => { w.onmessage = m => r(JSON.parse(m.data)); w.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: "new Promise(function(r){(function w(){window.NB&&window.Store&&document.querySelector('nav')?setTimeout(r,6000):setTimeout(w,300)})()}).then(function(){return " + code + '})', awaitPromise: true, returnByValue: true } })); }); w.close(); if (!v.result) { if (again) throw new Error(JSON.stringify(v)); return run(code, true); } return v.result.exceptionDetails ? JSON.stringify(v.result.exceptionDetails) : v.result.result.value;
}
(async () => {
  try { adb('uninstall', PKG); } catch (e) { /* not there */ }
  adb('install', OLD); console.log(await run("(Object.assign(Store.d.me,{first:'Amina',last:'Sani',stateHome:'Kano'}),Store.d.answers={'can you ride':'Yes'},Store.d.aiOk=true,Store.d.models=['gemini-3.8-flash'],NB.call('keySave',{key:'TEST-KEY-1234567890-abcdefghij'}).then(function(){return Store.flush()}).then(function(){return 'saved'}))")); await sleep(1500);
  adb('install', '-r', NEW); const r = JSON.parse(await run("NB.call('aiModels').then(function(r){return 'status '+r.status},function(e){return e.message}).then(function(m){return JSON.stringify({first:Store.d.me.first,answers:Store.d.answers,linked:AI.linked(),key:m})})")); console.log(r);
  check('details and answers survive the update', r.first === 'Amina' && r.answers['can you ride'] === 'Yes', r); check('the Google key is still connected and readable', r.linked.join() === 'google' && !/no key/.test(r.key), r); process.exit();
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
