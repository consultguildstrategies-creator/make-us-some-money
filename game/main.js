import 'pixi.js/unsafe-eval';   // strict CSP (no eval): use Pixi's precompiled shader/uniform paths
import { Application, Assets } from 'pixi.js';
import { Race, VEHICLES } from './race.js';
import { STAGES } from '../stages/index.js';
import { initInput, keys } from '../engine/input.js';
import { unlockAudio, sfx, toggleMute } from '../engine/audio.js';
import { DL_LINE, HIDE_LINES, HELMET_LINE, RIVAL_CAUGHT, trophyFor, SAFETY_LINE, LADDER } from './fines.js';

const BASE_W = 960, STEP = 1 / 60, SAVE_KEY = 'musm.v1';
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rupees = (n) => '₹' + n.toLocaleString('en-IN');
const show = (id) => document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('on', el.id === id));
const state = { vehicle: 'scooter', stage: STAGES[0], race: null, paused: false, hold: 0 };

// ------------------------------------------------------------------ saved progress (this browser only)
function loadSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || { best: {} }; } catch { return { best: {} }; } }
function saveResult(stageId, res) {
  try {
    const s = loadSave(), b = s.best[stageId];
    const better = !b || (!res.houseSold && (b.houseSold || res.rank < b.rank || (res.rank === b.rank && res.challan < b.challan)));
    if (better) { s.best[stageId] = res; localStorage.setItem(SAVE_KEY, JSON.stringify(s)); }
  } catch { /* storage blocked: play on without saving */ }
}

// ------------------------------------------------------------------ back to the booking form
const BOOKING = 'https://www.rent24now.com/twowheelers';   // Rent24 two-wheeler booking page
function backUrl() {
  try {
    const u = new URL(new URLSearchParams(location.search).get('back') || BOOKING);
    return (u.protocol === 'https:' && (u.hostname === 'rent24now.com' || u.hostname.endsWith('.rent24now.com'))) ? u.href : BOOKING;
  } catch { return BOOKING; }
}

async function boot() {
  const app = new Application();
  await app.init({ width: BASE_W, height: 540, background: 0x5aa7ef, antialias: false, resolution: 1, preference: 'webgl' });
  $('#stage').appendChild(app.canvas);
  const fit = () => app.renderer.resize(BASE_W, Math.round(Math.max(420, Math.min(720, BASE_W / (innerWidth / innerHeight)))));
  addEventListener('resize', fit); fit();

  const sheets = await Promise.all((await (await fetch('assets/atlases.json')).json()).map((f) => Assets.load('assets/' + f)));
  const sheet = mergeSheets(sheets);
  // swappable ads (tools/make_ads.mjs): textures go in with the sprites as ads/<id>_wide / ads/<id>_tall
  try {
    state.ads = await (await fetch('ads/ads.json')).json();
    await Promise.all(state.ads.flatMap((a) => (a.slots.includes('pillar') ? ['wide', 'tall'] : ['wide']).map(async (f) => {
      sheet.textures[`ads/${a.id}_${f}`] = await Assets.load(`ads/${a.id}_${f}.webp`); })));
  } catch (e) { state.ads = []; console.warn('ads not loaded', e); }
  initInput(() => togglePause());
  buildMenus(app, sheet);
  document.querySelectorAll('.back-booking').forEach((a) => (a.href = backUrl()));
  $('#loading').remove(); show('title');

  let acc = 0, last = performance.now(), fpsT = 0, fpsN = 0;
  app.ticker.add(() => {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    const r = state.race;
    if (r && !state.paused && !portrait()) {
      if (state.hold > 0) state.hold -= dt;                  // ladder stamp freeze
      else { acc += dt; while (acc >= STEP) { r.update(STEP); acc -= STEP; } }
      try { r.render(); } catch (e) { showError(e); }
      hud(r);
    }
    fpsN++; fpsT += dt; if (fpsT >= 1) { window.__fps = fpsN / fpsT; fpsN = 0; fpsT = 0; }
  });
  window.__MUSM = { app, state, keys, sheet, start: (st, v) => startRace(app, sheet, st, v), hud: (r) => { hudT = 0; hud(r); } };
}

function mergeSheets(sheets) {
  if (sheets.length === 1) return sheets[0];
  const out = { textures: {}, data: { frames: {} } };
  for (const s of sheets) { Object.assign(out.textures, s.textures); Object.assign(out.data.frames, s.data.frames); }
  return out;
}

