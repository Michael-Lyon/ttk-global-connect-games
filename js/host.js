// Host screen: owns the game. Players only send answers; the host scores and broadcasts state.
import { openRoom, configured, isLocal, store, esc } from './bus.js';
import { svg, NAMES, FOCUS } from './art.js';
import { LEVELS, GAMES, buildRound, bankSize, shuffle, IMP_WORDS, IMP_PAIRS } from './content.js';
import { zoomScale, SHAPES, COLORS } from './shared.js';

const $ = id => document.getElementById(id);
const app = $('app');
const KEY = 'ttk-host-v1';
const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({ length: 4 }, () => CODE_CH[Math.floor(Math.random() * CODE_CH.length)]).join('');

const fresh = () => ({ code: newCode(), at: Date.now(), phase: 'lobby', players: {}, order: [], kicked: [], game: 'zoom', level: 1, count: 8, secs: 20, nImp: 0, round: [], qi: 0, deadline: 0, answers: {}, results: {}, imp: null });

let H = store.get(KEY);
if (!H || Date.now() - H.at > 12 * 3600e3) H = fresh();
let room = null;


function start() {
  room = openRoom(H.code, onMsg, s => { $('status').textContent = s === 'live' ? (isLocal ? 'Local test mode' : 'Live') : s === 'error' ? 'Connection problem, retrying…' : 'Connecting…'; if (s === 'live') push(); });
  $('codebox').innerHTML = `Room <b>${H.code}</b>`;
  render();
  setInterval(tick, 250);
  setInterval(push, 1500);
}

const joinUrl = () => `${location.origin}${location.pathname.replace(/host(\.html)?$/, '')}?code=${H.code}${isLocal ? '&local=1' : ''}`;
const shortUrl = () => `${location.host}${location.pathname.replace(/host(\.html)?$/, '')}`;
const save = () => { H.at = Date.now(); store.set(KEY, H); };
const plist = () => H.order.filter(id => H.players[id]).map(id => H.players[id]);
const ranked = () => plist().slice().sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
const active = () => plist().filter(p => !p.away);

