// DUSTLINE KARTS — HUD and screens.
// Ornate gold frame, big position/lap counters, live standings, a pinned
// minimap, a clock-detailed speedometer, the slipstream chain meter, item
// slot, labelled log strip, cover with checklist chips, and the podium.
// Serif display type + cream-on-brown panels keep it readable shrunk down.

import { VIEW_W, VIEW_H, PALETTE, RACE, SLIPSTREAM, clamp, fmtTime } from './config.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'Verdana, Geneva, sans-serif';

export function panel(ctx, x, y, w, h, r) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, 'rgba(74,40,16,0.92)');
  g.addColorStop(1, 'rgba(43,22,8,0.94)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r || 14); ctx.fill();
  const gold = ctx.createLinearGradient(x, y, x + w, y + h);
  gold.addColorStop(0, '#ffe9a8'); gold.addColorStop(0.5, PALETTE.gold); gold.addColorStop(1, PALETTE.goldDark);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,243,221,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x + 5, y + 5, w - 10, h - 10, (r || 14) - 4); ctx.stroke();
  // Brass rivets in the corners.
  ctx.fillStyle = '#d9a441';
  for (const [rx, ry] of [[x + 11, y + 11], [x + w - 11, y + 11], [x + 11, y + h - 11], [x + w - 11, y + h - 11]]) {
    ctx.beginPath(); ctx.arc(rx, ry, 3.2, 0, 6.29); ctx.fill();
  }
}

