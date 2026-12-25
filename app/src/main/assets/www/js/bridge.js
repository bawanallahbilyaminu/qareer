// The one door between our screens and the phone (MainActivity.Bridge).
(function () {
  var calls = {}, next = 1, listeners = {};
  window.NB = {
    call: function (method, args) {
      return new Promise(function (resolve, reject) {
        var id = next++;
        calls[id] = [resolve, reject];
        window.NemiNative.call(id, method, JSON.stringify(args || {}));
      });
    },
    done: function (id, ok, text) {
      var c = calls[id];
      if (!c) return;
      delete calls[id];
      if (!ok) { c[1](new Error(text)); return; }
      var v = null;
      try { v = JSON.parse(text); } catch (e) { v = text; }
      c[0](v);
    },
    on: function (name, fn) { listeners[name] = fn; },
    event: function (name, data) { if (listeners[name]) listeners[name](data || {}); },
    back: function () { return listeners.back ? !!listeners.back() : false; }
  };
})();
