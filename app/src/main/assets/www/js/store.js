// Everything the app remembers, kept in one private file on the phone.
(function () {
  function fresh() {
    return {
      v: 1, lang: 'en', aiOk: false, aiConsent: false, model: '',
      me: { nationality: 'Nigerian', edu: [], work: [], refs: [], skills: [], certs: [], languages: [] },
      cv: null,            // { name, file, text } the person's own CV file
      answers: {},         // answers they typed on forms before: { "normal question": "answer" }
      apps: [],            // applications: { id, job, date, state: 'ready'|'sent', docs, cv, letter }
      jobs: { at: 0, list: [] }, links: [], practiceDone: false
    };
  }
  // Bullets from a Word or PDF file that show as empty boxes, saved by versions before 0.4.
  function clean(v) {
    if (typeof v === 'string') return /[\ue000-\uf8ff]/.test(v) ? v.replace(/;?[ \t]*[\ue000-\uf8ff]+[ \t]*/g, '\n').replace(/\n{2,}/g, '\n').trim() : v;
    if (Array.isArray(v)) return v.map(clean).filter(function (x) { return x !== ''; });
    if (v && typeof v === 'object') for (var k in v) v[k] = clean(v[k]);
    return v;
  }
  var timer = null, saving = Promise.resolve();
  window.Store = {
    d: fresh(),
    load: async function () {
      var s = null;
      try { s = await NB.call('storeGet'); } catch (e) { s = null; }
      var base = fresh();
      if (s && typeof s === 'object') {
        for (var k in s) base[k] = s[k];
        base.me = clean(Object.assign(fresh().me, s.me || {}));
      }
      Store.d = base;
    },
    save: function () {
      clearTimeout(timer);
      timer = setTimeout(Store.flush, 250);
    },
    flush: function () {
      clearTimeout(timer);
      var data = JSON.stringify(Store.d);
      saving = saving.then(function () { return NB.call('storeSet', { data: data }); }).catch(function (e) { console.error('save failed', e); });
      return saving;
    },
    reset: async function () { clearTimeout(timer); await saving; Store.d = fresh(); }
  };
})();