/* ---------- messages from players ---------- */
function onMsg(m) {
  if (!m || !m.id) return;
  if (H.kicked.includes(m.id)) { push(); return; }
  const p = H.players[m.id];
  if (m.t === 'join') {
    let name = String(m.name || '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Player';
    if (!p) {
      const taken = new Set(plist().map(x => x.name.toLowerCase()));
      let n = name, i = 2; while (taken.has(n.toLowerCase())) n = `${name} ${i++}`;
      H.players[m.id] = { id: m.id, name: n, score: 0, streak: 0, color: COLORS[H.order.length % COLORS.length] };
      H.order.push(m.id); save(); render();
    }
    push(); return;
  }
  if (!p) return;
  if (m.t === 'answer' && H.phase === 'q' && m.n === H.qi + 1 && !H.answers[m.id] && Number.isInteger(m.c) && m.c >= 0 && m.c < 4) {
    H.answers[m.id] = { c: m.c, rem: Math.max(0, H.deadline - Date.now()) };
    save(); renderLive(); push();
    if (Object.keys(H.answers).length >= plist().length) reveal();
    return;
  }
  const I = H.imp;
  if (!I) return;
  if (m.t === 'ready' && H.phase === 'icard' && I.cards[m.id] && !I.ready.includes(m.id)) { I.ready.push(m.id); save(); renderLive(); push(); }
  if (m.t === 'clue' && H.phase === 'iclue' && I.cards[m.id] && !(m.id in I.clues)) { I.clues[m.id] = String(m.text || '').trim().slice(0, 24) || '…'; save(); renderLive(); push(); if (Object.keys(I.clues).length >= Object.keys(I.cards).length) toVote(); }
  if (m.t === 'vote' && H.phase === 'ivote' && I.cards[m.id] && !(m.id in I.votes) && I.cards[m.target] && m.target !== m.id) { I.votes[m.id] = m.target; save(); renderLive(); push(); if (Object.keys(I.votes).length >= Object.keys(I.cards).length) impReveal(); }
}

/* ---------- public state (never contains the right answer before the reveal) ---------- */
function pub() {
  const s = { t: 'state', code: H.code, phase: H.phase, game: H.game, level: H.level, kicked: H.kicked, players: plist().map(p => [p.id, p.name, p.score, p.color]) };
  if (H.phase === 'q' || H.phase === 'rev') {
    const q = H.round[H.qi];
    s.q = { n: H.qi + 1, total: H.round.length, kind: q.kind, art: q.art || null, letters: q.letters || null, hint: q.hint || null, text: q.text || null, options: q.options, dur: H.secs * 1000, rem: H.phase === 'q' ? Math.max(0, H.deadline - Date.now()) : 0 };
    s.answered = Object.keys(H.answers);
  }
  if (H.phase === 'rev') s.rev = { correct: H.round[H.qi].correct, res: H.results };
  if (H.imp && H.phase.startsWith('i')) {
    const I = H.imp;
    s.imp = { cards: I.cards, ready: I.ready, clued: Object.keys(I.clues), voted: Object.keys(I.votes), rem: Math.max(0, H.deadline - Date.now()), dur: I.dur };
    if (H.phase === 'ivote' || H.phase === 'irev') s.imp.clues = I.clues;
    if (H.phase === 'irev') s.imp.out = I.out;
  }
  return s;
}
function push() { if (room) room.send(pub()); }

/* ---------- timing ---------- */
function tick() {
  const rem = Math.max(0, H.deadline - Date.now());
  const bar = $('tbar');
  if (bar) bar.style.width = `${(rem / ((H.phase === 'q' ? H.secs * 1000 : H.imp?.dur) || 1)) * 100}%`;
  const tl = $('tleft'); if (tl) tl.textContent = Math.ceil(rem / 1000);
  if (H.phase === 'q') {
    const z = $('zsvg'); const q = H.round[H.qi];
    if (z && q.kind === 'zoom') z.style.transform = `scale(${zoomScale(H.level, rem / (H.secs * 1000))})`;
    if (rem <= 0) reveal();
  }
  if (H.phase === 'iclue' && rem <= 0) toVote();
  if (H.phase === 'ivote' && rem <= 0) impReveal();
}

/* ---------- quiz-style games ---------- */
function startRound() {
  if (H.game === 'imposter') return startImposter();
  H.round = buildRound(H.game, H.level, Math.min(H.count, bankSize(H.game, H.level)));
  H.qi = 0; askQuestion();
}
function askQuestion() {
  H.phase = 'q'; H.answers = {}; H.results = {}; H.deadline = Date.now() + H.secs * 1000 + 600;
  save(); render(); push();
}
function reveal() {
  if (H.phase !== 'q') return;
  const q = H.round[H.qi];
  for (const p of plist()) {
    const a = H.answers[p.id];
    if (a && a.c === q.correct) {
      p.streak = (p.streak || 0) + 1;
      const pts = Math.round(500 + 500 * Math.min(1, a.rem / (H.secs * 1000))) + Math.min(250, 50 * (p.streak - 1));
      p.score += pts; H.results[p.id] = { ok: 1, pts, c: a.c, streak: p.streak };
    } else { p.streak = 0; H.results[p.id] = { ok: 0, pts: 0, c: a ? a.c : -1 }; }
  }
  H.phase = 'rev'; save(); render(); push();
}
function next() {
  if (H.phase === 'rev') { if (H.qi + 1 < H.round.length) { H.qi++; askQuestion(); } else { H.phase = 'final'; save(); render(); push(); } }
}

/* ---------- imposter ---------- */
function startImposter() {
  const ids = plist().map(p => p.id);
  const n = H.nImp || Math.max(1, Math.round(ids.length / 8));
  const imps = shuffle(ids).slice(0, Math.min(n, Math.max(1, Math.floor((ids.length - 1) / 2))));
  const cards = {};
  let word, alt = null, cat = null;
  if (H.level === 0) { const pr = shuffle(IMP_PAIRS)[0]; const f = Math.random() < .5; word = f ? pr[0] : pr[1]; alt = f ? pr[1] : pr[0]; }
  else { const w = shuffle(IMP_WORDS)[0]; word = w[0]; cat = w[1]; }
  for (const id of ids) {
    const isImp = imps.includes(id);
    if (H.level === 0) cards[id] = { art: isImp ? alt : word };
    else cards[id] = isImp ? { imp: 1, cat: H.level === 1 ? cat : null } : { word };
  }
  H.imp = { word, alt, cat, imps, cards, ready: [], clues: {}, votes: {}, out: null, dur: 0 };
  H.phase = 'icard'; H.deadline = 0; save(); render(); push();
}
function toClues() { H.phase = 'iclue'; H.imp.dur = 60000; H.deadline = Date.now() + H.imp.dur; save(); render(); push(); }
function toVote() { if (H.phase !== 'iclue') return; H.phase = 'ivote'; H.imp.dur = 45000; H.deadline = Date.now() + H.imp.dur; save(); render(); push(); }
function impReveal() {
  if (H.phase !== 'ivote') return;
  const I = H.imp; const tally = {};
  for (const t of Object.values(I.votes)) tally[t] = (tally[t] || 0) + 1;
  const max = Math.max(0, ...Object.values(tally));
  const caught = I.imps.filter(id => max > 0 && tally[id] === max);
  const escaped = I.imps.filter(id => !caught.includes(id));
  const pts = {};
  for (const id of escaped) pts[id] = 1000;
  for (const [voter, t] of Object.entries(I.votes)) if (!I.imps.includes(voter) && I.imps.includes(t)) pts[voter] = 500;
  for (const [id, v] of Object.entries(pts)) if (H.players[id]) H.players[id].score += v;
  I.out = { imps: I.imps, word: I.word, alt: I.alt, tally, caught, escaped, pts };
  H.phase = 'irev'; H.deadline = 0; save(); render(); push();
}

/* ---------- actions ---------- */
app.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a, v = b.dataset.v;
  if (a === 'game') H.game = v;
  else if (a === 'level') H.level = +v;
  else if (a === 'count') H.count = +v;
  else if (a === 'secs') H.secs = +v;
  else if (a === 'nimp') H.nImp = +v;
  else if (a === 'start') return startRound();
  else if (a === 'next') return next();
  else if (a === 'skip') { if (H.phase === 'q') reveal(); else if (H.phase === 'iclue') toVote(); else if (H.phase === 'ivote') impReveal(); return; }
  else if (a === 'toclues') return toClues();
  else if (a === 'lobby') { H.phase = 'lobby'; H.imp = null; }
  else if (a === 'kick') { if (!H.kicked.includes(v)) H.kicked.push(v); delete H.players[v]; H.order = H.order.filter(x => x !== v); if (H.imp) delete H.imp.cards[v]; }
  else if (a === 'hideclue') { if (H.imp && v in H.imp.clues) H.imp.clues[v] = '(hidden)'; }
  else if (a === 'reset') { for (const p of plist()) { p.score = 0; p.streak = 0; } }
  else if (a === 'newroom') { if (!document.getElementById('sure')) { b.outerHTML = `<button class="go" id="sure" data-a="newroom">Yes, close this room</button>`; return; } store.del(KEY); location.reload(); return; }
  save(); render(); push();
});
addEventListener('keydown', e => {
  if (e.target.closest('input,button')) return;
  if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') { if (H.phase === 'rev') { e.preventDefault(); next(); } }
});

