// Search on the guide's first page. Runs only on this page: nothing typed here is sent or stored.
(function () {
  var fold = function (s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
  var form = document.getElementById('search'), box = document.getElementById('q');
  var items = Array.prototype.map.call(document.querySelectorAll('#guides li'), function (li) {
    return { li: li, topics: (li.dataset.t || '').split(' '), words: fold(li.textContent + ' ' + (li.dataset.s || '')).split(/[^a-z0-9]+/) };
  });
  var small = ['de', 'la', 'si', 'cu', 'in', 'pe', 'un', 'o', 'a', 'al', 'ai', 'ce', 'cat', 'cand', 'pentru', 'mea', 'meu', 'este', 'e', 'am', 'nu', 'fara', 'din', 'se'];
  // "amenzi" finds "amendă": a long word also matches by its first letters.
  var near = function (w, t) { return w.indexOf(t) === 0 || (t.length > 4 && w.length > 3 && w.slice(0, 4) === t.slice(0, 4)); };
  var topic = '';
  function run() {
    var terms = fold(box.value).split(/[^a-z0-9]+/).filter(function (t) { return t && small.indexOf(t) < 0; }), n = 0;
    items.forEach(function (it) {
      var ok = (!topic || it.topics.indexOf(topic) >= 0) && terms.every(function (t) { return it.words.some(function (w) { return near(w, t); }); });
      it.li.hidden = !ok; if (ok) n++;
    });
    document.getElementById('none').hidden = n > 0;
    document.getElementById('found').textContent = !terms.length && !topic ? '' : n === 0 ? 'Niciun ghid găsit.' : n === 1 ? 'Un ghid găsit.' : n + (n >= 20 ? ' de' : '') + ' ghiduri găsite.';
  }
  form.addEventListener('submit', function (e) { e.preventDefault(); box.blur(); });
  box.addEventListener('input', run);
  form.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-t]'); if (!b) return;
    topic = b.dataset.t;
    form.querySelectorAll('button[data-t]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    run();
  });
  form.hidden = false;
  run();
})();
