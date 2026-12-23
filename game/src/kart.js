// DUSTLINE KARTS — kart physics, rival AI, and the slipstream chain.
// A kart is a point with a heading and a velocity split into forward/lateral
// parts: grip kills the lateral part, drift lowers grip so the tail slides.
// Drafting directly behind a rival builds chain links; link 3 fires a
// mega-boost. That chain is the whole game: position is a resource.

import { KART, SLIPSTREAM, RACERS, clamp, angleWrap } from './config.js';
import { nearestSample } from './tracks.js';

export function makeKart(index, track) {
  const row = Math.floor(index / 2), col = index % 2;
  const start = track.pts[0];
  const back = 70 + row * 86;
  const side = (col === 0 ? -1 : 1) * track.def.width * 0.24;
  return {
    index, name: RACERS[index].name, color: RACERS[index].color, trim: RACERS[index].trim,
    skill: RACERS[index].skill, isPlayer: index === 0,
    x: start.x - start.tx * back + start.nx * side,
    y: start.y - start.ty * back + start.ny * side,
    angle: Math.atan2(start.ty, start.tx),
    vx: 0, vy: 0, speed: 0,
    sample: 0, lateral: side, progress: -back, lap: 1, finished: false, finishTime: null,
    place: index + 1, bestLap: null, lapStart: 0, lastLapTime: null,
    chain: 0, chainMeter: 0, chainIdle: 0, drafting: null,
    boost: 0, boostPower: 1, spin: 0, shield: 0, blind: 0,
    item: null, itemRoll: 0, drift: 0, offroad: false,
    aiOffset: (index % 5 - 2) * 26, aiWobble: index * 1.7,
    dust: 0, wheelSpin: 0,
  };
}

export function resetGrid(karts, track) {
  karts.forEach((k, i) => Object.assign(k, makeKart(i, track)));
}

// One physics step. input = {throttle:-1..1, steer:-1..1, drift:bool}
export function stepKart(k, input, dt, track, raceTime) {
  if (k.finished) input = { throttle: 0.55, steer: 0, drift: false };
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  let fwd = k.vx * fx + k.vy * fy;
  let lat = -k.vx * fy + k.vy * fx;

  const near = nearestSample(track, k.x, k.y, k.sample);
  k.sample = near.index; k.lateral = near.lateral;
  k.offroad = Math.abs(near.lateral) > track.def.width * 0.5;
  const roadFactor = k.offroad ? KART.offroadDrag : 1;

  if (k.spin > 0) {
    k.spin -= dt;
    k.angle += dt * 11 * (k.spin > 0.45 ? 1 : 0.4);
    fwd *= Math.pow(0.12, dt);
    lat *= Math.pow(0.12, dt);
    input = { throttle: 0, steer: 0, drift: false };
  } else {
    const speedRatio = clamp(Math.abs(fwd) / KART.steerSpeedRef, 0, 1.25);
    const steerAuthority = KART.steer * (0.35 + 0.65 * speedRatio) * (fwd < -4 ? -1 : 1);
    k.angle += input.steer * steerAuthority * dt * (input.drift ? 1.45 : 1);
    k.drift = input.drift && Math.abs(fwd) > 130 ? Math.min(1, k.drift + dt * 3.2) : Math.max(0, k.drift - dt * 4);
  }

  const boostMul = k.boost > 0 ? k.boostPower : 1;
  if (k.boost > 0) k.boost -= dt;
  const top = KART.topSpeed * roadFactor * boostMul * (k.isPlayer ? 1 : k.skill);
  if (input.throttle > 0) {
    const push = KART.accel * input.throttle * (k.boost > 0 ? 1.5 : 1);
    fwd += push * dt * clamp(1 - fwd / (top * 1.12), 0.12, 1);
  } else if (input.throttle < 0) {
    if (fwd > 24) fwd -= KART.brake * dt;
    else fwd = Math.max(-KART.reverseMax, fwd - KART.accel * 0.55 * dt);
  }
  // Rolling drag toward the (possibly boosted / off-road) top speed.
  const drag = k.offroad ? 1.5 : 0.32;
  fwd -= (fwd - clamp(fwd, -KART.reverseMax, top)) * Math.min(1, drag * dt * 2.2);
  fwd *= Math.pow(k.offroad ? 0.55 : 0.94, dt);

  const grip = k.drift > 0.25 ? KART.driftGrip : KART.grip;
  lat *= Math.exp(-grip * dt);

  const nfx = Math.cos(k.angle), nfy = Math.sin(k.angle);
  k.vx = nfx * fwd - nfy * lat;
  k.vy = nfy * fwd + nfx * lat;
  k.x += k.vx * dt;
  k.y += k.vy * dt;
  k.speed = fwd;
  k.wheelSpin += fwd * dt * 0.09;
  k.dust = clamp(Math.abs(lat) / 190 + (k.offroad ? 0.7 : 0) + (k.boost > 0 ? 0.5 : 0), 0, 1.4);

  // Soft wall at the canyon edge: slide along it, never tunnel through.
  const limit = track.def.width * 0.5 + 150;
  const after = nearestSample(track, k.x, k.y, k.sample);
  if (Math.abs(after.lateral) > limit) {
    const over = Math.abs(after.lateral) - limit;
    const s = Math.sign(after.lateral);
    k.x -= after.point.nx * s * over;
    k.y -= after.point.ny * s * over;
    const vn = k.vx * after.point.nx + k.vy * after.point.ny;
    if (vn * s > 0) {
      k.vx -= after.point.nx * vn * (1 + KART.wallBounce);
      k.vy -= after.point.ny * vn * (1 + KART.wallBounce);
    }
  }

  // Race progress: centerline distance plus whole laps, unwrapped.
  const sampleDist = track.pts[k.sample].dist;
  const prev = k.progress;
  let candidate = (k.lap - 1) * track.length + sampleDist;
  if (candidate < prev - track.length * 0.5) candidate += track.length;
  if (candidate > prev + track.length * 0.5) candidate -= track.length;
  k.progress = Math.max(prev - 60 * dt, candidate);
  const newLap = Math.floor(k.progress / track.length) + 1;
  if (newLap > k.lap && !k.finished) {
    const lapTime = raceTime - k.lapStart;
    if (k.lap >= 1 && lapTime > 8) {
      k.lastLapTime = lapTime;
      if (k.bestLap == null || lapTime < k.bestLap) k.bestLap = lapTime;
    }
    k.lap = newLap;
    k.lapStart = raceTime;
  }
  if (k.shield > 0) k.shield -= dt;
  if (k.blind > 0) k.blind -= dt;
}

