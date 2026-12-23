// DUSTLINE KARTS — game loop and state machine.
// Cover (pick a circuit) -> countdown on the grid -> 3-lap race against
// 11 rivals -> podium. The slipstream chain is the core verb: tail a rival,
// stack links, cash out or go for the x3 mega-boost. ?shot=cover|grid|race|
// results renders deterministic scenes for the entry screenshots.

import { VIEW_W, VIEW_H, RACE, makeRng, clamp } from './config.js';
import { TRACK_DEFS, buildTrack } from './tracks.js';
import { makeKart, resetGrid, stepKart, updateSlipstream, aiInput, sortPlaces } from './kart.js';
import { updateBoxes, useItem, updateWorldItems } from './items.js';
import { drawWorld, makeParticles, spawnDust, stepParticles } from './render.js';
import { drawHud, drawBanner, drawCover, drawResults } from './hud.js';
import { initAudio, engineSound, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '7', 10) || 7;
const shot = params.get('shot');
const rng = makeRng(seed * 104729 + 17);

const state = {
  mode: 'cover', // cover | countdown | race | results
  trackIndex: 0,
  track: null,
  karts: [],
  order: [],
  cam: { x: 0, y: 0 },
  particles: makeParticles(),
  world: { shots: [], traps: [], flashes: [] },
  raceTime: 0,
  countdown: 0,
  countShown: 4,
  log: [],
  banner: null,
  chainPeak: 0,
  finishedCount: 0,
  time: 0,
};

function loadTrack(index) {
  state.trackIndex = ((index % TRACK_DEFS.length) + TRACK_DEFS.length) % TRACK_DEFS.length;
  state.track = buildTrack(TRACK_DEFS[state.trackIndex], seed + state.trackIndex);
  state.karts = Array.from({ length: RACE.racers }, (_, i) => makeKart(i, state.track));
  state.order = sortPlaces(state.karts);
  state.world = { shots: [], traps: [], flashes: [] };
  state.particles = makeParticles();
  state.raceTime = 0;
  state.log = [];
  state.chainPeak = 0;
  state.finishedCount = 0;
  snapCamera();
}

function player() { return state.karts[0]; }

function snapCamera() {
  const p = player();
  state.cam.x = p.x - VIEW_W / 2;
  state.cam.y = p.y - VIEW_H / 2;
}

function logLine(text) {
  state.log.push(text);
  if (state.log.length > 7) state.log.shift();
}

function banner(text, sub, dur) {
  state.banner = { text, sub: sub || '', until: state.time + (dur || 2.2) };
}

function startRace() {
  resetGrid(state.karts, state.track);
  state.world = { shots: [], traps: [], flashes: [] };
  state.raceTime = 0;
  state.log = [];
  state.chainPeak = 0;
  state.finishedCount = 0;
  state.mode = 'countdown';
  state.countdown = RACE.countdown;
  state.countShown = 4;
  snapCamera();
  statusEl.textContent = 'Race starting on ' + state.track.def.name;
}

// ---- input ---------------------------------------------------------------
const keys = new Set();
let itemQueued = false;
addEventListener('keydown', (e) => {
  initAudio();
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (e.repeat) return;
  keys.add(k);
  if (k === 'e' || k === 'enter' && state.mode === 'race') itemQueued = true;
  if (state.mode === 'cover') {
    if (k === 'arrowleft' || k === 'a') loadTrack(state.trackIndex - 1);
    if (k === 'arrowright' || k === 'd') loadTrack(state.trackIndex + 1);
    if (k === 'enter' || k === ' ') startRace();
  } else if (state.mode === 'results') {
    if (k === 'enter') { loadTrack(state.trackIndex + 1); startRace(); }
    if (k === 'r') startRace();
  }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', () => {
  initAudio();
  if (state.mode === 'cover') startRace();
  else if (state.mode === 'race') itemQueued = true;
  else if (state.mode === 'results') { loadTrack(state.trackIndex + 1); startRace(); }
});

function playerInput() {
  const up = keys.has('arrowup') || keys.has('w');
  const down = keys.has('arrowdown') || keys.has('s');
  const left = keys.has('arrowleft') || keys.has('a');
  const right = keys.has('arrowright') || keys.has('d');
  return {
    throttle: up ? 1 : down ? -1 : 0,
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    drift: keys.has(' ') || keys.has('shift'),
  };
}

