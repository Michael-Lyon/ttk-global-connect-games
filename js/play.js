// Player screen: join with a code, answer on your own device. The right answer only shows after the question ends.
import { openRoom, configured, isLocal, uid, store, esc } from './bus.js';
import { svg, NAMES, FOCUS } from './art.js';
import { SHAPES, zoomScale } from './shared.js';

const $ = id => document.getElementById(id);
const app = $('app');
const KEY = 'ttk-player-v1';
const params = new URLSearchParams(location.search);

let ME = store.get(KEY) || { id: uid(), name: '', code: '' };
if (!ME.id) ME.id = uid();
let room = null, S = null, joined = false, lastKey = '', joinTimer = null, deadline = 0, firstTry = 0;
let pend = null; // the action this player sent but the host has not confirmed yet


function showJoin(err = '') {
  lastKey = 'join';
  $('me').innerHTML = '';
  app.innerHTML = `<div class="center"><h1 style="font-size:34px">Join the game</h1><p class="muted">Type the code on the shared screen and your name.</p>
  <form id="jf" class="card"><label for="code"><b>Room code</b></label><input type="text" id="code" maxlength="4" autocomplete="off" autocapitalize="characters" value="${esc((params.get('code') || ME.code || '').toUpperCase())}" style="text-transform:uppercase;letter-spacing:.2em;font-size:30px;text-align:center">
  <label for="name"><b>Your name</b></label><input type="text" id="name" maxlength="16" autocomplete="nickname" value="${esc(ME.name)}" placeholder="First name">
  ${err ? `<p style="color:var(--red);margin:0">${esc(err)}</p>` : ''}<button class="go" style="font-size:22px">Join</button></form></div>`;
  $('jf').addEventListener('submit', e => {
    e.preventDefault();
    const code = $('code').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''), name = $('name').value.replace(/\s+/g, ' ').trim();
    if (code.length !== 4) return showJoin('The room code has 4 letters or numbers.');
    if (!name) return showJoin('Please type your name.');
    ME = { id: ME.id, name, code }; store.set(KEY, ME); connect();
  });
}

function connect() {
  if (room) room.close();
  joined = false; S = null; firstTry = Date.now();
  room = openRoom(ME.code, onState, st => { if (st === 'live') sendJoin(); });
  lastKey = ''; render();
  clearInterval(joinTimer);
  joinTimer = setInterval(() => { if (!joined) sendJoin(); render(); }, 1500);
}
const send = m => room && room.send({ ...m, id: ME.id });
const sendJoin = () => send({ t: 'join', name: ME.name });

function onState(m) {
  if (!m || m.t !== 'state' || m.code !== ME.code) return;
  S = m;
  if (S.kicked.includes(ME.id)) { clearInterval(joinTimer); store.del(KEY); $('me').innerHTML = ''; app.innerHTML = `<div class="center card"><h2>You've been removed from this game</h2><p class="muted">Ask the host if this was a mistake.</p></div>`; lastKey = 'kicked'; return; }
  joined = S.players.some(p => p[0] === ME.id);
  if (!joined) { sendJoin(); return render(); }
  // Retry anything the host has not confirmed yet.
  if (pend) {
    const ok = pend.t === 'answer' ? (S.phase !== 'q' || S.q?.n !== pend.n || S.answered?.includes(ME.id))
      : pend.t === 'ready' ? (S.phase !== 'icard' || S.imp?.ready.includes(ME.id))
      : pend.t === 'clue' ? (S.phase !== 'iclue' || S.imp?.clued.includes(ME.id))
      : (S.phase !== 'ivote' || S.imp?.voted.includes(ME.id));
    if (ok) pend = null; else send(pend);
  }
  const rem = S.q ? S.q.rem : S.imp?.rem;
  if (rem) { const d = Date.now() + rem; if (Math.abs(d - deadline) > 700) deadline = d; }
  render();
}

