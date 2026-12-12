/* ==========================================================================================================
   SchoolFlow Live Classes room (sf-live.js)
   ChangeX Arena's own classroom, used by SchoolFlow. One teacher, hundreds of learners (up to 500 per room, tested
   with 380). The teacher sends one stream to the server and the server copies it to everyone, so nothing needs open
   UDP ports or a TURN server. Learners are muted until the teacher gives them the stage. Audio-only mode uses about
   11 MB an hour. A shared whiteboard sends tiny stroke messages instead of video.
   Needs the bridge window.SFL = { api, toast, base, parseError } that index.html provides.
========================================================================================================== */
(function () {
'use strict';
if (window.SFLive) return;

/* ---------- bridge to SchoolFlow ---------- */
const SFL = () => window.SFL || {};
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = (m, k) => { try { SFL().toast(m, k === 'err' ? 'error' : k === 'ok' ? 'success' : 'info'); } catch (_) {} };
const curBase = () => (SFL().base ? SFL().base() : '') || location.origin;
const CX = {};
async function cxApi(path, o) {
  const r = await SFL().api.post(path, (o && o.body) || {});
  if (!r.ok) throw new Error(SFL().parseError ? await SFL().parseError(r) : 'Something went wrong');
  return SFL().api.json(r);
}
function showScreen(id) {
  let s = $(id);
  if (!s) { s = document.createElement('div'); s.id = id.slice(1); s.className = 'sfl-screen'; document.body.appendChild(s); }
  s.hidden = false; document.body.style.overflow = 'hidden';
}
function hideScreen(id) { const s = $(id); if (s) s.hidden = true; document.body.style.overflow = ''; }
function cxSheet(html) {
  let ov = $('#sflOv');
  if (!ov) {
    ov = document.createElement('div'); ov.id = 'sflOv'; ov.className = 'sfl-ov'; ov.innerHTML = '<div class="sfl-box" id="cxBox" role="dialog" aria-modal="true"></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-close]')) cxShut(); });
  }
  $('#cxBox').innerHTML = `<button class="close" data-close aria-label="Close">✕</button>${html}`;
  ov.hidden = false;
}
function cxShut() { const ov = $('#sflOv'); if (ov) ov.hidden = true; }
function confirmSheet(title, body, ok, cancel) {
  return new Promise(res => {
    cxSheet(`<h3>${esc(title)}</h3><p class="muted small" style="margin:6px 0 14px">${esc(body)}</p><div style="display:flex;gap:8px"><button class="btn" id="sflNo">${esc(cancel || 'Cancel')}</button><button class="btn btn-primary" id="sflYes">${esc(ok || 'OK')}</button></div>`);
    const done = v => { cxShut(); res(v); };
    $('#sflYes').onclick = () => done(true); $('#sflNo').onclick = () => done(false);
  });
}