function stageCards(app, sheet) {
  const list = $('#stages'); list.innerHTML = ''; const best = loadSave().best;
  for (const st of STAGES) {
    const b = document.createElement('button'); b.className = 'card' + (st.built ? '' : ' locked');
    const bs = best[st.id];
    const bestTxt = bs ? `<em>Best: ${bs.houseSold ? 'house sold 🏠' : ['', '1st', '2nd', '3rd', '4th'][bs.rank] + ' · ' + rupees(bs.challan)}</em>` : '';
    b.innerHTML = `<b>Stage ${st.n}</b><span>${esc(st.name)}</span><small>${st.km} km · ${esc(st.built ? st.blurb : 'Coming soon')}</small>${bestTxt}`;
    if (st.built) b.onclick = () => startRace(app, sheet, st.id, state.vehicle);
    list.appendChild(b);
  }
}

function buildMenus(app, sheet) {
  document.addEventListener('pointerdown', unlockAudio);
  document.addEventListener('keydown', unlockAudio);
  $('#btn-play').addEventListener('click', goLandscape);
  $('#btn-play').onclick = () => { stageCards(app, sheet); show('pick'); };
  document.querySelectorAll('[data-veh]').forEach((b) => (b.onclick = () => {
    state.vehicle = b.dataset.veh; document.querySelectorAll('[data-veh]').forEach((x) => x.classList.toggle('sel', x === b));
  }));
  $('#btn-again').onclick = () => startRace(app, sheet, state.stage.id, state.vehicle);
  $('#btn-menu').onclick = () => { endRace(); stageCards(app, sheet); show('pick'); };
  $('#btn-pause').onclick = () => togglePause();
  $('#btn-resume').onclick = () => togglePause();
  $('#btn-quit').onclick = () => { state.paused = false; endRace(); stageCards(app, sheet); show('pick'); };
  $('#btn-mute').onclick = (e) => { e.currentTarget.textContent = toggleMute() ? '🔇' : '🔊'; };
  $('#btn-home').onclick = () => { endRace(); show('title'); };
}

function endRace() {
  if (state.race) { state.race.destroy(); state.race = null; }
  ['#hud', '#pad'].forEach((s) => $(s).classList.remove('on')); clearOverlays();
}

function startRace(app, sheet, stageId, vehicle) {
  endRace();
  state.stage = STAGES.find((s) => s.id === stageId); state.vehicle = vehicle; state.hold = 0;
  const r = new Race(app, sheet, state.stage, vehicle, { onEvent, ads: state.ads });
  state.race = r; state.paused = false;
  show('none'); $('#hud').classList.add('on'); $('#pad').classList.add('on'); $('#sold').innerHTML = '';
  $('#hud-stage').textContent = `Stage ${state.stage.n} · ${state.stage.name} · ${VEHICLES[vehicle].label}`;
  countdown(r);
  if (state.stage.chases) setTimeout(() => state.race === r && toast('🚨 KOCHI RULE', 'Watch the Metro pillars in the middle of MG Road. And the police jeep.', 'info'), 300);
  if (state.stage.elephants) setTimeout(() => state.race === r && toast('🐘 MUNNAR RULE', 'Wild elephants cross this road. Honk at one and the game is over.', 'info'), 300);
  return r;
}

function countdown(r) {
  const el = $('#count'); el.classList.add('on'); let n = 3;
  const tick = () => {
    if (state.race !== r) return;
    if (portrait() || state.paused) { setTimeout(tick, 300); return; }   // wait for landscape
    if (n > 0) { el.textContent = n; sfx.beep(false); n--; setTimeout(tick, 700); }
    else { el.textContent = 'GO!'; sfx.beep(true); r.running = true; setTimeout(() => el.classList.remove('on'), 600);
      toast('No helmet. Cameras everywhere.', 'Hide behind cars and autos when you pass an AI camera. Speed past the police.', 'info'); }
  };
  tick();
}