export function drawFrame(ctx) {
  ctx.save();
  const gold = ctx.createLinearGradient(0, 0, VIEW_W, VIEW_H);
  gold.addColorStop(0, '#ffe9a8'); gold.addColorStop(0.5, PALETTE.gold); gold.addColorStop(1, PALETTE.goldDark);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, VIEW_W - 10, VIEW_H - 10);
  ctx.strokeStyle = 'rgba(42,20,8,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, VIEW_W - 24, VIEW_H - 24);
  // Corner sun medallions.
  for (const [cx, cy] of [[26, 26], [VIEW_W - 26, 26], [26, VIEW_H - 26], [VIEW_W - 26, VIEW_H - 26]]) {
    ctx.fillStyle = PALETTE.gold;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 7, cy + Math.sin(a) * 7);
      ctx.lineTo(cx + Math.cos(a + 0.3) * 15, cy + Math.sin(a + 0.3) * 15);
      ctx.lineTo(cx + Math.cos(a - 0.3) * 15, cy + Math.sin(a - 0.3) * 15);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffdf8e';
    ctx.beginPath(); ctx.arc(cx, cy, 8, 0, 6.29); ctx.fill();
    ctx.fillStyle = PALETTE.teal;
    ctx.beginPath(); ctx.arc(cx, cy, 3.6, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

function drawStandings(ctx, order, player) {
  panel(ctx, 22, 96, 196, 12 * 25 + 44, 14);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 15px ' + SERIF;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('STANDINGS', 38, 118);
  ctx.fillStyle = 'rgba(255,243,221,0.65)';
  ctx.font = '700 10px ' + SANS;
  ctx.fillText('LIVE · 12 RACERS', 128, 118);
  order.forEach((k, i) => {
    const y = 142 + i * 25;
    if (k === player) {
      ctx.fillStyle = 'rgba(23,195,178,0.3)';
      ctx.beginPath(); ctx.roundRect(30, y - 11, 180, 22, 7); ctx.fill();
    }
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(46, y, 7.5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(255,248,234,0.8)';
    ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#fff8ea';
    ctx.font = (k === player ? '900 ' : '700 ') + '12.5px ' + SANS;
    ctx.fillText((i + 1) + '  ' + k.name, 60, y + 0.5);
    if (k.chain > 0) {
      ctx.fillStyle = '#ffb454';
      ctx.font = '900 11px ' + SANS;
      ctx.textAlign = 'right';
      ctx.fillText('⛓' + k.chain, 206, y + 0.5);
      ctx.textAlign = 'left';
    }
  });
}

function drawMinimap(ctx, track, karts, player) {
  const x = VIEW_W - 252, y = 92, w = 228, h = 196;
  panel(ctx, x, y, w, h, 14);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 14px ' + SERIF;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(track.def.name, x + 16, y + 20);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of track.pts) {
    if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
  }
  const scale = Math.min((w - 36) / (maxX - minX), (h - 58) / (maxY - minY));
  const ox = x + w / 2 - (minX + maxX) / 2 * scale;
  const oy = y + 34 + (h - 44) / 2 - (minY + maxY) / 2 * scale;
  ctx.beginPath();
  track.pts.forEach((p, i) => {
    const px = ox + p.x * scale, py = oy + p.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,243,221,0.9)';
  ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = track.def.theme.road;
  ctx.lineWidth = 4.4; ctx.stroke();
  // Start flag.
  const s0 = track.pts[0];
  ctx.fillStyle = '#fff8ea';
  ctx.fillRect(ox + s0.x * scale - 1, oy + s0.y * scale - 11, 2, 12);
  ctx.fillStyle = '#1c1108';
  ctx.fillRect(ox + s0.x * scale + 1, oy + s0.y * scale - 11, 9, 6);
  for (const k of karts) {
    if (k === player) continue;
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(ox + k.x * scale, oy + k.y * scale, 4, 0, 6.29); ctx.fill();
  }
  const px = ox + player.x * scale, py = oy + player.y * scale;
  ctx.fillStyle = '#7df9e8';
  ctx.strokeStyle = '#083f3a';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px, py, 6.5, 0, 6.29); ctx.fill(); ctx.stroke();
}

function drawSpeedometer(ctx, player, time) {
  const cx = VIEW_W - 128, cy = VIEW_H - 122, r = 84;
  ctx.save();
  const face = ctx.createRadialGradient(cx - 24, cy - 30, 8, cx, cy, r);
  face.addColorStop(0, '#fff6e0'); face.addColorStop(0.75, '#f3d9ae'); face.addColorStop(1, '#d9ae72');
  ctx.fillStyle = face;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.fill();
  const bezel = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  bezel.addColorStop(0, '#ffe9a8'); bezel.addColorStop(0.5, PALETTE.goldDark); bezel.addColorStop(1, '#ffe9a8');
  ctx.strokeStyle = bezel;
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.arc(cx, cy, r - 3, 0, 6.29); ctx.stroke();
  // Clock-style minute ticks: 60 small, 12 bold with numerals.
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const bold = i % 5 === 0;
    ctx.strokeStyle = bold ? '#5d3517' : 'rgba(93,53,23,0.45)';
    ctx.lineWidth = bold ? 3 : 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - (bold ? 22 : 15)), cy + Math.sin(a) * (r - (bold ? 22 : 15)));
    ctx.lineTo(cx + Math.cos(a) * (r - 10), cy + Math.sin(a) * (r - 10));
    ctx.stroke();
    if (bold) {
      ctx.fillStyle = '#5d3517';
      ctx.font = '900 13px ' + SERIF;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i / 5 * 20), cx + Math.cos(a) * (r - 36), cy + Math.sin(a) * (r - 36));
    }
  }
  const kmh = Math.round(Math.abs(player.speed) * 0.62);
  const frac = clamp(kmh / 240, 0, 1);
  const a0 = Math.PI * 0.75, a1 = a0 + frac * Math.PI * 1.5;
  if (player.boost > 0) {
    ctx.strokeStyle = 'rgba(255,122,47,0.85)';
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(cx, cy, r - 16, a0, a1); ctx.stroke();
  }
  ctx.strokeStyle = '#b3271e';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(a1) * 18, cy - Math.sin(a1) * 18);
  ctx.lineTo(cx + Math.cos(a1) * (r - 26), cy + Math.sin(a1) * (r - 26));
  ctx.stroke();
  const hub = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, 11);
  hub.addColorStop(0, '#7df9e8'); hub.addColorStop(1, PALETTE.teal);
  ctx.fillStyle = hub;
  ctx.beginPath(); ctx.arc(cx, cy, 10, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#5d3517';
  ctx.font = '900 19px ' + SERIF;
  ctx.textAlign = 'center';
  ctx.fillText(kmh + '', cx, cy + 29);
  ctx.font = '700 9px ' + SANS;
  ctx.fillText('KM/H', cx, cy + 44);
  ctx.restore();
}