/* ---------- styles ---------- */
const st = document.createElement('style');
st.textContent = `
.sfl-screen{position:fixed;inset:0;z-index:2000;overflow:auto;background:#07081C;color:#fff;--ultra:#5149F6;--line:rgba(255,255,255,.16);--safe-t:env(safe-area-inset-top,0px);--safe-b:env(safe-area-inset-bottom,0px)}
.sfl-screen[hidden],.sfl-ov[hidden]{display:none!important}
.sfl-ov{position:fixed;inset:0;z-index:2100;background:rgba(5,6,24,.62);display:flex;align-items:flex-end;justify-content:center;padding:0}
.sfl-box{position:relative;background:#14173A;color:#fff;width:100%;max-width:520px;max-height:82dvh;overflow:auto;border-radius:22px 22px 0 0;padding:22px 18px calc(18px + env(safe-area-inset-bottom,0px));box-shadow:0 -20px 60px rgba(0,0,0,.5)}
.sfl-box .close{position:absolute;right:12px;top:10px;width:34px;height:34px;border-radius:50%;border:0;background:rgba(255,255,255,.1);color:#fff;font-size:1rem}
.sfl-box h3{font-size:1.05rem;margin:0 36px 8px 0}
.sfl-screen .muted,.sfl-box .muted{opacity:.7}.sfl-screen .small,.sfl-box .small{font-size:.82rem}
.sfl-screen .btn,.sfl-box .btn{flex:1;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:#fff;border-radius:12px;padding:11px 14px;font-weight:700;font-size:.92rem}
.sfl-screen .btn-primary,.sfl-box .btn-primary{background:#5149F6;border-color:#5149F6}
@media(min-width:700px){.sfl-ov{align-items:center}.sfl-box{border-radius:22px}}
#cxLive{z-index:2000;background:#07081C;color:#fff}
.lv{--lvA:#5149F6;position:relative;display:flex;flex-direction:column;height:100%;min-height:100dvh;overflow:hidden;background:#07081C;font-family:inherit}
.lv-bg{position:absolute;inset:0;background:radial-gradient(900px 500px at 15% -10%,rgba(81,73,246,.55),transparent 60%),radial-gradient(700px 500px at 100% 110%,rgba(122,92,255,.45),transparent 60%),linear-gradient(180deg,#0B0D2A,#05061A);z-index:0}
.lv-bg::after{content:'';position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px);background-size:44px 44px;mask-image:radial-gradient(circle at 50% 40%,#000 20%,transparent 75%)}
.lv>*{position:relative;z-index:1}
.lv-top{display:flex;align-items:center;gap:10px;padding:calc(10px + var(--safe-t)) 14px 10px;background:linear-gradient(180deg,rgba(7,8,28,.9),rgba(7,8,28,0))}
.lv-x{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.14);color:#fff;backdrop-filter:blur(10px);flex:none;transition:.2s}
.lv-x:active{transform:scale(.93)}
.lv-title{min-width:0;flex:1}.lv-title b{display:block;font-size:1rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lv-title span{font-size:.76rem;opacity:.7}
.lv-stats{display:flex;align-items:center;gap:8px;flex:none}
.lv-chip{display:flex;align-items:center;gap:5px;font-size:.74rem;font-weight:700;padding:6px 10px;border-radius:999px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.12);color:#fff}
.lv-live{display:flex;align-items:center;gap:6px;font-size:.72rem;font-weight:800;letter-spacing:.06em;padding:6px 10px;border-radius:999px;background:rgba(229,67,47,.2);border:1px solid rgba(229,67,47,.5)}
.lv-live i{width:8px;height:8px;border-radius:50%;background:#FF5A44;animation:lvp 1.4s infinite}.lv-live em{font-style:normal;font-variant-numeric:tabular-nums;opacity:.85}
@keyframes lvp{70%{box-shadow:0 0 0 8px transparent}0%{box-shadow:0 0 0 0 rgba(255,90,68,.7)}}
.lv-net{display:flex;align-items:flex-end;gap:2px;height:16px}.lv-net i{width:4px;border-radius:2px;background:rgba(255,255,255,.22);transition:.3s}.lv-net i:nth-child(1){height:5px}.lv-net i:nth-child(2){height:8px}.lv-net i:nth-child(3){height:12px}.lv-net i:nth-child(4){height:16px}
.lv-net[data-bars="1"] i:nth-child(-n+1),.lv-net[data-bars="2"] i:nth-child(-n+2),.lv-net[data-bars="3"] i:nth-child(-n+3),.lv-net[data-bars="4"] i{background:#4ADE9B}
.lv[data-q="fair"] .lv-net i{--x:1}.lv[data-q="fair"] .lv-net[data-bars="2"] i:nth-child(-n+2){background:#FFE347}.lv[data-q="poor"] .lv-net i:nth-child(1){background:#FF5A44}
.lv-stage{flex:1;position:relative;display:grid;place-items:center;min-height:0;overflow:hidden}
.lv-stage video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000;transition:opacity .4s}
.lv-stage video.off,.lv-stage canvas.off{opacity:0;pointer-events:none}
#lvViz{position:absolute;inset:0;width:100%;height:100%;transition:opacity .4s}
.lv-boardwrap{position:absolute;inset:0;display:grid;place-items:center;align-content:center;gap:10px;z-index:2;background:rgba(7,8,28,.35);backdrop-filter:blur(2px)}
.lv-boardwrap[hidden]{display:none}
#lvBoard{background:#0B0D2A;border-radius:18px;border:1px solid rgba(255,255,255,.18);box-shadow:0 30px 60px -30px #000,0 0 0 6px rgba(255,255,255,.04),inset 0 0 80px rgba(81,73,246,.18);touch-action:none;cursor:crosshair;background-image:radial-gradient(rgba(255,255,255,.07) 1px,transparent 1px);background-size:26px 26px}
.lv-tools{display:flex;gap:8px;align-items:center;padding:8px 10px;border-radius:999px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.14);backdrop-filter:blur(14px)}
.lv-tools[hidden]{display:none}
.lv-tools button{width:30px;height:30px;border-radius:50%;border:2px solid rgba(255,255,255,.3);background:var(--c,rgba(255,255,255,.1));color:#fff;display:grid;place-items:center;font-size:.9rem}
.lv-tools button.on{border-color:#fff;transform:scale(1.15)}
.lv-tools button:not([style]){background:rgba(255,255,255,.12)}
.lv-who{position:absolute;left:14px;bottom:14px;z-index:3}
.lv-spk{display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:999px;font-weight:700;font-size:.85rem;background:rgba(7,8,28,.6);border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(12px)}
.lv-spk i{width:8px;height:8px;border-radius:50%;background:#4ADE9B;box-shadow:0 0 10px #4ADE9B}.lv-spk.me{border-color:#FFE347}.lv-spk.me i{background:#FFE347;box-shadow:0 0 10px #FFE347}
.lv-spin{position:absolute;top:14px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;padding:7px 14px;border-radius:999px;background:rgba(7,8,28,.7);font-size:.8rem;z-index:4}
.lv-spin[hidden]{display:none}.lv-spin i{width:14px;height:14px;border-radius:50%;border:2px solid rgba(255,255,255,.3);border-top-color:#fff;animation:lvr .8s linear infinite}@keyframes lvr{to{transform:rotate(1turn)}}
.lv-ban{position:absolute;top:14px;left:14px;right:14px;z-index:5;padding:11px 14px;border-radius:16px;background:rgba(255,227,71,.95);color:#15152B;font-weight:700;font-size:.85rem;text-align:center;box-shadow:0 14px 30px -14px #000;animation:lvd .35s both}
.lv-ban[hidden]{display:none}@keyframes lvd{from{opacity:0;transform:translateY(-12px)}}
.lv-float{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:4}
.lv-float span{position:absolute;bottom:90px;font-size:2rem;animation:lvf 2.6s ease-out forwards}
@keyframes lvf{to{transform:translate(var(--dx),-340px) scale(1.5);opacity:0}}
.lv-self{position:absolute;right:12px;top:12px;width:112px;aspect-ratio:3/4;border-radius:16px;overflow:hidden;border:2px solid rgba(255,255,255,.4);z-index:3;box-shadow:0 14px 30px -12px #000}
.lv-self[hidden]{display:none}.lv-self video{position:static!important;width:100%;height:100%;object-fit:cover}
.lv-end{position:absolute;inset:0;z-index:9;display:grid;place-items:center;background:rgba(7,8,28,.88);backdrop-filter:blur(8px);text-align:center;padding:24px}.lv-end span{font-size:3rem}.lv-end h3{margin:10px 0 18px}
.lv-dock{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;padding:10px 10px calc(12px + var(--safe-b));position:relative}
.lv-b{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;min-width:58px;padding:9px 8px 7px;border-radius:18px;color:#fff;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.13);backdrop-filter:blur(14px);font-size:.66rem;font-weight:700;transition:transform .15s,background .2s}
.lv-b:active{transform:scale(.93)}.lv-b.on{background:linear-gradient(135deg,#5149F6,#7A5CFF);border-color:transparent;box-shadow:0 8px 20px -8px #5149F6}
.lv-b.off{background:rgba(255,255,255,.04);color:rgba(255,255,255,.55)}.lv-b.end{background:rgba(229,67,47,.2);border-color:rgba(229,67,47,.5);color:#FFB4A8}
.lv-b em{position:absolute;top:-4px;right:-2px;min-width:20px;height:20px;border-radius:10px;background:#FFE347;color:#15152B;font-style:normal;font-size:.7rem;display:grid;place-items:center;padding:0 5px;animation:lvp 1.6s infinite}
.lv-go{width:100%;max-width:340px;padding:15px 22px;border-radius:999px;font-weight:800;font-size:1rem;color:#15152B;background:#FFE347;box-shadow:0 12px 0 -6px #C9AE16,0 18px 30px -12px rgba(255,227,71,.5);display:flex;align-items:center;justify-content:center;gap:10px;animation:lvg 2.4s ease-in-out infinite}
@keyframes lvg{50%{transform:translateY(-2px)}}
.lv-react{position:absolute;bottom:calc(100% - 4px);left:50%;transform:translateX(-50%);display:flex;gap:4px;padding:8px;border-radius:999px;background:rgba(20,22,60,.92);border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(14px);animation:lvd .25s both}
.lv-react button{font-size:1.5rem;width:44px;height:44px;border-radius:50%;transition:transform .15s}.lv-react button:active{transform:scale(1.4)}
.lv-people{display:grid;gap:8px;max-height:52vh;overflow:auto}
.lv-pr{display:flex;align-items:center;gap:10px;padding:10px;border-radius:16px;background:var(--ultra-wash,#EEF0FF)}.lv-pr.hand{background:#FFF6C2}
.lv-pr .av{width:38px;height:38px;border-radius:50%;background:linear-gradient(135deg,#5149F6,#7A5CFF);color:#fff;display:grid;place-items:center;font-weight:800;flex:none}
.lv-pr div{flex:1;min-width:0}.lv-pr small{display:block;color:var(--muted,#5E6285)}
.lv-opts{display:grid;gap:8px}.lv-opt{text-align:left;padding:13px 15px;border-radius:16px;border:2px solid var(--line);background:var(--card,#fff)}.lv-opt.on{border-color:var(--ultra);background:var(--ultra-wash,#EEF0FF)}.lv-opt b{display:block}.lv-opt small{color:var(--muted,#5E6285)}
.lv-big{font-size:2.6rem;font-weight:800;letter-spacing:-.03em;margin:4px 0}
@media(min-width:900px){.lv-self{width:180px}.lv-b{min-width:70px;font-size:.72rem}}
.lite .lv-bg::after{display:none}
@media(prefers-reduced-motion:reduce){.lv *{animation:none!important}}
`;
document.head.appendChild(st);