/* ---------- rendering ---------- */
const optsHtml = (q, show) => `<div class="opts">${q.options.map((o, i) => `<div class="opt o${i}${show ? (i === q.correct ? ' right' : ' dim') : ''}"><i>${SHAPES[i]}</i>${esc(o)}</div>`).join('')}</div>`;
const lbHtml = (n = 99) => `<div class="lb">${ranked().slice(0, n).map((p, i) => `<div><span>${i + 1}</span><span>${esc(p.name)}</span><b>${p.score}</b></div>`).join('') || '<p class="muted">No players yet.</p>'}</div>`;
const pressed = (a, b) => `aria-pressed="${a === b}"`;

function render() {
  const f = { lobby: rLobby, q: rQuestion, rev: rReveal, final: rFinal, icard: rICard, iclue: rIClue, ivote: rIVote, irev: rIRev }[H.phase] || rLobby;
  app.innerHTML = f();
  tick();
}
// Light update while players are answering, so the screen does not flicker.
function renderLive() {
  const c = $('answered'); if (c) c.textContent = liveCount();
  const pl = $('plist'); if (pl && H.phase === 'lobby') pl.innerHTML = playersHtml();
  if (H.phase === 'icard' || H.phase === 'iclue' || H.phase === 'ivote') { const w = $('who'); if (w) w.innerHTML = waitingHtml(); }
}
function liveCount() {
  if (H.phase === 'q') return `${Object.keys(H.answers).length} of ${plist().length} answered`;
  const I = H.imp; if (!I) return '';
  const total = Object.keys(I.cards).length;
  if (H.phase === 'icard') return `${I.ready.length} of ${total} have seen their card`;
  if (H.phase === 'iclue') return `${Object.keys(I.clues).length} of ${total} clues in`;
  if (H.phase === 'ivote') return `${Object.keys(I.votes).length} of ${total} votes in`;
  return '';
}
const playersHtml = () => plist().map(p => `<span class="chip"><i style="background:${p.color}"></i>${esc(p.name)}<button data-a="kick" data-v="${p.id}" aria-label="Remove ${esc(p.name)}">✕</button></span>`).join('') || '<span class="muted">Waiting for players to join…</span>';
function waitingHtml() {
  const I = H.imp; const done = H.phase === 'icard' ? I.ready : H.phase === 'iclue' ? Object.keys(I.clues) : Object.keys(I.votes);
  return `<p class="muted" id="answered">${liveCount()}</p><div class="players">${Object.keys(I.cards).filter(id => H.players[id]).map(id => `<span class="chip" style="${done.includes(id) ? '' : 'opacity:.4'}"><i style="background:${H.players[id].color}"></i>${esc(H.players[id].name)}</span>`).join('')}</div>`;
}