// ------------------------------------------------------------------ events -> UI
function onEvent(e, r) {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  switch (e.type) {
    case 'fine': {
      const src = { camera: '📸 AI CAMERA', police: '👮 TRAFFIC POLICE', ped: '🗣️ PEDESTRIAN REPORTED YOU' }[e.entry.source];
      toast(`${src} · −₹500`, DL_LINE, 'fine'); break;
    }
    case 'ladder': {
      const st = e.step; state.hold = st.final ? 0 : 1.6;
      const el = $('#stampbox'); el.innerHTML = `<div class="stampbig">${st.icon} ${esc(st.item.toUpperCase())} SOLD</div><div class="sub">${esc(st.text)}</div>`;
      el.classList.add('on'); setTimeout(() => el.classList.remove('on'), st.final ? 2200 : 1600);
      $('#sold').innerHTML = r.sold.map((it) => LADDER.find((l) => l.item === it).icon).join(' ');
      break;
    }
    case 'camHidden': toast('🙈 HIDDEN!', pick(HIDE_LINES).replaceAll('{v}', e.v), 'good'); break;
    case 'camHelmet': case 'policeHelmet': toast('⛑️ HELMET ON', 'Nothing to report. The officer looks disappointed.', 'good'); break;
    case 'policeEscaped': toast('💨 ESCAPED', 'Too fast for the officer’s phone camera.', 'good'); break;
    case 'helmet': toast('⛑️ HELMET PICKED UP', HELMET_LINE, 'good'); break;
    case 'rivalCaught': toast('📸 RIVAL CAUGHT', pick(RIVAL_CAUGHT[e.id]), 'info'); break;
    case 'chaseStart': toast('🚨 INTERCEPTOR!', 'A police jeep is chasing you. Full throttle, clean lines, lose it.', 'fine'); break;
    case 'chaseEscaped': toast('😎 YOU LOST THEM', 'The interceptor gave up and went for tea.', 'good'); break;
    case 'chaseHelmet': toast('⛑️ HELMET ON', 'The interceptor caught up, saw the helmet, and drove off disappointed.', 'good'); break;
    case 'chaseCaught': break;   // the fine toast already says it
    case 'elephantAhead': toast('🐘 ELEPHANT CROSSING', 'Slow down. Wait. And whatever you do: do NOT honk.', 'info'); break;
    case 'elephantBump': toast('🐘 BOINK', 'You rode into an elephant. The elephant did not notice.', 'info'); break;
    case 'elephantAngry': toast('🐘 YOU HONKED AT AN ELEPHANT', 'It remembers. It is coming.', 'fine'); break;
    case 'finish': setTimeout(() => { if (state.race === r) results(r, e); }, e.houseSold ? 2300 : e.elephant ? 600 : 1300); break;
  }
}

const toasts = []; let toastBusy = false;
function toast(title, sub, kind) {
  if (kind === 'info' && toasts.length > 1) return;          // never queue up flavour text
  toasts.push({ title, sub, kind }); if (!toastBusy) nextToast();
}
function nextToast() {
  if (state.paused) { setTimeout(nextToast, 300); return; }   // hold toasts while paused
  const t = toasts.shift(), el = $('#toast');
  if (!t) { toastBusy = false; el.classList.remove('on'); return; }
  toastBusy = true; el.className = 'on ' + t.kind; el.innerHTML = `<b>${esc(t.title)}</b><span>${esc(t.sub)}</span>`;
  setTimeout(nextToast, t.kind === 'fine' ? 1900 : 1600);
}

let hudT = 0;
function hud(r) {
  const now = performance.now(); if (now - hudT < 80) return; hudT = now;
  $('#hud-pos').textContent = `${r.rank()}/4`;
  const ch = r.chase, chEl = $('#chase'); chEl.classList.toggle('on', !!ch);
  if (ch) { chEl.querySelector('b').textContent = Math.max(0, Math.round(ch.gap)); chEl.querySelector('i').style.width = `${Math.max(0, Math.min(100, 100 - ch.gap / 1.2))}%`; }
  const ele = r.elephants && r.elephants.length && !r.elephantAttack && r.activeElephant(190);
  $('#elewarn').classList.toggle('on', !!ele); $('#k-horn').classList.toggle('nohorn', !!ele);
  $('#hud-speed').textContent = r.kmh;
  $('#hud-km').textContent = r.kmDone.toFixed(2);
  $('#hud-challan').textContent = r.challan ? '−' + rupees(r.challan) : '₹0';
  $('#bar-me').style.left = `${Math.min(100, (r.position / r.finishZ) * 100)}%`;
  r.rivals.forEach((rv, i) => { const d = document.getElementById('bar-r' + i); if (d) d.style.left = `${Math.min(100, (rv.z / r.finishZ) * 100)}%`; });
  const lk = $('#lock'); lk.classList.toggle('on', r.lock > 0.05 && r.helmetT <= 0);
  $('#lock i').style.width = `${Math.min(100, r.lock * 100)}%`;
  const hm = $('#helm'); hm.classList.toggle('on', r.helmetT > 0); if (r.helmetT > 0) $('#helm span').textContent = Math.ceil(r.helmetT);
}