/* ---------- the classroom (from ChangeX Arena Live) ---------- */
const LV = { on: false };
const LV_SEG = 2000;
const LV_TIERS = {
  audio: { label: 'Audio only', note: 'About 11 MB an hour', w: 0, h: 0, fps: 0, bps: 0 },
  low: { label: 'Data saver', note: 'About 60 MB an hour', w: 426, h: 240, fps: 12, bps: 110000 },
  med: { label: 'Standard', note: 'About 130 MB an hour', w: 640, h: 360, fps: 15, bps: 260000 },
  hd: { label: 'HD', note: 'About 245 MB an hour', w: 854, h: 480, fps: 24, bps: 520000 },
};
const LV_ORDER = ['audio', 'low', 'med', 'hd'];
const LV_COLS = ['#F5F7FF', '#FFE347', '#5CE1FF', '#FF7A66', '#4ADE9B', '#0B0D2A'];
const LV_EMOJI = ['👍', '👏', '❓', '😂', '🙌', '❤️'];
const LV_ICON = {
  mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  micoff: '<path d="M9 9v3a3 3 0 0 0 5 2.2M15 10V6a3 3 0 0 0-5.6-1.5"/><path d="M5 11a7 7 0 0 0 11.2 5.6M12 18v3M3 3l18 18"/>',
  cam: '<rect x="3" y="6" width="13" height="12" rx="3"/><path d="m16 10 5-3v10l-5-3"/>',
  camoff: '<path d="M16 10l5-3v10l-5-3M5 6h8a3 3 0 0 1 3 3v6M3 3l18 18M3 8v7a3 3 0 0 0 3 3h8"/>',
  screen: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  board: '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="m7 14 3-4 3 3 3-5"/>',
  hand: '<path d="M8 12V5a1.5 1.5 0 0 1 3 0v6m0-1V4a1.5 1.5 0 0 1 3 0v6m0-3a1.5 1.5 0 0 1 3 0v7a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-3l-2-3a1.5 1.5 0 0 1 2.4-1.8L8 14"/>',
  people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14a6 6 0 0 1 3 6"/>',
  signal: '<path d="M4 18v-3M9 18v-6M14 18V9M19 18V5"/>',
  leave: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 8l-4 4 4 4M6 12h10"/>',
  end: '<rect x="5" y="5" width="14" height="14" rx="3"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14a4.5 4.5 0 0 0 8 0M9 9.5h.01M15 9.5h.01"/>',
  data: '<path d="M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Zm0 0v5c0 1.7 3.6 3 8 3s8-1.3 8-3V7M4 12v5c0 1.7 3.6 3 8 3s8-1.3 8-3v-5"/>',
  pen: '<path d="m4 20 4-1 11-11-3-3L5 16l-1 4ZM14 6l3 3"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="3"/><path d="m16 10 5-3v10l-5-3"/>',
};
const lvIc = (n, s) => `<svg viewBox="0 0 24 24" width="${s || 22}" height="${s || 22}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LV_ICON[n] || ''}</svg>`;
const lvMb = n => n < 1024 * 1024 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + ' MB';
const lvOk = () => !!(window.MediaSource && window.WebSocket);
const lvSend = o => { try { if (LV.ws && LV.ws.readyState === 1) LV.ws.send(JSON.stringify(o)); } catch (_) {} };
const lvPick = list => list.find(t => { try { return MediaRecorder.isTypeSupported(t); } catch (_) { return false; } }) || '';

/* ---------- open / close ---------- */
async function lvOpen(d, title) {
  if (LV.on) lvTeardown();
  if (!lvOk()) return toast('Your browser cannot join live classes. Please open SchoolFlow in Chrome.', 'err');
  const wsOrigin = new URL(curBase()).origin.replace(/^http/, 'ws');
  const wsUrl = d.wsUrl ? String(d.wsUrl).replace(/^wss?:\/\/[^\/]*onrender\.com/i, wsOrigin) : (wsOrigin + (d.wsPath || '/ws/live'));
  Object.assign(LV, {
    on: true, id: d.liveId, title: title || d.title || 'Live class', ticket: d.ticket, ticketAt: Date.now(), wsUrl, host: !!d.host, mode: d.mode || 'VIDEO', you: { host: !!d.host },
    ws: null, retry: 0, leaving: false, epoch: 0, stage: '', stageName: '', pub: { a: false, v: false, q: 'low' }, view: 'cam', count: 1, hands: 0, members: [], strokes: [],
    wantVideo: d.mode !== 'AUDIO', rx: 0, tx: 0, rtt: 0, stalls: [], pubOn: false, micOn: true, camOn: false, auto: true, q: 'low', curQ: 'low', bad: 0, good: 0, drops: 0,
    hand: false, ended: false, hostHere: !!d.host, t0Show: Date.now(), tool: { c: 0, w: 1 }, boardOn: false, sheet: '', seq: { 1: 0, 2: 0 },
  });
  showScreen('#cxLive');
  $('#cxLive').innerHTML = lvShell();
  lvSetupAudio();
  lvBoardInit();
  lvConnect();
  lvTick();
  LV.clock = setInterval(lvClock, 1000);
  LV.ctl = setInterval(lvControl, 1000);
  LV.ping = setInterval(() => lvSend({ k: 'ping', t: Date.now() }), 4000);
  try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { LV.wake = w; }).catch(() => {}); } catch (_) {}
  document.addEventListener('visibilitychange', lvVis);
  history.pushState({ lv: 1 }, '');
}
function lvVis() { if (!LV.on) return; if (document.visibilityState === 'visible') { try { if (navigator.wakeLock && !LV.wake) navigator.wakeLock.request('screen').then(w => { LV.wake = w; }).catch(() => {}); } catch (_) {} const a = $('#lvA'); if (a && a.paused && LV.pubReady) a.play().catch(() => {}); } }
function lvLeave() {
  if (!LV.on) return lvHide();
  LV.leaving = true;
  if (LV.pubOn) lvPubStop(true);
  lvTeardown(); lvHide();
  try { if (history.state && history.state.lv) history.back(); } catch (_) {}
}
function lvHide() { const e = $('#cxLive'); if (e) e.innerHTML = ''; hideScreen('#cxLive'); if (CX.cur && CX.tab === 'live' && typeof cxPane === 'function' && !$('#cxScreen').hidden) cxPane(); }
function lvTeardown() {
  clearInterval(LV.clock); clearInterval(LV.ctl); clearInterval(LV.ping); clearTimeout(LV.rt); cancelAnimationFrame(LV.raf);
  document.removeEventListener('visibilitychange', lvVis);
  try { LV.leaving = true; LV.ws && LV.ws.close(); } catch (_) {}
  lvPlayerKill();
  try { if (LV.wake) LV.wake.release(); } catch (_) {}
  try { LV.actx && LV.actx.close(); } catch (_) {}
  if (LV.pubOn) lvPubStop(false);
  LV.on = false;
}

/* ---------- screen ---------- */
function lvShell() {
  return `<div class="lv" id="lv" data-q="good">
  <div class="lv-bg"></div>
  <header class="lv-top"><button class="lv-x" data-lv="leave" aria-label="Leave class">${lvIc('leave', 20)}</button>
    <div class="lv-title"><b>${esc(LV.title)}</b><span id="lvSub">Connecting…</span></div>
    <div class="lv-stats"><button class="lv-chip" data-lv="data" aria-label="Data use">${lvIc('data', 15)}<span id="lvData">0 KB</span></button><span class="lv-net" id="lvNet" title="Connection"><i></i><i></i><i></i><i></i></span><span class="lv-live"><i></i>LIVE <em id="lvClock">00:00</em></span></div></header>
  <main class="lv-stage" id="lvStage">
    <video id="lvV" playsinline muted autoplay></video>
    <canvas id="lvViz"></canvas>
    <div class="lv-boardwrap" id="lvBW" hidden><canvas id="lvBoard"></canvas><div class="lv-tools" id="lvTools"></div></div>
    <div class="lv-who" id="lvWho"></div>
    <div class="lv-spin" id="lvSpin" hidden><i></i><span>Buffering…</span></div>
    <div class="lv-ban" id="lvBan" hidden></div>
    <div class="lv-float" id="lvFloat"></div>
    <div class="lv-self" id="lvSelf" hidden><video id="lvSV" playsinline muted autoplay></video></div>
  </main>
  <audio id="lvA" playsinline autoplay></audio>
  <footer class="lv-dock" id="lvDock"></footer></div>`;
}
const lvBan = (msg, sticky) => { const b = $('#lvBan'); if (!b) return; if (!msg) { b.hidden = true; return; } b.textContent = msg; b.hidden = false; clearTimeout(LV.banT); if (!sticky) LV.banT = setTimeout(() => { b.hidden = true; }, 5000); };
function lvClock() { const e = $('#lvClock'); if (!e) return; const s = Math.floor((Date.now() - LV.t0Show) / 1000); e.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); const d = $('#lvData'); if (d) d.textContent = lvMb(LV.rx + LV.tx); }
function lvNet() {
  const n = $('#lvNet'), root = $('#lv'); if (!n) return;
  const open = LV.ws && LV.ws.readyState === 1, recent = LV.stalls.filter(t => Date.now() - t < 30000).length;
  let bars = !open ? 0 : LV.rtt < 150 && !recent ? 4 : LV.rtt < 400 && recent < 2 ? 3 : LV.rtt < 900 ? 2 : 1;
  if (LV.pubOn && LV.curQ === 'audio' && LV.auto && LV.bad) bars = Math.min(bars, 2);
  n.dataset.bars = bars; n.title = open ? (LV.rtt ? LV.rtt + ' ms' : 'Connected') : 'Reconnecting';
  if (root) root.dataset.q = bars >= 3 ? 'good' : bars === 2 ? 'fair' : 'poor';
}
function lvSub() {
  const e = $('#lvSub'); if (!e) return;
  const who = LV.stageName ? (LV.stage === LV.you.id ? 'You are on stage' : LV.stageName + ' is speaking') : LV.hostHere ? 'Ready' : 'Waiting for the teacher';
  e.textContent = `${who} · ${LV.count} in class`;
}