function rLobby() {
  let qr = '';
  try { const q = window.qrcode(0, 'M'); q.addData(joinUrl()); q.make(); qr = `<div class="qr">${q.createSvgTag({ cellSize: 5, margin: 1, scalable: true })}</div>`; } catch {}
  const isImp = H.game === 'imposter';
  const max = bankSize(H.game, H.level);
  const n = plist().length;
  return `<div class="lobby">
  <div>
    <div class="joinbox"><div>Join on your phone at</div><div class="url">${esc(shortUrl())}</div><div>with code</div><div class="bigcode">${H.code}</div>${qr}</div>
    <h3 style="margin-top:20px">${n} player${n === 1 ? '' : 's'} in the room</h3>
    <div class="players" id="plist">${playersHtml()}</div>
  </div>
  <div class="card">
    <h2>Pick a game</h2>
    <div class="games">${Object.entries(GAMES).map(([k, g]) => `<button data-a="game" data-v="${k}" ${pressed(H.game, k)}><b>${g.name}</b>${g.blurb}</button>`).join('')}</div>
    <label class="k">Difficulty</label>
    <div class="pills">${LEVELS.map((l, i) => `<button data-a="level" data-v="${i}" ${pressed(H.level, i)}>${l}</button>`).join('')}</div>
    ${isImp ? `<label class="k">Imposters</label><div class="pills"><button data-a="nimp" data-v="0" ${pressed(H.nImp, 0)}>Auto (${Math.max(1, Math.round(n / 8))})</button>${[1, 2, 3, 4].map(i => `<button data-a="nimp" data-v="${i}" ${pressed(H.nImp, i)}>${i}</button>`).join('')}</div>`
    : `<label class="k">Questions</label><div class="pills">${[5, 8, 10, 15].map(i => `<button data-a="count" data-v="${i}" ${pressed(H.count, i)} ${i > max ? 'disabled' : ''}>${i}</button>`).join('')}</div>
       <label class="k">Seconds per question</label><div class="pills">${[15, 20, 30].map(i => `<button data-a="secs" data-v="${i}" ${pressed(H.secs, i)}>${i}</button>`).join('')}</div>`}
    <button class="go" data-a="start" style="width:100%;font-size:22px;margin-top:6px" ${n < (isImp ? 3 : 1) ? 'disabled' : ''}>${n < (isImp ? 3 : 1) ? (isImp ? 'Imposter needs 3+ players' : 'Waiting for players') : 'Start ' + GAMES[H.game].name}</button>
    <h3 style="margin-top:22px">Scores so far</h3>
    <div style="margin-top:8px">${lbHtml(10)}</div>
    <div class="foot"><button data-a="reset">Reset scores</button><button data-a="newroom">New room</button></div>
  </div></div>`;
}

