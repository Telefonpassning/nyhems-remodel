var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
var $ = function (s, r) { return (r || document).querySelector(s); };
var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Price tabs (WAI-ARIA tabs pattern, arrow keys move between tabs)
var selectTab = (function () {
  var tabs = $$('[role="tab"]');
  function select(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { select(t); });
    t.addEventListener('keydown', function (e) {
      var k = e.key, n = null;
      if (k === 'ArrowDown' || k === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
      if (k === 'ArrowUp' || k === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
      if (k === 'Home') n = tabs[0];
      if (k === 'End') n = tabs[tabs.length - 1];
      if (n) { e.preventDefault(); select(n, true); }
    });
  });
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-tab]');
    if (a) select(document.getElementById(a.dataset.tab));
  });
  return select;
})();

// Header menu: hover + click on desktop, burger on mobile
(function () {
  var mega = $('#mega'), dd = $('.hdr__dd'), burger = $('.hdr__burger'), hdr = $('.hdr'), timer;
  var hoverable = window.matchMedia('(hover: hover) and (min-width: 1021px)');
  function set(open) {
    mega.hidden = !open;
    dd.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Stäng menyn' : 'Öppna menyn');
  }
  burger.addEventListener('click', function () { set(mega.hidden); });
  dd.addEventListener('click', function (e) { set(e.detail && hoverable.matches ? true : mega.hidden); });
  [dd, mega].forEach(function (el) {
    el.addEventListener('mouseenter', function () { if (hoverable.matches) { clearTimeout(timer); set(true); } });
    el.addEventListener('mouseleave', function () { if (hoverable.matches) timer = setTimeout(function () { set(false); }, 220); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !mega.hidden) { set(false); (getComputedStyle(burger).display !== 'none' ? burger : dd).focus(); }
  });
  document.addEventListener('click', function (e) {
    if (!mega.hidden && (!hdr.contains(e.target) || e.target.closest('.mega a'))) set(false);
  });
})();

// Open now? Regular hours Mon–Fri 9–18, always in Swedish time
(function () {
  var el = $('[data-open]');
  var p = {};
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Stockholm', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
  var day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), h = +p.hour;
  var work = day > 0 && day < 6, open = work && h >= 9 && h < 18, text;
  if (open) text = 'Öppet nu, stänger klockan 18';
  else if (work && h < 9) text = 'Öppnar i dag klockan 9';
  else if (day === 5 || day === 6) text = 'Stängt nu, öppnar måndag klockan 9';
  else text = 'Stängt nu, öppnar i morgon klockan 9';
  el.classList.toggle('is-open', open);
  $('.open__t', el).textContent = text;
})();

// Running total: the rail and the price list share one basket
(function () {
  var basket = {}, slip = $('.slip'), msg = $('#f-msg'), autoText = '';
  var items = $$('[data-id]');
  var num = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); };

  function lines() {
    return Object.keys(basket).map(function (id) {
      var b = basket[id];
      return (b.unit ? b.n + ' ' + b.unit + ' ' : b.n > 1 ? b.n + ' × ' : '') + b.name.charAt(0).toLowerCase() + b.name.slice(1);
    });
  }
  function sum() {
    var min = 0, max = 0, from = false;
    Object.keys(basket).forEach(function (id) { var b = basket[id]; min += b.n * b.min; max += b.n * b.max; from = from || b.from; });
    return (from ? 'från ' + num(min) : min === max ? num(min) : num(min) + '–' + num(max)) + ' kr';
  }
  function render() {
    items.forEach(function (el) {
      var n = (basket[el.dataset.id] || { n: 0 }).n;
      el.classList.toggle('is-on', n > 0);
      var out = $('.step__n, .row__n', el), unit = el.dataset.unit;
      out.textContent = n + (unit && el.classList.contains('gar') ? ' ' + unit : '');
      if (el.classList.contains('gar')) $('.step', el).hidden = !n;
      else { out.hidden = !n; $('.row__m', el).hidden = !n; }
    });
    var l = lines();
    slip.hidden = !l.length;
    if (l.length) {
      $('.slip__items').textContent = l.join(', ');
      $('.slip__sum').innerHTML = '<span>Enligt prislistan: </span>' + sum();
    }
    // Keep the message in step with the basket, but never touch text the visitor wrote
    var next = l.length ? 'Jag vill lämna in: ' + l.join(', ') + '.\nUträknat pris på hemsidan: ' + sum() + '.' : '';
    if (msg.value === autoText) msg.value = next;
    else if (autoText && msg.value.indexOf(autoText) === 0) msg.value = next + msg.value.slice(autoText.length);
    else if (next && !autoText) msg.value = next + '\n\n' + msg.value;
    else next = '';
    autoText = next;
  }
  function add(el, d) {
    var s = el.dataset, b = basket[s.id] || { n: 0, name: s.name, min: +s.min, max: +s.max, from: s.from === '1', unit: s.unit };
    b.n = Math.min(99, b.n + d);
    if (b.n > 0) basket[s.id] = b; else delete basket[s.id];
    render();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.gar__add, [data-d]');
    if (!b) return;
    var el = b.closest('[data-id]'), d = b.dataset.d ? +b.dataset.d : 1;
    add(el, d);
    if (el.classList.contains('gar') && d > 0) { el.classList.remove('is-sway'); void el.offsetWidth; el.classList.add('is-sway'); }
    if (!basket[el.dataset.id] && d < 0) $('.gar__add, .row__p', el).focus({ preventScroll: true });
  });
  $('.slip__clear').addEventListener('click', function () { basket = {}; render(); });

  // The slip steps aside while the contact section is on screen
  new IntersectionObserver(function (es) { slip.style.visibility = es[0].isIntersecting ? 'hidden' : ''; }, { rootMargin: '0px 0px -35% 0px' }).observe($('.contact__in'));
})();