/* ---------- connection ---------- */
function lvConnect() {
  if (!LV.on || LV.leaving) return;
  let ws;
  try { ws = new WebSocket(LV.wsUrl + '?t=' + encodeURIComponent(LV.ticket)); } catch (_) { return lvRetry(); }
  ws.binaryType = 'arraybuffer'; LV.ws = ws;
  ws.onopen = () => { LV.retry = 0; lvBan(''); };
  ws.onmessage = e => { if (typeof e.data === 'string') { try { lvMsg(JSON.parse(e.data)); } catch (_) {} } else lvBin(e.data); };
  ws.onclose = ev => {
    if (!LV.on || LV.leaving || LV.ws !== ws) return;
    if (ev.code === 4001) return lvFinal('You joined this class from another device.');
    if (ev.code === 4003) return lvFinal('The teacher removed you from this class.');
    if (ev.code === 4004 || ev.code === 4005) return lvFinal(ev.code === 4005 ? 'This class is full.' : 'This class is not available right now.');
    lvRetry();
  };
  ws.onerror = () => {};
}
function lvRetry() {
  if (!LV.on || LV.leaving) return;
  LV.retry++; lvNet(); lvBan(navigator.onLine === false ? 'You are offline. We will rejoin when you are back.' : 'Connection lost. Rejoining…', true);
  clearTimeout(LV.rt);
  LV.rt = setTimeout(async () => {
    if (!LV.on || LV.leaving) return;
    if (Date.now() - LV.ticketAt > 9 * 60000 || LV.retry > 3) {
      try { const d = await cxApi('/school-live/' + LV.id + '/join', { method: 'POST', body: {} }); if (d && d.ticket) { LV.ticket = d.ticket; LV.ticketAt = Date.now(); } } catch (e) { if (/ended|not found/i.test(e.message)) return lvFinal(e.message); }
    }
    lvConnect();
  }, Math.min(8000, 700 * Math.pow(2, Math.min(LV.retry, 4))));
}
addEventListener('online', () => { if (LV.on && !LV.leaving && (!LV.ws || LV.ws.readyState > 1)) { clearTimeout(LV.rt); lvConnect(); } });
function lvFinal(msg) {
  LV.leaving = true; if (LV.pubOn) lvPubStop(false); lvPlayerKill(); LV.ended = true;
  const st = $('#lvStage'); if (st) st.insertAdjacentHTML('beforeend', `<div class="lv-end"><div><span>👋</span><h3>${esc(msg)}</h3><button class="btn btn-primary" data-lv="close">Back to SchoolFlow</button></div></div>`);
  const d = $('#lvDock'); if (d) d.innerHTML = '';
}

function lvMsg(m) {
  switch (m.k) {
    case 'hello': {
      LV.you = Object.assign({}, m.you); LV.room = m.room; LV.epoch = m.room.epoch; LV.stage = m.room.stage; LV.stageName = m.room.stageName; LV.pub = m.room.pub; LV.view = m.room.view; LV.hostHere = m.room.hostHere;
      LV.mode = m.room.mode; LV.strokes = m.strokes || []; LV.host = LV.you.host;
      if (LV.pubOn && LV.stage !== LV.you.id) lvPubStop(true);
      lvPlayerReset(); lvBoardRedraw(); lvStageUI(); lvDock(); lvSub();
      if (LV.pubOn) lvSend({ k: 'pub', a: LV.micOn, v: lvVideoOn(), q: LV.curQ });
      lvSend({ k: 'sub', video: LV.wantVideo });
      break;
    }
    case 'epoch': LV.epoch = m.n; LV.stage = m.stage; LV.stageName = m.stageName; if (LV.pubOn && LV.stage !== LV.you.id) lvPubStop(true); lvPlayerReset(); lvStageUI(); lvDock(); lvSub(); break;
    case 'pubstate': LV.pub = { a: m.a, v: m.v, q: m.q }; lvStageUI(); lvDock(); break;
    case 'count': LV.count = m.n; LV.hands = m.hands || 0; LV.stageName = m.stage || LV.stageName; lvSub(); break;
    case 'members': LV.count = m.n; LV.members = m.list; LV.hands = m.list.filter(x => x.hand).length; lvSub(); lvDock(); if (LV.sheet === 'people') lvPeople(); break;
    case 'host': LV.hostHere = m.here; if (!LV.host) lvBan(m.here ? 'The teacher is back.' : 'The teacher lost connection. Please wait…', !m.here); lvSub(); lvStageUI(); break;
    case 'view': LV.view = m.v; lvStageUI(); break;
    case 'react': lvFloat(m.e); break;
    case 'bs': lvStroke({ c: m.c, w: m.w, p: m.p }, true); break;
    case 'bc': LV.strokes = []; lvBoardRedraw(); break;
    case 'slow': if (LV.wantVideo) { lvVideoPref(false); lvBan('Weak network. Video paused so the sound stays clear. Tap the video button to try again.', true); } break;
    case 'pong': LV.rtt = Math.max(1, Date.now() - m.t); lvNet(); break;
    case 'ended': lvFinal('This class has ended. Well done!'); break;
    case 'kicked': break;
    case 'replaced': break;
    case 'err': lvFinal(m.m || 'Something went wrong.'); break;
  }
}

