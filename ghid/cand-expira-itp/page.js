/* Wires the calculator form to ItpCalc (calc.js). Nothing is stored or sent. */
(function () {
  'use strict';
  var form = document.getElementById('itp-form');
  var out = document.getElementById('result');
  if (!form || !out || !window.ItpCalc) return;

  var MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
  var $ = function (id) { return document.getElementById(id); };
  var today = ItpCalc.todayInBucharest(new Date());

  var ERRORS = {
    category: { missing: 'Alege categoria vehiculului.' },
    manufactureYear: {
      missing: 'Scrie anul fabricației, din cartea de identitate.',
      invalid: 'Anul fabricației trebuie să aibă 4 cifre, de exemplu 2015.',
      future: 'Anul fabricației nu poate fi în viitor.'
    },
    lastItp: {
      missing: 'Scrie data ultimului ITP sau, dacă n-ai făcut încă unul, data primei înmatriculări.',
      invalid: 'Data ultimului ITP nu e o dată validă.',
      future: 'Data ultimului ITP nu poate fi în viitor.',
      beforeManufacture: 'Ultimul ITP nu poate fi dinaintea anului fabricației.'
    },
    firstRegistration: {
      invalid: 'Data înmatriculării nu e o dată validă.',
      future: 'Data înmatriculării nu poate fi în viitor.',
      beforeManufacture: 'Înmatricularea nu poate fi dinaintea anului fabricației.'
    },
    wasNew: { missing: 'Spune dacă vehiculul era nou când l-ai înmatriculat.' }
  };
  var FIELD_ID = { category: 'category', manufactureYear: 'year', lastItp: 'last', firstRegistration: 'reg', wasNew: 'wasnew-yes' };
  var UNSUPPORTED = {
    category: 'Pentru acest vehicul nu putem calcula data. Uită-te pe certificatul de ITP.',
    usedFirst: 'Pentru acest vehicul nu putem calcula data. Uită-te pe certificatul de ITP. Un vehicul cumpărat second-hand are regula lui la prima înmatriculare în România.',
    firstUncovered: 'Pentru acest vehicul nu putem calcula data. Uită-te pe certificatul de ITP.'
  };
  var WARNING = 'Data valabilă este cea de pe certificatul tău de ITP. Calculatorul arată data după regulile din lege și poate diferi de ce a trecut stația de inspecție. Programează-te cu cel puțin câteva zile înainte.';

  function fmt(iso) {
    var d = ItpCalc.parseIso(iso);
    return d.day + ' ' + MONTHS[d.month - 1] + ' ' + d.year;
  }
  function add(parent, tag, text, cls) {
    var el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    parent.appendChild(el);
    return el;
  }
  function clearInvalid() {
    Array.prototype.forEach.call(form.querySelectorAll('[aria-invalid]'), function (el) { el.removeAttribute('aria-invalid'); });
  }

  function syncYear() {
    $('year-field').hidden = $('category').value !== 'autoturism';
  }

  function show(res) {
    clearInvalid();
    out.textContent = '';
    out.className = 'result';
    if (res.status === 'error') {
      out.className = 'result is-error';
      add(out, 'p', ERRORS[res.field][res.code]);
      if (res.field === 'wasNew' || res.field === 'firstRegistration') $('first-box').open = true;
      var el = $(FIELD_ID[res.field]);
      el.setAttribute('aria-invalid', 'true');
      el.focus();
      return;
    }
    if (res.status === 'unsupported') {
      add(out, 'p', UNSUPPORTED[res.reason]);
      return;
    }
    if (res.expired) {
      add(out, 'p', 'ITP-ul a expirat pe ' + fmt(res.date) + '.', 'big');
      var p = add(out, 'p', 'Ce riști și ce faci: ');
      var a = document.createElement('a');
      a.href = '../amenda-itp-expirat/';
      a.textContent = 'amenda pentru ITP expirat';
      p.appendChild(a);
      p.appendChild(document.createTextNode('.'));
    } else {
      add(out, 'p', 'ITP-ul expiră pe ' + fmt(res.date) + '.', 'big');
    }
    if (res.first) add(out, 'p', res.months === 36 ? 'Prima ITP se face în 3 ani de la înmatriculare.' : res.months === 24 ? 'Prima ITP se face în 2 ani de la înmatriculare.' : 'Prima ITP se face în 1 an de la înmatriculare.');
    if (res.annualByAge) add(out, 'p', 'De la 12 ani de la fabricație, ITP-ul se face în fiecare an.');
    if (res.becomesAnnual) add(out, 'p', 'La următorul ITP mașina va avea 12 ani sau mai mult, deci după el vei merge în fiecare an.');
    add(out, 'p', WARNING, 'warn');
  }

  function run() {
    var wn = form.querySelector('input[name="wasnew"]:checked');
    show(ItpCalc.calculate({
      today: today,
      category: $('category').value,
      manufactureYear: $('year').value.trim(),
      lastItp: $('last').value,
      firstRegistration: $('reg').value,
      wasNew: wn ? wn.value === 'yes' : null
    }));
  }

  $('last').max = today;
  $('reg').max = today;
  $('category').addEventListener('change', syncYear);
  form.addEventListener('submit', function (e) { e.preventDefault(); run(); });
  form.hidden = false;
  syncYear();
})();