function drawChainMeter(ctx, player, time) {
  const x = VIEW_W / 2 - 190, y = VIEW_H - 96, w = 380, h = 62;
  panel(ctx, x, y, w, h, 16);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 14px ' + SERIF;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SLIPSTREAM CHAIN', VIEW_W / 2, y + 17);
  for (let i = 0; i < 3; i++) {
    const cx = VIEW_W / 2 - 92 + i * 92, cy = y + 42;
    const lit = i < player.chain;
    const filling = i === player.chain && player.drafting;
    ctx.fillStyle = lit ? '#ffb454' : 'rgba(255,243,221,0.18)';
    ctx.strokeStyle = lit ? '#ffe9a8' : 'rgba(255,243,221,0.45)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(cx, cy, 15, 0, 6.29); ctx.fill(); ctx.stroke();
    if (filling) {
      ctx.strokeStyle = '#7df9e8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 18, -Math.PI / 2, -Math.PI / 2 + clamp(player.chainMeter / SLIPSTREAM.chainTime, 0, 1) * Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = lit ? '#5d3517' : 'rgba(255,243,221,0.6)';
    ctx.font = '900 15px ' + SERIF;
    ctx.fillText('x' + (i + 1), cx, cy + 1);
    if (i < 2) {
      ctx.strokeStyle = player.chain > i ? '#ffb454' : 'rgba(255,243,221,0.3)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx + 17, cy); ctx.lineTo(cx + 75, cy); ctx.stroke();
    }
  }
  if (player.boost > 0) {
    ctx.fillStyle = '#ffb454';
    ctx.font = '900 15px ' + SERIF;
    ctx.fillText('BOOST!', VIEW_W / 2 + 148, y + 42);
  } else if (player.drafting) {
    ctx.fillStyle = '#7df9e8';
    ctx.font = '800 11px ' + SANS;
    ctx.fillText('DRAFTING', VIEW_W / 2 + 150, y + 34);
    ctx.fillText(player.drafting.name, VIEW_W / 2 + 150, y + 50);
  }
}

function drawItemSlot(ctx, player, time) {
  const x = 26, y = VIEW_H - 150, s = 96;
  panel(ctx, x, y, s, s, 16);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 11px ' + SERIF;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('ITEM · E', x + s / 2, y + 15);
  if (player.itemRoll > 0) {
    const glyphs = ['🌵', '🌪', '🫧', '💣', '☀', '💧'];
    ctx.font = '44px serif';
    ctx.fillText(glyphs[Math.floor(time * 14) % glyphs.length], x + s / 2, y + 52);
  } else if (player.item) {
    ctx.font = '46px serif';
    ctx.fillText(player.item.glyph, x + s / 2, y + 50);
    ctx.fillStyle = '#fff8ea';
    ctx.font = '800 11px ' + SANS;
    ctx.fillText(player.item.name.toUpperCase(), x + s / 2, y + 82);
  } else {
    ctx.fillStyle = 'rgba(255,243,221,0.4)';
    ctx.font = '900 34px ' + SERIF;
    ctx.fillText('?', x + s / 2, y + 54);
  }
}

export function drawHud(ctx, state, time) {
  const { order, track, raceTime, log } = state;
  const player = state.karts[0];
  drawFrame(ctx);
  // Top-center counters: place and lap, big enough to read at thumbnail size.
  panel(ctx, VIEW_W / 2 - 252, 20, 504, 74, 18);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 17px ' + SERIF;
  ctx.textAlign = 'center';
  ctx.fillText('POSITION', VIEW_W / 2 - 150, 40);
  ctx.fillText('LAP', VIEW_W / 2 + 6, 40);
  ctx.fillText('TIME', VIEW_W / 2 + 152, 40);
  ctx.fillStyle = '#fff8ea';
  ctx.font = '900 44px ' + SERIF;
  ctx.fillText(player.place + '/12', VIEW_W / 2 - 150, 72);
  ctx.fillText(Math.min(player.lap, RACE.laps) + '/' + RACE.laps, VIEW_W / 2 + 6, 72);
  ctx.font = '900 30px ' + SERIF;
  ctx.fillText(fmtTime(raceTime), VIEW_W / 2 + 152, 72);
  if (player.bestLap != null) {
    ctx.fillStyle = 'rgba(255,243,221,0.75)';
    ctx.font = '700 12px ' + SANS;
    ctx.fillText('BEST ' + fmtTime(player.bestLap), VIEW_W / 2 + 152, 90);
  }
  drawStandings(ctx, order, player);
  drawMinimap(ctx, track, state.karts, player);
  drawSpeedometer(ctx, player, time);
  drawChainMeter(ctx, player, time);
  drawItemSlot(ctx, player, time);
  // Labelled log strip along the bottom-left.
  if (log.length) {
    panel(ctx, 140, VIEW_H - 156, 330, 102, 14);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '900 12px ' + SERIF;
    ctx.textAlign = 'left';
    ctx.fillText('RACE LOG', 156, VIEW_H - 132);
    ctx.font = '700 12.5px ' + SANS;
    log.slice(-4).forEach((line, i) => {
      ctx.fillStyle = i === Math.min(3, log.length - 1) ? '#fff8ea' : 'rgba(255,243,221,0.62)';
      ctx.fillText(line, 156, VIEW_H - 112 + i * 19);
    });
  }
  if (player.blind > 0) {
    ctx.fillStyle = 'rgba(255,248,220,' + clamp(player.blind / 2.4, 0, 0.82) + ')';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#8a5a10';
    ctx.font = '900 40px ' + SERIF;
    ctx.textAlign = 'center';
    ctx.fillText('☀ SUN FLARE ☀', VIEW_W / 2, VIEW_H / 2);
  }
}