/* ---------- receiving audio and video ---------- */
function lvSetupAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = new AC(); LV.actx = ctx;
    ctx.resume().then(() => {
      if (ctx.state !== 'running' || !LV.on) return;
      const el = $('#lvA'); if (!el) return;
      const src = ctx.createMediaElementSource(el); const an = ctx.createAnalyser(); an.fftSize = 128; an.smoothingTimeConstant = .8;
      src.connect(an); an.connect(ctx.destination); LV.anR = an;
    }).catch(() => {});
  } catch (_) {}
}
function lvTrack(kind) {
  const el = kind === 'a' ? $('#lvA') : $('#lvV');
  const t = { kind, el, type: kind === 'a' ? 'audio/webm; codecs="opus"' : 'video/webm; codecs="vp8"', q: [], ready: false, dead: false, last: 0, started: false, firstAt: 0 };
  if (!window.MediaSource || !MediaSource.isTypeSupported(t.type)) { t.dead = true; return t; }
  t.ms = new MediaSource(); t.url = URL.createObjectURL(t.ms); el.removeAttribute('src'); el.srcObject = null; el.src = t.url;
  t.ms.addEventListener('sourceopen', () => {
    if (t.sb || t.dead) return;
    try { t.sb = t.ms.addSourceBuffer(t.type); t.sb.mode = 'segments'; t.sb.addEventListener('updateend', () => { lvAfter(t); lvPump(t); }); t.ready = true; lvPump(t); } catch (_) { t.dead = true; }
  });
  el.onwaiting = lvWaiting; el.onplaying = lvPlaying;
  return t;
}
function lvWaiting(e) { if (e.target.id !== 'lvA' && LV.player && LV.player.a && LV.player.a.last) return; LV.stalls.push(Date.now()); if (LV.stalls.length > 20) LV.stalls.shift(); const s = $('#lvSpin'); if (s && !LV.pubOn) s.hidden = false; lvNet(); if (LV.wantVideo && LV.stalls.filter(t => Date.now() - t < 30000).length >= 4 && LV.mode !== 'AUDIO') { lvVideoPref(false); lvBan('Network is slow. Switched to audio only to save your data.', true); } }
function lvPlaying() { const s = $('#lvSpin'); if (s) s.hidden = true; }
function lvPlayerKill() {
  const p = LV.player; if (!p) return;
  ['a', 'v'].forEach(k => { const t = p[k]; if (!t) return; t.dead = true; try { t.el.pause(); t.el.removeAttribute('src'); t.el.load(); } catch (_) {} try { URL.revokeObjectURL(t.url); } catch (_) {} });
  LV.player = null;
}
function lvPlayerReset() {
  lvPlayerKill(); if (!LV.on) return;
  const iAm = LV.pubOn && LV.stage === LV.you.id;
  LV.player = { a: iAm ? null : lvTrack('a'), v: iAm || !LV.wantVideo || LV.mode === 'AUDIO' ? null : lvTrack('v') };
}
function lvBin(buf) {
  if (buf.byteLength < 12 || !LV.on) return;
  LV.rx += buf.byteLength;
  const dv = new DataView(buf), ep = dv.getUint16(0), type = dv.getUint8(2), t = dv.getUint32(7);
  if (ep !== LV.epoch) { LV.epoch = ep; lvPlayerReset(); }
  const trk = LV.player && (type === 1 ? LV.player.a : LV.player.v);
  if (!trk || trk.dead) return;
  trk.q.push({ t, b: buf.slice(11) }); if (trk.q.length > 12) trk.q.splice(0, trk.q.length - 6);
  lvPump(trk);
}
function lvPump(t) {
  if (!t.ready || t.dead || t.sb.updating || !t.q.length || t.ms.readyState !== 'open') return;
  const it = t.q.shift();
  try { t.sb.timestampOffset = it.t / 1000; t.sb.appendBuffer(it.b); t.last = Date.now(); if (!t.firstAt) t.firstAt = Date.now(); }
  catch (e) { if (e && e.name === 'QuotaExceededError') { try { const s = t.sb.buffered; if (s.length) t.sb.remove(s.start(0), Math.max(s.start(0), t.el.currentTime - 2)); } catch (_) {} } }
}
function lvAfter(t) {
  const b = t.sb.buffered; if (!b.length) return;
  const s = b.start(0), e = b.end(b.length - 1), el = t.el;
  if (!t.started) {
    // wait for a small cushion (about 2 pieces) so one late piece does not freeze the picture
    if (e - s >= 3.4 || Date.now() - t.firstAt > 4500) { t.started = true; try { el.currentTime = s + 0.05; } catch (_) {} const p = el.play(); if (p && p.catch) p.catch(() => { LV.pubReady = true; lvBan('Tap anywhere to hear the class.', true); }); }
    return;
  }
  if (el.currentTime - s > 25 && !t.sb.updating) { try { t.sb.remove(s, el.currentTime - 12); } catch (_) {} }
}
function lvControl() {
  const p = LV.player; if (!p) return;
  const a = p.a, v = p.v, now = Date.now();
  const edge = t => { if (!t || !t.sb || !t.started) return; const b = t.sb.buffered; if (!b.length) return; const ahead = b.end(b.length - 1) - t.el.currentTime; if (ahead > 8) { try { t.el.currentTime = b.end(b.length - 1) - 3.2; } catch (_) {} t.el.playbackRate = 1; } else if (ahead > 5) t.el.playbackRate = 1.08; else if (ahead < 1 && ahead >= 0) t.el.playbackRate = .95; else t.el.playbackRate = 1; };
  edge(a);
  if (v && v.started) {
    if (a && a.started && now - a.last < 6000) {
      const d = v.el.currentTime - a.el.currentTime;
      if (Math.abs(d) > .45) { const b = v.sb.buffered; const ct = a.el.currentTime; for (let i = 0; i < b.length; i++) if (ct >= b.start(i) && ct <= b.end(i)) { try { v.el.currentTime = ct; } catch (_) {} break; } }
      v.el.playbackRate = a.el.playbackRate;
    } else edge(v);
  }
  if (a && a.started && a.el.paused && !LV.leaving && LV.on && document.visibilityState === 'visible') a.el.play().catch(() => {});
  lvNet();
}
document.addEventListener('pointerdown', () => { if (!LV.on) return; const a = $('#lvA'); if (a && a.paused && LV.player && LV.player.a && LV.player.a.started) a.play().catch(() => {}); try { LV.actx && LV.actx.state === 'suspended' && LV.actx.resume(); } catch (_) {} const v = $('#lvV'); if (v && v.paused && LV.player && LV.player.v && LV.player.v.started) v.play().catch(() => {}); if (LV.banSticky) lvBan(''); }, true);

function lvVideoPref(on) {
  if (LV.mode === 'AUDIO') return;
  LV.wantVideo = on; lvSend({ k: 'sub', video: on }); lvPlayerReset(); lvStageUI(); lvDock();
}

/* ---------- what the stage shows ---------- */
function lvStageUI() {
  const st = $('#lvStage'); if (!st) return;
  const iAm = LV.stage === LV.you.id, showBoard = LV.view === 'board';
  const hasVideo = iAm ? lvVideoOn() : !!(LV.pub.v && LV.wantVideo && LV.mode !== 'AUDIO');
  $('#lvBW').hidden = !showBoard;
  const v = $('#lvV'); v.classList.toggle('off', !hasVideo || showBoard);
  $('#lvViz').classList.toggle('off', hasVideo || showBoard);
  const self = $('#lvSelf'); if (self) self.hidden = !(iAm && hasVideo && showBoard);
  const who = $('#lvWho');
  if (who) who.innerHTML = LV.stageName ? `<span class="lv-spk ${iAm ? 'me' : ''}"><i></i>${iAm ? 'You' : esc(LV.stageName)}${LV.pub.a || (iAm && LV.micOn) ? '' : ' · mic off'}</span>` : '';
  if (iAm && hasVideo) { const s = LV.screen || LV.camStream; if (s && v.srcObject !== s) { v.srcObject = s; v.play().catch(() => {}); } }
  if (showBoard) lvBoardFit();
  lvTick();
}

/* ---------- the glowing voice orb ---------- */
function lvTick() {
  cancelAnimationFrame(LV.raf);
  const cv = $('#lvViz'); if (!cv || !LV.on) return;
  const g = cv.getContext('2d'); let last = 0; const buf = new Uint8Array(64);
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--ultra').trim() || '#5149F6';
  const frame = ts => {
    if (!LV.on || !$('#lvViz')) return;
    LV.raf = requestAnimationFrame(frame);
    if (cv.classList.contains('off') || document.hidden) return;
    const lite = document.documentElement.classList.contains('lite') || document.body.classList.contains('lite');
    if (ts - last < (lite ? 100 : 33)) return; last = ts;
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    const an = LV.pubOn && LV.stage === LV.you.id ? LV.anL : LV.anR;
    let lvl = 0; if (an) { an.getByteFrequencyData(buf); let s = 0; for (let i = 0; i < 40; i++) s += buf[i]; lvl = s / 40 / 255; } else lvl = (Math.sin(ts / 700) + 1) / 14;
    const W = cv.width, H = cv.height, cx = W / 2, cy = H / 2, R = Math.min(W, H) * .2;
    g.clearRect(0, 0, W, H);
    const grd = g.createRadialGradient(cx, cy, R * .2, cx, cy, R * (2.6 + lvl * 2)); grd.addColorStop(0, 'rgba(120,140,255,.55)'); grd.addColorStop(.5, 'rgba(60,80,255,.16)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    const N = 56; g.lineCap = 'round'; g.lineWidth = Math.max(2, W * .006 * dpr / 2);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 - Math.PI / 2, m = an ? buf[Math.floor(i / N * 40)] / 255 : lvl * 2, len = R * (.12 + m * .9);
      g.strokeStyle = `hsla(${215 + i * 2.2},95%,${68 + m * 14}%,${.45 + m * .5})`;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * (R * 1.12), cy + Math.sin(a) * (R * 1.12)); g.lineTo(cx + Math.cos(a) * (R * 1.12 + len), cy + Math.sin(a) * (R * 1.12 + len)); g.stroke();
    }
    const core = g.createRadialGradient(cx - R * .3, cy - R * .3, R * .1, cx, cy, R * (1 + lvl * .25)); core.addColorStop(0, '#fff'); core.addColorStop(.25, '#B8C4FF'); core.addColorStop(1, accent);
    g.fillStyle = core; g.beginPath(); g.arc(cx, cy, R * (1 + lvl * .25), 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.92)'; g.font = `800 ${R * .55}px "Bricolage Grotesque",system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const nm = (LV.stage === LV.you.id ? LV.you.name : LV.stageName) || '·'; g.fillStyle = '#15152B'; g.fillText(String(nm).slice(0, 1).toUpperCase(), cx, cy + R * .03);
  };
  LV.raf = requestAnimationFrame(frame);
}