// Slipstream: find the best rival to draft, grow/decay the chain, fire boost.
export function updateSlipstream(k, karts, dt, events) {
  let best = null, bestScore = -1;
  if (k.spin <= 0 && !k.finished) {
    for (const other of karts) {
      if (other === k || other.finished) continue;
      const dx = other.x - k.x, dy = other.y - k.y;
      const d = Math.hypot(dx, dy);
      if (d < 34 || d > SLIPSTREAM.range) continue;
      const bearing = Math.atan2(dy, dx);
      const off = Math.abs(angleWrap(bearing - k.angle));
      if (off > SLIPSTREAM.cone) continue;
      const score = (1 - d / SLIPSTREAM.range) * (1 - off / SLIPSTREAM.cone);
      if (score > bestScore) { bestScore = score; best = other; }
    }
  }
  k.drafting = best;
  if (best) {
    k.chainIdle = 0;
    k.chainMeter += dt * (0.75 + bestScore * 0.7);
    // The draft itself tugs you forward — that is why chains form.
    k.vx += Math.cos(k.angle) * 95 * dt;
    k.vy += Math.sin(k.angle) * 95 * dt;
    if (k.chainMeter >= SLIPSTREAM.chainTime && k.chain < SLIPSTREAM.maxChain) {
      k.chain += 1;
      k.chainMeter = 0;
      events.push({ type: 'chain', kart: k, chain: k.chain });
      if (k.chain >= SLIPSTREAM.maxChain) {
        k.boost = Math.max(k.boost, SLIPSTREAM.boostPerChain[3]);
        k.boostPower = SLIPSTREAM.boostPower[3];
        events.push({ type: 'megaboost', kart: k });
        k.chain = 0;
      }
    }
  } else {
    k.chainMeter = Math.max(0, k.chainMeter - dt * 0.7);
    k.chainIdle += dt;
    if (k.chainIdle > SLIPSTREAM.decay && k.chain > 0) {
      // Cashing out early still pays a smaller boost: use it or lose it.
      k.boost = Math.max(k.boost, SLIPSTREAM.boostPerChain[k.chain]);
      k.boostPower = SLIPSTREAM.boostPower[k.chain];
      events.push({ type: 'cashout', kart: k, chain: k.chain });
      k.chain = 0;
      k.chainIdle = 0;
    }
  }
}

// Rival AI: aim at a look-ahead point on the racing line, brake for curvature,
// hunt the slipstream of the kart ahead, use items with a human-ish delay.
export function aiInput(k, karts, track, dt, raceTime, rng) {
  const lookAhead = 130 + Math.abs(k.speed) * 0.55;
  const targetDist = track.pts[k.sample].dist + lookAhead;
  const frac = ((targetDist % track.length) + track.length) % track.length / track.length;
  const tp = track.pts[Math.floor(frac * track.samples) % track.samples];
  // Prefer drafting: if someone is just ahead, tuck in behind them.
  let tx = tp.x + tp.nx * k.aiOffset, ty = tp.y + tp.ny * k.aiOffset;
  for (const other of karts) {
    if (other === k) continue;
    const gap = other.progress - k.progress;
    if (gap > 40 && gap < 210) {
      tx = other.x - Math.cos(other.angle) * 74;
      ty = other.y - Math.sin(other.angle) * 74;
      break;
    }
  }
  const desired = Math.atan2(ty - k.y, tx - k.x);
  const diff = angleWrap(desired - k.angle);
  const steer = clamp(diff * 2.1, -1, 1);
  const curveAhead = tp.curve;
  const cornerSpeed = KART.topSpeed * k.skill * clamp(1.06 - curveAhead * 1.15, 0.42, 1);
  // Fair rubber-banding: only trims extremes, never teleports anyone.
  const leader = Math.max(...karts.map((o) => o.progress));
  const behind = leader - k.progress;
  const rubber = clamp(1 + (behind - 900) / 9000, 0.94, 1.07);
  let throttle = 1;
  if (k.speed > cornerSpeed * rubber && Math.abs(diff) > 0.24) throttle = -0.55;
  else if (Math.abs(diff) > 1.15) throttle = 0.25;
  const drift = Math.abs(diff) > 0.52 && k.speed > 215 && curveAhead > 0.3;
  if (k.item && k.itemRoll <= 0 && rng() < dt * 0.4) k.wantItem = true;
  return { throttle, steer, drift };
}

export function sortPlaces(karts) {
  const order = [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  order.forEach((k, i) => { k.place = i + 1; });
  return order;
}