const zoomAttr = (k, sc) => { const f = FOCUS[k] || [50, 50]; return `id="zsvg" style="transform-origin:${f[0]}% ${f[1]}%;transform:scale(${sc})"`; };
function promptHtml(q, done) {
  if (q.kind === 'zoom') return `<div class="pic" style="max-width:min(100%,56vh);margin:0 auto">${svg(q.art, zoomAttr(q.art, done ? 1 : zoomScale(H.level, 1)))}</div>`;
  if (q.kind === 'anagram') return `${q.art ? `<div class="pic" style="width:min(220px,40vw);margin:0 auto 16px">${svg(q.art)}</div>` : ''}<div class="letters">${q.letters.split('').map(c => `<b>${c}</b>`).join('')}</div>${q.hint ? `<p class="muted" style="text-align:center;font-size:22px">Clue: ${esc(q.hint)}</p>` : ''}`;
  return `<div class="qtext">${esc(q.text)}</div>`;
}

function rQuestion() {
  const q = H.round[H.qi];
  return `<div class="meta"><span>${GAMES[H.game].name} · Question ${H.qi + 1} of ${H.round.length}</span><span id="answered">${liveCount()}</span><span><span id="tleft"></span>s</span></div>
  <div class="timer"><div id="tbar"></div></div>
  <div class="qwrap${q.kind === 'quiz' ? ' wide' : ''}" style="margin-top:22px"><div>${promptHtml(q, false)}</div><div>${q.kind === 'anagram' ? '<p class="muted" style="text-align:center">Which word is it?</p>' : ''}${optsHtml(q, false)}</div></div>
  <div class="foot"><button data-a="skip">End question now</button></div>`;
}
function rReveal() {
  const q = H.round[H.qi];
  const counts = [0, 0, 0, 0]; for (const a of Object.values(H.answers)) counts[a.c]++;
  const mx = Math.max(1, ...counts);
  const last = H.qi + 1 >= H.round.length;
  return `<div class="meta"><span>${GAMES[H.game].name} · Question ${H.qi + 1} of ${H.round.length}</span><span>${counts[q.correct]} of ${plist().length} got it right</span></div>
  <div class="side"><div>
    <div class="qwrap${q.kind === 'quiz' ? ' wide' : ''}"><div>${promptHtml(q, true)}</div><div>${optsHtml(q, true)}</div></div>
    <div class="counts">${counts.map((c, i) => `<div class="o${i}" style="height:${12 + (c / mx) * 88}%">${c}</div>`).join('')}</div>
  </div><div><h3>Leaderboard</h3><div style="margin-top:10px">${lbHtml(8)}</div></div></div>
  <div class="foot"><button class="go" data-a="next" style="font-size:22px">${last ? 'See the winners' : 'Next question'}</button></div>`;
}
function rFinal() {
  const r = ranked(); const pod = [r[1], r[0], r[2]];
  return `<div style="text-align:center"><div class="big pop">${r[0] ? `🏆 ${esc(r[0].name)} wins!` : 'Game over'}</div></div>
  <div class="podium">${pod.map((p, i) => `<div class="p${[2, 1, 3][i]}">${p ? `<span>${esc(p.name)}</span>${p.score} pts<div style="font-size:44px">${[2, 1, 3][i]}</div>` : ''}</div>`).join('')}</div>
  <div class="card" style="max-width:900px;margin:0 auto"><h3>Everyone</h3><div style="margin-top:10px">${lbHtml()}</div></div>
  <div class="foot"><button data-a="reset">Reset scores</button><button class="go" data-a="lobby" style="font-size:20px">Play another game</button></div>`;
}