/* ---------- floating reactions ---------- */
function lvFloat(e) {
  const f = $('#lvFloat'); if (!f || document.hidden) return; if (f.children.length > 14) return;
  const s = document.createElement('span'); s.textContent = e; s.style.left = (8 + Math.random() * 80) + '%'; s.style.setProperty('--dx', (Math.random() * 60 - 30) + 'px'); f.appendChild(s); setTimeout(() => s.remove(), 2600);
}

/* ---------- the dock (buttons) ---------- */
function lvDock() {
  const d = $('#lvDock'); if (!d || LV.ended) return;
  const iAm = LV.stage === LV.you.id, b = (cls, ic, lb, act, extra) => `<button class="lv-b ${cls || ''}" data-lv="${act}" aria-label="${lb}" ${extra || ''}>${lvIc(ic)}<span>${lb}</span></button>`;
  let h = '';
  if (LV.host) {
    if (!LV.pubOn) h += `<button class="lv-go" data-lv="start">${lvIc('mic', 20)} ${LV.stage === LV.you.id ? (LV.mode === 'AUDIO' ? 'Start audio class' : 'Start class') : 'Take the stage'}</button>`;
    else h += b(LV.micOn ? '' : 'off', LV.micOn ? 'mic' : 'micoff', LV.micOn ? 'Mic' : 'Muted', 'mic') + (LV.mode === 'AUDIO' ? '' : b(lvVideoOn() ? '' : 'off', lvVideoOn() ? 'cam' : 'camoff', 'Camera', 'cam'));
    if (LV.pubOn && LV.mode !== 'AUDIO' && navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia && !/Android|iPhone|iPad/i.test(navigator.userAgent)) h += b(LV.screen ? 'on' : '', 'screen', 'Share', 'screen');
    h += b(LV.view === 'board' ? 'on' : '', 'board', 'Board', 'board');
    h += b('', 'signal', LV.auto ? 'Auto' : LV_TIERS[LV.q].label.split(' ')[0], 'quality');
    h += `<button class="lv-b" data-lv="people" aria-label="People">${lvIc('people')}<span>People</span>${LV.hands ? `<em>${LV.hands}</em>` : ''}</button>`;
    h += b('end', 'end', 'End', 'end');
  } else {
    if (iAm) {
      h += (LV.pubOn ? b(LV.micOn ? '' : 'off', LV.micOn ? 'mic' : 'micoff', LV.micOn ? 'Mic' : 'Muted', 'mic') : `<button class="lv-go" data-lv="start">${lvIc('mic', 20)} Start speaking</button>`) + b('', 'leave', 'Hand back', 'unstage');
    } else {
      h += b(LV.hand ? 'on' : '', 'hand', LV.hand ? 'Hand up' : 'Raise hand', 'hand');
      h += b('', 'smile', 'React', 'react');
      if (LV.mode !== 'AUDIO') h += b(LV.wantVideo ? '' : 'off', 'video', LV.wantVideo ? 'Video' : 'Audio only', 'vid');
    }
    h += b('', 'data', 'Data', 'data');
    h += b('end', 'leave', 'Leave', 'leave');
  }
  d.innerHTML = h;
}
function lvVideoOn() { return !!(LV.pubOn && (LV.screen || (LV.camStream && LV.camOn)) && LV.curQ !== 'audio' && LV.mode !== 'AUDIO' && (LV.host || LV.screen)); }

