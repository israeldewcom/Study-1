/* ==========================================================================================================
   ChangeX Arena Calls (calls.js)
   WhatsApp / Google Meet style group video and voice calls: ringing, everyone sees and hears everyone,
   chat, emoji reactions, raise hand, screen share, host controls, push notifications for incoming calls.

   Media goes phone to phone (WebRTC). The ChangeX Arena server only introduces people (signalling on /ws/call),
   carries the chat and rings phones (web push / Android push). Needs the app bridge window.SAC that
   index.html provides: { api, toast, base, user, shareUrl }.
========================================================================================================== */
(function () {
  'use strict';
  if (window.StudyCalls) return;

  const SAC = () => window.SAC || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (m, k) => { try { SAC().toast && SAC().toast(m, k); } catch (_) {} };
  const api = (path, o) => SAC().api('/calls' + path, o);
  const LSget = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } };
  const LSset = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const initials = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join('').toUpperCase() || '?';
  const hue = (s) => { let h = 0; String(s || '').split('').forEach((c) => { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return h % 360; };
  const fmt = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(x).padStart(2, '0'); };
  const supported = () => !!(window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.WebSocket);

  /* ---------------------------------------------------------------- icons */
  const I = {
    mic: '<svg viewBox="0 0 24 24"><path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11z"/></svg>',
    micOff: '<svg viewBox="0 0 24 24"><path d="M19 11a7 7 0 0 1-1.1 3.8l-1.5-1.5A5 5 0 0 0 17 11h2zM15 10.2V6a3 3 0 0 0-5.9-.8L15 11v-.8zM4.3 3 3 4.3l6 6V11a3 3 0 0 0 4.4 2.6l1.5 1.5A5 5 0 0 1 7 11H5a7 7 0 0 0 6 6.9V21h2v-3.1c1-.1 1.9-.5 2.7-1l4 4 1.3-1.3L4.3 3z"/></svg>',
    cam: '<svg viewBox="0 0 24 24"><path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z"/></svg>',
    camOff: '<svg viewBox="0 0 24 24"><path d="M21 6.5l-4 4V7a1 1 0 0 0-1-1H9.8l11.2 11.2V6.5zM3.3 2 2 3.3 4.7 6H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12c.2 0 .4 0 .5-.1L19.7 21l1.3-1.3L3.3 2z"/></svg>',
    flip: '<svg viewBox="0 0 24 24"><path d="M20 4h-3.2L15 2H9L7.2 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm-8 13a5 5 0 0 1-4.6-3H9l-2.5-3L4 14h1.5A7 7 0 0 0 12 19v-2zm0-10v2a5 5 0 0 1 4.6 3H15l2.5 3L20 12h-1.5A7 7 0 0 0 12 7z"/></svg>',
    chat: '<svg viewBox="0 0 24 24"><path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z"/></svg>',
    more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
    end: '<svg viewBox="0 0 24 24"><path d="M12 9c-1.6 0-3.1.3-4.6.7v3.1c0 .4-.2.7-.6.9-.9.5-1.7 1-2.4 1.7-.2.2-.4.3-.7.3s-.5-.1-.7-.3L.3 13.7a1 1 0 0 1-.3-.7c0-.3.1-.5.3-.7C3.3 9.4 7.4 8 12 8s8.700 1.400 11.700 4.300c.2.2.3.4.3.7s-.1.5-.3.7l-2.700 2.700c-.2.200-.4.300-.7.300s-.5-.1-.7-.3c-.7-.7-1.500-1.200-2.400-1.700a1 1 0 0 1-.6-.9V9.700C15.100 9.300 13.600 9 12 9z"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M6.6 10.8a15 15 0 0 0 6.6 6.600l2.200-2.200a1 1 0 0 1 1-.25c1.100.4 2.300.6 3.600.6a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.500a1 1 0 0 1 1 1c0 1.300.2 2.500.6 3.600a1 1 0 0 1-.25 1l-2.250 2.200z"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg>',
    smile: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-3.500 7a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3zm7 0a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3zM12 18c-2.300 0-4.300-1.400-5.100-3.500h10.200C16.300 16.600 14.300 18 12 18z"/></svg>',
    users: '<svg viewBox="0 0 24 24"><path d="M16 11a3 3 0 1 0-3-3 3 3 0 0 0 3 3zm-8 0a3 3 0 1 0-3-3 3 3 0 0 0 3 3zm0 2c-2.300 0-7 1.200-7 3.500V19h14v-2.500C15 14.200 10.300 13 8 13zm8 0c-.3 0-.6 0-1 .1 1.200.8 2 2 2 3.400V19h6v-2.500c0-2.300-4.700-3.500-7-3.500z"/></svg>',
    hand: '<svg viewBox="0 0 24 24"><path d="M21 7a1.500 1.500 0 0 0-3 0v-2a1.500 1.500 0 0 0-3 0V4a1.500 1.500 0 0 0-3 0v1a1.500 1.500 0 0 0-3 0v8l-1.700-2.300a1.600 1.600 0 0 0-2.400-.1c-.5.500-.6 1.300-.2 1.900L9 18c1.100 2.200 3.300 3.500 5.700 3.500H15a6 6 0 0 0 6-6V7z"/></svg>',
    screen: '<svg viewBox="0 0 24 24"><path d="M20 3H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h6v2H8v2h8v-2h-2v-2h6a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-7 11.500V12c-2.500 0-4.300.8-5.700 2.600.5-2.800 2.100-5.300 5.700-5.600V6.500L17 10.500l-4 4z"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M19 6.400 17.600 5 12 10.600 6.400 5 5 6.400 10.600 12 5 17.600 6.400 19 12 13.400 17.600 19 19 17.600 13.400 12z"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><path d="M18 8h-1V6a5 5 0 0 0-10 0v2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2zM9 6a3 3 0 0 1 6 0v2H9V6z"/></svg>',
    link: '<svg viewBox="0 0 24 24"><path d="M3.900 12a3.100 3.100 0 0 1 3.100-3.100h4V7H7a5 5 0 0 0 0 10h4v-1.900H7A3.100 3.100 0 0 1 3.900 12zM8 13h8v-2H8v2zm9-6h-4v1.900h4a3.100 3.100 0 0 1 0 6.200h-4V17h4a5 5 0 0 0 0-10z"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M20 11H7.800l5.600-5.600L12 4l-8 8 8 8 1.400-1.400L7.800 13H20z"/></svg>',
    data: '<svg viewBox="0 0 24 24"><path d="M12 2 4 5v6c0 5 3.400 9.700 8 11 4.600-1.300 8-6 8-11V5l-8-3zm-1 14-4-4 1.400-1.400L11 13.200l4.600-4.600L17 10l-6 6z"/></svg>',
  };

  /* ---------------------------------------------------------------- styles */
  const CSS = `
#saCall,#saPill,#saAsk,#saNotif{--sa-green:#25D366;--sa-red:#E5432F;font-family:inherit;-webkit-tap-highlight-color:transparent}
#saCall{position:fixed;inset:0;z-index:300;background:#0A0C1E;color:#fff;display:none;overflow:hidden;height:100vh;height:100dvh;user-select:none;-webkit-user-select:none}
#saCall.on{display:block}
#saCall svg{width:26px;height:26px;fill:currentColor;display:block}
:where(#saCall) button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;padding:0}
.sa-scr{position:absolute;inset:0;display:none;flex-direction:column}
.sa-scr.on{display:flex}
/* incoming + outgoing + lobby + ended full screens */
.sa-full{background:radial-gradient(900px 600px at 20% -10%,rgba(35,56,230,.65),transparent 60%),radial-gradient(700px 500px at 100% 110%,rgba(122,92,255,.5),transparent 60%),#0A0C1E;align-items:center;justify-content:space-between;text-align:center;padding:calc(48px + env(safe-area-inset-top,0px)) 24px calc(40px + env(safe-area-inset-bottom,0px))}
.sa-av{width:132px;height:132px;border-radius:50%;display:grid;place-items:center;font-size:2.8rem;font-weight:800;color:#fff;background:linear-gradient(135deg,hsl(var(--h),70%,52%),hsl(calc(var(--h) + 40),70%,42%));box-shadow:0 0 0 0 rgba(255,255,255,.25);position:relative;flex:none}
.sa-ringing .sa-av{animation:saPulse 1.8s infinite}
@keyframes saPulse{0%{box-shadow:0 0 0 0 rgba(255,255,255,.3)}100%{box-shadow:0 0 0 46px rgba(255,255,255,0)}}
.sa-who h2{margin:18px 0 6px;font-size:1.7rem;font-weight:800;letter-spacing:-.02em;line-height:1.15}
.sa-who p{margin:0;opacity:.78;font-size:1rem}
.sa-who small{display:block;margin-top:6px;opacity:.6;font-size:.86rem}
.sa-acts{display:flex;gap:56px;justify-content:center;align-items:flex-start}
.sa-act{display:flex;flex-direction:column;align-items:center;gap:10px;font-size:.88rem;opacity:.95}
.sa-round{width:72px;height:72px;border-radius:50%;display:grid;place-items:center;transition:transform .15s}
.sa-round:active{transform:scale(.92)}
.sa-round.green{background:var(--sa-green);color:#06361A;animation:saBounce 1.2s infinite}
.sa-round.red{background:var(--sa-red);color:#fff}
.sa-round svg{width:32px;height:32px}
@keyframes saBounce{50%{transform:translateY(-6px)}}
.sa-lobby{align-items:center;justify-content:flex-start;gap:14px;padding:calc(20px + env(safe-area-inset-top,0px)) 18px calc(24px + env(safe-area-inset-bottom,0px));overflow:auto}
.sa-lobby h2{margin:6px 0 0;font-size:1.35rem}
.sa-prev{position:relative;width:min(100%,520px);aspect-ratio:3/4;max-height:58vh;border-radius:22px;overflow:hidden;background:#151838;border:1px solid rgba(255,255,255,.12);flex:none}
.sa-prev video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform:scaleX(-1)}
.sa-prev .sa-av{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:96px;height:96px;font-size:2rem}
.sa-prev .sa-tg{position:absolute;left:0;right:0;bottom:12px;display:flex;gap:14px;justify-content:center}
.sa-lobby input{width:min(100%,520px);padding:13px 16px;border-radius:14px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:#fff;font:inherit;outline:0}
.sa-lobby input::placeholder{color:rgba(255,255,255,.5)}
.sa-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:14px 26px;border-radius:999px;font-weight:800;font-size:1rem;background:#fff;color:#15152B;min-width:160px}
.sa-btn.go{background:var(--sa-green);color:#06361A}
.sa-btn.ghost{background:rgba(255,255,255,.12);color:#fff}
.sa-row{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}
/* in call */
.sa-top{position:absolute;left:0;right:0;top:0;z-index:6;display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top,0px)) 12px 26px;background:linear-gradient(180deg,rgba(5,6,20,.75),transparent);pointer-events:none}
.sa-top>*{pointer-events:auto}
.sa-ib{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.12);backdrop-filter:blur(10px);flex:none}
.sa-ib svg{width:22px;height:22px}
.sa-ttl{min-width:0;flex:1}
.sa-ttl b{display:block;font-size:1.02rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sa-ttl span{font-size:.8rem;opacity:.8;display:flex;align-items:center;gap:6px}
.sa-net{display:inline-flex;align-items:flex-end;gap:2px;height:13px}
.sa-net i{width:3px;border-radius:2px;background:rgba(255,255,255,.3)}
.sa-net i:nth-child(1){height:4px}.sa-net i:nth-child(2){height:7px}.sa-net i:nth-child(3){height:10px}.sa-net i:nth-child(4){height:13px}
.sa-net[data-b="1"] i:nth-child(-n+1),.sa-net[data-b="2"] i:nth-child(-n+2),.sa-net[data-b="3"] i:nth-child(-n+3),.sa-net[data-b="4"] i{background:#4ADE9B}
.sa-net[data-b="1"] i:nth-child(1){background:#FF5A44}.sa-net[data-b="2"] i:nth-child(-n+2){background:#FFD54A}
.sa-stage{position:absolute;inset:0;background:#0A0C1E}
.sa-grid{position:absolute;inset:0;display:grid;gap:3px;padding:0;grid-auto-rows:1fr}
.sa-grid.cols1{grid-template-columns:1fr}.sa-grid.cols2{grid-template-columns:1fr 1fr}.sa-grid.cols3{grid-template-columns:repeat(3,1fr)}.sa-grid.cols4{grid-template-columns:repeat(4,1fr)}
.sa-grid.cols2 .sa-t.odd{grid-column:1/-1}
.sa-grid.duo{display:block;padding:0}
.sa-grid:not(.duo):not(.spot){padding-bottom:calc(92px + env(safe-area-inset-bottom,0px))}
.sa-who .sa-av{margin:0 auto}
.sa-grid.duo .sa-t{position:absolute;inset:0;border-radius:0}
.sa-grid.duo .sa-t.me{inset:auto;right:12px;bottom:calc(112px + env(safe-area-inset-bottom,0px));width:104px;height:148px;border-radius:16px;z-index:5;box-shadow:0 14px 30px -10px #000;border:2px solid rgba(255,255,255,.35);touch-action:none;cursor:grab}
.sa-grid:not(.duo) .sa-t.me{}
.sa-grid.spot{display:flex;flex-direction:column;gap:3px}
.sa-grid.spot .sa-t.big{flex:1;min-height:0}
.sa-grid.spot .sa-strip{display:flex;gap:3px;height:128px;flex:none;overflow-x:auto;padding-bottom:calc(96px + env(safe-area-inset-bottom,0px))}
.sa-grid.spot .sa-strip .sa-t{width:96px;height:128px;flex:none;border-radius:12px}
.sa-t{position:relative;overflow:hidden;background:#151838;border-radius:10px;min-height:0}
.sa-t video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000}
.sa-t.screen video{object-fit:contain}
.sa-t.me video{transform:scaleX(-1)}.sa-t.me.screen video,.sa-t.me.back video{transform:none}
.sa-t .sa-av{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:clamp(54px,34%,110px);height:auto;aspect-ratio:1;font-size:clamp(1.1rem,3.4vmin,2.3rem)}
.sa-t.novid video{opacity:0}
.sa-t:not(.novid) .sa-av{display:none}
.sa-t .nm{position:absolute;left:8px;bottom:8px;max-width:calc(100% - 16px);display:flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:rgba(5,6,20,.6);font-size:.78rem;font-weight:700;backdrop-filter:blur(8px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sa-t .nm svg{width:14px;height:14px;flex:none}
.sa-t .nm .off{color:#FF8A7A}
.sa-t .hd{position:absolute;right:8px;top:8px;font-size:1.3rem;animation:saBounce 1s infinite}
.sa-t.spk{box-shadow:inset 0 0 0 3px #4ADE9B}
.sa-grid.duo .sa-t.me .nm{display:none}
.sa-grid.duo .sa-t.me.solo{inset:0;width:auto;height:auto;border-radius:0;border:0;box-shadow:none;cursor:default}
.sa-grid.duo .sa-t.me.solo .nm{display:flex}
.sa-wait{position:absolute;left:0;right:0;top:34%;text-align:center;z-index:4;pointer-events:none;text-shadow:0 2px 12px #000}
.sa-wait b{display:block;font-size:1.3rem}.sa-wait span{opacity:.85;font-size:.95rem}
.sa-ban{position:absolute;left:12px;right:12px;top:calc(72px + env(safe-area-inset-top,0px));z-index:8;padding:11px 14px;border-radius:16px;background:rgba(255,227,71,.96);color:#15152B;font-weight:700;font-size:.85rem;text-align:center;display:none}
.sa-ban.on{display:block}
.sa-ban button{margin-left:10px;text-decoration:underline;font-weight:800}
.sa-float{position:absolute;inset:0;z-index:7;pointer-events:none;overflow:hidden}
.sa-float span{position:absolute;bottom:120px;display:flex;flex-direction:column;align-items:center;font-size:2.4rem;animation:saFloat 2.8s ease-out forwards}
.sa-float span small{font-size:.7rem;font-weight:700;background:rgba(5,6,20,.6);padding:2px 8px;border-radius:999px;margin-top:2px}
@keyframes saFloat{to{transform:translate(var(--dx,0),-420px) scale(1.4);opacity:0}}
.sa-bar{position:absolute;left:0;right:0;bottom:0;z-index:9;display:flex;justify-content:center;align-items:center;gap:12px;padding:16px 12px calc(16px + env(safe-area-inset-bottom,0px));background:linear-gradient(0deg,rgba(5,6,20,.85) 40%,transparent)}
.sa-cb{position:relative;width:56px;height:56px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.16);backdrop-filter:blur(12px);transition:transform .12s,background .15s;flex:none}
.sa-cb:active{transform:scale(.92)}
.sa-cb.off{background:#fff;color:#15152B}
.sa-cb.on{background:#fff;color:#2338E6}
.sa-cb.end{background:var(--sa-red);width:64px;height:56px;border-radius:28px}
.sa-cb em{position:absolute;top:-2px;right:-2px;min-width:20px;height:20px;border-radius:10px;background:#25D366;color:#06361A;font-style:normal;font-weight:800;font-size:.72rem;display:grid;place-items:center;padding:0 5px}
.sa-cb[hidden],.sa-cb em[hidden]{display:none}
@media(max-width:380px){.sa-bar{gap:8px}.sa-cb{width:50px;height:50px}.sa-cb.end{width:58px;height:50px}}
/* panels (chat, people, more) */
.sa-panel{position:absolute;z-index:12;left:0;right:0;bottom:0;height:78%;background:#fff;color:#15152B;border-radius:22px 22px 0 0;display:none;flex-direction:column;box-shadow:0 -20px 50px rgba(0,0,0,.5);user-select:text;-webkit-user-select:text}
.sa-panel.on{display:flex;animation:saUp .25s both}
@keyframes saUp{from{transform:translateY(40px);opacity:0}}
.sa-panel svg{width:22px;height:22px}
.sa-ph{display:flex;align-items:center;gap:8px;padding:14px 16px 10px;border-bottom:1px solid #E7E9F5}
.sa-ph b{flex:1;font-size:1.05rem}
.sa-ph button{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:#F1F3FF;color:#15152B}
.sa-msgs{flex:1;overflow:auto;padding:12px 14px;display:flex;flex-direction:column;gap:8px;background:#F6F7FD}
.sa-m{max-width:82%;padding:8px 12px;border-radius:16px;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.08);align-self:flex-start;word-break:break-word;white-space:pre-wrap;font-size:.95rem;line-height:1.35}
.sa-m.me{align-self:flex-end;background:#DCF8C6;border-bottom-right-radius:4px}
.sa-m:not(.me){border-bottom-left-radius:4px}
.sa-m b{display:block;font-size:.74rem;color:hsl(var(--h),60%,38%);margin-bottom:2px}
.sa-m time{display:block;text-align:right;font-size:.68rem;color:#7B7F9E;margin-top:2px}
.sa-m.sys{align-self:center;background:rgba(21,21,43,.08);box-shadow:none;font-size:.78rem;color:#4B4F85;padding:4px 12px}
.sa-in{display:flex;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));border-top:1px solid #E7E9F5;align-items:flex-end;background:#fff;position:relative}
.sa-in textarea{flex:1;resize:none;max-height:96px;min-height:44px;padding:11px 14px;border-radius:22px;border:1px solid #D8DBEE;background:#F6F7FD;font:inherit;font-size:.96rem;color:#15152B;outline:0}
.sa-in .sa-ib{background:#F1F3FF;color:#2338E6;width:44px;height:44px}
.sa-in .sa-ib.send{background:#2338E6;color:#fff}
.sa-emo{position:absolute;left:8px;right:8px;bottom:100%;display:none;grid-template-columns:repeat(8,1fr);gap:2px;padding:8px;background:#fff;border:1px solid #E1E4F5;border-radius:16px;box-shadow:0 -10px 30px rgba(0,0,0,.18);max-height:210px;overflow:auto}
.sa-emo.on{display:grid}
.sa-emo button{font-size:1.4rem;height:40px;border-radius:10px}
.sa-emo button:active{background:#EEF0FF}
.sa-off{padding:10px 14px;text-align:center;font-size:.85rem;color:#4B4F85;background:#FFF6C2}
.sa-list{flex:1;overflow:auto;padding:6px 12px 12px}
.sa-p{display:flex;align-items:center;gap:12px;padding:10px 4px;border-bottom:1px solid #EEF0FA}
.sa-p .sa-av{width:42px;height:42px;font-size:1rem;animation:none;box-shadow:none}
.sa-p .sa-av{flex:none}.sa-p>div:not(.sa-av){flex:1;min-width:0}.sa-p>div b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sa-p>div small{color:#7B7F9E}
.sa-p .st{display:flex;gap:6px;color:#7B7F9E}.sa-p .st svg{width:18px;height:18px}.sa-p .st .bad{color:#E5432F}
.sa-p .hc{font-size:.76rem;font-weight:800;padding:6px 10px;border-radius:999px;background:#F1F3FF;color:#2338E6}
.sa-p .hc.r{background:#FDE8E4;color:#C0341F}
.sa-hostbar{display:flex;gap:8px;flex-wrap:wrap;padding:10px 12px;border-bottom:1px solid #E7E9F5}
.sa-hostbar button{padding:8px 14px;border-radius:999px;font-weight:700;font-size:.82rem;background:#F1F3FF;color:#2338E6}
.sa-hostbar button.on{background:#2338E6;color:#fff}
.sa-menu{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:16px}
.sa-menu button{display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 6px;border-radius:18px;background:#F1F3FF;color:#15152B;font-size:.78rem;font-weight:700;text-align:center}
.sa-menu button.on{background:#2338E6;color:#fff}
.sa-menu button[hidden]{display:none}
.sa-menu button svg{width:26px;height:26px}
.sa-react{position:absolute;z-index:13;left:0;right:0;margin:0 auto;width:max-content;bottom:calc(92px + env(safe-area-inset-bottom,0px));display:none;gap:2px;padding:8px;border-radius:999px;background:rgba(20,22,60,.95);border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(14px);max-width:96vw;overflow-x:auto}
.sa-react.on{display:flex;animation:saUp .2s both}
.sa-react button{font-size:1.65rem;width:46px;height:46px;border-radius:50%;flex:none;transition:transform .12s}
.sa-react button:active{transform:scale(1.5)}
.sa-back{position:absolute;inset:0;z-index:11;background:rgba(0,0,0,.45);display:none}
.sa-back.on{display:block}
@media(min-width:900px){
  .sa-panel{left:auto;right:16px;bottom:96px;top:16px;height:auto;width:380px;border-radius:20px}
  .sa-grid.duo .sa-t.me{width:190px;height:130px}
}
.sa-pad{padding:22px;text-align:center}
.sa-end{justify-content:center;gap:16px}
.sa-end h2{margin:0;font-size:1.5rem}.sa-end p{margin:0;opacity:.8}
/* floating "call in progress" pill + ask sheet + notification banner */
#saPill{position:fixed;z-index:120;left:50%;transform:translateX(-50%);top:calc(10px + env(safe-area-inset-top,0px));display:none;align-items:center;gap:10px;padding:8px 8px 8px 16px;border-radius:999px;background:#15152B;color:#fff;box-shadow:0 14px 34px -10px rgba(0,0,0,.6);max-width:94vw;font-size:.86rem;font-weight:700}
#saPill.on{display:flex;animation:saUp .25s both}
#saPill i{width:9px;height:9px;border-radius:50%;background:#25D366;animation:saBounce 1s infinite;flex:none}
#saPill span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#saPill button{padding:8px 16px;border-radius:999px;background:#25D366;color:#06361A;font:inherit;font-weight:800;border:0;flex:none}
#saPill button.x{background:rgba(255,255,255,.14);color:#fff;padding:8px 12px}
#saAsk{position:fixed;inset:0;z-index:310;background:rgba(10,12,30,.6);display:none;align-items:flex-end;justify-content:center}
#saAsk.on{display:flex}
#saAsk .box{width:min(100%,480px);background:#fff;color:#15152B;border-radius:24px 24px 0 0;padding:22px 20px calc(22px + env(safe-area-inset-bottom,0px));animation:saUp .25s both}
#saAsk h3{margin:0 0 4px;font-size:1.2rem}#saAsk p{margin:0 0 16px;color:#5E6285;font-size:.92rem}
#saAsk .opts{display:grid;gap:10px}
#saAsk .opts button{display:flex;align-items:center;gap:14px;padding:14px 16px;border-radius:18px;background:#F1F3FF;font:inherit;font-weight:800;color:#15152B;text-align:left;border:0}
#saAsk .opts button svg{width:26px;height:26px;fill:#2338E6;flex:none}
#saAsk input{width:100%;box-sizing:border-box;padding:14px 16px;border-radius:14px;border:2px solid #D8DBEE;font:inherit;font-size:1.1rem;letter-spacing:.12em;text-transform:uppercase;text-align:center;margin-bottom:12px}
#saAsk .cancel{margin-top:10px;width:100%;padding:12px;background:none;border:0;font:inherit;font-weight:700;color:#5E6285}
#saNotif{position:fixed;z-index:119;left:12px;right:12px;bottom:calc(86px + env(safe-area-inset-bottom,0px));display:none;align-items:center;gap:12px;padding:12px 14px;border-radius:18px;background:#15152B;color:#fff;box-shadow:0 18px 40px -12px rgba(0,0,0,.6);max-width:520px;margin:0 auto;font-size:.88rem}
#saNotif.on{display:flex;animation:saUp .3s both}
#saNotif b{display:block}#saNotif span{opacity:.75;font-size:.8rem}
#saNotif button{padding:9px 16px;border-radius:999px;font:inherit;font-weight:800;border:0;background:#FFE347;color:#15152B;flex:none}
#saNotif button.x{background:none;color:#fff;opacity:.7;padding:9px 6px}
@media(prefers-reduced-motion:reduce){#saCall *,#saPill *{animation:none!important}}
`;

  /* ---------------------------------------------------------------- state */
  const EMOJIS = ['😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '🙂', '😉', '😊', '😍', '🥰', '😘', '😎', '🤩', '🥳', '🤔', '🤨', '😐', '😮', '😲', '😢', '😭', '😤', '😡', '🥺', '😴', '🤗', '🤝', '👍', '👎', '👏', '🙌', '🙏', '💪', '✌️', '👌', '👋', '✋', '❤️', '🧡', '💛', '💚', '💙', '💜', '🔥', '✨', '🎉', '💯', '✅', '❌', '📚', '✏️', '📝', '🧠', '💡', '⭐', '🏆', '🎓'];
  const REACTS = ['👍', '👏', '❤️', '😂', '😮', '🎉', '🙏', '🔥', '😢', '💯', '✋', '🤔'];
  let root = null, ctx = null;
  const C = newState();
  function newState() {
    return {
      mode: 'idle', call: null, ticket: '', wsPath: '/ws/call', ice: [], ws: null, me: null, peers: new Map(), links: new Map(),
      local: { stream: null, audio: null, video: null, screen: null, facing: 'user' }, micOn: true, camOn: true, dataSaver: false, handUp: false,
      chat: [], unread: 0, locked: false, chatOn: true, spot: '', leaving: false, retry: 0, t0: 0, ticketAt: 0, panel: '', maxPeers: 8,
      timers: {}, rtt: 0, quality: 4, lastWarn: 0, ended: false, wake: null, ringKind: '', video: true, pendingEnd: null, reactAt: 0,
    };
  }
  function resetState() { const keep = ctx; Object.assign(C, newState()); ctx = keep; }

  /* ---------------------------------------------------------------- tones */
  let actx = null, toneT = null, vibT = null;
  function audioCtx() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume().catch(() => {}); } catch (_) {} return actx; }
  function beep(freqs, ms, vol) {
    const a = audioCtx(); if (!a) return;
    const g = a.createGain(); g.gain.setValueAtTime(0, a.currentTime); g.gain.linearRampToValueAtTime(vol || 0.18, a.currentTime + 0.03); g.gain.setValueAtTime(vol || 0.18, a.currentTime + ms / 1000 - 0.05); g.gain.linearRampToValueAtTime(0, a.currentTime + ms / 1000);
    g.connect(a.destination);
    freqs.forEach((f) => { const o = a.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(g); o.start(); o.stop(a.currentTime + ms / 1000 + 0.02); });
  }
  function tone(kind) {
    stopTone();
    if (!kind) return;
    const play = () => {
      if (kind === 'in') { beep([440, 480], 420); setTimeout(() => beep([440, 480], 420), 620); try { navigator.vibrate && navigator.vibrate([420, 200, 420]); } catch (_) {} }
      else beep([425], 1000, 0.09);
    };
    play(); toneT = setInterval(play, kind === 'in' ? 3200 : 4000);
  }
  function stopTone() { clearInterval(toneT); toneT = null; try { navigator.vibrate && navigator.vibrate(0); } catch (_) {} }
  function blip(up) { beep(up ? [660, 880] : [660, 440], 160, 0.08); }

  /* ---------------------------------------------------------------- DOM */
  function build() {
    if (root) return;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    root = document.createElement('div'); root.id = 'saCall'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Call');
    root.innerHTML = `
      <div class="sa-scr sa-full sa-ringing" id="saIn"></div>
      <div class="sa-scr sa-lobby" id="saLobby"></div>
      <div class="sa-scr sa-full sa-end" id="saEnd"></div>
      <div class="sa-scr" id="saLive">
        <div class="sa-stage"><div class="sa-grid" id="saGrid"></div></div>
        <div class="sa-wait" id="saWait"></div>
        <div class="sa-top">
          <button class="sa-ib" id="saMin" aria-label="Back to the app">${I.back}</button>
          <div class="sa-ttl"><b id="saTitle">Call</b><span><i class="sa-net" id="saNet" data-b="4"><i></i><i></i><i></i><i></i></i><span id="saSub">Connecting…</span></span></div>
          <button class="sa-ib" id="saFlipTop" aria-label="Switch camera">${I.flip}</button>
        </div>
        <div class="sa-ban" id="saBan"></div>
        <div class="sa-float" id="saFloat"></div>
        <div class="sa-react" id="saReact">${REACTS.map((e) => `<button data-e="${e}" aria-label="React ${e}">${e}</button>`).join('')}</div>
        <div class="sa-bar" id="saBar">
          <button class="sa-cb" id="bCam" aria-label="Camera">${I.cam}</button>
          <button class="sa-cb" id="bMic" aria-label="Microphone">${I.mic}</button>
          <button class="sa-cb" id="bChat" aria-label="Chat">${I.chat}<em id="bChatN" hidden>0</em></button>
          <button class="sa-cb" id="bMore" aria-label="More">${I.more}</button>
          <button class="sa-cb end" id="bEnd" aria-label="Leave call">${I.end}</button>
        </div>
        <div class="sa-back" id="saBack"></div>
        <div class="sa-panel" id="saChat">
          <div class="sa-ph"><b>In-call chat</b><button data-close aria-label="Close">${I.close}</button></div>
          <div class="sa-off" id="saChatOff" hidden>The host switched chat off.</div>
          <div class="sa-msgs" id="saMsgs"></div>
          <div class="sa-in"><div class="sa-emo" id="saEmo">${EMOJIS.map((e) => `<button type="button" data-e="${e}">${e}</button>`).join('')}</div>
            <button class="sa-ib" id="saEmoBtn" aria-label="Emoji">${I.smile}</button>
            <textarea id="saTxt" rows="1" maxlength="500" placeholder="Message everyone in the call" enterkeyhint="send"></textarea>
            <button class="sa-ib send" id="saSend" aria-label="Send">${I.send}</button></div>
        </div>
        <div class="sa-panel" id="saPeople"><div class="sa-ph"><b id="saPeopleT">People</b><button data-close aria-label="Close">${I.close}</button></div><div class="sa-hostbar" id="saHostBar" hidden></div><div class="sa-list" id="saList"></div></div>
        <div class="sa-panel" id="saMore" style="height:auto;max-height:70%"><div class="sa-ph"><b>More</b><button data-close aria-label="Close">${I.close}</button></div>
          <div class="sa-menu" id="saMenu">
            <button data-a="react">${I.smile}React</button>
            <button data-a="hand" id="mHand">${I.hand}Raise hand</button>
            <button data-a="people">${I.users}People</button>
            <button data-a="flip">${I.flip}Flip camera</button>
            <button data-a="screen" id="mScreen">${I.screen}Share screen</button>
            <button data-a="saver" id="mSaver">${I.data}Data saver</button>
            <button data-a="invite" id="mInvite">${I.link}Invite</button>
          </div></div>
      </div>`;
    document.body.appendChild(root);
    const pill = document.createElement('div'); pill.id = 'saPill'; document.body.appendChild(pill);
    const ask = document.createElement('div'); ask.id = 'saAsk'; document.body.appendChild(ask);
    const nb = document.createElement('div'); nb.id = 'saNotif'; document.body.appendChild(nb);
    wire();
  }
  const scr = (id) => { $$('.sa-scr', root).forEach((s) => s.classList.toggle('on', s.id === id)); root.classList.add('on'); document.body.style.overflow = 'hidden'; };
  function hideRoot() { root.classList.remove('on'); $$('.sa-scr', root).forEach((s) => s.classList.remove('on')); if (!$$('.overlay,.screen').some((o) => !o.hidden && o.id !== 'saCall')) document.body.style.overflow = ''; }

  function avatar(name, cls) { return `<div class="sa-av ${cls || ''}" style="--h:${hue(name)}">${esc(initials(name))}</div>`; }

  function wire() {
    $('#saMin').onclick = () => { if (C.mode === 'call') { root.classList.remove('on'); showPill(true); } };
    $('#bMic').onclick = () => toggleMic();
    $('#bCam').onclick = () => toggleCam();
    $('#saFlipTop').onclick = () => flipCam();
    $('#bChat').onclick = () => openPanel('saChat');
    $('#bMore').onclick = () => openPanel('saMore');
    $('#bEnd').onclick = () => hangUp();
    $('#saBack').onclick = () => closePanels();
    $$('[data-close]', root).forEach((b) => (b.onclick = () => closePanels()));
    $('#saSend').onclick = sendChat;
    $('#saTxt').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); } });
    $('#saTxt').addEventListener('input', (e) => { e.target.style.height = 'auto'; e.target.style.height = Math.min(96, e.target.scrollHeight) + 'px'; });
    $('#saEmoBtn').onclick = () => $('#saEmo').classList.toggle('on');
    $('#saEmo').addEventListener('click', (e) => { const b = e.target.closest('[data-e]'); if (!b) return; const t = $('#saTxt'); t.value += b.dataset.e; t.focus(); });
    $('#saReact').addEventListener('click', (e) => { const b = e.target.closest('[data-e]'); if (!b) return; sendJSON({ k: 'react', e: b.dataset.e }); closePanels(); });
    $('#saMenu').addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; menu(b.dataset.a); });
    $('#saGrid').addEventListener('click', (e) => { const t = e.target.closest('.sa-t'); if (!t || t.classList.contains('me') && $('#saGrid').classList.contains('duo')) return; const id = t.dataset.id; C.spot = C.spot === id ? '' : id; layout(); });
    document.addEventListener('click', (e) => {
      const el = e.target.closest && e.target.closest('[data-call]'); if (!el) return;
      e.preventDefault(); e.stopPropagation(); handleTrigger(el);
    }, true);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { pollNow(); if (C.mode === 'call') wakeLock(); } });
    addEventListener('online', () => { if (C.mode === 'call' && (!C.ws || C.ws.readyState > 1)) reconnect(true); });
    addEventListener('resize', () => { if (C.mode === 'call') layout(); });
    addEventListener('beforeunload', () => { if (C.mode === 'call') { try { C.ws && C.ws.close(); } catch (_) {} } });
  }

  function openPanel(id) {
    closePanels(true);
    $('#' + id).classList.add('on'); $('#saBack').classList.add('on');
    if (id === 'saChat') { C.panel = 'chat'; C.unread = 0; badge(); renderChat(true); setTimeout(() => $('#saTxt').focus({ preventScroll: true }), 120); }
    if (id === 'saPeople') { C.panel = 'people'; renderPeople(); }
    if (id === 'saMore') { C.panel = 'more'; paintMenu(); }
  }
  function closePanels(keepBack) {
    ['saChat', 'saPeople', 'saMore'].forEach((i) => $('#' + i).classList.remove('on'));
    $('#saEmo').classList.remove('on'); $('#saReact').classList.remove('on');
    if (!keepBack) $('#saBack').classList.remove('on');
    C.panel = '';
  }
  function menu(a) {
    if (a === 'react') { closePanels(); $('#saReact').classList.add('on'); $('#saBack').classList.add('on'); return; }
    if (a === 'people') return openPanel('saPeople');
    if (a === 'hand') { C.handUp = !C.handUp; sendState(); paintMenu(); layout(); toast(C.handUp ? 'Your hand is up ✋' : 'Hand lowered'); return; }
    if (a === 'flip') { flipCam(); return; }
    if (a === 'screen') { toggleScreen(); closePanels(); return; }
    if (a === 'saver') { setDataSaver(!C.dataSaver); paintMenu(); return; }
    if (a === 'invite') { closePanels(); invite(); return; }
  }
  function paintMenu() {
    $('#mHand').classList.toggle('on', C.handUp);
    $('#mHand').lastChild.textContent = C.handUp ? 'Lower hand' : 'Raise hand';
    $('#mSaver').classList.toggle('on', C.dataSaver);
    $('#mScreen').hidden = !(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
    $('#mScreen').classList.toggle('on', !!C.local.screen);
    $('#mScreen').lastChild.textContent = C.local.screen ? 'Stop sharing' : 'Share screen';
    $('#mInvite').hidden = !(C.call && C.call.kind === 'MEETING');
  }

  /* ---------------------------------------------------------------- media */
  async function getMedia(wantVideo, facing) {
    const out = { stream: new MediaStream(), audio: null, video: null, warn: '' };
    try {
      const a = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
      out.audio = a.getAudioTracks()[0]; out.stream.addTrack(out.audio);
    } catch (e) { out.warn = 'Microphone is blocked. You can listen but others cannot hear you.'; }
    if (wantVideo) {
      try {
        const v = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing || 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 30 } } });
        out.video = v.getVideoTracks()[0]; out.stream.addTrack(out.video);
      } catch (e) { out.warn = (out.warn ? out.warn + ' ' : '') + 'Camera is blocked. You are joining with voice only.'; }
    }
    return out;
  }
  function releaseMedia() {
    const L = C.local;
    [L.audio, L.video, ...(L.screen ? L.screen.getTracks() : [])].forEach((t) => { try { t && t.stop(); } catch (_) {} });
    L.stream = L.audio = L.video = L.screen = null;
  }

  async function toggleMic() {
    const L = C.local;
    if (!L.audio) { try { const m = await getMedia(false); if (m.audio) { L.audio = m.audio; L.stream.addTrack(m.audio); await eachLink((l) => l.at.sender.replaceTrack(m.audio)); C.micOn = true; } else return toast(m.warn || 'Microphone is blocked.', 'err'); } catch (_) { return; } }
    else { C.micOn = !C.micOn; L.audio.enabled = C.micOn; }
    sendState(); paintBar(); layout();
  }
  async function toggleCam() {
    const L = C.local;
    if (L.video && C.camOn) {
      C.camOn = false; try { L.video.stop(); } catch (_) {}
      try { L.stream.removeTrack(L.video); } catch (_) {}
      L.video = null; await eachLink((l) => l.vt.sender.replaceTrack(null));
    } else {
      try {
        const m = await getMedia(true, L.facing); if (!m.video) return toast('Camera is blocked. Allow it in your browser settings.', 'err');
        if (m.audio) { try { m.audio.stop(); } catch (_) {} }
        L.video = m.video; L.stream.addTrack(m.video); C.camOn = true;
        await eachLink((l) => l.vt.sender.replaceTrack(m.video)); applyEncodings();
      } catch (_) { return; }
    }
    sendState(); paintBar(); layout();
  }
  async function flipCam() {
    const L = C.local; if (!L.video) return toast('Turn your camera on first.');
    const next = L.facing === 'user' ? 'environment' : 'user';
    try {
      const v = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: next }, width: { ideal: 640 }, height: { ideal: 480 } } });
      const t = v.getVideoTracks()[0];
      try { L.stream.removeTrack(L.video); L.video.stop(); } catch (_) {}
      L.video = t; L.facing = next; L.stream.addTrack(t);
      await eachLink((l) => l.vt.sender.replaceTrack(t)); layout();
    } catch (_) { toast('This device has only one camera.'); }
  }
  async function toggleScreen() {
    const L = C.local;
    if (L.screen) return stopScreen();
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 12, max: 15 } }, audio: false });
      L.screen = s; const t = s.getVideoTracks()[0]; t.onended = () => stopScreen();
      for (const l of C.links.values()) l.st = l.pc.addTrack(t, s);
      sendState(); layout(); toast('You are sharing your screen');
    } catch (_) { /* cancelled */ }
  }
  function stopScreen() {
    const L = C.local; if (!L.screen) return;
    for (const l of C.links.values()) { try { if (l.st) l.pc.removeTrack(l.st); } catch (_) {} l.st = null; }
    L.screen.getTracks().forEach((t) => { try { t.stop(); } catch (_) {} }); L.screen = null; sendState(); layout();
  }
  function eachLink(fn) { return Promise.all([...C.links.values()].map((l) => Promise.resolve().then(() => fn(l)).catch(() => {}))); }
  function setDataSaver(on) {
    C.dataSaver = on;
    for (const l of C.links.values()) { try { l.vt.direction = on ? 'sendonly' : 'sendrecv'; } catch (_) {} }
    for (const p of C.peers.values()) { const v = p.camEl; if (v) v.style.display = on ? 'none' : ''; }
    layout(); toast(on ? 'Data saver on: you stop receiving other people’s video' : 'Data saver off');
  }
  function applyEncodings() {
    const n = C.links.size + 1;
    let bitrate = n <= 2 ? 900000 : n <= 4 ? 450000 : 250000, scale = n <= 2 ? 1 : n <= 4 ? 1.5 : 2, fps = n <= 2 ? 24 : n <= 4 ? 20 : 15;
    // Weak network: send a smaller, calmer picture so it stays sharp instead of turning into blocks.
    if (C.quality <= 2) { scale = Math.max(scale, 2); fps = Math.min(fps, 15); bitrate = Math.min(bitrate, 300000); }
    for (const l of C.links.values()) {
      try {
        const s = l.vt.sender; if (!s.track) continue; const p = s.getParameters(); if (!p.encodings || !p.encodings.length) p.encodings = [{}];
        p.encodings[0].maxBitrate = C.quality <= 1 ? Math.min(bitrate, 200000) : bitrate; try { p.degradationPreference = 'maintain-resolution'; } catch (_) {} p.encodings[0].scaleResolutionDownBy = scale; p.encodings[0].maxFramerate = fps;
        s.setParameters(p).catch(() => {});
      } catch (_) {}
    }
  }

  /* ---------------------------------------------------------------- peer links (WebRTC, "perfect negotiation") */
  function makeLink(peer, initiator) {
    killLink(peer.id);
    const pc = new RTCPeerConnection({ iceServers: C.ice, bundlePolicy: 'max-bundle' });
    const L = C.local;
    const link = { id: peer.id, pc, polite: String(C.me.id) > String(peer.id), makingOffer: false, ignore: false, hasRemote: false, initiator, streams: new Map(), fallback: null, queue: [], at: null, vt: null, st: null, down: null };
    link.at = pc.addTransceiver(L.audio || 'audio', { direction: 'sendrecv', streams: [L.stream] });
    link.vt = pc.addTransceiver(L.video || 'video', { direction: C.dataSaver ? 'sendonly' : 'sendrecv', streams: [L.stream] });
    if (L.screen) { try { link.st = pc.addTrack(L.screen.getVideoTracks()[0], L.screen); } catch (_) {} }
    pc.onicecandidate = (e) => { if (e.candidate) sendJSON({ k: 'sig', to: peer.id, d: { candidate: e.candidate } }); };
    pc.onnegotiationneeded = async () => {
      if (!link.initiator && !link.hasRemote) return;
      try { link.makingOffer = true; await pc.setLocalDescription(); sendJSON({ k: 'sig', to: peer.id, d: { description: pc.localDescription } }); }
      catch (_) { /* a newer negotiation will follow */ } finally { link.makingOffer = false; }
    };
    pc.ontrack = (e) => {
      let s = e.streams && e.streams[0];
      if (!s) { link.fallback = link.fallback || new MediaStream(); link.fallback.addTrack(e.track); s = link.fallback; }
      link.streams.set(s.id, s);
      e.track.onunmute = () => layout();
      s.onremovetrack = () => { if (!s.getTracks().length) { link.streams.delete(s.id); assignStreams(peer.id); } };
      assignStreams(peer.id);
    };
    pc.oniceconnectionstatechange = () => {
      const st = pc.iceConnectionState;
      if (st === 'connected' || st === 'completed') { clearTimeout(link.down); if (!C.t0) { C.t0 = Date.now(); } paintSub(); applyEncodings(); }
      if (st === 'failed') { try { pc.restartIce(); } catch (_) {} }
      if (st === 'disconnected') { clearTimeout(link.down); link.down = setTimeout(() => { if (pc.iceConnectionState === 'disconnected') { try { pc.restartIce(); } catch (_) {} } }, 4000); }
    };
    C.links.set(peer.id, link); peer.link = link;
    return link;
  }
  async function onSignal(from, d) {
    const peer = C.peers.get(from); if (!peer) return;
    const link = peer.link || makeLink(peer, false);
    const pc = link.pc;
    try {
      if (d.description) {
        const collision = d.description.type === 'offer' && (link.makingOffer || pc.signalingState !== 'stable');
        link.ignore = !link.polite && collision; if (link.ignore) return;
        await pc.setRemoteDescription(d.description); link.hasRemote = true;
        for (const c of link.queue.splice(0)) { try { await pc.addIceCandidate(c); } catch (_) {} }
        if (d.description.type === 'offer') { await pc.setLocalDescription(); sendJSON({ k: 'sig', to: from, d: { description: pc.localDescription } }); }
      } else if (d.candidate) {
        if (!pc.remoteDescription) link.queue.push(d.candidate);
        else { try { await pc.addIceCandidate(d.candidate); } catch (e) { if (!link.ignore) { /* stale candidate */ } } }
      }
    } catch (_) { /* the other side will retry through ICE restart */ }
  }
  function killLink(id) {
    const l = C.links.get(id); if (!l) return;
    clearTimeout(l.down); try { l.pc.onicecandidate = l.pc.ontrack = l.pc.onnegotiationneeded = l.pc.oniceconnectionstatechange = null; l.pc.close(); } catch (_) {}
    C.links.delete(id); const p = C.peers.get(id); if (p) { p.link = null; p.camStream = p.screenStream = null; }
  }
  function assignStreams(id) {
    const p = C.peers.get(id); if (!p || !p.link) return;
    let cam = null, screen = null;
    for (const s of p.link.streams.values()) {
      if (p.sid && s.id === p.sid) screen = s;
      else if (!cam && (s.getAudioTracks().length || s === p.link.fallback || s.getVideoTracks().length)) cam = s;
      else if (!screen && cam && s !== cam) screen = s;
    }
    p.camStream = cam; p.screenStream = p.screen ? screen : null; layout();
  }

  /* ---------------------------------------------------------------- tiles + layout */
  const tiles = new Map(); // key -> element
  function tileFor(key, name, cls) {
    let t = tiles.get(key);
    if (!t) {
      t = document.createElement('div'); t.className = 'sa-t ' + (cls || ''); t.dataset.id = key;
      t.innerHTML = `<video playsinline autoplay></video>${avatar(name)}<div class="nm"></div>`;
      tiles.set(key, t);
    }
    return t;
  }
  function paintTile(t, o) {
    t.classList.toggle('novid', !o.showVideo);
    t.classList.toggle('spk', !!o.speaking);
    const v = $('video', t);
    if (v.srcObject !== o.stream) { v.srcObject = o.stream || null; if (o.stream) v.play().catch(() => {}); }
    v.muted = !!o.mute;
    const nm = $('.nm', t);
    const html = `${o.micOff ? `<span class="off">${I.micOff}</span>` : ''}${esc(o.label)}`;
    if (nm.dataset.h !== html) { nm.innerHTML = html; nm.dataset.h = html; }
    let hd = $('.hd', t);
    if (o.hand && !hd) { hd = document.createElement('div'); hd.className = 'hd'; hd.textContent = '✋'; t.appendChild(hd); } else if (!o.hand && hd) hd.remove();
  }
  function layout() {
    if (C.mode !== 'call' || !root) return;
    const grid = $('#saGrid'); const L = C.local;
    const list = []; // {key, el}
    const meKey = 'me';
    const meT = tileFor(meKey, C.me.name, 'me');
    meT.classList.toggle('back', L.facing === 'environment');
    paintTile(meT, { stream: L.stream, showVideo: !!(L.video && C.camOn), mute: true, label: 'You', micOff: !C.micOn, hand: C.handUp, speaking: false });
    $('.sa-av', meT).outerHTML = avatar(C.me.name);
    const used = new Set([meKey]);
    const remote = [];
    for (const p of C.peers.values()) {
      if (p.screen && p.screenStream) {
        const k = p.id + ':screen'; const t = tileFor(k, p.name, 'screen'); used.add(k);
        paintTile(t, { stream: p.screenStream, showVideo: true, mute: true, label: p.name + ' (screen)', micOff: false });
        remote.push({ key: k, el: t, screen: true });
      }
      const t = tileFor(p.id, p.name, ''); used.add(p.id); p.camEl = $('video', t);
      paintTile(t, { stream: p.camStream, showVideo: !!(p.cam && p.camStream && !C.dataSaver), mute: false, label: p.name, micOff: !p.mic, hand: p.hand, speaking: p.speaking });
      remote.push({ key: p.id, el: t });
    }
    if (L.screen) { const k = 'me:screen'; const t = tileFor(k, 'You', 'screen me'); used.add(k); paintTile(t, { stream: L.screen, showVideo: true, mute: true, label: 'Your screen', micOff: false }); remote.unshift({ key: k, el: t, screen: true }); }
    for (const [k, el] of [...tiles]) if (!used.has(k)) { el.remove(); tiles.delete(k); }

    const n = remote.length;
    grid.className = 'sa-grid'; grid.style.gridTemplateColumns = ''; grid.innerHTML = '';
    const wide = innerWidth > innerHeight;
    const hostPeer = C.call && C.call.live && !(C.me && C.me.host) ? [...C.peers.values()].find((p) => p.host) : null;
    const spotKey = tiles.has(C.spot) ? C.spot : (remote.find((r) => r.screen) || {}).key || (C.spot === '' && hostPeer && C.noAutoSpot !== true && n >= 2 ? hostPeer.id : '');
    if (spotKey && n >= 1) {
      grid.classList.add('spot');
      const big = tiles.get(spotKey); big.classList.add('big'); grid.appendChild(big);
      const strip = document.createElement('div'); strip.className = 'sa-strip'; grid.appendChild(strip);
      [...remote.map((r) => r.el), meT].filter((e) => e !== big).forEach((e) => { e.classList.remove('big'); strip.appendChild(e); });
    } else if (n === 1) {
      grid.classList.add('duo'); const r = remote[0].el; r.classList.remove('big', 'odd'); grid.appendChild(r); grid.appendChild(meT); enablePip(meT);
    } else if (n === 0) {
      grid.classList.add('duo'); meT.classList.remove('big'); grid.appendChild(meT);
    } else {
      const all = [...remote.map((r) => r.el), meT]; const total = all.length;
      const cols = total <= 2 ? (wide ? 2 : 1) : total <= 4 ? 2 : total <= 6 ? (wide ? 3 : 2) : (wide ? 4 : 2);
      grid.classList.add('cols' + cols);
      all.forEach((e, i) => { e.classList.remove('big'); e.classList.toggle('odd', cols === 2 && total % 2 === 1 && i === total - 1); grid.appendChild(e); });
    }
    // Alone in the call: my camera fills the screen. As soon as someone joins, it shrinks to the small corner window.
    meT.classList.toggle('solo', n === 0);
    // Only the corner window (1 other person) may keep the spot the user dragged it to; every other layout starts clean.
    if (!(grid.classList.contains('duo') && n === 1)) meT.style.cssText = '';
    paintWait(); paintBar(); paintSub(); if (C.panel === 'people') renderPeople();
  }
  function paintWait() {
    const w = $('#saWait'); const n = C.peers.size; const call = C.call || {};
    if (n > 0) { w.innerHTML = ''; return; }
    if (call.mine && call.kind !== 'MEETING') w.innerHTML = `<b>${C.status ? esc(C.status) : call.kind === 'DIRECT' ? 'Calling ' + esc(call.title || '') + '…' : 'Ringing your class…'}</b><span>${esc(C.status ? '' : 'They will get a notification on their phones')}</span>`;
    else if (call.kind === 'MEETING') w.innerHTML = `<b>You are in</b><span>Waiting for others. Share the code <b style="display:inline;font-size:1em">${esc(call.code)}</b></span>`;
    else w.innerHTML = '<b>Connecting…</b>';
  }
  function paintBar() {
    const L = C.local;
    const mic = $('#bMic'), cam = $('#bCam');
    mic.classList.toggle('off', !C.micOn || !L.audio); mic.innerHTML = (C.micOn && L.audio ? I.mic : I.micOff);
    const camOn = !!(L.video && C.camOn);
    cam.classList.toggle('off', !camOn); cam.innerHTML = camOn ? I.cam : I.camOff;
    $('#saFlipTop').style.visibility = camOn ? 'visible' : 'hidden';
    $('#bChat').classList.toggle('on', C.panel === 'chat');
  }
  function paintSub() {
    const n = C.peers.size + 1; const el = $('#saSub'); if (!el) return;
    const t = C.t0 ? fmt((Date.now() - C.t0) / 1000) : (C.peers.size ? 'Connecting…' : 'Waiting');
    el.textContent = `${t} · ${n} ${n === 1 ? 'person' : 'people'}${C.locked ? ' · 🔒' : ''}${C.dataSaver ? ' · data saver' : ''}`;
    $('#saTitle').textContent = (C.call && C.call.title) || 'Call';
    $('#saNet').dataset.b = String(C.ws && C.ws.readyState === 1 ? C.quality : 0);
  }
  function enablePip(el) {
    if (el._pip) return; el._pip = true;
    let sx = 0, sy = 0, ox = 0, oy = 0, drag = false, moved = false;
    el.addEventListener('pointerdown', (e) => { drag = true; moved = false; sx = e.clientX; sy = e.clientY; const r = el.getBoundingClientRect(); ox = r.left; oy = r.top; el.setPointerCapture(e.pointerId); el.style.transition = 'none'; });
    el.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.abs(dx) + Math.abs(dy) > 6) moved = true; el.style.right = 'auto'; el.style.bottom = 'auto'; el.style.left = Math.max(6, Math.min(innerWidth - el.offsetWidth - 6, ox + dx)) + 'px'; el.style.top = Math.max(6, Math.min(innerHeight - el.offsetHeight - 6, oy + dy)) + 'px'; });
    el.addEventListener('pointerup', () => {
      drag = false; if (!moved) return; const r = el.getBoundingClientRect();
      const left = r.left + r.width / 2 < innerWidth / 2, top = r.top + r.height / 2 < innerHeight / 2;
      el.style.transition = 'left .2s,top .2s'; el.style.left = left ? '12px' : innerWidth - r.width - 12 + 'px'; el.style.top = top ? 'calc(70px + env(safe-area-inset-top,0px))' : innerHeight - r.height - 112 + 'px';
    });
  }

  /* ---------------------------------------------------------------- signalling socket */
  function wsUrl() { const u = new URL(SAC().base()); return u.origin.replace(/^http/, 'ws') + (C.wsPath || '/ws/call') + '?t=' + encodeURIComponent(C.ticket); }
  function sendJSON(o) { try { if (C.ws && C.ws.readyState === 1) C.ws.send(JSON.stringify(o)); } catch (_) {} }
  function sendState() { sendJSON({ k: 'state', mic: !!(C.micOn && C.local.audio), cam: !!(C.local.video && C.camOn), screen: !!C.local.screen, sid: C.local.screen ? C.local.screen.id : '', hand: C.handUp }); }
  function openSocket() {
    return new Promise((resolve, reject) => {
      let done = false, ws;
      try { ws = new WebSocket(wsUrl()); } catch (e) { return reject(e); }
      C.ws = ws;
      const fail = (e) => { if (!done) { done = true; reject(e || new Error('socket')); } };
      ws.onerror = () => fail();
      ws.onclose = (ev) => { fail(new Error('closed')); onClosed(ws, ev); };
      ws.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (_) { return; } if (m.k === 'hello' && !done) { done = true; resolve(m); } handle(m); };
      setTimeout(() => fail(new Error('timeout')), 12000);
    });
  }
  function onClosed(ws, ev) {
    if (C.ws !== ws || C.leaving || C.mode !== 'call') return;
    if (ev && [4003, 4004, 4005, 4006].includes(ev.code)) return;
    if (ev && ev.code === 4001) return;
    reconnect();
  }
  async function reconnect(now) {
    if (C.reconnecting) return; C.reconnecting = true; ban('Connection lost. Reconnecting…', true);
    try {
      while (!C.leaving && C.mode === 'call') {
        await sleep(now ? 100 : Math.min(8000, 700 * Math.pow(2, Math.min(C.retry, 4)))); now = false; C.retry++;
        try {
          if (Date.now() - C.ticketAt > 8 * 60000 || C.retry > 2) { const d = await api('/' + C.call.id + '/join', { method: 'POST' }); C.ticket = d.ticket; C.ticketAt = Date.now(); if (d.iceServers) C.ice = d.iceServers; }
          const hello = await openSocket(); C.retry = 0; ban(''); onHello(hello, true); return;
        } catch (e) {
          if (e && /ended|not invited/i.test(e.message || '')) { finish('The call has ended.'); return; }
          if (C.retry > 40) { finish('You lost connection to the call.'); return; }
        }
      }
    } finally { C.reconnecting = false; }
  }
  function onHello(m, rejoin) {
    C.me = Object.assign({}, C.me, m.you); C.locked = !!m.call.locked; C.chatOn = m.call.chatOn !== false; C.maxPeers = m.call.max || C.maxPeers;
    if (!rejoin) { C.chat = (m.chat || []).map((x) => Object.assign({}, x)); }
    const ids = new Set(m.peers.map((p) => p.id));
    for (const id of [...C.peers.keys()]) if (!ids.has(id)) removePeer(id, true);
    m.peers.forEach((p) => { const old = C.peers.get(p.id); const peer = Object.assign(old || {}, p); C.peers.set(p.id, peer); makeLink(peer, true); });
    C.mode = 'call'; scr('saLive'); layout(); renderChat(); sendState(); paintChatToggle();
    if (!C.timers.tick) C.timers.tick = setInterval(() => { paintSub(); }, 1000);
    if (!C.timers.ping) C.timers.ping = setInterval(() => sendJSON({ k: 'ping', t: Date.now() }), 6000);
    if (!C.timers.stats) C.timers.stats = setInterval(sampleStats, 4000);
    if (!C.timers.spk) C.timers.spk = setInterval(detectSpeakers, 280);
    tone(C.call && C.call.mine && C.call.kind !== 'MEETING' && !m.peers.length ? 'out' : '');
    if (m.peers.length) stopTone();
    wakeLock();
  }
  function removePeer(id, quiet) {
    const p = C.peers.get(id); killLink(id); C.peers.delete(id);
    if (p && !quiet) { sys(`${p.name} left`); blip(false); }
    if (C.spot && C.spot.indexOf(id) === 0) C.spot = '';
    layout();
  }
  function handle(m) {
    switch (m.k) {
      case 'hello': if (C.mode !== 'call' || C.reconnecting) { /* handled by openSocket */ } break;
      case 'pong': C.rtt = Date.now() - (m.t || Date.now()); break;
      case 'joined': { const old = C.peers.get(m.peer.id); const peer = Object.assign(old || {}, m.peer); C.peers.set(peer.id, peer); makeLink(peer, false); stopTone(); if (!old) { sys(`${peer.name} joined`); blip(true); } if (!C.t0) C.t0 = Date.now(); layout(); break; }
      case 'left': if (!m.quiet) removePeer(m.id); break;
      case 'sig': onSignal(m.from, m.d); break;
      case 'state': { const p = C.peers.get(m.id); if (!p) break; if (m.hand && !p.hand) toast(p.name + ' raised a hand ✋'); Object.assign(p, { mic: m.mic, cam: m.cam, screen: m.screen, hand: m.hand, sid: m.sid }); assignStreams(m.id); layout(); break; }
      case 'chat': addChat(m); break;
      case 'react': floatEmoji(m.e, m.name); break;
      case 'forced-mute': if (C.micOn && C.local.audio) { C.micOn = false; C.local.audio.enabled = false; sendState(); paintBar(); layout(); toast(`${m.by || 'The host'} muted you`); } break;
      case 'kicked': finish('The host removed you from the call.'); break;
      case 'ended': finish(m.why === 'host' ? 'The host ended the call.' : m.why === 'declined' ? 'Call declined.' : m.why === 'noanswer' ? 'No answer.' : 'The call has ended.', m.why); break;
      case 'declined': if (C.call && C.call.kind === 'DIRECT') { C.status = `${m.name} declined`; paintWait(); } else toast(`${m.name} declined the call`); break;
      case 'noanswer': C.status = 'No answer'; paintWait(); stopTone(); break;
      case 'lock': C.locked = !!m.on; toast(m.on ? 'The host locked the call' : 'The host unlocked the call'); paintSub(); break;
      case 'chat-toggle': C.chatOn = !!m.on; paintChatToggle(); toast(m.on ? 'Chat is on' : 'The host switched chat off'); break;
      case 'notice': toast(m.m); break;
      case 'replaced': finish('You joined this call on another device.', 'replaced'); break;
      case 'err': break;
    }
  }

  /* ---------------------------------------------------------------- chat, reactions, banners */
  const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  function addChat(m) {
    C.chat.push(m); if (C.chat.length > 200) C.chat.shift();
    const mine = m.from === C.me.id;
    if (C.panel === 'chat') renderChat(true); else if (!mine) { C.unread++; badge(); if (C.chat.length) blip(true); }
  }
  function sys(t) { C.chat.push({ k: 'sys', t, at: Date.now() }); if (C.panel === 'chat') renderChat(true); }
  function renderChat(scroll) {
    const box = $('#saMsgs'); if (!box) return;
    box.innerHTML = C.chat.length ? C.chat.map((m) => m.k === 'sys' ? `<div class="sa-m sys">${esc(m.t)}</div>` : `<div class="sa-m ${m.from === C.me.id ? 'me' : ''}" style="--h:${hue(m.name)}">${m.from === C.me.id ? '' : `<b>${esc(m.name)}</b>`}${esc(m.t)}<time>${clock(m.at)}</time></div>`).join('') : '<div class="sa-m sys">Messages here go to everyone in this call.</div>';
    if (scroll) box.scrollTop = box.scrollHeight;
  }
  function badge() { const b = $('#bChatN'); b.hidden = !C.unread; b.textContent = C.unread > 9 ? '9+' : C.unread; }
  function paintChatToggle() { const off = !C.chatOn && !(C.me && C.me.host); $('#saChatOff').hidden = C.chatOn || (C.me && C.me.host); $('#saTxt').disabled = off; $('#saSend').disabled = off; $('#saTxt').placeholder = off ? 'Chat is off' : 'Message everyone in the call'; }
  function sendChat() { const t = $('#saTxt'); const v = t.value.trim(); if (!v) return; sendJSON({ k: 'chat', t: v }); t.value = ''; t.style.height = 'auto'; $('#saEmo').classList.remove('on'); }
  function floatEmoji(e, name) {
    const f = $('#saFloat'); if (!f) return; const s = document.createElement('span');
    s.style.left = 8 + Math.random() * 78 + '%'; s.style.setProperty('--dx', (Math.random() * 80 - 40) + 'px'); s.innerHTML = `${esc(e)}<small>${esc(name || '')}</small>`;
    f.appendChild(s); setTimeout(() => s.remove(), 3000);
  }
  function ban(msg, sticky) {
    const b = $('#saBan'); if (!b) return; clearTimeout(C.timers.ban);
    if (!msg) { b.classList.remove('on'); return; } b.textContent = msg; b.classList.add('on');
    if (!sticky) C.timers.ban = setTimeout(() => b.classList.remove('on'), 5000);
  }
  async function wakeLock() { try { if (navigator.wakeLock && !C.wake) { C.wake = await navigator.wakeLock.request('screen'); C.wake.addEventListener('release', () => { C.wake = null; }); } } catch (_) {} }

  /* ---------------------------------------------------------------- people + host controls */
  function renderPeople() {
    const me = C.me, all = [{ id: me.id, name: me.name + ' (you)', host: me.host, mic: !!(C.micOn && C.local.audio), cam: !!(C.local.video && C.camOn), hand: C.handUp, me: true }, ...C.peers.values()];
    $('#saPeopleT').textContent = `People (${all.length})`;
    const hb = $('#saHostBar'); hb.hidden = !me.host;
    if (me.host) hb.innerHTML = `<button data-h="muteall">Mute everyone</button><button data-h="lock" class="${C.locked ? 'on' : ''}">${C.locked ? 'Unlock call' : 'Lock call'}</button><button data-h="chat" class="${C.chatOn ? '' : 'on'}">${C.chatOn ? 'Turn chat off' : 'Turn chat on'}</button>`;
    $('#saList').innerHTML = all.map((p) => `<div class="sa-p">${avatar(p.name.replace(' (you)', ''))}<div><b>${esc(p.name)}</b><small>${p.host ? 'Host' : ''}${p.hand ? ' ✋' : ''}</small></div><span class="st"><span class="${p.mic ? '' : 'bad'}">${p.mic ? I.mic : I.micOff}</span><span class="${p.cam ? '' : 'bad'}">${p.cam ? I.cam : I.camOff}</span></span>${me.host && !p.me && !p.host ? `<button class="hc" data-h="mute" data-id="${esc(p.id)}">Mute</button><button class="hc r" data-h="kick" data-id="${esc(p.id)}">Remove</button>` : ''}</div>`).join('');
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('#saPeople [data-h]'); if (!b) return; const h = b.dataset.h;
    if (h === 'muteall') { sendJSON({ k: 'muteall' }); toast('Asked everyone to mute'); }
    else if (h === 'lock') sendJSON({ k: 'lock', on: !C.locked });
    else if (h === 'chat') { sendJSON({ k: 'chat-toggle', on: !C.chatOn }); }
    else if (h === 'mute') sendJSON({ k: 'mute', to: b.dataset.id });
    else if (h === 'kick') { if (confirm('Remove this person from the call?')) sendJSON({ k: 'kick', to: b.dataset.id }); }
    setTimeout(renderPeople, 150);
  });
  function invite() {
    const call = C.call; if (!call) return; const url = `${(SAC().shareUrl || location.origin)}/?meet=${call.code.replace(/-/g, '')}`;
    const text = `Join my ChangeX Arena call: ${call.title}\nCode: ${call.code}\n${url}`;
    ask({ title: 'Invite people', body: `Share this code or link. Up to ${C.maxPeers} people can be in the call.`, code: call.code, buttons: [
      { label: 'Share on WhatsApp', icon: I.chat, fn: () => (window.waOpen ? window.waOpen(text, false) : window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener')) },
      { label: 'Share on WhatsApp Business', icon: I.chat, fn: () => (window.waOpen ? window.waOpen(text, true) : window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener')) },
      { label: 'Copy link', icon: I.link, fn: () => { try { navigator.clipboard.writeText(text); toast('Copied', 'ok'); } catch (_) { toast(call.code); } } },
    ] });
  }

  /* ---------------------------------------------------------------- stats + speakers */
  async function sampleStats() {
    const first = [...C.links.values()].find((l) => ['connected', 'completed'].includes(l.pc.iceConnectionState)); if (!first) return;
    try {
      let rtt = 0, lost = 0, recv = 0; const rep = await first.pc.getStats();
      rep.forEach((r) => { if (r.type === 'candidate-pair' && r.nominated && r.currentRoundTripTime) rtt = r.currentRoundTripTime * 1000; if (r.type === 'inbound-rtp' && !r.isRemote) { lost += r.packetsLost || 0; recv += r.packetsReceived || 0; } });
      const prev = C.lastStats || { lost: 0, recv: 0 }; const dl = lost - prev.lost, dr = recv - prev.recv; C.lastStats = { lost, recv };
      const loss = dr + dl > 20 ? dl / (dr + dl) : 0;
      C.quality = rtt && rtt < 180 && loss < 0.03 ? 4 : rtt < 400 && loss < 0.08 ? 3 : rtt < 900 && loss < 0.18 ? 2 : 1;
      if (C.quality <= 1 && Date.now() - C.lastWarn > 60000 && C.local.video && C.camOn) { C.lastWarn = Date.now(); ban('Your connection is weak. Turn off your video to keep the sound clear.'); }
      applyEncodings(); paintSub();
    } catch (_) {}
  }
  const analysers = new Map();
  function detectSpeakers() {
    if (C.mode !== 'call') return; const a = audioCtx(); if (!a) return; let changed = false;
    for (const p of C.peers.values()) {
      const s = p.camStream; if (!s || !s.getAudioTracks().length) { if (p.speaking) { p.speaking = false; changed = true; } continue; }
      let an = analysers.get(s.id);
      if (!an) { try { const src = a.createMediaStreamSource(s); const node = a.createAnalyser(); node.fftSize = 512; src.connect(node); an = { node, buf: new Uint8Array(node.fftSize), src }; analysers.set(s.id, an); } catch (_) { continue; } }
      an.node.getByteTimeDomainData(an.buf); let sum = 0; for (let i = 0; i < an.buf.length; i++) { const v = (an.buf[i] - 128) / 128; sum += v * v; }
      const sp = Math.sqrt(sum / an.buf.length) > 0.035 && p.mic !== false;
      if (sp !== !!p.speaking) { p.speaking = sp; changed = true; const t = tiles.get(p.id); if (t) t.classList.toggle('spk', sp); }
    }
    void changed;
  }

  /* ---------------------------------------------------------------- screens: incoming, lobby, ended */
  function showIncoming(call) {
    if (C.mode !== 'idle' || C.incomingId === call.id) return;
    build(); C.incomingId = call.id; C.mode = 'incoming'; C.call = call;
    const kind = call.video ? 'video' : 'voice';
    $('#saIn').innerHTML = `<div class="sa-who" style="margin-top:6vh">${avatar(call.hostName)}<h2>${esc(call.hostName)}</h2><p>ChangeX Arena ${kind} call</p><small>${esc(call.className || call.centreName || '')}</small></div>
      <div class="sa-acts"><div class="sa-act"><button class="sa-round red" id="inNo" aria-label="Decline">${I.end}</button>Decline</div><div class="sa-act"><button class="sa-round green" id="inYes" aria-label="Answer">${call.video ? I.cam : I.phone}</button>Answer</div></div>`;
    scr('saIn'); tone('in'); showPill(false);
    $('#inNo').onclick = async () => { stopTone(); C.mode = 'idle'; hideRoot(); try { await api('/' + call.id + '/decline', { method: 'POST' }); } catch (_) {} handled.add(call.id); };
    $('#inYes').onclick = () => { stopTone(); C.mode = 'idle'; handled.add(call.id); joinCall(call.id, { video: call.video, call }); };
    clearTimeout(C.timers.inTimeout); C.timers.inTimeout = setTimeout(() => { if (C.mode === 'incoming') { stopTone(); C.mode = 'idle'; hideRoot(); toast('Missed call from ' + call.hostName); } }, 50000);
  }
  function lobby({ title, sub, onJoin, askName, video }) {
    build(); resetState(); C.mode = 'lobby'; C.video = video !== false; scr('saLobby');
    const el = $('#saLobby');
    el.innerHTML = `<div style="display:flex;width:100%;max-width:520px;align-items:center;gap:10px"><button class="sa-ib" id="lbBack" aria-label="Cancel">${I.back}</button><div style="text-align:left"><h2 style="margin:0">${esc(title)}</h2><div style="opacity:.7;font-size:.88rem">${esc(sub || '')}</div></div></div>
      <div class="sa-prev" id="lbPrev"><video playsinline autoplay muted></video>${avatar(SAC().user && SAC().user() && SAC().user().name || 'You')}<div class="sa-tg"><button class="sa-cb" id="lbMic">${I.mic}</button><button class="sa-cb" id="lbCam">${I.cam}</button></div></div>
      ${askName ? `<input id="lbName" maxlength="100" placeholder="Meeting name (optional)">` : ''}
      <div class="sa-row"><button class="sa-btn go" id="lbGo">Join now</button></div>`;
    let media = null, mic = true, cam = C.video;
    const paint = () => { $('#lbMic').classList.toggle('off', !mic); $('#lbMic').innerHTML = mic ? I.mic : I.micOff; $('#lbCam').classList.toggle('off', !cam); $('#lbCam').innerHTML = cam ? I.cam : I.camOff; $('#lbPrev').classList.toggle('novid', !cam); const v = $('#lbPrev video'); v.style.display = cam && media && media.video ? '' : 'none'; $('#lbPrev .sa-av').style.display = cam && media && media.video ? 'none' : ''; };
    getMedia(cam).then((m) => { media = m; $('#lbPrev video').srcObject = m.stream; if (m.warn) toast(m.warn); if (!m.video) cam = false; if (!m.audio) mic = false; paint(); });
    $('#lbMic').onclick = () => { mic = !mic; if (media && media.audio) media.audio.enabled = mic; paint(); };
    $('#lbCam').onclick = async () => { cam = !cam; if (cam && media && !media.video) { const m = await getMedia(true); if (m.video) { media.video = m.video; media.stream.addTrack(m.video); } else cam = false; } if (media && media.video) media.video.enabled = cam; paint(); };
    const leave = () => { if (media) media.stream.getTracks().forEach((t) => t.stop()); hideRoot(); C.mode = 'idle'; };
    $('#lbBack').onclick = leave;
    $('#lbGo').onclick = async () => { $('#lbGo').disabled = true; const name = askName ? $('#lbName').value : ''; try { await onJoin({ media, mic, cam, name }); } catch (e) { toast(e.message || 'Could not join', 'err'); $('#lbGo').disabled = false; } };
    paint();
  }
  function finish(msg, why) {
    if (C.ended) return; C.ended = true; C.leaving = true; stopTone();
    const call = C.call, dur = C.t0 ? fmt((Date.now() - C.t0) / 1000) : '', canRedial = call && call.mine && call.kind === 'DIRECT' && (why === 'declined' || why === 'noanswer');
    cleanup();
    build(); scr('saEnd');
    $('#saEnd').innerHTML = `<div class="sa-who" style="margin-top:8vh">${avatar(call ? call.title : '?')}<h2>${esc(msg)}</h2><p>${dur ? 'Call length ' + dur : ''}</p></div>
      <div class="sa-row">${canRedial ? '<button class="sa-btn go" id="enAgain">Call again</button>' : ''}<button class="sa-btn ghost" id="enClose">Close</button></div>`;
    $('#enClose').onclick = () => { hideRoot(); C.mode = 'idle'; resetState(); };
    if (canRedial) $('#enAgain').onclick = () => { const b = call._body; hideRoot(); C.mode = 'idle'; resetState(); if (b) startCall(b); };
    C.mode = 'ended';
  }
  function cleanup() {
    Object.values(C.timers).forEach((t) => { clearInterval(t); clearTimeout(t); }); C.timers = {};
    try { C.ws && (C.ws.onclose = null, C.ws.close()); } catch (_) {}
    for (const id of [...C.links.keys()]) killLink(id);
    analysers.forEach((a) => { try { a.src.disconnect(); } catch (_) {} }); analysers.clear();
    tiles.forEach((t) => t.remove()); tiles.clear(); $('#saGrid') && ($('#saGrid').innerHTML = '');
    releaseMedia(); try { C.wake && C.wake.release(); } catch (_) {} C.wake = null; showPill(false);
  }

  /* ---------------------------------------------------------------- starting and joining */
  async function begin(d, media, opts) {
    C.ticket = d.ticket; C.wsPath = d.wsPath; C.ticketAt = Date.now(); C.ice = d.iceServers || []; C.call = d.call; if (opts && opts.body) d.call._body = opts.body;
    C.leaving = false; C.ended = false; C.local.stream = media.stream; C.local.audio = media.audio; C.local.video = media.video;
    C.camOn = !!media.video && (opts ? opts.cam !== false : true); C.micOn = !!media.audio && (opts ? opts.mic !== false : true);
    if (media.audio) media.audio.enabled = C.micOn;
    if (media.video && !C.camOn) { media.video.stop(); media.stream.removeTrack(media.video); C.local.video = null; }
    C.video = !!d.call.video; C.me = { id: String((SAC().user && SAC().user() && (SAC().user().id || SAC().user()._id)) || ''), name: ((SAC().user && SAC().user() && SAC().user().name) || 'You').split(' ')[0], host: !!d.call.mine };
    build(); showPill(false);
    const hello = await openSocket(); // throws if the call is gone
    C.me.id = hello.you.id; onHello(hello, false); paintBar();
    if (media.warn) toast(media.warn);
  }
  async function guard() {
    if (!supported()) { toast('This browser cannot make calls. Please use Chrome.', 'err'); return false; }
    if (C.mode !== 'idle' && C.mode !== 'ended') { if (C.mode === 'call') { root.classList.add('on'); scr('saLive'); showPill(false); } return false; }
    return true;
  }
  async function startCall(body) {
    if (!(await guard())) return;
    build(); resetState(); C.mode = 'starting'; scr('saLive'); $('#saTitle').textContent = 'Starting…'; $('#saSub').textContent = 'Getting your camera ready';
    try {
      const media = await getMedia(body.video !== false);
      const d = await api('/', { method: 'POST', body });
      await begin(d, media, { body });
      if (d.rang && d.rang.people && !d.rang.notified) toast('Ringing in the app. They have not turned on call notifications yet.');
    } catch (e) { cleanup(); hideRoot(); C.mode = 'idle'; resetState(); toast((e && e.message) || 'Could not start the call', 'err'); }
  }
  async function joinCall(id, opts) {
    if (!(await guard())) return; opts = opts || {};
    build(); resetState(); C.mode = 'starting'; scr('saLive'); $('#saTitle').textContent = 'Joining…'; $('#saSub').textContent = 'Getting your camera ready';
    try {
      const media = await getMedia(opts.video !== false);
      const d = await api(opts.code ? '/join-code' : '/' + id + '/join', { method: 'POST', body: opts.code ? { code: opts.code } : undefined });
      await begin(d, media, { cam: opts.cam, mic: opts.mic });
    } catch (e) {
      cleanup(); resetState(); C.mode = 'idle'; hideRoot();
      toast(e && e.message ? e.message : 'Could not join the call', 'err');
    }
  }
  /* A scheduled centre lesson: the same group call, with the teacher on the big screen. */
  async function joinLive(liveId, opts) {
    opts = opts || {};
    if (!(await guard())) return;
    lobby({ title: opts.title || 'Live class', sub: opts.host ? 'You are the teacher. Learners join when you start.' : 'Check your camera and mic, then join the class.', video: opts.video !== false,
      onJoin: async ({ media, mic, cam }) => {
        build(); C.mode = 'starting'; scr('saLive'); $('#saTitle').textContent = 'Joining class…'; $('#saSub').textContent = '';
        try {
          const d = await api('/live/' + liveId + '/join', { method: 'POST' });
          d.call.live = true; d.call.title = opts.title || d.call.title;
          await begin(d, media, { cam, mic }); C.liveClass = true;
          layout();
        } catch (e) { cleanup(); resetState(); C.mode = 'idle'; hideRoot(); toast((e && e.message) || 'Could not join the class', 'err'); }
      } });
  }
  function hangUp() {
    if (C.mode !== 'call') return;
    const host = C.call && C.call.mine, many = C.peers.size > 1 || (C.call && C.call.kind === 'GROUP');
    const leave = async (forAll) => { C.leaving = true; if (forAll) { try { await api('/' + C.call.id + '/end', { method: 'POST' }); } catch (_) {} } else if (C.call && C.call.kind === 'DIRECT' && C.call.mine && !C.peers.size) { try { await api('/' + C.call.id + '/end', { method: 'POST' }); } catch (_) {} } finish('You left the call.', 'left'); };
    if ((host || (C.me && C.me.host)) && (many || C.peers.size > 0)) {
      ask({ title: 'Leave this call?', body: 'You can leave and let the others carry on, or end it for everyone.', buttons: [
        { label: 'Leave call', icon: I.back, fn: () => leave(false) },
        { label: 'End for everyone', icon: I.end, fn: () => leave(true) },
      ] });
    } else leave(false);
  }

  /* ---------------------------------------------------------------- small sheets */
  function ask({ title, body, buttons, code, input, onInput }) {
    build(); const a = $('#saAsk');
    a.innerHTML = `<div class="box"><h3>${esc(title)}</h3><p>${esc(body || '')}</p>${code ? `<div style="font-size:1.6rem;font-weight:800;letter-spacing:.14em;text-align:center;margin:4px 0 16px">${esc(code)}</div>` : ''}${input ? `<input id="saIn1" placeholder="${esc(input)}" maxlength="14" autocapitalize="characters" autocomplete="off">` : ''}<div class="opts">${(buttons || []).map((b, i) => `<button data-i="${i}">${b.icon || ''}${esc(b.label)}</button>`).join('')}</div><button class="cancel">Cancel</button></div>`;
    a.classList.add('on'); const close = () => a.classList.remove('on');
    a.onclick = (e) => { if (e.target === a || e.target.classList.contains('cancel')) return close(); const b = e.target.closest('[data-i]'); if (!b) return; const spec = buttons[+b.dataset.i]; if (input && onInput) { const v = $('#saIn1').value; if (!onInput(v)) return; } close(); spec.fn(input ? $('#saIn1') && $('#saIn1').value : undefined); };
    const f = $('#saIn1'); if (f) setTimeout(() => f.focus(), 100);
  }
  function chooseKind(title, body, make) {
    ask({ title, body, buttons: [{ label: 'Video call', icon: I.cam, fn: () => make(true) }, { label: 'Voice call', icon: I.phone, fn: () => make(false) }] });
  }

  /* ---------------------------------------------------------------- entry points used by the app */
  const handled = new Set();
  function handleTrigger(el) {
    const d = el.dataset; const a = d.call;
    if (a === 'class') return chooseKind('Start a class call', `Everyone in ${d.name || 'the class'} will be notified and can join.`, (video) => startCall({ centreId: d.centre, classId: d.class, video, title: d.name }));
    if (a === 'person') return chooseKind('Call ' + (d.name || 'this person'), 'They will get a notification on their phone.', (video) => startCall({ centreId: d.centre, userId: d.user, video }));
    if (a === 'new') return newMeeting();
    if (a === 'code') return codeSheet();
  }
  function newMeeting() {
    if (!supported()) return toast('This browser cannot make calls. Please use Chrome.', 'err');
    lobby({ title: 'New meeting', sub: 'Check your camera, then start. You get a code to share.', askName: true, onJoin: async ({ media, mic, cam, name }) => {
      if (media) media.stream.getTracks().forEach((t) => t.stop());
      hideRoot(); C.mode = 'idle'; await startCall({ meeting: true, video: cam, title: name || undefined });
    } });
  }
  function codeSheet(prefill) {
    ask({ title: 'Join a call', body: 'Type the meeting code you were sent.', input: 'ABC-DEF-GHJ', buttons: [{ label: 'Continue', icon: I.link, fn: (v) => joinByCode(v) }], onInput: (v) => { if (String(v).replace(/[^A-Za-z0-9]/g, '').length < 8) { toast('Enter the full code'); return false; } return true; } });
    if (prefill) { const f = $('#saIn1'); if (f) f.value = prefill; }
  }
  function joinByCode(code) {
    const clean = String(code || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase(); if (clean.length < 8) return toast('Enter the full code');
    lobby({ title: 'Join the call', sub: 'Code ' + clean.replace(/(.{3})(?=.)/g, '$1-'), onJoin: async ({ media, mic, cam }) => {
      if (media) media.stream.getTracks().forEach((t) => t.stop());
      hideRoot(); C.mode = 'idle'; await joinCall(null, { code: clean, video: cam, cam, mic });
    } });
  }
  function joinOngoing(call) {
    lobby({ title: call.title || 'Call in progress', sub: `${call.hostName} started a call`, video: call.video, onJoin: async ({ media, mic, cam }) => {
      if (media) media.stream.getTracks().forEach((t) => t.stop());
      hideRoot(); C.mode = 'idle'; await joinCall(call.id, { video: cam, cam, mic });
    } });
  }
  function showPill(on, call) {
    const p = $('#saPill'); if (!p) return;
    if (!on) { p.classList.remove('on'); return; }
    if (C.mode === 'call') { p.innerHTML = `<i></i><span>${esc((C.call && C.call.title) || 'Call')} · tap to return</span><button>Return</button>`; p.classList.add('on'); p.querySelector('button').onclick = () => { root.classList.add('on'); scr('saLive'); showPill(false); layout(); }; return; }
    if (call) { p.innerHTML = `<i></i><span>${esc(call.hostName)}'s call is live</span><button>Join</button><button class="x" aria-label="Hide">✕</button>`; p.classList.add('on'); p.querySelector('button').onclick = () => { p.classList.remove('on'); joinOngoing(call); }; p.querySelector('.x').onclick = () => { p.classList.remove('on'); handled.add('p' + call.id); }; }
  }

  /* ---------------------------------------------------------------- ringing: polling + push + deep links */
  let pollT = null, polling = false;
  const loggedIn = () => !!(SAC().token && SAC().token() && SAC().user && SAC().user());
  async function pollNow() {
    if (polling || !loggedIn() || C.mode === 'call' || C.mode === 'starting') return; polling = true;
    try {
      const d = await api('/incoming');
      const ring = (d.ringing || []).find((c) => !handled.has(c.id));
      if (ring) showIncoming(ring);
      else if (C.mode === 'incoming' && C.call && !(d.ringing || []).some((c) => c.id === C.call.id)) { stopTone(); C.mode = 'idle'; C.incomingId = ''; hideRoot(); }
      const live = (d.ongoing || []).find((c) => !handled.has('p' + c.id));
      if (live && C.mode === 'idle') showPill(true, live); else if (!live && C.mode === 'idle') showPill(false);
    } catch (_) {} finally { polling = false; }
  }
  function schedulePoll() {
    clearTimeout(pollT);
    pollT = setTimeout(async () => { if (document.visibilityState === 'visible') await pollNow(); schedulePoll(); }, C.mode === 'incoming' ? 2500 : 7000);
  }
  const b64uToBytes = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
  let cfg = null;
  async function loadCfg() { if (!cfg) { try { cfg = await api('/config'); } catch (_) {} } return cfg; }

  async function registerWeb() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return false;
    const c = await loadCfg(); if (!c || !c.vapidPublicKey || !c.push || !c.push.web) return false;
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (sub) { try { const k = new Uint8Array(sub.options.applicationServerKey || []); const want = b64uToBytes(c.vapidPublicKey); if (k.length && (k.length !== want.length || k.some((v, i) => v !== want[i]))) { await sub.unsubscribe(); sub = null; } } catch (_) {} }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(c.vapidPublicKey) });
    await api('/devices', { method: 'POST', body: { kind: 'web', subscription: sub.toJSON(), platform: /Android/i.test(navigator.userAgent) ? 'android-web' : /iPhone|iPad/i.test(navigator.userAgent) ? 'ios-web' : 'desktop-web' } });
    return true;
  }
  async function registerNative() {
    const P = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.PushNotifications; if (!P) return false;
    try {
      let perm = await P.checkPermissions(); if (perm.receive === 'prompt' || perm.receive === 'prompt-with-rationale') perm = await P.requestPermissions();
      if (perm.receive !== 'granted') return false;
      try { await P.createChannel({ id: 'calls', name: 'Calls', description: 'Incoming ChangeX Arena calls', importance: 5, visibility: 1, vibration: true, lights: true }); } catch (_) {}
      P.addListener('registration', (t) => { api('/devices', { method: 'POST', body: { kind: 'fcm', token: t.value, platform: 'android' } }).catch(() => {}); });
      P.addListener('pushNotificationReceived', () => pollNow());
      P.addListener('pushNotificationActionPerformed', (a) => { const id = a && a.notification && a.notification.data && a.notification.data.callId; if (id) openFromPush(id); });
      await P.register(); return true;
    } catch (_) { return false; }
  }
  async function enableNotifications() {
    try {
      if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) { const ok = await registerNative(); if (!ok) toast('Allow notifications for ChangeX Arena in your phone settings.'); return ok; }
      if (!('Notification' in window)) { toast('This browser cannot show call notifications.'); return false; }
      const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (p !== 'granted') { toast('Notifications are blocked. Turn them on in your browser settings to get call alerts.'); return false; }
      const ok = await registerWeb(); if (ok) toast('You will now get a notification when someone calls you.', 'ok'); return ok;
    } catch (e) { toast('Could not turn on call notifications.'); return false; }
  }
  function offerNotifications() {
    if (!loggedIn() || LSget('sa_cn_off', 0) > Date.now()) return;
    const native = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform();
    if (native) { registerNative(); return; }
    if (!('Notification' in window)) return;
    if (Notification.permission === 'granted') { registerWeb().catch(() => {}); return; }
    if (Notification.permission === 'denied') return;
    const n = $('#saNotif'); if (!n) return;
    n.innerHTML = `<div style="flex:1"><b>Get a ring when someone calls</b><span>Turn on notifications so your phone alerts you, even when ChangeX Arena is closed.</span></div><button id="cnOn">Turn on</button><button class="x" id="cnNo" aria-label="Not now">✕</button>`;
    n.classList.add('on');
    $('#cnOn').onclick = async () => { n.classList.remove('on'); await enableNotifications(); };
    $('#cnNo').onclick = () => { n.classList.remove('on'); LSset('sa_cn_off', Date.now() + 7 * 86400000); };
  }
  async function openFromPush(callId, answer) {
    if (!loggedIn()) { LSset('sa_pending_call', { id: callId, answer: !!answer, at: Date.now() }); return; }
    try {
      const c = await api('/' + callId);
      if (c.ringing) { handled.delete(c.id); if (answer) { handled.add(c.id); joinCall(c.id, { video: c.video }); } else showIncoming(c); }
      else if (c.status === 'ACTIVE' || c.status === 'RINGING') joinOngoing(c);
      else toast('That call has ended.');
    } catch (e) { toast((e && e.message) || 'That call is not available.'); }
  }
  function readDeepLink() {
    try {
      const q = new URLSearchParams(location.search); const call = q.get('call'), meet = q.get('meet');
      if (call || meet) { const keep = new URLSearchParams(location.search); ['call', 'meet', 'answer', 'missed'].forEach((k) => keep.delete(k)); history.replaceState(null, '', location.pathname + (keep.toString() ? '?' + keep : '') + location.hash); }
      if (call) { if (q.get('missed')) toast('You missed a call'); else LSset('sa_pending_call', { id: call, answer: q.get('answer') === '1', at: Date.now() }); }
      if (meet) LSset('sa_pending_meet', { code: meet, at: Date.now() });
    } catch (_) {}
  }
  function runPending() {
    if (!loggedIn()) return;
    const pc = LSget('sa_pending_call', null); if (pc) { LSset('sa_pending_call', null); if (Date.now() - pc.at < 120000) openFromPush(pc.id, pc.answer); }
    const pm = LSget('sa_pending_meet', null); if (pm) { LSset('sa_pending_meet', null); if (Date.now() - pm.at < 600000) joinByCode(pm.code); }
  }

  function boot() {
    build(); readDeepLink();
    if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => {
      const d = e.data || {}; if (d.type === 'call-push') { pollNow(); } if (d.type === 'open-call') openFromPush(d.callId, d.answer);
    });
    let was = false;
    setInterval(() => {
      const now = loggedIn();
      if (now && !was) { was = true; setTimeout(() => { pollNow(); runPending(); offerNotifications(); }, 1200); }
      if (!now && was) { was = false; if (C.mode === 'call') { finish('You were signed out.', 'left'); } showPill(false); }
    }, 1500);
    schedulePoll();
  }

  window.StudyCalls = { joinLive, startClass: (centreId, classId, name, video) => startCall({ centreId, classId, video: video !== false, title: name }), startPerson: (centreId, userId, video) => startCall({ centreId, userId, video: video !== false }), newMeeting, joinByCode, codeSheet, enableNotifications, pollNow, supported, _state: C };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