const me = () => S?.players.find(p => p[0] === ME.id);
const rank = () => { if (!S) return 0; const r = S.players.slice().sort((a, b) => b[2] - a[2]); return r.findIndex(p => p[0] === ME.id) + 1; };
const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

function header() {
  const m = me();
  $('me').innerHTML = m ? `${esc(m[1])}<b>${m[2]}&nbsp;pts</b>` : esc(ME.name);
}

function viewKey() {
  if (!S || !joined) return 'wait:' + (Date.now() - firstTry > 9000 ? 'slow' : '');
  const p = S.phase, n = S.q?.n || 0;
  const did = p === 'q' ? (S.answered.includes(ME.id) || pend?.n === n) : p === 'icard' ? (S.imp.ready.includes(ME.id) || pend?.t === 'ready') : p === 'iclue' ? (S.imp.clued.includes(ME.id) || pend?.t === 'clue') : p === 'ivote' ? (S.imp.voted.includes(ME.id) || pend?.t === 'vote') : false;
  return [p, n, did, p === 'rev' || p === 'final' || p === 'irev' || p === 'lobby' ? me()?.[2] + ':' + rank() + ':' + S.players.length : '', S.imp && !S.imp.cards[ME.id] ? 'nocard' : ''].join('|');
}

function render() {
  if (lastKey === 'kicked') return;
  header();
  const k = viewKey();
  if (k === lastKey) return;
  lastKey = k;
  if (!S || !joined) {
    app.innerHTML = `<div class="center"><div class="big" style="font-size:30px">Joining room ${esc(ME.code)}…</div>${Date.now() - firstTry > 9000 ? `<p class="muted">Still trying. Check the code on the shared screen.</p><button id="leave">Change code or name</button>` : ''}</div>`;
    return bindLeave();
  }
  const f = { lobby: vLobby, q: vQuestion, rev: vReveal, final: vFinal, icard: vICard, iclue: vIClue, ivote: vIVote, irev: vIRev }[S.phase] || vLobby;
  app.innerHTML = f();
  bind();
}

const wait = (title, sub = 'Look at the shared screen.') => `<div class="res wait center pop"><div class="big" style="font-size:34px">${title}</div><p style="margin:8px 0 0;font-size:20px">${sub}</p></div>`;

function vLobby() {
  return `<div class="center"><div class="big pop" style="font-size:40px">You're in, ${esc(me()[1])}!</div><p style="font-size:22px">Watch the shared screen. The game starts soon.</p>
  ${me()[2] ? `<p class="muted">You have ${me()[2]} points, ${ord(rank())} of ${S.players.length}.</p>` : ''}<button id="leave" style="margin-top:20px">Leave game</button></div>`;
}

function prompt(q) {
  if (q.kind === 'zoom') { const f = FOCUS[q.art] || [50, 50]; return `<div class="pic" style="width:min(100%,38vh);margin:0 auto">${svg(q.art, `id="zsvg" style="transform-origin:${f[0]}% ${f[1]}%;transform:scale(${zoomScale(S.level, Math.max(0, deadline - Date.now()) / q.dur)})"`)}</div>`; }
  if (q.kind === 'anagram') return `${q.art ? `<div class="pic" style="width:120px;margin:0 auto">${svg(q.art)}</div>` : ''}<div class="letters">${q.letters.split('').map(c => `<b style="width:clamp(30px,9vw,48px);height:clamp(38px,11vw,56px);font-size:clamp(20px,6vw,30px)">${c}</b>`).join('')}</div>${q.hint ? `<p class="muted" style="text-align:center;margin:0">Clue: ${esc(q.hint)}</p>` : ''}`;
  return `<h2 style="text-align:center;font-size:24px">${esc(q.text)}</h2>`;
}

function vQuestion() {
  const q = S.q;
  if (S.answered.includes(ME.id) || pend?.n === q.n) return wait('Answer locked in!', 'Waiting for everyone else…');
  return `<div class="row" style="justify-content:space-between;font-weight:600"><span>Question ${q.n} of ${q.total}</span><span id="tleft"></span></div>
  <div class="timer"><div id="tbar"></div></div>${prompt(q)}
  <div class="opts play">${q.options.map((o, i) => `<button class="opt o${i}" data-c="${i}"><i>${SHAPES[i]}</i>${esc(o)}</button>`).join('')}</div>`;
}

