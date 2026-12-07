/* =============================================================================
   CHANGEX ARENA 3.0: experience layer (arena3.js)
   Plain JavaScript, no framework, no build step. Loads AFTER the main script in index.html and talks to the
   app only through the bridge it already exposes (window.SAC: api, toast, base, user, token).
   Adds: desktop sidebar + top bar controls, phone "More" drawer, theme button, Wallet, Marketplace, Centre
   Ledger and (for the platform admin) Revenue, Refunds, Reviews and Payment health.
   Every screen has loading, empty, success and error states. If the server has not been updated yet, the
   screens show a clear message instead of breaking.
   Options (set before this file loads):  window.A3_CONFIG = { shell:true, mobileMore:true }
============================================================================= */
(function () {
  'use strict';
  if (window.__A3) return;
  window.__A3 = true;

  var CFG = Object.assign({ shell: true, mobileMore: true }, window.A3_CONFIG || {});
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var naira = function (n) { return '₦' + Number(n || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 }); };
  var fdate = function (d) { return d ? new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
  var ls = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { } }
  };
  var SAC = function () { return window.SAC || {}; };
  var api = function (p, o) { if (!SAC().api) return Promise.reject(new Error('The app is still starting. Try again.')); return SAC().api(p, o); };
  var toast = function (m, k) { try { SAC().toast && SAC().toast(m, k); } catch (_) { } };
  var me = function () { try { return (SAC().user && SAC().user()) || null; } catch (_) { return null; } };
  var isAdmin = function () { var u = me(); return !!u && u.role === 'SUPER_ADMIN'; };
  var reduced = function () { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };

  /* ---------- icons (stroke, currentColor) ---------- */
  function ic(d, extra) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ' + (extra || '') + '>' + d + '</svg>'; }
  var I = {
    wallet: ic('<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16.5" cy="14.5" r="1.2" fill="currentColor"/>'),
    market: ic('<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9"/><path d="M5 12v8h14v-8"/>'),
    ledger: ic('<path d="M6 3h12v18H6z"/><path d="M9 8h6M9 12h6M9 16h3"/>'),
    revenue: ic('<path d="M3 20h18"/><path d="M6 16V9M11 16V5M16 16v-5M21 16V8"/>'),
    more: ic('<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>'),
    search: ic('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'),
    collapse: ic('<path d="M15 6l-6 6 6 6"/>'),
    rank: ic('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>'),
    learn: ic('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M9 8h6"/>'),
    progress: ic('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'),
    user: ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),
    sun: ic('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    moon: ic('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
    system: ic('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>')
  };

  /* ---------- theme (same storage key and format the app already uses: sa_theme) ---------- */
  var THEMES = ['light', 'dark', 'system'];
  var themeMode = function () { var m = ls.get('sa_theme', 'system'); return THEMES.indexOf(m) > -1 ? m : 'system'; };
  function setTheme(m) {
    ls.set('sa_theme', m);
    var d = document.documentElement;
    if (m === 'light' || m === 'dark') d.setAttribute('data-theme', m); else d.removeAttribute('data-theme');
    var dark = m === 'dark' || (m === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    var tc = $('meta[name=theme-color]'); if (tc) tc.setAttribute('content', dark ? '#0D1020' : '#5149F6');
    $$('.themeseg [data-m]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.m === m)); });
    paintThemeUi();
  }
  function paintThemeUi() {
    var m = themeMode(), icon = I[m === 'light' ? 'sun' : m === 'dark' ? 'moon' : 'system'], label = 'Theme: ' + m[0].toUpperCase() + m.slice(1);
    $$('[data-a3-act="theme"]').forEach(function (b) {
      b.setAttribute('aria-label', label); b.title = label;
      if (b.classList.contains('a3-themebtn')) b.innerHTML = icon;
      else b.innerHTML = icon + label;
    });
  }
  function cycleTheme() { setTheme(THEMES[(THEMES.indexOf(themeMode()) + 1) % 3]); }

  /* ---------- small UI helpers ---------- */
  var skel = function (n, h) { var o = ''; for (var i = 0; i < (n || 3); i++) o += '<div class="a3-skel" style="height:' + (h || 84) + 'px;margin-bottom:12px"></div>'; return o; };
  var emptyState = function (icon, title, text, btn) { return '<div class="a3-state"><div class="ic">' + icon + '</div><b>' + esc(title) + '</b><span>' + esc(text) + '</span>' + (btn || '') + '</div>'; };
  var errState = function (e, retry) {
    var st = e && e.status, msg = e && e.message ? e.message : 'Something went wrong.';
    var title = !st ? 'Could not reach the server' : st === 402 ? 'This is paused' : st === 401 ? 'Please sign in again' : st === 403 ? 'Not allowed' : st === 404 ? 'Not available yet' : st === 429 ? 'Slow down a little' : st >= 500 ? 'Our server had a problem' : 'Could not load';
    // Small technical line the user can screenshot for support: HTTP status, error code, the screen's request and the log reference.
    var detail = [st ? 'HTTP ' + st : 'No response', e && e.code, e && e.path, e && e.ref ? 'ref ' + e.ref : ''].filter(Boolean).join(' · ');
    return '<div class="a3-state err"><div class="ic">!</div><b>' + esc(title) + '</b><span>' + esc(msg) + '</span><small class="a3-errdetail">' + esc(detail) + '</small><button class="a3-btn soft" type="button" data-a3-act="' + esc(retry) + '">Try again</button></div>';
  };
  function stars(avg, count) {
    if (!count) return '<span class="a3-stars"><em>New</em></span>';
    var full = Math.round(avg), s = '';
    for (var i = 1; i <= 5; i++) s += i <= full ? '★' : '☆';
    return '<span class="a3-stars"><i aria-hidden="true">' + s + '</i><span>' + avg.toFixed(1) + '</span><em>(' + count + ')</em><span class="sr" style="position:absolute;left:-9999px">rated ' + avg + ' out of 5</span></span>';
  }
  function countUp(el, to, fmt) {
    if (!el) return;
    fmt = fmt || naira; to = Number(to) || 0;
    if (reduced() || to === 0) { el.textContent = fmt(to); return; }
    var t0 = performance.now(), dur = 600;
    (function step(t) { var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(to * e); if (p < 1) requestAnimationFrame(step); else el.textContent = fmt(to); })(t0);
  }
  function hue(str) { var h = 0; for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0; return ['linear-gradient(135deg,#4A42E8,#7B62FA)', 'linear-gradient(135deg,#3831C8,#916BFF)', 'linear-gradient(135deg,#5149F6,#16C6A4)', 'linear-gradient(135deg,#6B5CF8,#4F8CFF)', 'linear-gradient(135deg,#10152D,#5149F6)', 'linear-gradient(135deg,#916BFF,#E85D75)'][h % 6]; }
  /* Hands a request to the app's own click handlers (they listen on document for data-act, data-cx and data-tab). */
  function fire(attrs) { var b = document.createElement('button'); Object.keys(attrs).forEach(function (k) { b.dataset[k] = attrs[k]; }); b.hidden = true; document.body.appendChild(b); b.click(); setTimeout(function () { b.remove(); }, 0); }
  var apiBase = function () { try { return (SAC().base && SAC().base()) || ''; } catch (_) { return ''; } };
  var logoUrl = function (u) { if (!u) return ''; return /^https?:/i.test(u) ? u : apiBase() + u; };

  /* ---------- sheets (accessible dialogs) ---------- */
  var sheetStack = [];
  function sheet(html, opts) {
    opts = opts || {};
    var prev = document.activeElement;
    var ov = document.createElement('div'); ov.className = 'a3-ov';
    ov.innerHTML = '<div class="a3-sheet' + (opts.wide ? ' wide' : '') + '" role="dialog" aria-modal="true" tabindex="-1"><button class="a3-x a3-close a3-noprint" type="button" data-a3-close aria-label="Close">✕</button>' + html + '</div>';
    document.body.appendChild(ov); document.body.style.overflow = 'hidden';
    var box = $('.a3-sheet', ov);
    var api2 = {
      el: ov, box: box,
      close: function () {
        ov.remove(); sheetStack = sheetStack.filter(function (s) { return s !== api2; });
        if (!anyLayer()) document.body.style.overflow = '';
        try { prev && prev.focus && prev.focus({ preventScroll: true }); } catch (_) { }
        document.body.classList.remove('a3-printing');
        if (opts.onClose) opts.onClose();
      }
    };
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.closest('[data-a3-close]')) api2.close(); });
    sheetStack.push(api2);
    var first = $('textarea,input,select,button:not(.a3-close)', box); setTimeout(function () { try { (first || box).focus({ preventScroll: true }); } catch (_) { } }, 50);
    return api2;
  }
  function anyLayer() { return $$('.overlay,.screen,.a3-ov').some(function (o) { return !o.hidden; }); }
  function confirmSheet(title, text, okLabel, danger) {
    return new Promise(function (res) {
      var s = sheet('<h3>' + esc(title) + '</h3><p class="a3-sub" style="margin:6px 0 18px">' + esc(text) + '</p><div class="a3-row"><button class="a3-btn ghost a3-grow" type="button" data-a3-no>Cancel</button><button class="a3-btn ' + (danger ? 'danger' : '') + ' a3-grow" type="button" data-a3-yes>' + esc(okLabel || 'Confirm') + '</button></div>', { onClose: function () { res(false); } });
      $('[data-a3-yes]', s.box).addEventListener('click', function () { res(true); s.close(); });
      $('[data-a3-no]', s.box).addEventListener('click', function () { s.close(); });
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { var top = sheetStack[sheetStack.length - 1]; if (top) { top.close(); return; } var d = $('.a3-drawer-ov'); if (d) { d.remove(); return; } var sc = $$('.a3-screen').filter(function (s) { return !s.hidden; }).pop(); if (sc && !$$('.screen').some(function (s) { return !s.hidden && s !== sc && s.compareDocumentPosition(sc) & 2; })) closeScreen(sc.id); }
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '') && $('body.a3-shell') && !anyLayer()) { e.preventDefault(); var b = $('[data-h="search"]'); if (b) b.click(); }
    if (e.key === 'Tab' && sheetStack.length) { // keep focus inside the open dialog
      var box = sheetStack[sheetStack.length - 1].box, f = $$('button,input,select,textarea,a[href]', box).filter(function (x) { return !x.disabled && x.offsetParent !== null; });
      if (!f.length) return; var a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });

  /* ---------- full screens ---------- */
  var SCREENS = { wallet: 'Wallet', market: 'Marketplace', ledger: 'Centre ledger', revenue: 'Platform revenue' };
  function screenEl(key) {
    var id = 'a3-' + key, el = document.getElementById(id);
    if (el) return el;
    el = document.createElement('section'); el.className = 'screen a3-screen'; el.id = id; el.hidden = true; el.setAttribute('aria-label', SCREENS[key]);
    el.innerHTML = '<div class="a3-top"><div class="a3-in"><button class="a3-x" type="button" data-a3-act="close" aria-label="Back">←</button><h2>' + esc(SCREENS[key]) + '</h2><span data-slot="actions"></span></div></div><div class="a3-wrap" data-slot="body"></div>';
    var before = $('#cxSite') || $('#cxScreen'); if (before && before.parentNode) before.parentNode.insertBefore(el, before); else document.body.appendChild(el);
    return el;
  }
  function openScreen(key) { var el = screenEl(key); el.hidden = false; document.body.style.overflow = 'hidden'; el.scrollTop = 0; return $('[data-slot=body]', el); }
  function closeScreen(id) { var el = document.getElementById(id); if (!el) return; el.hidden = true; if (!anyLayer()) document.body.style.overflow = ''; }
  var bodyOf = function (key) { return $('[data-slot=body]', screenEl(key)); };

  /* ============================================================================
     WALLET
  ============================================================================ */
  var WAL = null;
  var STATUS = {
    PAID: ['ok', 'Paid'], ACTIVATING: ['info', 'Activating'], PENDING: ['warn', 'Waiting for payment'], FAILED: ['err', 'Failed'],
    REFUND_PENDING: ['warn', 'Refund requested'], REFUNDED: ['', 'Refunded'],
    AWAITING: ['warn', 'Send your proof'], SUBMITTED: ['info', 'Waiting for the centre'], REJECTED: ['err', 'Not confirmed'], CANCELLED: ['', 'Cancelled']
  };
  function openWallet() { openScreen('wallet'); loadWallet(); }
  function loadWallet() {
    var b = bodyOf('wallet'); b.innerHTML = skel(4, 90);
    api('/arena/wallet').then(function (d) { WAL = d; paintWallet(); paintPill(); }).catch(function (e) { b.innerHTML = errState(e, 'wallet'); });
  }
  function paintWallet() {
    var d = WAL, b = bodyOf('wallet'), sub = d.subscription || {}, s = d.summary || {}, pol = d.policy || {};
    var pct = sub.active ? Math.max(4, Math.min(100, Math.round((sub.daysLeft / 30) * 100))) : 0;
    var rows = d.rows || [];
    b.innerHTML =
      '<div class="a3-in-anim">' +
      '<div class="a3-hero"><div class="a3-row wrap"><div class="a3-grow"><div style="opacity:.85;font-size:.82rem;font-weight:700">ChangeX Arena pass</div>' +
      '<div class="a3-h1" style="margin:4px 0 6px">' + (sub.active ? 'Active' : 'No active pass') + '</div>' +
      '<div style="opacity:.9;font-size:.92rem">' + (sub.active ? 'Unlimited practice until ' + fdate(sub.until) + ' (' + sub.daysLeft + ' day' + (sub.daysLeft === 1 ? '' : 's') + ' left)' + (sub.expiringSoon ? '. Renew soon so you do not lose access.' : '') : 'Free questions are limited. A pass unlocks every exam and the AI tutor.') + '</div>' +
      (sub.active ? '<div class="a3-bar" style="margin-top:14px;background:rgba(255,255,255,.25)"><i style="width:' + pct + '%;background:#fff"></i></div>' : '') +
      '</div><button class="a3-btn" style="background:#fff;color:#3831C8" type="button" data-a3-act="pass">' + (sub.active ? 'Renew or extend' : 'Choose a pass') + '</button></div></div>' +
      '<div class="a3-grid c4" style="margin-top:14px">' +
      '<div class="a3-card a3-stat"><span>Total spent</span><b data-cu="' + (s.spentNaira || 0) + '">' + naira(0) + '</b><small>Confirmed purchases</small></div>' +
      '<div class="a3-card a3-stat"><span>Refunded</span><b data-cu="' + (s.refundedNaira || 0) + '">' + naira(0) + '</b><small>Returned to you</small></div>' +
      '<div class="a3-card a3-stat"><span>Purchases</span><b data-cu="' + (s.purchases || 0) + '" data-plain="1">0</b><small>Passes and centre items</small></div>' +
      '</div>' +
      '<div class="a3-note" style="margin-top:14px">Centre purchases can be refunded within <b>' + esc(pol.refundWindowDays) + ' days</b> if you have finished no more than <b>' + esc(pol.refundMaxProgressPercent) + '%</b> of a course. ChangeX Arena passes are not refundable in the app. Nothing is charged automatically: passes never renew by themselves.</div>' +
      '<div class="a3-sec"><div class="a3-sec-h"><h3 class="a3-h2">Payment history</h3></div>' +
      (rows.length ? '<div class="a3-grid">' + rows.map(walletRow).join('') + '</div>' : emptyState('₦', 'No payments yet', 'When you buy a pass or a centre course, it shows up here with its receipt.', '<button class="a3-btn" type="button" data-a3-act="market">Browse the marketplace</button>')) +
      '</div></div>';
    $$('[data-cu]', b).forEach(function (el) { countUp(el, el.dataset.cu, el.dataset.plain ? function (n) { return String(Math.round(n)); } : naira); });
  }
  function walletRow(r) {
    var st = STATUS[r.status] || ['', r.status], act = [];
    if (r.status === 'ACTIVATING' || r.status === 'PENDING') act.push('<button class="a3-btn soft sm" type="button" data-a3-act="check" data-ref="' + esc(r.reference) + '" data-src="' + esc(r.source) + '">Check payment</button>');
    if (r.manual && (r.status === 'AWAITING' || r.status === 'SUBMITTED' || r.status === 'REJECTED')) act.push('<button class="a3-btn soft sm" type="button" data-a3-act="mp-open" data-ref="' + esc(r.reference) + '">Payment details</button>');
    if (r.receipt) act.push('<button class="a3-btn ghost sm" type="button" data-a3-act="receipt" data-ref="' + esc(r.reference) + '" data-src="' + esc(r.source) + '">Receipt</button>');
    if (r.canReview) act.push('<button class="a3-btn soft sm" type="button" data-a3-act="review" data-id="' + esc(r.courseId) + '" data-t="' + esc(r.title) + '">Rate course</button>');
    if (r.canRefund) act.push('<button class="a3-btn ghost sm" type="button" data-a3-act="refund" data-ref="' + esc(r.reference) + '" data-t="' + esc(r.title) + '" data-amt="' + esc(r.amountNaira) + '">Request refund</button>');
    var note = r.refund && r.refund.adminNote ? '<div class="a3-sub" style="margin-top:6px">ChangeX Arena: ' + esc(r.refund.adminNote) + '</div>' : '';
    return '<div class="a3-card"><div class="a3-row wrap"><div class="a3-grow"><b class="a3-clip" style="display:block">' + esc(r.title) + '</b>' +
      '<div class="a3-sub">' + esc([r.centre, fdate(r.paidAt || r.date), '…' + String(r.reference).slice(-6)].filter(Boolean).join(' · ')) + '</div></div>' +
      '<div style="text-align:right"><b class="a3-num">' + naira(r.amountNaira) + '</b><div style="margin-top:4px"><span class="a3-badge ' + st[0] + '">' + esc(st[1]) + '</span></div></div></div>' + note +
      (act.length ? '<div class="a3-row wrap" style="margin-top:12px">' + act.join('') + '</div>' : '') + '</div>';
  }
  function showReceipt(ref, src) {
    var path = src === 'PASS' ? '/study/pass/receipt/' + encodeURIComponent(ref) : '/arena/wallet/receipt/' + encodeURIComponent(ref);
    var s = sheet('<h3>Receipt</h3><div style="margin-top:14px">' + skel(2, 70) + '</div>', { wide: true });
    api(path).then(function (r) {
      var line = function (k, v) { return v ? '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>' : ''; };
      $('div', s.box).outerHTML = '<div class="a3-receipt"><div class="a3-sub">ChangeX Arena · Receipt ' + esc(r.receiptNo) + '</div><div class="big">' + naira(r.amountNaira) + '</div><dl>' +
        line('For', r.description) + line('Centre', r.centre) + line('Date', fdate(r.paidAt)) + line('Access until', r.accessEnds ? fdate(r.accessEnds) : '') +
        (r.promoCode ? line('Promo code', r.promoCode + ' (' + r.discountPercent + '% off)') : '') + line('Reference', r.reference) + line('Status', r.status === 'REFUNDED' ? 'Refunded' : 'Paid') + line('Issued by', r.issuedBy) +
        '</dl></div><div class="a3-row a3-noprint" style="margin-top:16px"><button class="a3-btn a3-grow" type="button" data-a3-print>Print or save as PDF</button></div>';
      $('[data-a3-print]', s.box).addEventListener('click', function () { document.body.classList.add('a3-printing'); window.print(); setTimeout(function () { document.body.classList.remove('a3-printing'); }, 500); });
    }).catch(function (e) { $('div', s.box).outerHTML = '<div class="a3-note err">' + esc(e.message) + '</div>'; });
  }
  function checkPayment(btn) {
    var ref = btn.dataset.ref, src = btn.dataset.src; btn.disabled = true; btn.textContent = 'Checking…';
    var p = src === 'PASS' ? api('/study/pass/reconcile', { method: 'POST' }) : api('/centres/pay/verify/' + encodeURIComponent(ref));
    p.then(function () { toast('Payment checked.', 'ok'); loadWallet(); }).catch(function (e) { toast(e.message, 'err'); btn.disabled = false; btn.textContent = 'Check payment'; });
  }
  function openRefund(ref, title, amt) {
    var pol = (WAL && WAL.policy) || {};
    var s = sheet('<h3>Request a refund</h3><p class="a3-sub" style="margin:4px 0 14px">' + esc(title) + ' · ' + naira(amt) + '</p>' +
      '<div class="a3-field"><label class="a3-label" for="a3-rr">Why do you want a refund?</label><textarea class="a3-input" id="a3-rr" maxlength="500" placeholder="Tell us what went wrong"></textarea></div>' +
      '<div class="a3-note" style="margin-bottom:14px">If approved, the money goes back to your original payment method through Paystack and your access to this item ends. Refunds are open for ' + esc(pol.refundWindowDays || 7) + ' days.</div>' +
      '<div class="a3-note err" id="a3-re" hidden style="margin-bottom:12px"></div>' +
      '<button class="a3-btn" style="width:100%" type="button" id="a3-rs">Send request</button>');
    $('#a3-rs', s.box).addEventListener('click', function () {
      var reason = $('#a3-rr', s.box).value.trim(), er = $('#a3-re', s.box), go = this;
      if (reason.length < 5) { er.hidden = false; er.textContent = 'Please write a few words about why.'; return; }
      go.disabled = true; go.textContent = 'Sending…';
      api('/arena/refunds', { method: 'POST', body: { reference: ref, reason: reason } })
        .then(function (r) { toast(r.message || 'Refund request sent.', 'ok'); s.close(); loadWallet(); })
        .catch(function (e) { er.hidden = false; er.textContent = e.message; go.disabled = false; go.textContent = 'Send request'; });
    });
  }

  /* ============================================================================
     REVIEWS
  ============================================================================ */
  function openReviews(courseId, title) {
    var s = sheet('<h3>' + esc(title || 'Course reviews') + '</h3><div style="margin-top:14px">' + skel(3, 60) + '</div>', { wide: true });
    var holder = s.box.lastElementChild;
    function paint(d) {
      var sum = d.summary, max = Math.max.apply(null, [1].concat(sum.distribution.map(function (x) { return x.count; })));
      var form = d.canReview
        ? '<div class="a3-sec" style="margin-top:20px"><b>' + (d.mine ? 'Update your review' : 'Rate this course') + '</b><div class="a3-starin" role="radiogroup" aria-label="Your rating" style="margin:10px 0">' +
          [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" role="radio" aria-checked="false" aria-label="' + n + ' star' + (n > 1 ? 's' : '') + '" data-star="' + n + '">★</button>'; }).join('') + '</div>' +
          '<textarea class="a3-input" id="a3-rc" maxlength="800" placeholder="What did you like? What could be better? (optional)">' + esc(d.mine ? d.mine.comment : '') + '</textarea>' +
          '<div class="a3-note err" id="a3-rve" hidden style="margin-top:10px"></div><button class="a3-btn" style="width:100%;margin-top:12px" type="button" id="a3-rvs">' + (d.mine ? 'Save changes' : 'Post review') + '</button></div>'
        : '<div class="a3-note" style="margin-top:16px">' + esc(d.reviewNote || (d.mine ? 'Thanks for rating this course.' : '')) + '</div>';
      holder.innerHTML =
        '<div class="a3-row" style="gap:20px;margin-top:6px"><div style="text-align:center"><div class="a3-h1">' + (sum.count ? sum.avg.toFixed(1) : '–') + '</div>' + stars(sum.avg, sum.count) + '</div>' +
        '<div class="a3-grow">' + sum.distribution.map(function (x) { return '<div class="a3-row" style="gap:8px;font-size:.78rem;margin:3px 0"><span style="width:14px">' + x.stars + '★</span><div class="a3-bar a3-grow"><i style="width:' + Math.round(x.count / max * 100) + '%"></i></div><span style="width:22px;text-align:right" class="a3-num">' + x.count + '</span></div>'; }).join('') + '</div></div>' +
        (d.items.length ? '<div style="margin-top:18px;display:grid;gap:14px">' + d.items.map(function (r) { return '<div><div class="a3-row"><b>' + esc(r.name) + '</b>' + stars(r.rating, 1).replace('(1)', '') + (r.verifiedPurchase ? '<span class="a3-badge ok">Verified purchase</span>' : '') + '</div>' + (r.comment ? '<p style="margin:6px 0 0;font-size:.92rem">' + esc(r.comment) + '</p>' : '') + '<div class="a3-sub">' + fdate(r.date) + '</div></div>'; }).join('') + '</div>' : '<p class="a3-sub" style="margin-top:16px">No reviews yet. Be the first once you have finished a lesson.</p>') + form;
      var chosen = d.mine ? d.mine.rating : 0;
      function mark() { $$('[data-star]', holder).forEach(function (b) { var on = +b.dataset.star <= chosen; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(+b.dataset.star === chosen)); }); }
      mark();
      $$('[data-star]', holder).forEach(function (b) { b.addEventListener('click', function () { chosen = +b.dataset.star; mark(); }); });
      var go = $('#a3-rvs', holder);
      if (go) go.addEventListener('click', function () {
        var er = $('#a3-rve', holder); if (!chosen) { er.hidden = false; er.textContent = 'Choose a star rating first.'; return; }
        go.disabled = true; go.textContent = 'Saving…';
        api('/arena/courses/' + encodeURIComponent(courseId) + '/reviews', { method: 'POST', body: { rating: chosen, comment: $('#a3-rc', holder).value.trim() } })
          .then(function (r) { toast(r.message || 'Saved', 'ok'); MK.home = null; if (WAL) loadWalletSilently(); return api('/arena/courses/' + encodeURIComponent(courseId) + '/reviews'); }).then(paint)
          .catch(function (e) { er.hidden = false; er.textContent = e.message; go.disabled = false; go.textContent = 'Post review'; });
      });
    }
    api('/arena/courses/' + encodeURIComponent(courseId) + '/reviews').then(paint).catch(function (e) { holder.innerHTML = '<div class="a3-note err">' + esc(e.message) + '</div>'; });
  }
  function loadWalletSilently() { api('/arena/wallet').then(function (d) { WAL = d; if (!screenEl('wallet').hidden) paintWallet(); }).catch(function () { }); }

  /* ============================================================================
     MARKETPLACE
  ============================================================================ */
  var MK = { home: null, q: '', exam: '', free: false, sort: 'popular', items: [], page: 1, more: false, busy: false, t: 0 };
  function openMarket() {
    var b = openScreen('market');
    if (!$('#a3-mq', b)) {
      b.innerHTML = '<div class="a3-hero"><h1 class="a3-h1" style="color:#fff">Find your next course</h1><p style="opacity:.9;margin:6px 0 16px">Courses and live lessons from verified lesson centres.</p>' +
        '<label class="a3-label sr" for="a3-mq" style="position:absolute;left:-9999px">Search courses</label><input class="a3-input" id="a3-mq" type="search" placeholder="Search subject, exam or teacher" autocomplete="off" /></div>' +
        '<div class="a3-chips" id="a3-mc" style="margin-top:14px" role="group" aria-label="Filters"></div><div id="a3-mb" style="margin-top:8px"></div>';
      $('#a3-mq', b).addEventListener('input', function () { MK.q = this.value.trim(); clearTimeout(MK.t); MK.t = setTimeout(marketGo, 320); });
    }
    if (!MK.home) loadMarketHome(); else paintMarket();
  }
  function loadMarketHome() {
    var mb = $('#a3-mb', bodyOf('market')); mb.innerHTML = skel(3, 160);
    api('/arena/market/home').then(function (d) { MK.home = d; paintMarket(); }).catch(function (e) { mb.innerHTML = errState(e, 'market'); });
  }
  function filtersActive() { return !!(MK.q || MK.exam || MK.free); }
  function paintChips() {
    var h = MK.home, c = $('#a3-mc', bodyOf('market')); if (!c) return;
    var exams = (h && h.exams) || [];
    c.innerHTML = '<button class="a3-chip' + (!MK.exam ? ' on' : '') + '" type="button" data-a3-act="exam" data-v="">All exams</button>' +
      exams.map(function (x) { return '<button class="a3-chip' + (MK.exam === x.name ? ' on' : '') + '" type="button" data-a3-act="exam" data-v="' + esc(x.name) + '">' + esc(x.name) + '</button>'; }).join('') +
      '<button class="a3-chip' + (MK.free ? ' on' : '') + '" type="button" data-a3-act="free">Free only</button>';
  }
  function courseCard(c) {
    var price = c.free ? 'Free' : naira(c.priceNaira);
    return '<article class="a3-card a3-course hover" tabindex="0" role="button" data-a3-act="course" data-id="' + esc(c.id) + '" aria-label="' + esc(c.title) + ', ' + esc(price) + '">' +
      '<div class="th" style="background:' + hue(c.title) + '">' + esc((c.subject || c.title).slice(0, 2).toUpperCase()) + '<span class="pr">' + esc(price) + '</span></div>' +
      '<div class="bd"><h3>' + esc(c.title) + '</h3><div class="mt a3-clip">' + esc([c.instructor, c.centre.name].filter(Boolean).join(' · ')) + '</div>' +
      '<div class="a3-row"><button type="button" class="a3-stars" data-a3-act="reviews" data-id="' + esc(c.id) + '" data-t="' + esc(c.title) + '" aria-label="See reviews" style="background:none;padding:0">' + stars(c.rating.avg, c.rating.count).replace(/^<span class="a3-stars">|<\/span>$/g, '') + '</button><span class="mt" style="margin-left:auto">' + c.lessons + ' lesson' + (c.lessons === 1 ? '' : 's') + '</span></div></div></article>';
  }
  function centreCard(c) {
    return '<button class="a3-card a3-centre hover" type="button" data-a3-act="centre" data-id="' + esc(c.id) + '"><div class="a3-av">' + (c.logo ? '<img src="' + esc(logoUrl(c.logo)) + '" alt="" loading="lazy" onerror="this.remove()">' : esc(c.name.slice(0, 1).toUpperCase())) + '</div><div class="a3-grow"><b class="a3-clip" style="display:block">' + esc(c.name) + '</b><div class="a3-sub a3-clip">' + esc([c.city, c.students + ' learners', c.courses + ' courses'].filter(Boolean).join(' · ')) + '</div></div></button>';
  }
  function row(title, list, empty) { return list && list.length ? '<section class="a3-sec"><div class="a3-sec-h"><h2 class="a3-h2">' + esc(title) + '</h2></div><div class="a3-scroller">' + list.map(courseCard).join('') + '</div></section>' : (empty || ''); }
  function paintMarket() {
    var h = MK.home, mb = $('#a3-mb', bodyOf('market')); if (!mb) return; paintChips();
    if (filtersActive()) return marketSearch(true);
    if (!h.featured.length && !h.new.length && !h.centres.length) { mb.innerHTML = emptyState('📚', 'No courses published yet', 'Verified lesson centres will list their courses here.'); return; }
    mb.innerHTML = '<div class="a3-in-anim">' + row('Popular right now', h.featured) + row('Top rated', h.topRated) + row('New courses', h.new) + row('Free to start', h.free) +
      (h.subjects.length ? '<section class="a3-sec"><h2 class="a3-h2">Browse by subject</h2><div class="a3-chips" style="flex-wrap:wrap">' + h.subjects.map(function (s) { return '<button class="a3-chip" type="button" data-a3-act="subject" data-v="' + esc(s.name) + '">' + esc(s.name) + ' · ' + s.courses + '</button>'; }).join('') + '</div></section>' : '') +
      (h.centres.length ? '<section class="a3-sec"><h2 class="a3-h2">Lesson centres</h2><div class="a3-grid c2">' + h.centres.map(centreCard).join('') + '</div></section>' : '') + '</div>';
  }
  function marketGo() { paintChips(); if (!filtersActive()) { paintMarket(); return; } marketSearch(true); }
  function marketSearch(reset) {
    var mb = $('#a3-mb', bodyOf('market')); if (!mb || MK.busy) return;
    if (reset) { MK.page = 1; MK.items = []; mb.innerHTML = skel(3, 150); }
    MK.busy = true;
    var qs = 'q=' + encodeURIComponent(MK.q) + (MK.exam ? '&exam=' + encodeURIComponent(MK.exam) : '') + (MK.subject ? '&subject=' + encodeURIComponent(MK.subject) : '') + (MK.free ? '&free=1' : '') + '&sort=' + MK.sort + '&page=' + MK.page;
    api('/arena/market/search?' + qs).then(function (d) {
      MK.busy = false; MK.items = MK.items.concat(d.items); MK.more = d.hasMore;
      mb.innerHTML = '<div class="a3-row wrap" style="margin-bottom:12px"><b>' + MK.items.length + (MK.more ? '+' : '') + ' result' + (MK.items.length === 1 ? '' : 's') + '</b>' +
        (MK.subject ? '<button class="a3-chip on" type="button" data-a3-act="subject" data-v="">' + esc(MK.subject) + ' ✕</button>' : '') +
        '<select class="a3-input" style="width:auto;min-height:40px;margin-left:auto" aria-label="Sort" data-a3-sort>' + [['popular', 'Most popular'], ['new', 'Newest'], ['cheap', 'Price: low to high'], ['price', 'Price: high to low']].map(function (o) { return '<option value="' + o[0] + '"' + (MK.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' +
        (MK.items.length ? '<div class="a3-grid c3">' + MK.items.map(courseCard).join('') + '</div>' + (MK.more ? '<div style="text-align:center;margin-top:18px"><button class="a3-btn soft" type="button" data-a3-act="more-results">Show more</button></div>' : '') : emptyState('🔎', 'Nothing matches', 'Try a different word or clear the filters.', '<button class="a3-btn soft" type="button" data-a3-act="clear">Clear filters</button>'));
      var sel = $('[data-a3-sort]', mb); if (sel) sel.addEventListener('change', function () { MK.sort = this.value; marketSearch(true); });
    }).catch(function (e) { MK.busy = false; mb.innerHTML = errState(e, 'market-search'); });
  }

  /* ============================================================================
     CENTRE LEDGER (owners)
  ============================================================================ */
  var LG = { centres: null, id: null, data: null };
  function openLedger() {
    var b = openScreen('ledger'); b.innerHTML = skel(3, 100);
    api('/centres/mine').then(function (d) {
      LG.centres = d.owned || [];
      if (!LG.centres.length) { b.innerHTML = emptyState('🏫', 'You do not own a centre yet', 'Register a lesson centre to sell courses and see your earnings here.', '<button class="a3-btn" type="button" data-a3-act="to-centres">Open Centres</button>'); return; }
      LG.id = LG.id && LG.centres.some(function (c) { return c.id === LG.id; }) ? LG.id : LG.centres[0].id; loadLedger();
    }).catch(function (e) { b.innerHTML = errState(e, 'ledger'); });
  }
  function loadLedger() {
    var b = bodyOf('ledger'); b.innerHTML = skel(3, 100);
    api('/arena/centres/' + encodeURIComponent(LG.id) + '/ledger').then(function (d) { LG.data = d; paintLedger(); }).catch(function (e) { b.innerHTML = errState(e, 'ledger'); });
  }
  function chart(series, keys) {
    if (!series.length) return '<div class="a3-sub" style="padding:24px 0;text-align:center">No sales in this period.</div>';
    var W = 600, H = 170, pl = 8, pb = 22, n = series.length, bw = Math.max(3, Math.min(34, (W - pl * 2) / n - 4)), step = (W - pl * 2) / n;
    var max = Math.max.apply(null, series.map(function (s) { return keys.reduce(function (a, k) { return a + (s[k.k] || 0); }, 0); }).concat([1]));
    var out = '<svg class="a3-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Daily revenue chart" preserveAspectRatio="none"><line class="ax" x1="0" x2="' + W + '" y1="' + (H - pb) + '" y2="' + (H - pb) + '"/>';
    series.forEach(function (s, i) {
      var x = pl + i * step + (step - bw) / 2, y = H - pb, tip = (s.day || s.month || '') + '';
      keys.forEach(function (k) { var v = s[k.k] || 0; if (!v) return; var h = Math.max(2, (v / max) * (H - pb - 8)); y -= h; out += '<rect class="' + k.c + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="2"><title>' + esc(tip + ' · ' + k.l + ' ' + naira(v)) + '</title></rect>'; });
      if (n <= 12 || i % Math.ceil(n / 8) === 0) out += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(String(tip).slice(n > 12 ? 5 : 2)) + '</text>';
    });
    return out + '</svg>';
  }
  function paintLedger() {
    var d = LG.data, bl = d.balances, b = bodyOf('ledger');
    var st = function (label, key, sub) { return '<div class="a3-card a3-stat"><span>' + label + '</span><b data-cu="' + bl[key] + '">' + naira(0) + '</b><small>' + sub + '</small></div>'; };
    var sel = LG.centres.length > 1 ? '<select class="a3-input" style="max-width:320px;margin-bottom:14px" aria-label="Centre" data-a3-centre>' + LG.centres.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === LG.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select>' : '';
    b.innerHTML = '<div class="a3-in-anim">' + sel +
      '<div class="a3-row wrap"><div class="a3-grow"><h1 class="a3-h1">' + esc(d.centre.name) + '</h1><div class="a3-sub">ChangeX Arena keeps ' + esc(d.centre.commissionPercent) + '% of each sale. You keep the rest.</div></div>' +
      '<button class="a3-btn soft" type="button" data-a3-act="ledger-csv">Download CSV</button><button class="a3-btn ghost" type="button" data-a3-act="open-centre" data-id="' + esc(d.centre.id) + '">Request payout</button></div>' +
      '<div class="a3-grid c4" style="margin-top:16px">' + st('Withdrawable', 'withdrawableNaira', 'Available minus holds') + st('Available', 'availableNaira', 'Not yet requested') + st('Held back', 'heldNaira', 'Refunds on paid-out sales') + st('Payout requested', 'requestedNaira', 'Waiting for ChangeX Arena') + st('Paid out', 'paidNaira', 'Sent to your bank') + st('Gross sales', 'grossNaira', 'Before fees') + st('ChangeX Arena fee', 'platformFeeNaira', 'Commission') + st('Refunded', 'refundedNaira', 'Returned to learners') + '</div>' +
      (bl.commissionDueNaira > 0 ? '<div class="a3-note warn" style="margin-top:14px">You owe ChangeX Arena ' + naira(bl.commissionDueNaira) + ' commission on bank transfers you received directly. It is taken from your next payout, or pay it from your centre Earnings tab.</div>' : '') +
      (bl.heldNaira > 0 ? '<div class="a3-note warn" style="margin-top:14px">' + naira(bl.heldNaira) + ' is held back from your next payout because learners were refunded for sales that were already paid to you.</div>' : '') +
      '<div class="a3-card" style="margin-top:16px"><h3 class="a3-h2">Your earnings by month</h3>' + chart(d.months.map(function (m) { return { month: m.month, v: m.naira }; }), [{ k: 'v', c: 'bar', l: 'Your share' }]) + '</div>' +
      '<div class="a3-card" style="margin-top:16px"><h3 class="a3-h2">Transactions</h3>' + (d.rows.length ? '<div class="a3-tablewrap"><table class="a3-table"><thead><tr><th>Date</th><th>Item</th><th>Learner</th><th class="r">Gross</th><th class="r">Fee</th><th class="r">Your share</th><th>Status</th></tr></thead><tbody>' +
        d.rows.map(function (r) { var s = STATUS[r.status] || { 0: r.status === 'OWED' ? 'info' : r.status === 'PAID' ? 'ok' : r.status === 'REQUESTED' ? 'warn' : '', 1: r.status === 'OWED' ? 'Available' : r.status === 'PAID' ? 'Paid out' : r.status === 'REQUESTED' ? 'Requested' : r.status === 'DIRECT' ? 'Bank transfer' : r.status }; return '<tr><td>' + fdate(r.date) + '</td><td>' + esc(r.title) + '</td><td>' + esc(r.learner) + '</td><td class="r a3-num">' + naira(r.grossNaira) + '</td><td class="r a3-num">' + naira(r.feeNaira) + '</td><td class="r a3-num"><b>' + naira(r.shareNaira) + '</b></td><td><span class="a3-badge ' + s[0] + '">' + esc(s[1]) + '</span></td></tr>'; }).join('') + '</tbody></table></div>' : emptyState('🧾', 'No sales yet', 'When learners buy your courses or lessons, every sale is listed here.')) + '</div>' +
      (d.refunds.length ? '<div class="a3-card" style="margin-top:16px"><h3 class="a3-h2">Refunds</h3>' + d.refunds.map(function (r) { return '<div class="a3-row" style="padding:8px 0;border-top:1px solid var(--a3-border)"><div class="a3-grow">' + esc(r.title) + '<div class="a3-sub">' + fdate(r.date) + (r.earningState === 'CLAWBACK' ? ' · held from next payout' : r.earningState === 'VOIDED' ? ' · reversed before payout' : '') + '</div></div><b class="a3-num">' + naira(r.amountNaira) + '</b><span class="a3-badge ' + (r.status === 'APPROVED' ? '' : r.status === 'REJECTED' ? 'err' : 'warn') + '">' + esc(r.status[0] + r.status.slice(1).toLowerCase()) + '</span></div>'; }).join('') + '</div>' : '') + '</div>';
    $$('[data-cu]', b).forEach(function (el) { countUp(el, el.dataset.cu); });
    var cs = $('[data-a3-centre]', b); if (cs) cs.addEventListener('change', function () { LG.id = this.value; loadLedger(); });
  }
  function downloadCsv(path, name) {
    function go(retry) {
      return fetch(apiBase() + path, { headers: { Authorization: 'Bearer ' + (SAC().token ? SAC().token() : '') } }).then(function (r) {
        if (r.status === 401 && retry) return api('/arena/wallet').catch(function () { }).then(function () { return go(false); });
        if (!r.ok) throw new Error('Could not download the file. Try again.');
        return r.blob();
      });
    }
    return go(true).then(function (blob) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); });
  }

  /* ============================================================================
     PLATFORM REVENUE (SUPER_ADMIN)
  ============================================================================ */
  var RV = { tab: 'overview', days: 30, data: null, rf: 'REQUESTED' };
  function openRevenue() { if (!isAdmin()) { toast('Only the ChangeX Arena admin can open this.', 'err'); return; } openScreen('revenue'); paintRevenueShell(); }
  function paintRevenueShell() {
    var b = bodyOf('revenue');
    b.innerHTML = '<div class="a3-tabs" role="tablist" style="margin-bottom:16px">' + [['overview', 'Overview'], ['refunds', 'Refunds'], ['reviews', 'Reviews'], ['health', 'Payment health']].map(function (t) { return '<button type="button" role="tab" aria-selected="' + (RV.tab === t[0]) + '" class="' + (RV.tab === t[0] ? 'on' : '') + '" data-a3-act="rvtab" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div><div id="a3-rvb"></div>';
    loadRevTab();
  }
  function loadRevTab() {
    var el = $('#a3-rvb', bodyOf('revenue')); el.innerHTML = skel(3, 100);
    var fail = function (e) { el.innerHTML = errState(e, 'revenue'); };
    if (RV.tab === 'overview') api('/arena-admin/revenue?days=' + RV.days).then(function (d) { RV.data = d; paintOverview(el); }).catch(fail);
    else if (RV.tab === 'refunds') api('/arena-admin/refunds?status=' + RV.rf).then(function (d) { paintRefunds(el, d); }).catch(fail);
    else if (RV.tab === 'reviews') api('/arena-admin/reviews?status=VISIBLE&maxRating=3').then(function (d) { paintReviews(el, d); }).catch(fail);
    else api('/arena-admin/health').then(function (d) { paintHealth(el, d); }).catch(fail);
  }
  function paintOverview(el) {
    var d = RV.data, s = d.sources, m = d.marketplace, r = d.runRate, C = 2 * Math.PI * 54, p = Math.min(100, r.progressPercent);
    var card = function (l, v, sub) { return '<div class="a3-card a3-stat"><span>' + l + '</span><b data-cu="' + v + '">' + naira(0) + '</b><small>' + sub + '</small></div>'; };
    el.innerHTML = '<div class="a3-in-anim"><div class="a3-row wrap" style="margin-bottom:14px"><div class="a3-tabs">' + [7, 30, 90].map(function (n) { return '<button type="button" class="' + (RV.days === n ? 'on' : '') + '" data-a3-act="rvdays" data-v="' + n + '">' + n + ' days</button>'; }).join('') + '</div><button class="a3-btn soft sm" style="margin-left:auto" type="button" data-a3-act="rv-csv">Download CSV</button></div>' +
      '<div class="a3-card"><div class="a3-row wrap" style="gap:24px"><div class="a3-ring" role="img" aria-label="' + p + ' percent of the monthly target"><svg viewBox="0 0 132 132"><circle class="bg" cx="66" cy="66" r="54"/><circle class="fg" cx="66" cy="66" r="54" stroke-dasharray="' + C.toFixed(2) + '" stroke-dashoffset="' + C.toFixed(2) + '" data-ring="' + (C * (1 - p / 100)).toFixed(2) + '"/></svg><div class="tx">' + r.progressPercent + '%</div></div>' +
      '<div class="a3-grow"><div class="a3-sub">Monthly run-rate</div><div class="a3-h1 a3-num">' + naira(r.monthlyNaira) + '</div><div class="a3-sub">Target ' + naira(r.targetNaira) + ' a month</div><div class="a3-sub" style="margin-top:6px">' + esc(r.note) + '</div></div></div></div>' +
      '<div class="a3-grid c4" style="margin-top:14px">' + card('Platform revenue', d.platformRevenueNaira, 'Last ' + d.windowDays + ' days') + card('Passes', s.passesNaira, s.passCount + ' sold') + card('Marketplace commission', s.commissionNaira, naira(m.salesGrossNaira) + ' in sales') + card('Centre plans', s.centrePlansNaira, 'Subscriptions') +
      card('Owed to centres', d.liabilities.owedToCentresNaira, 'Not yet requested') + card('Payouts requested', d.liabilities.payoutRequestedNaira, d.liabilities.payoutsWaiting + ' waiting') + card('Refunded', d.refunds.approvedNaira, d.refunds.approvedCount + ' approved · ' + d.refunds.waiting + ' waiting') + card('Centre share', m.centreShareNaira, 'Paid to centres') + '</div>' +
      '<div class="a3-card" style="margin-top:14px"><h3 class="a3-h2">Daily money in</h3>' + chart(d.series, [{ k: 'passesNaira', c: 'bar', l: 'Passes' }, { k: 'marketplaceNaira', c: 'bar2', l: 'Marketplace' }, { k: 'centrePlansNaira', c: 'bar3', l: 'Centre plans' }]) +
      '<div class="a3-legend"><span><i style="background:var(--a3-primary)"></i>Passes</span><span><i style="background:var(--a3-accent)"></i>Marketplace sales (gross)</span><span><i style="background:var(--a3-success)"></i>Centre plans</span></div></div>' +
      (s.passesByPlan.length ? '<div class="a3-card" style="margin-top:14px"><h3 class="a3-h2">Passes by plan</h3>' + s.passesByPlan.map(function (x) { return '<div class="a3-row" style="padding:8px 0;border-top:1px solid var(--a3-border)"><span class="a3-grow" style="text-transform:capitalize">' + esc(x.plan) + '</span><span class="a3-sub">' + x.count + ' sold</span><b class="a3-num">' + naira(x.naira) + '</b></div>'; }).join('') + '</div>' : '') + '</div>';
    $$('[data-cu]', el).forEach(function (n) { countUp(n, n.dataset.cu); });
    requestAnimationFrame(function () { requestAnimationFrame(function () { $$('[data-ring]', el).forEach(function (c) { c.style.strokeDashoffset = c.dataset.ring; }); }); });
  }
  function paintRefunds(el, list) {
    el.innerHTML = '<div class="a3-tabs" style="margin-bottom:14px">' + ['REQUESTED', 'APPROVED', 'REJECTED'].map(function (s) { return '<button type="button" class="' + (RV.rf === s ? 'on' : '') + '" data-a3-act="rvrf" data-v="' + s + '">' + s[0] + s.slice(1).toLowerCase() + '</button>'; }).join('') + '</div>' +
      (list.length ? '<div class="a3-grid">' + list.map(function (r) {
        return '<div class="a3-card"><div class="a3-row wrap"><div class="a3-grow"><b>' + esc(r.title) + '</b><div class="a3-sub">' + esc(r.learner) + ' · ' + esc(r.centre) + ' · ' + fdate(r.date) + '</div></div><b class="a3-num">' + naira(r.amountNaira) + '</b></div>' +
          '<p style="margin:10px 0 6px;font-size:.92rem">“' + esc(r.reason) + '”</p>' +
          '<div class="a3-row wrap">' + (r.needsClawback ? '<span class="a3-badge warn">Centre already paid: clawback needed</span>' : r.centreShareStatus === 'OWED' ? '<span class="a3-badge ok">Centre share can be reversed</span>' : '') + r.riskFlags.map(function (f) { return '<span class="a3-badge err">' + esc(f) + '</span>'; }).join('') + (r.adminNote ? '<span class="a3-sub">Note: ' + esc(r.adminNote) + '</span>' : '') + '</div>' +
          (r.status === 'REQUESTED' ? '<div class="a3-row" style="margin-top:12px"><button class="a3-btn ok sm" type="button" data-a3-act="rf-approve" data-id="' + esc(r.id) + '" data-claw="' + (r.needsClawback ? 1 : 0) + '" data-amt="' + r.amountNaira + '">Approve and refund</button><button class="a3-btn danger sm" type="button" data-a3-act="rf-reject" data-id="' + esc(r.id) + '">Reject</button></div>' : '') + '</div>';
      }).join('') + '</div>' : emptyState('✅', 'Nothing here', RV.rf === 'REQUESTED' ? 'No refund requests are waiting.' : 'No refunds with this status.'));
  }
  function paintReviews(el, list) {
    el.innerHTML = '<div class="a3-note" style="margin-bottom:14px">Showing visible reviews of 3 stars or lower, newest first.</div>' + (list.length ? '<div class="a3-grid">' + list.map(function (r) { return '<div class="a3-card"><div class="a3-row wrap"><div class="a3-grow"><b>' + esc(r.course) + '</b><div class="a3-sub">' + esc(r.name) + ' · ' + fdate(r.date) + '</div></div>' + stars(r.rating, 1).replace('(1)', '') + '</div>' + (r.comment ? '<p style="margin:8px 0 0;font-size:.92rem">' + esc(r.comment) + '</p>' : '') + '<div style="margin-top:10px"><button class="a3-btn danger sm" type="button" data-a3-act="rv-hide" data-id="' + esc(r.id) + '">Hide review</button></div></div>'; }).join('') + '</div>' : emptyState('⭐', 'No low ratings to review', 'Reviews of 3 stars or lower appear here.'));
  }
  function paintHealth(el, d) {
    var bad = d.paidButNotApplied.centreOrders + d.paidButNotApplied.passes, wait = d.pendingTooLong.centreOrders + d.pendingTooLong.passes;
    el.innerHTML = '<div class="a3-grid c4"><div class="a3-card a3-stat"><span>Paid, not applied</span><b>' + bad + '</b><small>Learner paid, access missing</small></div><div class="a3-card a3-stat"><span>Pending too long</span><b>' + wait + '</b><small>Over 10 minutes old</small></div><div class="a3-card a3-stat"><span>Open clawbacks</span><b>' + d.openClawbacks + '</b><small>Held from centre payouts</small></div><div class="a3-card a3-stat"><span>Paystack key</span><b>' + (d.paystackKey ? 'Set' : 'Missing') + '</b><small>Server setting</small></div></div>' +
      '<div class="a3-note ' + (bad ? 'warn' : '') + '" style="margin-top:14px">' + esc(d.advice) + '</div><div style="margin-top:14px"><button class="a3-btn" type="button" data-a3-act="reconcile">Check stuck payments with Paystack</button></div><div id="a3-rcres" style="margin-top:14px"></div>';
  }

  /* ============================================================================
     SHELL: sidebar, top bar, More drawer
  ============================================================================ */
  var navPref = function () { return ls.get('sa_a3_nav', null); };
  function applyRail() {
    var w = innerWidth, pref = navPref(), rail = pref === 'rail' ? true : pref === 'full' ? false : w < 1024;
    document.body.classList.toggle('a3-rail', w >= 768 && rail);
    $$('.a3-brand svg').forEach(function (s) { s.style.cursor = 'pointer'; });
  }
  function toggleNav() { var rail = document.body.classList.contains('a3-rail'); ls.set('sa_a3_nav', rail ? 'full' : 'rail'); applyRail(); }
  function desk(btn) { btn.classList.add('a3-desk'); return btn; }
  function mkTab(act, icon, label, extraCls) { var b = document.createElement('button'); b.type = 'button'; b.className = 'tab ' + (extraCls || ''); b.dataset.a3Act = act; b.title = label; b.setAttribute('aria-label', label); b.innerHTML = icon + label; return b; }

  function mountShell() {
    var nav = $('.tabbar'); if (!nav || nav.dataset.a3) return; nav.dataset.a3 = '1';
    $$('.tab', nav).forEach(function (b) { var t = b.textContent.trim(); b.title = t; b.setAttribute('aria-label', t); });
    // brand + collapse
    var brand = document.createElement('div'); brand.className = 'a3-brand';
    brand.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true" data-a3-act="nav"><defs><linearGradient id="a3g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5149F6"/><stop offset="1" stop-color="#916BFF"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#a3g)"/><path d="M21.5 11.2c-1-1.3-2.7-2-4.6-2-2.6 0-4.4 1.3-4.4 3.3 0 4.6 8.1 2.4 8.1 7 0 2.2-2 3.5-4.7 3.5-2 0-3.8-.8-4.9-2.2" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg><b>ChangeX Arena</b><button class="a3-collapse" type="button" data-a3-act="nav" aria-label="Collapse sidebar">' + I.collapse + '</button>';
    nav.insertBefore(brand, nav.firstChild);
    // Rankings tab exists in the app but not in the bar
    if (!$('.tab[data-tab="board"]', nav)) { var rk = document.createElement('button'); rk.type = 'button'; rk.className = 'tab'; rk.dataset.tab = 'board'; rk.title = 'Rankings'; rk.setAttribute('aria-label', 'Rankings'); rk.innerHTML = I.rank + 'Rankings'; nav.appendChild(rk); }
    var sep = document.createElement('div'); sep.className = 'a3-sep a3-desk'; sep.textContent = 'Marketplace and money'; nav.appendChild(sep);
    nav.appendChild(desk(mkTab('market', I.market, 'Marketplace')));
    nav.appendChild(desk(mkTab('wallet', I.wallet, 'Wallet')));
    nav.appendChild(desk(mkTab('ledger', I.ledger, 'Centre ledger')));
    if (isAdmin()) nav.appendChild(desk(mkTab('revenue', I.revenue, 'Revenue')));
    var foot = document.createElement('div'); foot.className = 'a3-side-foot a3-desk';
    var tb = mkTab('theme', I.system, 'Theme'); foot.appendChild(tb); nav.appendChild(foot);
    // phone: More
    if (CFG.mobileMore) {
      document.body.classList.add('a3-more');
      nav.appendChild(mkTab('more', I.more, 'More', 'a3-moretab'));
      new MutationObserver(syncMore).observe(nav, { subtree: true, attributes: true, attributeFilter: ['class'] });
    }
    // top bar
    var bar = $('.appbar .wrap');
    if (bar && !$('.a3-searchbtn', bar)) {
      var sb = document.createElement('button'); sb.type = 'button'; sb.className = 'a3-searchbtn'; sb.dataset.h = 'search'; sb.setAttribute('aria-label', 'Search');
      sb.innerHTML = I.search + '<span>Search subjects, exams, centres</span><kbd>/</kbd>';
      var who = $('.who', bar); (who && who.nextSibling) ? bar.insertBefore(sb, who.nextSibling) : bar.appendChild(sb);
      var pill = document.createElement('button'); pill.type = 'button'; pill.className = 'a3-pill'; pill.id = 'a3-pill'; pill.dataset.a3Act = 'wallet'; pill.setAttribute('aria-label', 'Open wallet');
      var th = document.createElement('button'); th.type = 'button'; th.className = 'a3-themebtn'; th.dataset.a3Act = 'theme';
      var streak = $('.streak', bar); streak ? (bar.insertBefore(pill, streak), bar.insertBefore(th, streak)) : (bar.appendChild(pill), bar.appendChild(th));
    }
    paintThemeUi(); applyRail(); syncMore(); paintPill();
  }
  function syncMore() {
    var m = $('.a3-moretab'); if (!m) return;
    var hid = ['learn', 'progress', 'me', 'board'].some(function (t) { var b = $('.tabbar .tab[data-tab="' + t + '"]'); return b && b.classList.contains('on'); });
    if (m.classList.contains('on') !== hid) m.classList.toggle('on', hid);
  }
  function openMore() {
    var ov = document.createElement('div'); ov.className = 'a3-drawer-ov';
    var items = [['learn', I.learn, 'Learn', 'tab'], ['progress', I.progress, 'Progress', 'tab'], ['board', I.rank, 'Rankings', 'tab'], ['me', I.user, 'Me', 'tab'], ['market', I.market, 'Marketplace'], ['wallet', I.wallet, 'Wallet'], ['ledger', I.ledger, 'Centre ledger']];
    if (isAdmin()) items.push(['revenue', I.revenue, 'Revenue']);
    items.push(['theme', I.system, 'Theme']);
    ov.innerHTML = '<div class="a3-drawer" role="dialog" aria-modal="true" aria-label="More"><div class="a3-drawer-grid">' + items.map(function (i) { return '<button type="button" ' + (i[3] ? 'data-tab="' + i[0] + '"' : 'data-a3-act="' + i[0] + '"') + '>' + i[1] + i[2] + '</button>'; }).join('') + '</div></div>';
    ov.addEventListener('click', function (e) { if (e.target === ov || (e.target.closest('button') && !e.target.closest('[data-a3-act="theme"]'))) ov.remove(); });
    document.body.appendChild(ov); var f = $('button', ov); f && f.focus();
    paintThemeUi();
  }
  var pillAt = 0;
  function paintPill() {
    var p = $('#a3-pill'); if (!p || !me()) return;
    var set = function (d) { var s = d.subscription || {}; p.classList.add('show'); p.textContent = s.active ? 'Pass · ' + s.daysLeft + 'd left' : 'Free plan'; };
    if (WAL && Date.now() - pillAt < 300000) return set(WAL);
    pillAt = Date.now();
    api('/arena/wallet').then(function (d) { WAL = d; set(d); }).catch(function () { });
  }

  /* ---------- one click handler for everything this layer does ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-a3-act]'); if (!a) return;
    var k = a.dataset.a3Act, d = a.dataset;
    switch (k) {
      case 'nav': toggleNav(); break;
      case 'theme': cycleTheme(); break;
      case 'more': openMore(); break;
      case 'close': { var sc = a.closest('.a3-screen'); if (sc) closeScreen(sc.id); break; }
      case 'wallet': $$('.a3-drawer-ov').forEach(function (x) { x.remove(); }); openWallet(); break;
      case 'market': openMarket(); break;
      case 'ledger': openLedger(); break;
      case 'revenue': openRevenue(); break;
      case 'pass': fire({ act: 'pass' }); break;
      case 'check': checkPayment(a); break;
      case 'mp-open': fire({ cx: 'mp-open', ref: a.dataset.ref }); break;
      case 'receipt': showReceipt(d.ref, d.src); break;
      case 'review': case 'reviews': e.stopPropagation(); openReviews(d.id, d.t); break;
      case 'refund': openRefund(d.ref, d.t, d.amt); break;
      case 'course': if (e.target.closest('[data-a3-act="reviews"]')) break; fire({ cx: 'course', id: d.id }); break;
      case 'centre': fire({ cx: 'open', id: d.id }); break;
      case 'open-centre': fire({ cx: 'open', id: d.id }); break;
      case 'to-centres': closeScreen('a3-ledger'); fire({ tab: 'centres' }); break;
      case 'exam': MK.exam = d.v; MK.subject = ''; marketGo(); break;
      case 'free': MK.free = !MK.free; marketGo(); break;
      case 'subject': MK.subject = d.v; paintChips(); marketSearch(true); break;
      case 'clear': MK.q = ''; MK.exam = ''; MK.subject = ''; MK.free = false; var q = $('#a3-mq'); if (q) q.value = ''; marketGo(); break;
      case 'more-results': MK.page += 1; marketSearch(false); break;
      case 'ledger-csv': downloadCsv('/arena/centres/' + encodeURIComponent(LG.id) + '/ledger?format=csv', 'ledger.csv').catch(function (er) { toast(er.message, 'err'); }); break;
      case 'rvtab': RV.tab = d.v; paintRevenueShell(); break;
      case 'rvdays': RV.days = +d.v; loadRevTab(); break;
      case 'rvrf': RV.rf = d.v; loadRevTab(); break;
      case 'rv-csv': downloadCsv('/arena-admin/revenue?days=' + RV.days + '&format=csv', 'arena-revenue.csv').catch(function (er) { toast(er.message, 'err'); }); break;
      case 'rf-approve': {
        var claw = d.claw === '1';
        confirmSheet('Refund ' + naira(d.amt) + '?', 'This sends the money back to the learner through Paystack and removes their access.' + (claw ? ' The centre was already paid, so its share will be held back from its next payout.' : ''), 'Approve and refund').then(function (ok) {
          if (!ok) return; a.disabled = true;
          api('/arena-admin/refunds/' + d.id, { method: 'POST', body: { action: 'approve', acceptClawback: claw } }).then(function (r) { toast('Refund sent (' + (r.gatewayStatus || 'accepted') + ').', 'ok'); loadRevTab(); }).catch(function (er) { toast(er.message, 'err'); a.disabled = false; });
        }); break;
      }
      case 'rf-reject': {
        var s = sheet('<h3>Reject this refund</h3><div class="a3-field" style="margin-top:12px"><label class="a3-label" for="a3-rn">Message to the learner</label><textarea class="a3-input" id="a3-rn" maxlength="300" placeholder="Why it was not approved"></textarea></div><button class="a3-btn danger" style="width:100%" type="button" id="a3-rj">Reject</button>');
        $('#a3-rj', s.box).addEventListener('click', function () { this.disabled = true; api('/arena-admin/refunds/' + d.id, { method: 'POST', body: { action: 'reject', note: $('#a3-rn', s.box).value } }).then(function () { toast('Rejected.', 'ok'); s.close(); loadRevTab(); }).catch(function (er) { toast(er.message, 'err'); s.close(); }); });
        break;
      }
      case 'rv-hide': api('/arena-admin/reviews/' + d.id, { method: 'POST', body: { action: 'hide' } }).then(function () { toast('Review hidden.', 'ok'); loadRevTab(); }).catch(function (er) { toast(er.message, 'err'); }); break;
      case 'reconcile': {
        a.disabled = true; a.textContent = 'Checking with Paystack…';
        api('/arena-admin/reconcile', { method: 'POST' }).then(function (r) { $('#a3-rcres', bodyOf('revenue')).innerHTML = '<div class="a3-note ok">Checked ' + r.checked + ' payment' + (r.checked === 1 ? '' : 's') + ': ' + r.applied + ' applied, ' + r.failed + ' marked failed, ' + r.errors + ' could not be checked.</div>'; a.disabled = false; a.textContent = 'Check stuck payments with Paystack'; }).catch(function (er) { toast(er.message, 'err'); a.disabled = false; a.textContent = 'Check stuck payments with Paystack'; });
        break;
      }
      default: // retry buttons from error states
        if (k === 'market-search') marketSearch(true); else if (k === 'market') loadMarketHome(); else if (k === 'ledger') openLedger(); else if (k === 'revenue') loadRevTab();
    }
  });
  document.addEventListener('keydown', function (e) { // course cards behave like buttons for keyboard users
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.a3-course[data-a3-act="course"]')) { e.preventDefault(); e.target.click(); }
  });

  /* "Wallet" shortcut card inside the Me tab, so phones without the sidebar find it */
  function injectMeCard() {
    var me2 = $('#tab-me'); if (!me2 || $('.a3-mecard', me2) || !me2.children.length || !me()) return;
    var c = document.createElement('div'); c.className = 'panel a3-mecard';
    c.innerHTML = '<div class="a3-row"><div class="a3-grow"><b>Wallet and marketplace</b><div class="a3-sub">Payments, receipts, refunds and courses from verified centres.</div></div><button class="a3-btn soft sm" type="button" data-a3-act="wallet">Wallet</button><button class="a3-btn soft sm" type="button" data-a3-act="market">Market</button></div>';
    me2.insertBefore(c, me2.children[1] || null);
  }

  /* ---------- boot ---------- */
  function boot() {
    var app = $('#app'); if (!app) return;
    var sync = function () {
      var visible = !app.hidden;
      if (visible && CFG.shell) { document.body.classList.add('a3-shell'); mountShell(); paintPill(); if (isAdmin() && !$('.tabbar [data-a3-act="revenue"]')) { var nav = $('.tabbar'), foot = $('.a3-side-foot', nav); var r = desk(mkTab('revenue', I.revenue, 'Revenue')); nav.insertBefore(r, foot); } }
      else document.body.classList.remove('a3-shell');
    };
    new MutationObserver(sync).observe(app, { attributes: true, attributeFilter: ['hidden'] });
    var meTab = $('#tab-me'); if (meTab) new MutationObserver(injectMeCard).observe(meTab, { childList: true });
    addEventListener('resize', applyRail);
    try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { if (themeMode() === 'system') setTheme('system'); }); } catch (_) { }
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.StudyArena3 = { openWallet: openWallet, openMarket: openMarket, openLedger: openLedger, openRevenue: openRevenue, setTheme: setTheme };
})();