/* ---------- publishing (teacher, or a learner given the stage) ---------- */
async function lvPubStart() {
  if (LV.pubOn) return;
  if (LV.stage !== LV.you.id) { if (LV.host) { lvSend({ k: 'stage', userId: LV.you.id }); await new Promise(r => setTimeout(r, 450)); } if (LV.stage !== LV.you.id) return toast('Someone else is on stage.', 'err'); }
  if (!window.MediaRecorder || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return toast('This browser cannot use the microphone here. Please use Chrome.', 'err');
  LV.aMime = lvPick(['audio/webm;codecs=opus', 'audio/webm']); LV.vMime = lvPick(['video/webm;codecs=vp8', 'video/webm;codecs=vp9', 'video/webm']);
  if (!LV.aMime) return toast('This browser cannot record audio for live classes. Please use Chrome.', 'err');
  const T = LV_TIERS[LV.q === 'audio' ? 'low' : LV.q], wantCam = LV.host && LV.mode !== 'AUDIO' && LV.q !== 'audio' && !!LV.vMime;
  const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 };
  let stream = null;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio, video: wantCam ? { width: { ideal: T.w }, height: { ideal: T.h }, frameRate: { ideal: T.fps, max: T.fps }, facingMode: 'user' } : false }); }
  catch (e) {
    if (wantCam) { try { stream = await navigator.mediaDevices.getUserMedia({ audio }); toast('Camera is blocked. Going live with audio only.', 'ok'); } catch (_) {} }
    if (!stream) return toast('Please allow the microphone to start the class.', 'err');
  }
  LV.micStream = new MediaStream(stream.getAudioTracks());
  LV.camStream = stream.getVideoTracks().length ? new MediaStream(stream.getVideoTracks()) : null;
  LV.pubOn = true; LV.micOn = true; LV.camOn = !!LV.camStream; LV.curQ = LV.q === 'audio' ? 'audio' : (LV.auto ? (LV.q || 'low') : LV.q); LV.t0 = performance.now(); LV.seq = { 1: 0, 2: 0 }; LV.bad = 0; LV.good = 0;
  lvSend({ k: 'pub', a: true, v: lvVideoOn(), q: LV.curQ, fresh: true });
  LV.cyA = lvCycler(1); if (LV.camStream) LV.cyV = lvCycler(2);
  try { const AC = window.AudioContext || window.webkitAudioContext; if (AC && LV.actx) { const src = LV.actx.createMediaStreamSource(LV.micStream); LV.anL = LV.actx.createAnalyser(); LV.anL.fftSize = 128; LV.anL.smoothingTimeConstant = .8; src.connect(LV.anL); } } catch (_) {}
  lvPlayerReset(); lvStageUI(); lvDock();
  if (LV.camStream) { const sv = $('#lvSV'); if (sv) sv.srcObject = LV.camStream; }
}
function lvPubStop(notify) {
  if (!LV.pubOn) return;
  LV.pubOn = false;
  try { LV.cyA && LV.cyA.stop(); LV.cyV && LV.cyV.stop(); } catch (_) {}
  LV.cyA = LV.cyV = null;
  [LV.micStream, LV.camStream, LV.screen].forEach(s => { try { s && s.getTracks().forEach(t => t.stop()); } catch (_) {} });
  LV.micStream = LV.camStream = LV.screen = null; LV.anL = null;
  const v = $('#lvV'); if (v) v.srcObject = null;
  if (notify !== false) lvSend({ k: 'pub', a: false, v: false, q: LV.curQ });
  if (LV.on) { lvPlayerReset(); lvStageUI(); lvDock(); }
}
function lvCycler(type) {
  let cur = null, dead = false;
  const begin = () => {
    const st = type === 1 ? LV.micStream : (LV.screen || LV.camStream);
    if (!st || !st.active) return null;
    const tr = type === 1 ? st.getAudioTracks() : st.getVideoTracks(); if (!tr.length) return null;
    const T = LV_TIERS[LV.curQ === 'audio' ? 'low' : LV.curQ], opts = { mimeType: type === 1 ? LV.aMime : LV.vMime };
    if (type === 1) opts.audioBitsPerSecond = 24000; else opts.videoBitsPerSecond = LV.screen ? Math.max(T.bps, 220000) : T.bps;
    let r; try { r = new MediaRecorder(new MediaStream(tr), opts); } catch (_) { return null; }
    const t = Math.round(performance.now() - LV.t0), parts = [];
    r.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
    r.onstop = () => lvEmit(type, t, parts);
    try { r.start(); } catch (_) { return null; }
    return r;
  };
  cur = begin();
  const timer = setInterval(() => { if (dead) return; const old = cur; cur = begin(); try { if (old && old.state !== 'inactive') old.stop(); } catch (_) {} }, LV_SEG);
  return { stop() { dead = true; clearInterval(timer); try { if (cur && cur.state !== 'inactive') cur.stop(); } catch (_) {} } };
}
async function lvEmit(type, t, parts) {
  const ws = LV.ws; if (!LV.pubOn || !ws || ws.readyState !== 1) return;
  if (type === 1 && !LV.micOn) return;
  if (type === 2 && !lvVideoOn()) return;
  const blob = new Blob(parts); if (!blob.size) return;
  const buf = await blob.arrayBuffer(); if (!LV.pubOn || ws.readyState !== 1) return;
  const out = new Uint8Array(9 + buf.byteLength), dv = new DataView(out.buffer);
  dv.setUint8(0, type); dv.setUint32(1, LV.seq[type]++); dv.setUint32(5, t); out.set(new Uint8Array(buf), 9);
  const back = ws.bufferedAmount;
  if (type === 2 && back > 160000) { LV.drops++; lvAdapt(true); return; }
  if (type === 1 && back > 1500000) return;
  try { ws.send(out); LV.tx += out.length; } catch (_) { return; }
  if (type === 2) lvAdapt(back > 60000);
}
function lvAdapt(congested) {
  if (!LV.auto) return;
  if (congested) { LV.good = 0; LV.bad++; if (LV.bad >= 2) { LV.bad = 0; const i = LV_ORDER.indexOf(LV.curQ); if (i > 0) { lvSetQ(LV_ORDER[i - 1], true); lvBan(LV.curQ === 'audio' ? 'Your upload is weak. Sending sound only so the class keeps going.' : 'Upload is slow. Lowering video quality.'); } } }
  else { LV.bad = 0; LV.good++; if (LV.good >= 22) { LV.good = 0; const i = LV_ORDER.indexOf(LV.curQ); if (i < LV_ORDER.length - 1 && LV.camStream) lvSetQ(LV_ORDER[i + 1], true); } }
}
function lvSetQ(q, auto) {
  if (LV.host && LV.count > 150 && (q === 'med' || q === 'hd')) q = 'low'; // a big class always gets the lighter picture
  LV.curQ = q; if (!auto) { LV.q = q; LV.auto = false; }
  const tr = LV.camStream && LV.camStream.getVideoTracks()[0], T = LV_TIERS[q === 'audio' ? 'low' : q];
  if (tr && q !== 'audio') tr.applyConstraints({ width: T.w, height: T.h, frameRate: T.fps }).catch(() => {});
  if (q === 'audio') LV.wasAudio = true;
  lvSend({ k: 'pub', a: LV.micOn, v: lvVideoOn(), q }); lvStageUI(); lvDock();
}
async function lvScreen() {
  if (LV.screen) { LV.screen.getTracks().forEach(t => t.stop()); LV.screen = null; if (!LV.camStream && LV.cyV) { LV.cyV.stop(); LV.cyV = null; } lvSend({ k: 'pub', a: LV.micOn, v: lvVideoOn(), q: LV.curQ }); lvStageUI(); lvDock(); return; }
  try {
    const s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 8, max: 10 }, width: { max: 1280 } }, audio: false });
    LV.screen = s; s.getVideoTracks()[0].onended = () => { if (LV.screen === s) lvScreen(); };
    if (!LV.cyV) LV.cyV = lvCycler(2);
    if (LV.curQ === 'audio') LV.curQ = 'low';
    lvSend({ k: 'pub', a: LV.micOn, v: true, q: LV.curQ }); lvStageUI(); lvDock();
  } catch (_) { /* cancelled */ }
}

/* ---------- whiteboard ---------- */
function lvBoardInit() {
  const cv = $('#lvBoard'); if (!cv) return;
  const pt = e => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1000, Math.round((e.clientX - r.left) / r.width * 1000))), Math.max(0, Math.min(1000, Math.round((e.clientY - r.top) / r.height * 1000)))]; };
  let cur = null;
  const flush = () => { if (!cur || cur.p.length < 2) return; const p = cur.p.slice(); cur.p = p.slice(-2); const m = { c: cur.c, w: cur.w, p }; lvSend(Object.assign({ k: 'bs' }, m)); LV.strokes.push(m); };
  cv.addEventListener('pointerdown', e => { if (!LV.host || !LV.on) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); const [x, y] = pt(e); cur = { c: LV.tool.c, w: LV.tool.c === 5 ? 26 : [3, 6, 11][LV.tool.w], p: [x, y, x + 1, y + 1], t: Date.now() }; lvStroke({ c: cur.c, w: cur.w, p: cur.p }, false); LV.bt = setInterval(flush, 90); });
  cv.addEventListener('pointermove', e => { if (!cur) return; const [x, y] = pt(e), n = cur.p.length, px = cur.p[n - 2], py = cur.p[n - 1]; if (Math.abs(x - px) + Math.abs(y - py) < 3) return; lvStroke({ c: cur.c, w: cur.w, p: [px, py, x, y] }, false); cur.p.push(x, y); if (cur.p.length > 360) flush(); });
  const end = () => { if (!cur) return; flush(); cur = null; clearInterval(LV.bt); };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  new ResizeObserver(() => lvBoardFit()).observe($('#lvStage'));
}
function lvBoardFit() {
  const w = $('#lvBW'), cv = $('#lvBoard'), st = $('#lvStage'); if (!w || !cv || w.hidden) return;
  const r = st.getBoundingClientRect(), pad = LV.host ? 70 : 20; let W = Math.min(r.width - 20, (r.height - pad) * 4 / 3), H = W * 3 / 4;
  const dpr = Math.min(2, window.devicePixelRatio || 1); cv.style.width = W + 'px'; cv.style.height = H + 'px';
  if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); lvBoardRedraw(); }
  const tl = $('#lvTools'); if (tl) { tl.hidden = !LV.host; if (LV.host) tl.innerHTML = LV_COLS.map((c, i) => `<button class="${LV.tool.c === i ? 'on' : ''}" data-lv="col" data-i="${i}" style="--c:${c}" aria-label="${i === 5 ? 'Eraser' : 'Colour'}">${i === 5 ? '⌫' : ''}</button>`).join('') + `<button data-lv="wid" aria-label="Pen size">${['·', '•', '●'][LV.tool.w]}</button><button data-lv="clear" aria-label="Clear board">${lvIc('trash', 16)}</button>`; }
}
function lvStroke(s, remote) {
  const cv = $('#lvBoard'); if (!cv) return; const g = cv.getContext('2d'), k = cv.width / 1000, p = s.p;
  if (remote) LV.strokes.push(s);
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = LV_COLS[s.c] || '#fff'; g.lineWidth = Math.max(1, (s.w || 4) * k * .9);
  g.beginPath(); g.moveTo(p[0] * k, p[1] * k); for (let i = 2; i + 1 < p.length; i += 2) g.lineTo(p[i] * k, p[i + 1] * k); g.stroke();
}
function lvBoardRedraw() { const cv = $('#lvBoard'); if (!cv) return; const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); LV.strokes.forEach(s => lvStroke(s, false)); }