export function drawBanner(ctx, text, sub, time) {
  ctx.save();
  const w = Math.max(430, text.length * 30);
  panel(ctx, VIEW_W / 2 - w / 2, 128, w, sub ? 104 : 78, 20);
  ctx.fillStyle = '#fff8ea';
  ctx.font = '900 46px ' + SERIF;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW_W / 2, 128 + (sub ? 36 : 40));
  if (sub) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '800 17px ' + SANS;
    ctx.fillText(sub, VIEW_W / 2, 128 + 76);
  }
  ctx.restore();
}

const CHIPS = [
  '1 · 5 DESERT TRACKS', '2 · 12 RACERS', '3 · SLIPSTREAM CHAIN x3',
  '4 · 6 MIRAGE ITEMS', '5 · 3 LAPS', '6 · SHORTCUTS',
];

export function drawCover(ctx, state, time) {
  // Dim the live grid behind the title so the cover reads as a poster.
  const shade = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  shade.addColorStop(0, 'rgba(43,18,4,0.42)');
  shade.addColorStop(0.55, 'rgba(43,18,4,0.12)');
  shade.addColorStop(1, 'rgba(43,18,4,0.66)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawFrame(ctx);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.tealBright;
  ctx.font = '900 25px ' + SANS;
  ctx.fillText('T A I L   ·   C H A I N   ·   B L A S T', VIEW_W / 2, 74);
  ctx.save();
  ctx.shadowColor = 'rgba(60,24,4,0.9)';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 7;
  const titleGrad = ctx.createLinearGradient(0, 96, 0, 212);
  titleGrad.addColorStop(0, '#fff6e0');
  titleGrad.addColorStop(0.55, '#ffb454');
  titleGrad.addColorStop(1, '#e8641e');
  ctx.fillStyle = titleGrad;
  ctx.font = '900 104px ' + SERIF;
  ctx.fillText('DUSTLINE KARTS', VIEW_W / 2, 152);
  ctx.restore();
  ctx.fillStyle = '#7df9e8';
  ctx.font = '900 40px ' + SERIF;
  ctx.fillText('— SLIPSTREAM CHAIN —', VIEW_W / 2, 222);
  ctx.fillStyle = '#fff8ea';
  ctx.font = '800 20px ' + SANS;
  ctx.fillText('5 Tracks · 12 Racers · Chain Boost x3 · 6 Mirage Items', VIEW_W / 2, 262);
  // Checklist chips in two rows of three.
  CHIPS.forEach((chip, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = VIEW_W / 2 - 462 + col * 316, y = 486 + row * 52;
    panel(ctx, x, y, 300, 42, 21);
    ctx.fillStyle = '#fff8ea';
    ctx.font = '800 16px ' + SANS;
    ctx.fillText(chip, x + 150, y + 22);
  });
  const pulse = 0.75 + Math.sin(time * 4) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#fff8ea';
  ctx.font = '900 27px ' + SERIF;
  ctx.fillText('PRESS ENTER TO RACE', VIEW_W / 2, 626);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,243,221,0.85)';
  ctx.font = '700 15px ' + SANS;
  ctx.fillText('Arrows / WASD drive · SPACE drift · E item · draft a rival to build your chain', VIEW_W / 2, 660);
  ctx.fillText('Track: ' + state.track.def.name + '  ·  ← → choose circuit', VIEW_W / 2, 686);
}

