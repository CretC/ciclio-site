// The year wheel. The wheel shows one sample household; turning it changes the day, and what sits
// on the phone is a pure function of that day, the same way the app derives its notifications.
(function () {
  'use strict';
  var data = JSON.parse(document.getElementById('wheelData').textContent);
  var ro = document.documentElement.lang === 'ro';
  try { localStorage.setItem('lang', ro ? 'ro' : 'en'); } catch (e) { /* storage blocked */ }
  var year = document.getElementById('year');
  var wheel = document.getElementById('wheel');
  var notes = document.getElementById('notes');
  var input = document.getElementById('day');
  var dateEl = document.getElementById('date');
  var quiet = document.getElementById('quiet');
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
  data.items.forEach(function (it) {
    svg += '<path class="warn" d="' + arc(Math.max(0, it.due - it.leads[0]), it.due, 397) + '"/>';
    svg += '<g class="disc ' + it.cat + '" transform="translate(' + at(it.due, 440) + ') rotate(' + (it.due * STEP).toFixed(1) + ')"><circle r="36"/><path transform="translate(-21.6 -21.6) scale(1.8)" d="' + it.icon + '"/></g>';
    var el = document.createElement('div');
    el.className = 'note off';
    el.style.setProperty('--c', 'var(--' + it.cat + ')');
    el.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + it.icon + '"/></svg><div><b></b><span></span></div>';
    el.querySelector('b').textContent = it.name;
    notes.appendChild(el);
    it.el = el;
  });
  wheel.innerHTML = svg;

  // The latest reminder already sent for an item that is not past its deadline, or null.
  function sent(it, day) {
    if (day > it.due) return null;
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
    var live = data.items.map(function (it) { return { it: it, lead: sent(it, day) }; });
    var on = live.filter(function (x) { return x.lead !== null; })
      .sort(function (a, b) { return (b.it.due - b.lead) - (a.it.due - a.lead); }).slice(0, 3);
    live.forEach(function (x) { if (on.indexOf(x) < 0) { x.it.el.classList.add('off'); x.it.el.style.transform = ''; } });
    // Days left on the day shown, so the card always agrees with the date above it.
    var top = 0;
    var text = on.map(function (x, i) {
      var body = (ro ? 'Expiră ' : 'Due ') + within(x.it.due - day) + (ro ? ', pe ' : ', on ') + long(dayDate(x.it.due)) + '.';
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

  var raf = 0;
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  function used() { stop(); year.classList.add('used'); }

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

  // One opening move: the wheel turns from today to the day the first two reminders are in.
  var START = 97;
  if (reduced) { pos = START; draw(); return; }
  draw();
  var begin = 0;
  raf = requestAnimationFrame(function open(t) {
    if (!begin) begin = t + 500;
    var k = Math.min(1, Math.max(0, (t - begin) / 3800));
    pos = START * (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
    draw();
    if (k < 1) raf = requestAnimationFrame(open);
  });
})();