function vReveal() {
  const r = S.rev.res[ME.id], q = S.q, right = q.options[S.rev.correct];
  if (!r || r.c === -1) return `<div class="res bad center pop"><div class="big" style="font-size:38px">Time's up!</div><p style="font-size:20px">The answer was <b>${esc(right)}</b>.</p></div>${standing()}`;
  return `<div class="res ${r.ok ? 'good' : 'bad'} center pop"><div class="big" style="font-size:44px">${r.ok ? 'Correct!' : 'Not this time'}</div>
  <p style="font-size:22px;margin:8px 0 0">${r.ok ? `+${r.pts} points${r.streak > 1 ? ` · ${r.streak} in a row!` : ''}` : `The answer was <b>${esc(right)}</b>.`}</p></div>${standing()}`;
}
const standing = () => `<p class="center" style="font-size:20px;margin:0">You're <b>${ord(rank())}</b> of ${S.players.length} with <b>${me()[2]}</b> points.</p>`;

function vFinal() {
  const r = rank();
  return `<div class="res ${r <= 3 ? 'good' : 'wait'} center pop"><div class="big" style="font-size:44px">${r === 1 ? '🏆 You won!' : r <= 3 ? `You came ${ord(r)}!` : 'Game over'}</div>
  <p style="font-size:22px;margin:8px 0 0">${ord(r)} of ${S.players.length} with ${me()[2]} points</p></div><p class="center muted">Well played! Watch the screen for the next game.</p>`;
}

function myCard() { return S.imp?.cards[ME.id]; }
function cardHtml(c) {
  if (c.art) return `<div class="cardsecret"><p style="margin:0 0 6px">Your secret picture</p>${svg(c.art)}<div class="big" style="font-size:30px">${esc(NAMES[c.art])}</div></div>`;
  if (c.imp) return `<div class="cardsecret imp"><div class="big" style="font-size:38px">You're the imposter!</div><p style="font-size:20px;margin:8px 0 0">${c.cat ? `Hint: the secret word is a <b>${esc(c.cat)}</b>.` : 'You don\'t know the word. Listen and blend in.'}</p></div>`;
  return `<div class="cardsecret"><p style="margin:0">Your secret word</p><div class="big">${esc(c.word)}</div></div>`;
}
function vICard() {
  const c = myCard(); if (!c) return wait('Round in progress', 'You\'ll join in the next round.');
  const done = S.imp.ready.includes(ME.id) || pend?.t === 'ready';
  return `${cardHtml(c)}<p class="center muted" style="margin:0">Don't show anyone your screen!</p>${done ? wait('Got it!', 'Wait for the clue round.') : `<button class="ok" id="ready" style="font-size:22px">I've seen my card</button>`}`;
}
function vIClue() {
  const c = myCard(); if (!c) return wait('Round in progress', 'You\'ll join in the next round.');
  if (S.imp.clued.includes(ME.id) || pend?.t === 'clue') return wait('Clue sent!', 'Waiting for the others…');
  return `<details class="card"><summary><b>Peek at my card</b></summary><div style="margin-top:10px">${cardHtml(c)}</div></details>
  <div class="row" style="justify-content:space-between;font-weight:600"><span>Your one-word clue</span><span id="tleft"></span></div><div class="timer"><div id="tbar"></div></div>
  <form id="cf"><input type="text" id="clue" maxlength="24" autocomplete="off" placeholder="One word" enterkeyhint="send"><p id="cerr" style="color:var(--red);margin:0"></p><button class="go" style="font-size:22px">Send clue</button></form>`;
}
function vIVote() {
  const c = myCard(); if (!c) return wait('Round in progress', 'You\'ll join in the next round.');
  if (S.imp.voted.includes(ME.id) || pend?.t === 'vote') return wait('Vote in!', 'Waiting for the others…');
  const others = S.players.filter(p => p[0] !== ME.id && S.imp.cards[p[0]]);
  return `<div class="row" style="justify-content:space-between;font-weight:600"><span>Who's the imposter?</span><span id="tleft"></span></div><div class="timer"><div id="tbar"></div></div>
  <p class="muted" style="margin:0">Read the clues on the shared screen, then tap a name.</p>
  <div class="names">${others.map(p => `<button data-v="${p[0]}"><b>${esc(p[1])}</b> <span class="muted">“${esc(S.imp.clues?.[p[0]] ?? '…')}”</span></button>`).join('')}</div>`;
}
function vIRev() {
  const o = S.imp.out; if (!o) return wait('Counting votes…');
  const wasImp = o.imps.includes(ME.id), pts = o.pts[ME.id] || 0;
  const t = wasImp ? (o.escaped.includes(ME.id) ? 'You escaped!' : 'You got caught!') : pts ? 'You found an imposter!' : 'The imposter fooled you!';
  return `<div class="res ${pts ? 'good' : 'bad'} center pop"><div class="big" style="font-size:38px">${t}</div><p style="font-size:22px;margin:8px 0 0">${pts ? `+${pts} points` : 'No points this round'}</p></div>
  <p class="center" style="font-size:20px">${S.level === 0 ? `Most people had the <b>${esc(NAMES[o.word].toLowerCase())}</b>.` : `The word was <b>${esc(o.word)}</b>.`}</p>${standing()}`;
}