// Before/after sliders
$$('.cmp__frame').forEach(function (f) {
  var r = $('input', f);
  function set() { f.style.setProperty('--pos', r.value + '%'); }
  function at(e) { var b = f.getBoundingClientRect(); r.value = Math.max(0, Math.min(100, (e.clientX - b.left) / b.width * 100)); set(); }
  var down = null, drag = false;
  f.addEventListener('pointerdown', function (e) { down = e; drag = e.pointerType === 'mouse'; if (e.pointerType === 'mouse') { at(e); e.preventDefault(); r.focus({ preventScroll: true }); } });
  f.addEventListener('pointermove', function (e) { if (!down) return;
    // On touch, wait for a clearly sideways move so a vertical swipe only scrolls the page
    var dx = Math.abs(e.clientX - down.clientX), dy = Math.abs(e.clientY - down.clientY);
    if (!drag && (dx < 8 || dx < dy)) return;
    drag = true;
    if (!f.hasPointerCapture(e.pointerId)) f.setPointerCapture(e.pointerId); at(e); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { f.addEventListener(t, function () { down = null; }); });
  f.addEventListener('click', at);
  r.addEventListener('input', set); set();
});

// Reviews: arrows, drag with the mouse, and a small sideways drift tied to page scroll
(function () {
  var box = $('.revs'), list = $('.revs__list'), start = null;
  $$('.revs__nav button').forEach(function (b) {
    b.addEventListener('click', function () { box.scrollBy({ left: +b.dataset.dir * Math.min(720, box.clientWidth * .8), behavior: calm ? 'auto' : 'smooth' }); });
  });
  box.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') { start = { x: e.clientX, s: box.scrollLeft }; box.classList.add('is-drag'); e.preventDefault(); } });
  window.addEventListener('pointermove', function (e) { if (start) box.scrollLeft = start.s - (e.clientX - start.x); });
  window.addEventListener('pointerup', function () { start = null; box.classList.remove('is-drag'); });
  if (calm) return;
  var busy = false;
  function drift() {
    busy = false;
    var r = box.getBoundingClientRect(), vh = window.innerHeight;
    if (r.bottom < 0 || r.top > vh) return;
    list.style.setProperty('--shift', (Math.max(0, r.top / vh - .5) * 440).toFixed(1) + 'px');
  }
  window.addEventListener('scroll', function () { if (!busy) { busy = true; requestAnimationFrame(drift); } }, { passive: true });
  drift();
})();

// Contact form: builds an e-mail in the visitor's own mail program
(function () {
  var form = $('.form'), status = $('.form__status'), adr = $('#f-adr-w');
  function sync() { adr.hidden = !$('#f-hamta').checked; }
  $$('input[name=satt]').forEach(function (r) { r.addEventListener('change', sync); });
  $$('[data-hamta]').forEach(function (a) { a.addEventListener('click', function () { $('#f-hamta').checked = true; sync(); }); });
  sync();
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = ['#f-name', '#f-phone'].map(function (s) { return $(s); }).filter(function (el) {
      var miss = !el.value.trim();
      el.setAttribute('aria-invalid', miss);
      return miss;
    });
    status.classList.toggle('is-error', bad.length > 0);
    if (bad.length) {
      status.textContent = 'Fyll i ' + bad.map(function (el) { return el.labels[0].textContent.toLowerCase(); }).join(' och ') + ' så att vi kan nå dig.';
      bad[0].focus();
      return;
    }
    var f = new FormData(form), hamta = $('#f-hamta').checked;
    var body = f.get('meddelande').trim() + '\n\n' + f.get('satt') + (hamta && f.get('adress').trim() ? ': ' + f.get('adress').trim() : '') + '\n\n' + f.get('namn').trim() + '\n' + f.get('telefon').trim();
    window.location.href = 'mailto:' + form.dataset.mail + '?subject=' + encodeURIComponent(hamta ? 'Hämtning av tvätt' : 'Inlämning') + '&body=' + encodeURIComponent(body.trim());
    status.textContent = 'Mejlet är klart i ditt mejlprogram. Öppnades inget? Ring 035-10 20 05.';
  });
})();