// ---- simulation ----------------------------------------------------------
function handleEvents(events) {
  for (const ev of events) {
    const p = player();
    switch (ev.type) {
      case 'chain':
        if (ev.kart === p) {
          state.chainPeak = Math.max(state.chainPeak, ev.chain);
          logLine('⛓ CHAIN x' + ev.chain + (ev.chain === 2 ? ' — one more for MEGA' : ''));
          sfx.chain(ev.chain);
        }
        break;
      case 'megaboost':
        if (ev.kart === p) { banner('⛓ MEGA-BOOST x3 ⛓', 'slipstream chain complete'); logLine('🚀 MEGA-BOOST x3 fired'); sfx.megaboost(); }
        else logLine('🚀 ' + ev.kart.name + ' mega-boosts');
        break;
      case 'cashout':
        if (ev.kart === p) logLine('💨 chain x' + ev.chain + ' cashed out');
        break;
      case 'pickup':
        if (ev.kart === p) sfx.pickup();
        break;
      case 'itemready':
        if (ev.kart === p) logLine(ev.item.glyph + ' ' + ev.item.name + ' ready [E]');
        break;
      case 'useitem':
        logLine(ev.item.glyph + ' ' + ev.kart.name + ' uses ' + ev.item.name);
        break;
      case 'spin':
        logLine('🌀 ' + ev.kart.name + ' spun out');
        if (ev.kart === p) sfx.spin();
        break;
      case 'blocked':
        if (ev.kart === p) { logLine('🫧 mirage shield blocked it'); sfx.blocked(); }
        break;
      case 'blinded':
        if (ev.kart === p) logLine('☀ sun flare — blinded!');
        break;
    }
  }
}

function simulate(dt) {
  const events = [];
  if (state.mode === 'countdown') {
    state.countdown -= dt;
    const shown = Math.ceil(state.countdown);
    if (shown < state.countShown && shown >= 1) {
      state.countShown = shown;
      sfx.count(false);
    }
    if (state.countdown <= 0) {
      state.mode = 'race';
      state.raceTime = 0;
      state.karts.forEach((k) => { k.lapStart = 0; });
      banner('GO!', 'tail a rival — build the chain', 1.4);
      sfx.count(true);
      logLine('🏁 GO on ' + state.track.def.name);
    }
    return;
  }
  if (state.mode !== 'race' && state.mode !== 'results') return;
  state.raceTime += dt;

  for (const k of state.karts) {
    let input;
    if (k.isPlayer && state.mode === 'race') {
      input = playerInput();
      if (k.blind > 0) input.steer *= 0.35;
      if (itemQueued) { useItem(k, state.karts, state.world, events); }
    } else {
      input = aiInput(k, state.karts, state.track, dt, state.raceTime, rng);
      if (k.blind > 0) input.steer *= 0.3;
      if (k.wantItem) { k.wantItem = false; useItem(k, state.karts, state.world, events); }
    }
    const lapBefore = k.lap;
    stepKart(k, input, dt, state.track, state.raceTime);
    if (k.lap > lapBefore && k.lap <= RACE.laps && !k.finished) {
      if (k.isPlayer) {
        banner(k.lap === RACE.laps ? 'FINAL LAP' : 'LAP ' + k.lap + ' / ' + RACE.laps,
          'last lap ' + (k.lastLapTime ? k.lastLapTime.toFixed(1) + 's' : '—'), 1.8);
        logLine('🏁 lap ' + k.lap + ' — ' + (k.lastLapTime ? k.lastLapTime.toFixed(1) + 's' : ''));
        sfx.lap();
      }
    }
    if (!k.finished && k.progress >= RACE.laps * state.track.length) {
      k.finished = true;
      k.finishTime = state.raceTime;
      state.finishedCount += 1;
      logLine('🏆 ' + k.name + ' finishes ' + k.place);
      if (k.isPlayer) {
        banner(k.place === 1 ? '🏆 YOU WIN!' : 'FINISH — P' + k.place, 'podium in 3…', 3);
        sfx.fanfare();
        setTimeout(() => { if (state.mode === 'race') state.mode = 'results'; }, 3200);
      }
    }
    spawnDust(state.particles, k, dt, rng);
  }
  itemQueued = false;
  for (const k of state.karts) updateSlipstream(k, state.karts, dt, events);
  updateBoxes(state.track, state.karts, dt, rng, events);
  updateWorldItems(state.world, state.karts, dt, events);
  // Boost pads.
  for (const pad of state.track.pads) {
    for (const k of state.karts) {
      if (k.finished) continue;
      if (Math.hypot(k.x - pad.x, k.y - pad.y) < 52 && k.boost < 0.9) {
        k.boost = 0.95;
        k.boostPower = Math.max(k.boostPower, 1.3);
        if (k.isPlayer) logLine('⚡ boost pad');
      }
    }
  }
  handleEvents(events);
  state.order = sortPlaces(state.karts);
  if (state.finishedCount >= RACE.racers && state.mode === 'race') state.mode = 'results';
}

function updateCamera(dt) {
  const p = player();
  const lead = 0.32;
  const tx = p.x + p.vx * lead - VIEW_W / 2;
  const ty = p.y + p.vy * lead - VIEW_H / 2;
  const t = 1 - Math.exp(-4.2 * dt);
  state.cam.x += (tx - state.cam.x) * t;
  state.cam.y += (ty - state.cam.y) * t;
}