function bindLeave() { const l = $('leave'); if (l) l.onclick = () => { send({ t: 'leave' }); store.del(KEY); ME = { id: uid(), name: ME.name, code: '' }; if (room) room.close(); room = null; clearInterval(joinTimer); S = null; showJoin(); }; }
function bind() {
  bindLeave();
  app.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { if (pend) return; pend = { t: 'answer', n: S.q.n, c: +b.dataset.c }; send(pend); if (navigator.vibrate) try { navigator.vibrate(30); } catch {} render(); });
  const r = $('ready'); if (r) r.onclick = () => { pend = { t: 'ready' }; send(pend); render(); };
  const cf = $('cf'); if (cf) cf.addEventListener('submit', e => {
    e.preventDefault();
    const v = $('clue').value.trim().split(/\s+/)[0] || '';
    if (!v) return;
    const c = myCard(); const secret = (c.word || (c.art ? NAMES[c.art] : '')).toLowerCase();
    if (secret && secret.split(/\s+/).some(w => w.length > 2 && v.toLowerCase().includes(w))) { $('cerr').textContent = 'Too easy! Don\'t use the secret word itself.'; return; }
    pend = { t: 'clue', text: v }; send(pend); render();
  });
  app.querySelectorAll('.names [data-v]').forEach(b => b.onclick = () => { pend = { t: 'vote', target: b.dataset.v }; send(pend); render(); });
}

// Timer bar and picture zoom.
setInterval(() => {
  if (!S) return;
  const dur = S.q && S.phase === 'q' ? S.q.dur : S.imp?.dur;
  if (!dur) return;
  const rem = Math.max(0, deadline - Date.now());
  const bar = $('tbar'); if (bar) bar.style.width = `${(rem / dur) * 100}%`;
  const tl = $('tleft'); if (tl) tl.textContent = Math.ceil(rem / 1000) + 's';
  const z = $('zsvg'); if (z && S.q) z.style.transform = `scale(${zoomScale(S.level, rem / S.q.dur)})`;
}, 250);

// Boot last, so everything above is defined.
if (!configured) app.innerHTML = `<div class="card center"><h2>Not set up yet</h2><p>The host still needs to add the Supabase keys.</p></div>`;
else if (ME.code && ME.name && (!params.get('code') || params.get('code').toUpperCase() === ME.code)) connect();
else showJoin();