function impHead(step) { return `<div class="meta"><span>Imposter · ${LEVELS[H.level]}</span><span>Step ${step} of 4</span>${H.phase === 'iclue' || H.phase === 'ivote' ? '<span><span id="tleft"></span>s</span>' : '<span></span>'}</div>${H.phase === 'iclue' || H.phase === 'ivote' ? '<div class="timer"><div id="tbar"></div></div>' : ''}`; }
function rICard() {
  return `${impHead(1)}<div class="card" style="text-align:center;margin-top:16px"><div class="big">Look at your phone</div>
  <p style="font-size:22px;max-width:46ch;margin:12px auto">${H.level === 0 ? 'Everyone has a secret picture. Some people have a different picture, and they don\'t know it!' : `Everyone has a secret Christmas word, except ${H.imp.imps.length === 1 ? 'one imposter' : H.imp.imps.length + ' imposters'}. Don't show anyone your screen.`}</p>
  <div id="who">${waitingHtml()}</div></div>
  <div class="foot"><button class="go" data-a="toclues" style="font-size:22px">Everyone ready: give clues</button></div>`;
}
function rIClue() {
  return `${impHead(2)}<div class="card" style="text-align:center;margin-top:16px"><div class="big">Type one word on your phone</div>
  <p style="font-size:22px">A clue about your ${H.level === 0 ? 'picture' : 'secret word'}. Not too obvious, or the imposter will guess it!</p><div id="who">${waitingHtml()}</div></div>
  <div class="foot"><button data-a="skip">Show clues now</button></div>`;
}
function clueGrid(showImp) {
  const I = H.imp;
  const ids = Object.keys(I.cards).filter(id => H.players[id]);
  return `<div class="clues">${ids.map(id => `<div class="${showImp && I.imps.includes(id) ? 'imp' : ''}"><span class="muted">${esc(H.players[id].name)}</span><b>${esc(I.clues[id] ?? '—')}</b>${showImp ? `<span class="muted">${I.out.tally[id] || 0} vote${(I.out.tally[id] || 0) === 1 ? '' : 's'}</span>` : (I.clues[id] && I.clues[id] !== '(hidden)' ? `<button data-a="hideclue" data-v="${id}" style="min-height:30px;padding:0 10px;font-size:14px;margin-top:4px">Hide</button>` : '')}</div>`).join('')}</div>`;
}
function rIVote() {
  return `${impHead(3)}<h2 style="margin-top:16px">Who's the imposter? Vote on your phone</h2>${clueGrid(false)}<div id="who">${waitingHtml()}</div>
  <div class="foot"><button data-a="skip">Reveal now</button></div>`;
}
function rIRev() {
  const I = H.imp, o = I.out;
  const names = ids => ids.map(id => H.players[id]?.name || 'someone').map(esc).join(', ');
  return `${impHead(4)}<div class="card" style="text-align:center;margin-top:16px">
  ${H.level === 0 ? `<div class="row" style="justify-content:center;gap:30px"><div style="width:160px"><div class="pic">${svg(o.word)}</div><p>Most people: <b>${esc(NAMES[o.word])}</b></p></div><div style="width:160px"><div class="pic">${svg(o.alt)}</div><p>Imposter: <b>${esc(NAMES[o.alt])}</b></p></div></div>` : `<p class="muted" style="margin:0">The secret word was</p><div class="big">${esc(o.word)}</div>`}
  <p style="font-size:24px;margin:10px 0 0">Imposter${o.imps.length > 1 ? 's' : ''}: <b>${names(o.imps)}</b></p>
  <p style="font-size:20px">${o.caught.length ? `Caught: ${names(o.caught)}. ` : ''}${o.escaped.length ? `Escaped (+1000): ${names(o.escaped)}.` : 'No imposter escaped!'} Everyone who voted for an imposter gets +500.</p></div>
  ${clueGrid(true)}
  <div style="max-width:640px"><h3>Leaderboard</h3><div style="margin-top:10px">${lbHtml(8)}</div></div>
  <div class="foot"><button data-a="start">Another imposter round</button><button class="go" data-a="lobby" style="font-size:20px">Back to games</button></div>`;
}

/* ---------- boot (last, so everything above is defined) ---------- */
if (!configured) {
  app.innerHTML = `<div class="card"><h2>Almost ready</h2><p>Add your Supabase URL and anon key to <b>js/config.js</b>, then deploy again. See the README for the steps.</p><p class="muted">To try it without Supabase, open this page with <b>?local=1</b> on the end of the address, and open the player page in other tabs the same way.</p></div>`;
} else start();
