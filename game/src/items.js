// DUSTLINE KARTS — mirage items: pickup boxes, position-weighted rolls
// (trailing racers draw stronger comebacks), traps and the dust-devil shot.

import { ITEMS, SLIPSTREAM } from './config.js';

export function rollItem(kart, rng) {
  // Place 1 draws mostly defence; place 12 draws mostly thunder.
  const t = (kart.place - 1) / 11;
  const weights = [
    3.2 - t * 1.4, // turbo cactus
    0.7 + t * 3.4, // dust devil
    3.4 - t * 1.8, // mirage shield
    2.2,           // tumbleweed bomb
    0.9 + t * 2.2, // sun flare
    1.1 + t * 2.6, // oasis surge
  ];
  let total = 0;
  for (const w of weights) total += w;
  let r = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return ITEMS[i];
  }
  return ITEMS[0];
}

export function updateBoxes(track, karts, dt, rng, events) {
  for (const box of track.boxes) {
    if (box.taken > 0) { box.taken -= dt; continue; }
    for (const k of karts) {
      if (k.finished || k.item || k.itemRoll > 0) continue;
      const dx = k.x - box.x, dy = k.y - box.y;
      if (dx * dx + dy * dy < 46 * 46) {
        box.taken = 6;
        k.itemRoll = 0.85;
        k.pendingItem = rollItem(k, rng);
        events.push({ type: 'pickup', kart: k, x: box.x, y: box.y });
        break;
      }
    }
  }
  for (const k of karts) {
    if (k.itemRoll > 0) {
      k.itemRoll -= dt;
      if (k.itemRoll <= 0 && k.pendingItem) {
        k.item = k.pendingItem;
        k.pendingItem = null;
        events.push({ type: 'itemready', kart: k, item: k.item });
      }
    }
  }
}

export function useItem(k, karts, world, events) {
  if (!k.item || k.spin > 0 || k.finished) return false;
  const item = k.item;
  k.item = null;
  events.push({ type: 'useitem', kart: k, item });
  switch (item.id) {
    case 'turbo':
      k.boost = Math.max(k.boost, 1.7);
      k.boostPower = 1.34;
      break;
    case 'oasis':
      k.boost = Math.max(k.boost, 2.2);
      k.boostPower = 1.4;
      k.chain = Math.min(SLIPSTREAM.maxChain - 1, k.chain + 1);
      k.chainIdle = 0;
      break;
    case 'mirage':
      k.shield = 9;
      break;
    case 'devil': {
      // Homing dust devil: hunts the kart directly ahead in the standings.
      const ahead = karts.filter((o) => o !== k && !o.finished && o.progress > k.progress)
        .sort((a, b) => a.progress - b.progress)[0];
      world.shots.push({
        x: k.x + Math.cos(k.angle) * 34, y: k.y + Math.sin(k.angle) * 34,
        angle: k.angle, speed: 560, target: ahead || null, owner: k, life: 4.2, spin: 0,
      });
      break;
    }
    case 'tumble':
      world.traps.push({
        x: k.x - Math.cos(k.angle) * 44, y: k.y - Math.sin(k.angle) * 44,
        owner: k, life: 26, arm: 0.7, rot: 0,
      });
      break;
    case 'flare':
      for (const o of karts) {
        if (o === k || o.finished) continue;
        const d = Math.hypot(o.x - k.x, o.y - k.y);
        if (d < 430) {
          if (o.shield > 0) { o.shield = 0; events.push({ type: 'blocked', kart: o }); }
          else { o.blind = Math.max(o.blind, 2.4); events.push({ type: 'blinded', kart: o }); }
        }
      }
      world.flashes.push({ x: k.x, y: k.y, t: 0 });
      break;
  }
  return true;
}

function hitKart(k, events, source) {
  if (k.finished || k.spin > 0) return;
  if (k.shield > 0) {
    k.shield = 0;
    events.push({ type: 'blocked', kart: k, source });
    return;
  }
  k.spin = 1.15;
  k.chain = 0;
  k.chainMeter = 0;
  k.boost = 0;
  events.push({ type: 'spin', kart: k, source });
}

export function updateWorldItems(world, karts, dt, events) {
  for (const shot of world.shots) {
    shot.life -= dt;
    shot.spin += dt * 14;
    if (shot.target && !shot.target.finished) {
      const want = Math.atan2(shot.target.y - shot.y, shot.target.x - shot.x);
      let diff = want - shot.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      shot.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff));
    }
    shot.x += Math.cos(shot.angle) * shot.speed * dt;
    shot.y += Math.sin(shot.angle) * shot.speed * dt;
    for (const k of karts) {
      if (k === shot.owner || k.finished) continue;
      if (Math.hypot(k.x - shot.x, k.y - shot.y) < 40) {
        hitKart(k, events, 'devil');
        shot.life = 0;
        break;
      }
    }
  }
  world.shots = world.shots.filter((s) => s.life > 0);

  for (const trap of world.traps) {
    trap.life -= dt;
    trap.rot += dt * 2.2;
    if (trap.arm > 0) trap.arm -= dt;
    if (trap.arm <= 0) {
      for (const k of karts) {
        if (k.finished) continue;
        if (Math.hypot(k.x - trap.x, k.y - trap.y) < 38) {
          hitKart(k, events, 'tumble');
          trap.life = 0;
          break;
        }
      }
    }
  }
  world.traps = world.traps.filter((t) => t.life > 0);
  for (const f of world.flashes) f.t += dt;
  world.flashes = world.flashes.filter((f) => f.t < 0.7);
}