export function drawResults(ctx, state, time) {
  ctx.fillStyle = 'rgba(43,18,4,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawFrame(ctx);
  const { order, track } = state;
  const player = state.karts[0];
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 54px ' + SERIF;
  ctx.fillText(player.place === 1 ? '🏆 CHAMPION OF THE DUST 🏆' : 'FINISH — ' + ordinal(player.place) + ' PLACE', VIEW_W / 2, 76);
  ctx.fillStyle = '#fff8ea';
  ctx.font = '800 19px ' + SANS;
  ctx.fillText(track.def.name + ' · best lap ' + fmtTime(player.bestLap) + ' · chain peak x' + state.chainPeak, VIEW_W / 2, 116);
  // Podium blocks with wood grain, trophy and ribbon medals.
  const podium = [order[1], order[0], order[2]];
  const heights = [128, 178, 96];
  podium.forEach((k, i) => {
    if (!k) return;
    const x = VIEW_W / 2 - 270 + i * 190, base = 512, h = heights[i];
    const wood = ctx.createLinearGradient(x, base - h, x + 170, base);
    wood.addColorStop(0, '#a9743f'); wood.addColorStop(0.5, '#8a5a2b'); wood.addColorStop(1, '#6e421f');
    ctx.fillStyle = wood;
    ctx.beginPath(); ctx.roundRect(x, base - h, 170, h, 10); ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(61,34,14,0.5)';
    ctx.lineWidth = 1.6;
    for (let gLine = 1; gLine < 5; gLine++) {
      ctx.beginPath();
      ctx.moveTo(x + 8, base - h + gLine * h / 5);
      ctx.bezierCurveTo(x + 60, base - h + gLine * h / 5 + 6, x + 110, base - h + gLine * h / 5 - 6, x + 162, base - h + gLine * h / 5);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff8ea';
    ctx.font = '900 54px ' + SERIF;
    ctx.fillText(String(k.place), x + 85, base - h / 2 + 6);
    // Driver head above the block.
    const hy = base - h - 44;
    const helm = ctx.createRadialGradient(x + 76, hy - 8, 3, x + 85, hy, 30);
    helm.addColorStop(0, '#ffffff'); helm.addColorStop(0.4, k.color); helm.addColorStop(1, '#5d3517');
    ctx.fillStyle = helm;
    ctx.beginPath(); ctx.arc(x + 85, hy, 28, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#1c5d8a';
    ctx.beginPath(); ctx.ellipse(x + 99, hy, 11, 16, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = k === player ? '#7df9e8' : '#fff8ea';
    ctx.font = '900 17px ' + SANS;
    ctx.fillText(k.name, x + 85, hy - 46);
    ctx.font = '700 14px ' + SANS;
    ctx.fillStyle = 'rgba(255,243,221,0.85)';
    ctx.fillText(fmtTime(k.finishTime), x + 85, base + 22);
  });
  if (order[0]) {
    ctx.font = '54px serif';
    ctx.fillText('🏆', VIEW_W / 2, 512 - 178 - 128);
  }
  // Full classification strip.
  panel(ctx, VIEW_W / 2 - 470, 548, 940, 96, 16);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 14px ' + SERIF;
  ctx.textAlign = 'left';
  ctx.fillText('FINAL CLASSIFICATION', VIEW_W / 2 - 444, 570);
  ctx.font = '700 13.5px ' + SANS;
  order.forEach((k, i) => {
    const col = Math.floor(i / 4), row = i % 4;
    const x = VIEW_W / 2 - 444 + col * 318, y = 592 + row * 16;
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(x + 6, y, 5.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = k === player ? '#7df9e8' : '#fff8ea';
    ctx.fillText((i + 1) + '. ' + k.name + '  ' + fmtTime(k.finishTime), x + 18, y + 1);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff8ea';
  ctx.font = '900 22px ' + SERIF;
  ctx.fillText('ENTER — NEXT TRACK · R — REMATCH', VIEW_W / 2, 682);
}

function ordinal(n) {
  return n + (n === 1 ? 'ST' : n === 2 ? 'ND' : n === 3 ? 'RD' : 'TH');
}
