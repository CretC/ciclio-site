// The year wheel. The visitor taps what they own and the year fills with those deadlines; the headline
// counts them. Turning the wheel changes the day (and the season of the page), and what sits
// on the phone is a pure function of that day, the same way the app derives its notifications.
(function () {
  'use strict';
  var data = JSON.parse(document.getElementById('wheelData').textContent);
  var ro = document.documentElement.lang === 'ro';
  // The language is remembered only when the visitor picks one.
  document.querySelector('.langs').addEventListener('click', function (e) {
    var a = e.target.closest('a');
    if (!a) return;
    try { localStorage.setItem('lang', a.lang); } catch (err) { /* storage blocked */ }
  });
  var year = document.getElementById('year');
  var wheel = document.getElementById('wheel');
  var notes = document.getElementById('notes');
  var input = document.getElementById('day');
  var dateEl = document.getElementById('date');
  var quiet = document.getElementById('quiet');
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hero = document.getElementById('hero');
  var answer = document.getElementById('answer');
  var chips = [].slice.call(document.querySelectorAll('#own button'));
  var LAST = 364, STEP = 360 / 365;
  var locale = ro ? 'ro-RO' : 'en-GB';
  var now = new Date();

  function dayDate(n) { return new Date(now.getFullYear(), now.getMonth(), now.getDate() + n); }
  function long(d) { return d.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }); }
  function within(n) {
    if (n === 0) return ro ? 'azi' : 'today';
    if (n === 1) return ro ? 'mâine' : 'tomorrow';
    if (n % 30 === 0 && n > 30) return ro ? 'în ' + n / 30 + ' luni' : 'in ' + n / 30 + ' months';
    return ro ? 'în ' + n + (n >= 20 ? ' de zile' : ' zile') : 'in ' + n + ' days';
  }

  // Drawing: day n sits n steps clockwise from the top, so turning the wheel by -n brings it there.
  function at(n, r) {
    var a = (n * STEP - 90) * Math.PI / 180;
    return [(500 + r * Math.cos(a)).toFixed(1), (500 + r * Math.sin(a)).toFixed(1)];
  }
  function arc(a, b, r) { return 'M' + at(a, r) + 'A' + r + ' ' + r + ' 0 0 1 ' + at(b, r); }
  var svg = '<circle class="band" cx="500" cy="500" r="440"/>';
  for (var n = 0; n <= LAST; n++) {
    var d = dayDate(n), first = d.getDate() === 1;
    if (first || d.getDate() % 5 === 0) {
      svg += '<path class="tick' + (first ? ' m' : '') + '" d="M' + at(n, first ? 474 : 482) + 'L' + at(n, 492) + '"/>';
    }
    if (d.getDate() === 15) {
      svg += '<text transform="translate(' + at(n, 365) + ') rotate(' + (n * STEP).toFixed(1) + ')">' + d.toLocaleDateString(locale, { month: 'short' }).replace('.', '') + '</text>';
    }
  }
  // Where each deadline falls. Dates fixed by law stay put; the sample ones move to the nearest day
  // that leaves room for the disc, so the year reads clearly whatever today is.
  var GAP = 10, taken = [];
  function free(d) {
    return d >= 8 && d <= LAST - 8 && taken.every(function (x) { return Math.abs(x - d) >= GAP; });
  }
  data.items.forEach(function (it) {
    if (!it.on) return;
    for (var n = 0; n <= LAST; n++) {
      var d = dayDate(n);
      if (d.getMonth() + 1 === it.on[0] && d.getDate() === it.on[1]) it.due = n;
    }
    taken.push(it.due);
  });
  data.items.forEach(function (it) {
    if (it.on) return;
    for (var k = 0; k <= LAST; k++) {
      if (free(it.due + k)) { it.due += k; break; }
      if (free(it.due - k)) { it.due -= k; break; }
    }
    taken.push(it.due);
  });
  data.items.sort(function (a, b) { return a.due - b.due; });

  var owned = {};
  chips.forEach(function (c) { owned[c.dataset.cat] = false; });
  data.items.forEach(function (it) {
    svg += '<g class="item"><path class="warn" d="' + arc(Math.max(0, it.due - it.leads[0]), it.due, 397) + '"/>';
    svg += '<g class="disc ' + it.cat + '" transform="translate(' + at(it.due, 440) + ') rotate(' + (it.due * STEP).toFixed(1) + ')"><circle r="36"/><path transform="translate(-21.6 -21.6) scale(1.8)" d="' + it.icon + '"/></g></g>';
    var el = document.createElement('div');
    el.className = 'note off';
    el.style.setProperty('--c', 'var(--' + it.cat + ')');
    el.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + it.icon + '"/></svg><div><b></b><span></span></div>';
    el.querySelector('b').textContent = it.name;
    notes.appendChild(el);
    it.el = el;
  });
  wheel.innerHTML = svg;
  [].forEach.call(wheel.querySelectorAll('.item'), function (g, i) { data.items[i].mark = g; });

  // The page takes the colour of the season on the wheel. Hue only: lightness is constant, so white
  // text keeps its contrast all year. Winter is the brand indigo.
  var SEASONS = [[15, 273, 0.19], [105, 172, 0.095], [196, 48, 0.13], [288, -8, 0.16], [380, -87, 0.19]];
  var dark = matchMedia('(prefers-color-scheme: dark)');
  var colours = window.CSS && CSS.supports('color', 'oklch(0.5 0.1 20)');
  function season(d) {
    if (!colours) return;
    var y = Math.round((d - new Date(d.getFullYear(), 0, 1)) / 864e5);
    if (y < 15) y += 365;
    var i = 0;
    while (y >= SEASONS[i + 1][0]) i++;
    var a = SEASONS[i], b = SEASONS[i + 1], k = (y - a[0]) / (b[0] - a[0]);
    var tail = ' ' + (a[2] + (b[2] - a[2]) * k).toFixed(3) + ' ' + (a[1] + (b[1] - a[1]) * k + 360).toFixed(1) + ')';
    var l = dark.matches ? 0.42 : 0.53;
    hero.style.setProperty('--brand', 'oklch(' + l + tail);
    hero.style.setProperty('--brand-deep', 'oklch(' + (l - 0.08).toFixed(2) + tail);
  }
  dark.addEventListener('change', function () { season(dayDate(Math.max(0, shown))); });

  // The latest reminder already sent for an item that is not past its deadline, or null.
  function sent(it, day) {
    if (!owned[it.cat] || day > it.due) return null;
    var hit = null;
    it.leads.forEach(function (lead) { if (it.due - lead <= day) hit = lead; });
    return hit;
  }
  var pos = 0, shown = -1;
  function draw() {
    wheel.style.transform = 'rotate(' + (-pos * STEP).toFixed(3) + 'deg)';
    var day = Math.round(pos);
    if (day === shown) return;
    shown = day;
    season(dayDate(day));
    var live = data.items.map(function (it) { return { it: it, lead: sent(it, day) }; });
    var on = live.filter(function (x) { return x.lead !== null; })
      .sort(function (a, b) { return (b.it.due - b.lead) - (a.it.due - a.lead); }).slice(0, 3);
    live.forEach(function (x) { if (on.indexOf(x) < 0) { x.it.el.classList.add('off'); x.it.el.style.transform = ''; } });
    // Days left on the day shown, so the card always agrees with the date above it.
    var top = 0;
    var text = on.map(function (x, i) {
      var body = (ro ? 'Termen ' : 'Due ') + within(x.it.due - day) + (ro ? ', pe ' : ', on ') + long(dayDate(x.it.due)) + '.';
      x.it.el.querySelector('span').textContent = body;
      x.it.el.classList.remove('off');
      x.it.el.style.transform = 'translateY(' + top + 'px)';
      top += x.it.el.offsetHeight + 8;
      x.it.el.style.zIndex = 3 - i;
      return x.it.name + '. ' + body;
    });
    quiet.style.opacity = on.length ? 0 : 1;
    quiet.textContent = day >= LAST ? data.end : data.quiet;
    dateEl.textContent = dayDate(day).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
    input.value = day;
    input.setAttribute('aria-valuetext', long(dayDate(day)) + '. ' + (text.join(' ') || quiet.textContent));
  }
  function clamp(v) { return Math.max(0, Math.min(LAST, v)); }

  var OPEN = chips.filter(function (c) { return c.getAttribute('aria-pressed') === 'true'; }).map(function (c) { return c.dataset.cat; });
  var opening = true;
  var raf = 0;
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  function used() { stop(); opening = false; year.classList.add('used'); }
  function turnTo(target, ms) {
    stop();
    if (reduced) { pos = target; draw(); return; }
    var from = pos, begin = 0;
    raf = requestAnimationFrame(function step(t) {
      if (!begin) begin = t;
      var k = Math.min(1, (t - begin) / ms);
      pos = from + (target - from) * (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
      draw();
      if (k < 1) raf = requestAnimationFrame(step);
    });
  }

  // Turning a group on or off: its discs drop into the year one after another and the answer follows.
  function own(cat, on) {
    owned[cat] = on;
    chips.forEach(function (c) { if (c.dataset.cat === cat) c.setAttribute('aria-pressed', on); });
    var i = 0, count = 0;
    data.items.forEach(function (it) {
      if (it.cat === cat) {
        it.mark.style.setProperty('--wait', (on ? 70 * i++ : 0) + 'ms');
        it.mark.classList.toggle('in', on);
      }
      if (owned[it.cat]) count++;
    });
    answer.textContent = count ? data.answer.replace('{n}', count) : data.none;
    if (!reduced) { answer.classList.remove('hit'); void answer.offsetWidth; answer.classList.add('hit'); }
    shown = -1;
    draw();
  }
  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      var cat = c.dataset.cat, on = !owned[cat];
      if (opening) OPEN.forEach(function (x) { if (!owned[x] && x !== cat) own(x, true); });
      used();
      own(cat, on);
      if (!on) return;
      // Go to the day the next reminder of the new group arrives, so the phone answers the tap.
      var days = data.items.filter(function (it) { return it.cat === cat; }).map(function (it) { return Math.max(0, it.due - it.leads[0]); });
      var next = days.filter(function (d) { return d >= pos; })[0];
      turnTo(next === undefined ? days[0] : next, 1100);
    });
  });

  // Dragging: the hand moves the wheel by the angle it sweeps around the centre; let go, it coasts.
  var held = false, last = 0, speed = 0, stamp = 0;
  function angle(e) {
    var r = year.getBoundingClientRect();
    return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI;
  }
  year.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    used(); held = true; last = angle(e); speed = 0; stamp = e.timeStamp;
    year.setPointerCapture(e.pointerId); year.classList.add('held');
  });
  year.addEventListener('pointermove', function (e) {
    if (!held) return;
    var a = angle(e), delta = ((a - last + 540) % 360) - 180;
    last = a;
    pos = clamp(pos - delta / STEP);
    speed = 0.7 * speed + 0.3 * (-delta / STEP) / Math.max(1, e.timeStamp - stamp);
    stamp = e.timeStamp;
    draw();
  });
  function release(e) {
    if (!held) return;
    held = false; year.classList.remove('held');
    if (reduced || e.timeStamp - stamp > 80) return;
    var t0 = performance.now();
    raf = requestAnimationFrame(function coast(t) {
      var dt = Math.min(40, Math.max(0, t - t0)); t0 = t;
      pos = clamp(pos + speed * dt); speed *= Math.pow(0.996, dt);
      draw();
      if (Math.abs(speed) > 0.002 && pos > 0 && pos < LAST) raf = requestAnimationFrame(coast);
    });
  }
  year.addEventListener('pointerup', release);
  year.addEventListener('pointercancel', release);
  input.addEventListener('input', function () { used(); pos = +input.value; draw(); });

  // The story: on wide screens one phone stays in view and follows the step being read.
  var bar = document.getElementById('bar');
  var first = new Date(now.getFullYear(), 2, 15) < now ? now.getFullYear() + 1 : now.getFullYear();
  [].forEach.call(document.querySelectorAll('[data-year]'), function (i) { i.textContent = first + +i.dataset.year; });
  if (window.IntersectionObserver) {
    var steps = [].slice.call(document.querySelectorAll('#story li'));
    var pinned = [].slice.call(document.querySelectorAll('#story .pin .shot'));
    var pin = document.getElementById('pin');
    var show = function (n) {
      pin.className = 'pin stage f' + (n + 1);
      steps.forEach(function (s, i) { s.classList.toggle('on', i === n); });
      pinned.forEach(function (s, i) { s.classList.toggle('on', i === n); });
    };
    document.getElementById('story').classList.add('play');
    show(0);
    var reading = new IntersectionObserver(function (list) {
      list.forEach(function (e) { if (e.isIntersecting) show(steps.indexOf(e.target)); });
    }, { rootMargin: '-50% 0px -50% 0px' });
    steps.forEach(function (s) { reading.observe(s); });
    // The install button stays at hand once the one in the hero is gone.
    new IntersectionObserver(function (list) {
      var e = list[list.length - 1];
      bar.classList.toggle('up', !e.isIntersecting && e.boundingClientRect.top < 0);
    }).observe(document.querySelector('.copy .cta'));
  }

  // The opening: the first groups fill the year, then it turns to the first day with two reminders in.
  function start() {
    for (var n = 0; n < LAST; n++) {
      if (data.items.filter(function (it) { return OPEN.indexOf(it.cat) >= 0 && it.due - it.leads[0] <= n && it.due > n; }).length > 1) return n;
    }
    return 0;
  }
  hero.classList.add('live');
  if (reduced) { OPEN.forEach(function (c) { own(c, true); }); opening = false; pos = start(); draw(); return; }
  chips.forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
  draw();
  OPEN.forEach(function (c, i) { setTimeout(function () { if (opening) own(c, true); }, 500 + i * 900); });
  setTimeout(function () { if (opening) { opening = false; turnTo(start(), 2600); } }, 700 + OPEN.length * 900);
})();