/* ---------- people (teacher) ---------- */
function lvPeople() {
  LV.sheet = 'people';
  const me = LV.you.id, rows = LV.members.filter(m => m.id !== me);
  cxSheet(`<h3>In this class · ${LV.count}</h3><p class="muted small" style="margin-bottom:10px">Learners are muted. Give the stage to one learner at a time to let them speak (audio only).</p>
  <div class="lv-people">${rows.length ? rows.map(m => `<div class="lv-pr ${m.hand ? 'hand' : ''}"><span class="av">${esc(String(m.name).slice(0, 1).toUpperCase())}</span><div><b>${esc(m.name)}${m.host ? ' · teacher' : ''}</b><small>${m.stage ? 'On stage' : m.hand ? '✋ Hand up' : 'Listening'}</small></div>${m.host ? '' : m.stage ? `<button class="btn btn-soft btn-sm" data-lv="unstage-host">Take back</button>` : `<button class="btn ${m.hand ? 'btn-primary' : 'btn-soft'} btn-sm" data-lv="give" data-id="${esc(m.id)}">Give stage</button><button class="btn btn-soft btn-sm" data-lv="kick" data-id="${esc(m.id)}" aria-label="Remove">✕</button>`}</div>`).join('') : '<p class="muted">Nobody else is here yet.</p>'}</div>`);
}
function lvQualitySheet() {
  LV.sheet = 'q';
  const row = (k, l, n) => `<button class="lv-opt ${(LV.auto ? 'auto' : LV.q) === k ? 'on' : ''}" data-lv="setq" data-q="${k}"><b>${l}</b><small>${n}</small></button>`;
  cxSheet(`<h3>Quality and data</h3><p class="muted small" style="margin-bottom:10px">Auto lowers quality by itself when your upload is weak, and raises it when it recovers. Sound is always protected first.</p><div class="lv-opts">${row('auto', 'Auto (recommended)', 'Adjusts to your network')}${LV_ORDER.map(q => row(q, LV_TIERS[q].label, LV_TIERS[q].note + ' per learner watching')).join('')}</div>`);
}
function lvDataSheet() {
  LV.sheet = 'data';
  cxSheet(`<h3>Your data use</h3><div class="lv-big">${lvMb(LV.rx + LV.tx)}</div><p class="muted small">Used in this class so far.${LV.wantVideo && LV.mode !== 'AUDIO' ? ' Switch to <b>Audio only</b> to use roughly 11 MB an hour.' : ''}</p>${LV.host ? '' : `<div class="lv-opts" style="margin-top:12px">${LV.mode === 'AUDIO' ? '' : `<button class="lv-opt ${LV.wantVideo ? '' : 'on'}" data-lv="audioonly"><b>Audio only</b><small>Saves the most data</small></button><button class="lv-opt ${LV.wantVideo ? 'on' : ''}" data-lv="videoon"><b>Audio and video</b><small>See the teacher and board</small></button>`}</div>`}`);
}

/* ---------- clicks ---------- */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-lv]'); if (!el || !LV.on && !LV.ended && el.dataset.lv !== 'close') return;
  const k = el.dataset.lv;
  try {
    switch (k) {
      case 'leave': if (LV.host && LV.pubOn) { const ok = await confirmSheet('Leave the class?', 'The class keeps running, but nobody can hear you. Use End to finish it for everyone.', 'Leave', 'Stay'); if (!ok) return; } lvLeave(); break;
      case 'close': lvTeardown(); lvHide(); break;
      case 'start': await lvPubStart(); break;
      case 'mic': LV.micOn = !LV.micOn; lvSend({ k: 'pub', a: LV.micOn, v: lvVideoOn(), q: LV.curQ }); lvDock(); lvStageUI(); break;
      case 'cam': LV.camOn = !LV.camOn; if (LV.camOn && !LV.camStream) { try { const s = await navigator.mediaDevices.getUserMedia({ video: true }); LV.camStream = s; LV.cyV = LV.cyV || lvCycler(2); } catch (_) { LV.camOn = false; toast('Camera is blocked.', 'err'); } } else if (LV.camOn && !LV.cyV) LV.cyV = lvCycler(2); if (LV.camOn && LV.curQ === 'audio') lvSetQ('low', false); lvSend({ k: 'pub', a: LV.micOn, v: lvVideoOn(), q: LV.curQ }); lvStageUI(); lvDock(); break;
      case 'screen': await lvScreen(); break;
      case 'board': LV.view = LV.view === 'board' ? 'cam' : 'board'; lvSend({ k: 'view', v: LV.view }); lvStageUI(); lvDock(); break;
      case 'quality': lvQualitySheet(); break;
      case 'setq': { const q = el.dataset.q; if (q === 'auto') { LV.auto = true; LV.q = LV.curQ === 'audio' ? 'low' : LV.curQ; } else { lvSetQ(q, false); } cxShut(); LV.sheet = ''; lvDock(); toast(q === 'auto' ? 'Auto quality on' : LV_TIERS[q].label, 'ok'); break; }
      case 'people': lvPeople(); break;
      case 'give': lvSend({ k: 'stage', userId: el.dataset.id }); cxShut(); LV.sheet = ''; toast('Stage given', 'ok'); break;
      case 'unstage-host': lvSend({ k: 'stage', userId: '' }); break;
      case 'unstage': if (LV.pubOn) lvPubStop(true); lvSend({ k: 'stage', userId: '' }); break;
      case 'kick': { const ok = await confirmSheet('Remove this learner?', 'They are removed from this live class only.', 'Remove', 'Cancel'); if (ok) lvSend({ k: 'kick', userId: el.dataset.id }); break; }
      case 'end': { const ok = await confirmSheet('End the class for everyone?', 'Learners will be told the class has ended.', 'End class', 'Keep going'); if (!ok) return; try { await cxApi('/school-live/' + LV.id + '/status', { method: 'POST', body: { status: 'ENDED' } }); } catch (x) { lvSend({ k: 'end' }); } LV.ended = true; lvLeave(); toast('Class ended', 'ok'); break; }
      case 'hand': LV.hand = !LV.hand; lvSend({ k: 'hand', on: LV.hand }); lvDock(); toast(LV.hand ? 'Hand raised. The teacher can see it.' : 'Hand lowered', 'ok'); break;
      case 'react': { LV.sheet = 'r'; const f = $('#lvDock'); const old = f.querySelector('.lv-react'); if (old) { old.remove(); return; } f.insertAdjacentHTML('afterbegin', `<div class="lv-react">${LV_EMOJI.map(x => `<button data-lv="emo" data-e="${x}">${x}</button>`).join('')}</div>`); break; }
      case 'emo': lvSend({ k: 'react', e: el.dataset.e }); lvFloat(el.dataset.e); { const o = $('#lvDock .lv-react'); if (o) o.remove(); } break;
      case 'vid': lvVideoPref(!LV.wantVideo); lvBan(LV.wantVideo ? 'Video on' : 'Audio only. Using very little data.'); break;
      case 'audioonly': lvVideoPref(false); cxShut(); break;
      case 'videoon': lvVideoPref(true); cxShut(); break;
      case 'data': lvDataSheet(); break;
      case 'col': LV.tool.c = +el.dataset.i; lvBoardFit(); break;
      case 'wid': LV.tool.w = (LV.tool.w + 1) % 3; lvBoardFit(); break;
      case 'clear': LV.strokes = []; lvBoardRedraw(); lvSend({ k: 'bc' }); break;
    }
  } catch (err) { toast(err.message || 'Something went wrong', 'err'); }
});
addEventListener('popstate', () => { if (LV.on && !LV.leaving) { history.pushState({ lv: 1 }, ''); lvBan('Tap the exit button to leave the class.'); } });
addEventListener('pagehide', () => { if (LV.on) { try { LV.ws && LV.ws.close(); } catch (_) {} } });

window.SFLive = { open: lvOpen, supported: lvOk };
})();
