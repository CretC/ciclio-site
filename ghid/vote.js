/* "Ți-a fost util?" under a guide (P73). Hand-written; the markup comes from
   scripts/buildGuide.cjs. One request, only on a press: the page name written
   in the HTML and yes/no. No URL, no referrer, no cookies, no error shown. */
(function () {
  'use strict';
  // Publishable key: public by design, as on /feedback/.
  var ENDPOINT = 'https://hfyzmszhkmnonscrusib.supabase.co/rest/v1/rpc/guide_vote';
  var KEY = 'sb_publishable_atA8KKS8iy2shIDAWdEiqw_cQyfvsyR';

  var box = document.querySelector('.vote');
  if (!box || !window.fetch) return;
  var sent = false;

  box.addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-useful]');
    if (!btn || sent) return;
    sent = true;
    var useful = btn.getAttribute('data-useful') === 'yes';
    fetch(ENDPOINT, {
      method: 'POST',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      // The "tell us what was missing" link can be pressed right away.
      keepalive: true,
      headers: { 'apikey': KEY, 'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_page: box.getAttribute('data-page'), p_useful: useful })
    }).catch(function () { /* the answer is lost, the reader is not bothered */ });

    var ask = box.querySelectorAll('[data-ask]');
    for (var i = 0; i < ask.length; i++) ask[i].hidden = true;
    var done = box.querySelector('[data-done="' + (useful ? 'yes' : 'no') + '"]');
    done.hidden = false;
    done.focus();
  });

  box.hidden = false;
})();
