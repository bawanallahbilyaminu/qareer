// What is taken out before text goes to the AI must not eat ordinary words: "Borno", "newborn" and "stubborn" once lost half a sentence.
const fs = require('fs'), vm = require('vm'), path = require('path'), W = path.join(__dirname, '../app/src/main/assets/www/js/');
const win = { NB: { on() {}, call: async () => null }, console, setTimeout, navigator: {}, location: { href: '' }, addEventListener() {}, localStorage: { getItem: () => null, setItem() {} }, document: { addEventListener() {}, createElement: () => ({ style: {} }), querySelector: () => null, documentElement: {} } };
win.window = win; vm.createContext(win); for (const f of ['store', 'places', 'places2', 'words', 'jobs', 'match', 'fit', 'duties', 'open', 'memory', 'ai']) vm.runInContext(fs.readFileSync(W + f + '.js', 'utf8'), win);
const me = { first: 'Musa', last: 'Example', address: '12 Example Road', dob: '1995-03-02' }, s = t => win.AI.scrub(t, me); let bad = 0;
const check = (n, ok, d) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '  -> ' + JSON.stringify(d))); if (!ok) bad++; };
for (const t of ['I live in Borno State and I am ready for an interview.', 'Location: Borno State. Deadline: 5 January.', 'I give newborn care and immunisation on the ward.', 'A stubborn fault in the generator was fixed.']) check('kept whole: ' + t.slice(0, 30), s(t) === t, s(t));
for (const t of ['Date of birth: 2 March 1995, Kano', 'I was born on 2 March 1995 in Kano.', 'DOB 02/03/1995; male', 'Born: 1995-03-02']) check('birth date removed: ' + t.slice(0, 24), !/1995/.test(s(t)) && /\[removed\]/.test(s(t)), s(t));
process.exit(bad ? 1 : 0);