function draw() {
  drawWorld(ctx, state, state.time);
  if (state.mode === 'cover') {
    drawCover(ctx, state, state.time);
  } else if (state.mode === 'results') {
    drawResults(ctx, state, state.time);
  } else {
    drawHud(ctx, state, state.time);
    if (state.mode === 'countdown') {
      const n = Math.ceil(state.countdown);
      drawBanner(ctx, n >= 1 ? String(n) : 'GO!', state.track.def.name + ' · ' + RACE.laps + ' laps · 12 racers', state.time);
    } else if (state.banner && state.time < state.banner.until) {
      drawBanner(ctx, state.banner.text, state.banner.sub, state.time);
    }
  }
}

// ---- deterministic screenshot scenes -------------------------------------
function setupShot(name) {
  loadTrack(0);
  if (name === 'cover') {
    state.mode = 'cover';
    // Park the grid in a hero formation under the title.
    state.karts.forEach((k, i) => {
      const col = i % 4, row = Math.floor(i / 4);
      k.x = -330 + col * 220;
      k.y = -70 + row * 104;
      k.angle = -0.5 + col * 0.1;
      k.place = i + 1;
      k.chain = i === 5 ? 2 : i === 6 ? 1 : 0;
      k.drafting = i === 5 ? state.karts[1] : null;
    });
    state.cam.x = -VIEW_W / 2;
    state.cam.y = -VIEW_H / 2 + 60;
  } else if (name === 'grid') {
    state.mode = 'countdown';
    state.countdown = 2.4;
    snapCamera();
  } else if (name === 'race') {
    state.mode = 'race';
    state.raceTime = 74.6;
    // Mid-race pack on the canyon straight, player drafting at chain x2.
    const base = Math.floor(state.track.samples * 0.16);
    state.karts.forEach((k, i) => {
      const idx = (base - i * 9 + state.track.samples) % state.track.samples;
      const p = state.track.pts[idx];
      const side = (i % 3 - 1) * 52;
      k.x = p.x + p.nx * side;
      k.y = p.y + p.ny * side;
      k.angle = Math.atan2(p.ty, p.tx);
      k.sample = idx;
      k.progress = state.track.length * 1.16 - (i === 0 ? 360 : i * 120);
      k.lap = 2;
      k.speed = 330;
      k.vx = Math.cos(k.angle) * 330;
      k.vy = Math.sin(k.angle) * 330;
      k.bestLap = 58.4;
      k.dust = 0.8;
    });
    const p = player();
    p.place = 4;
    state.order = sortPlaces(state.karts);
    // Reorder so the player sits 4th with a rival right ahead to draft.
    const ahead = state.karts[1];
    ahead.x = p.x + Math.cos(p.angle) * 96;
    ahead.y = p.y + Math.sin(p.angle) * 96;
    ahead.angle = p.angle;
    p.drafting = ahead;
    p.chain = 2;
    p.chainMeter = 0.7;
    p.item = { id: 'devil', name: 'Dust Devil', glyph: '🌪', color: '#ffb454' };
    state.chainPeak = 2;
    state.log = ['🏁 lap 2 — 58.4s', '⛓ CHAIN x2 — one more for MEGA', '🌪 Dust Devil ready [E]', '🚀 COYOTE KAI mega-boosts'];
    for (let i = 0; i < 90; i++) {
      const k = state.karts[i % 12];
      spawnDust(state.particles, k, 1, rng);
    }
    stepParticles(state.particles, 0.3);
    snapCamera();
  } else if (name === 'results') {
    state.mode = 'results';
    state.raceTime = 182.4;
    state.chainPeak = 3;
    state.karts.forEach((k, i) => {
      k.finished = true;
      k.finishTime = 174.2 + i * 2.7;
      k.bestLap = 56.8 + i * 0.9;
      k.progress = RACE.laps * state.track.length - i * 40;
    });
    state.order = sortPlaces(state.karts);
    snapCamera();
  }
  draw();
  window.__shotReady = true;
}

// ---- boot ------------------------------------------------------------------
loadTrack(0);
if (shot) {
  setupShot(shot);
} else {
  let last = performance.now();
  const frame = (now) => {
    let dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    state.time += dt;
    // Fixed-ish substeps keep kart-kart drafting stable at any refresh rate.
    const steps = Math.max(1, Math.round(dt / (1 / 120)));
    const sub = dt / steps;
    for (let i = 0; i < steps; i++) simulate(sub);
    stepParticles(state.particles, dt);
    if (state.mode !== 'cover') updateCamera(dt);
    else {
      // Slow cinematic pan behind the cover.
      const p = state.track && state.track.pts[Math.floor(state.time * 14) % state.track.samples];
      if (p) {
        state.cam.x += (p.x - VIEW_W / 2 - state.cam.x) * Math.min(1, dt * 0.7);
        state.cam.y += (p.y - VIEW_H / 2 - state.cam.y) * Math.min(1, dt * 0.7);
      }
    }
    draw();
    const p = player();
    engineSound(clamp(p.speed / 420, -0.3, 1.2), p.boost > 0, state.mode === 'race');
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