// ------------------------------------------------------------------ results: officer + helmet trophy + Crime Report
function clearOverlays() { toasts.length = 0; $('#toast').classList.remove('on'); $('#count').classList.remove('on'); $('#stampbox').classList.remove('on'); }

function results(r, e) {
  clearOverlays();
  const res = { rank: e.rank, challan: r.challan, houseSold: !!e.houseSold, elephant: !!e.elephant, fines: r.report.length };
  const t = trophyFor(res); saveResult(state.stage.id, { ...res, trophy: t.img });
  sfx.win();
  $('#res-trophy').src = `assets/${t.img}.webp`;
  $('#res-line').textContent = `“${t.line}”`;
  $('#res-title').textContent = res.elephant ? 'Elephant attack. Game over.' : res.houseSold ? 'House sold.' : ['', '1st place!', '2nd place', '3rd place', '4th place'][res.rank];
  $('#res-stats').innerHTML = `<div><b>${res.houseSold || res.elephant ? '—' : ['', '1st', '2nd', '3rd', '4th'][res.rank]}</b><span>position</span></div>
    <div><b>${res.fines}</b><span>challans</span></div><div><b class="neg">${res.challan ? '−' + rupees(res.challan) : '₹0'}</b><span>total</span></div>
    <div><b>${r.sold.length ? r.sold.map((it) => LADDER.find((l) => l.item === it).icon).join('') : '—'}</b><span>sold</span></div>`;
  $('#report').innerHTML = reportHtml(r);
  $('#safety').textContent = SAFETY_LINE;
  show('result');
}

function reportHtml(r) {
  if (!r.report.length) return '<p class="clean">No entries. The AI cameras are worried about their targets.</p>';
  return `<h3>CRIME REPORT · Stage ${state.stage.n}, ${esc(state.stage.name)}</h3>` + r.report.map((x) => `
    <article><header><b>Entry #${x.n}</b><span>${esc(x.time)} · ${esc(x.place)}</span><em>−₹${x.fine}</em></header>
    <p><i>Captured by:</i> ${esc(x.by)}</p><p><i>Offence:</i> ${esc(x.offence)}</p>
    <p class="said"><i>${x.source === 'camera' ? 'Camera says' : x.source === 'police' ? 'Officer says' : 'Witness says'}:</i> <b>“${esc(x.quote)}”</b></p>
    <p class="said"><i>Rider's statement:</i> <b>“${esc(x.statement)}”</b></p><p><i>Remark:</i> ${esc(x.remark)}</p>
    <p><i>Outcome:</i> ${esc(x.outcome)}</p>
    <p class="st">${esc(x.status)}</p></article>`).join('');
}

// ------------------------------------------------------------------ portrait phones
const PORTRAIT = matchMedia('(orientation: portrait) and (pointer: coarse)');
function portrait() { return PORTRAIT.matches; }
PORTRAIT.addEventListener('change', () => {
  const r = state.race;                       // turning upright mid-race pauses it; the player resumes from the pause screen
  if (portrait() && r && r.running && !r.finished && !state.paused) togglePause();
});
function goLandscape() {                     // Android: fullscreen + lock to landscape on the first tap (iOS ignores this; the overlay covers it)
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen && matchMedia('(pointer: coarse)').matches)
      el.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {});
  } catch {}
}

function togglePause() {
  const r = state.race; if (!r || r.finished) return; state.paused = !state.paused;
  if (state.paused) { $('#pause-report').innerHTML = reportHtml(r); $('#toast').classList.remove('on'); }
  show(state.paused ? 'paused' : 'none');
}

function showError(e) { const el = $('#err'); el.textContent = 'Error: ' + (e && e.message); el.style.display = 'block'; console.error(e); }

boot().catch(showError);
