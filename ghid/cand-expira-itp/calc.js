/* ITP expiry rules (OG 81/2000 art. 2; RNTR 1, Ordinul MTCT 2133/2005, art. 5).
   Pure: no DOM, no clock, no network. Loaded by the page as a plain script
   (global ItpCalc) and by Vitest as a CommonJS module. The date arithmetic
   copies addMonths/addYears from src/domain/dates.ts; a test proves they agree. */
(function (root) {
  'use strict';

  var TIME_ZONE = 'Europe/Bucharest';
  var OLD_YEARS = 12; // age at which a passenger car goes yearly
  var FIRST_YEAR_MIN = 1900;

  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function daysInMonth(y, m) { return m === 2 ? (isLeap(y) ? 29 : 28) : [4, 6, 9, 11].indexOf(m) >= 0 ? 30 : 31; }

  /** 'YYYY-MM-DD' -> {year, month, day}, or null if not a real calendar date. */
  function parseIso(s) {
    if (typeof s !== 'string') return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return null;
    return { year: y, month: mo, day: d };
  }
  function formatIso(d) {
    var p = function (n, w) { var s = String(n); while (s.length < w) s = '0' + s; return s; };
    return p(d.year, 4) + '-' + p(d.month, 2) + '-' + p(d.day, 2);
  }
  /** Whole months; the day is clamped to the end of the target month. */
  function addMonths(d, months) {
    var idx = d.year * 12 + (d.month - 1) + months;
    var year = Math.floor(idx / 12);
    var month = idx - year * 12 + 1;
    return { year: year, month: month, day: Math.min(d.day, daysInMonth(year, month)) };
  }

  /** Today's date in Europe/Bucharest, whatever zone the phone is set to. */
  function todayInBucharest(now) {
    var parts = new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(now || new Date());
    var v = {};
    parts.forEach(function (p) { v[p.type] = p.value; });
    return v.year + '-' + v.month + '-' + v.day;
  }

  // Interval in months, by category (null: not covered by this page).
  var INTERVAL = { duba: 12, camion: 12, autobuz: 6, moto: 24, rulota: 36 };
  // First ITP, only for a vehicle that was new at first registration in Romania.
  var FIRST = { autoturism: 36, autobuz: 12, duba: 24 };
  var CATEGORIES = ['autoturism', 'duba', 'camion', 'autobuz', 'moto', 'rulota', 'altul'];

  function err(field, code) { return { status: 'error', field: field, code: code }; }
  function none(reason) { return { status: 'unsupported', reason: reason }; }

  /**
   * input: { category, today, manufactureYear, lastItp, firstRegistration, wasNew }
   *  - dates are ISO strings; wasNew is true | false | null
   *  - manufactureYear is read only for 'autoturism'
   * result: { status: 'ok', date, months, first, annualByAge, becomesAnnual, expired }
   *       | { status: 'unsupported', reason } | { status: 'error', field, code }
   */
  function calculate(input) {
    var today = parseIso(input && input.today);
    if (!today) throw new Error('today must be an ISO date');
    var cat = input.category;
    if (!cat) return err('category', 'missing');
    if (CATEGORIES.indexOf(cat) < 0) return err('category', 'invalid');
    if (cat === 'altul') return none('category');

    var year = null;
    if (cat === 'autoturism') {
      var raw = input.manufactureYear;
      if (raw === '' || raw === null || raw === undefined) return err('manufactureYear', 'missing');
      year = typeof raw === 'number' ? raw : /^\d{4}$/.test(String(raw).trim()) ? +String(raw).trim() : NaN;
      if (!isFinite(year) || Math.floor(year) !== year || year < FIRST_YEAR_MIN) return err('manufactureYear', 'invalid');
      if (year > today.year) return err('manufactureYear', 'future');
    }

    var hasItp = input.lastItp !== '' && input.lastItp !== null && input.lastItp !== undefined;
    var base, months, first = false;
    if (hasItp) {
      base = parseIso(input.lastItp);
      if (!base) return err('lastItp', 'invalid');
      if (formatIso(base) > formatIso(today)) return err('lastItp', 'future');
      if (year !== null && base.year < year) return err('lastItp', 'beforeManufacture');
      months = INTERVAL[cat];
      if (cat === 'autoturism') months = base.year - year >= OLD_YEARS ? 12 : 24;
    } else {
      base = input.firstRegistration ? parseIso(input.firstRegistration) : null;
      if (!input.firstRegistration) return err('lastItp', 'missing');
      if (!base) return err('firstRegistration', 'invalid');
      if (formatIso(base) > formatIso(today)) return err('firstRegistration', 'future');
      if (year !== null && base.year < year) return err('firstRegistration', 'beforeManufacture');
      if (input.wasNew === null || input.wasNew === undefined) return err('wasNew', 'missing');
      // Bought used: the papers do not say when the first ITP is due.
      if (input.wasNew !== true) return none('usedFirst');
      months = FIRST[cat];
      if (!months) return none('firstUncovered');
      first = true;
    }

    var due = addMonths(base, months);
    var dueIso = formatIso(due);
    var annualByAge = false;
    var becomesAnnual = false;
    if (cat === 'autoturism' && !first) {
      annualByAge = months === 12;
      // The age is judged at each ITP, never inside the interval already running.
      becomesAnnual = !annualByAge && due.year - year >= OLD_YEARS;
    }
    return {
      status: 'ok', date: dueIso, months: months, first: first,
      annualByAge: annualByAge, becomesAnnual: becomesAnnual,
      expired: dueIso < formatIso(today),
    };
  }

  var api = { calculate: calculate, todayInBucharest: todayInBucharest, addMonths: addMonths, parseIso: parseIso, formatIso: formatIso, CATEGORIES: CATEGORIES, TIME_ZONE: TIME_ZONE };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ItpCalc = api;
})(typeof self !== 'undefined' ? self : this);
