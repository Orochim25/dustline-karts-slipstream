// DUSTLINE KARTS — world renderer.
// Top-down desert with a following camera: textured sand, a ribbon road with
// kerbs, themed scenery (cacti, palms, salt crystals, ruins, storm rocks),
// shaded karts with scarf-wearing drivers, dust particles, slipstream
// ribbons and volumetric sun shafts. Everything is drawn, nothing is loaded.

import { VIEW_W, VIEW_H, PALETTE, clamp } from './config.js';

export function makeParticles() { return []; }

export function spawnDust(particles, k, dt, rng) {
  const rate = k.dust * 46;
  if (rng() < rate * dt) {
    const back = 20;
    particles.push({
      x: k.x - Math.cos(k.angle) * back + (rng() - 0.5) * 22,
      y: k.y - Math.sin(k.angle) * back + (rng() - 0.5) * 22,
      vx: -k.vx * 0.22 + (rng() - 0.5) * 46,
      vy: -k.vy * 0.22 + (rng() - 0.5) * 46,
      life: 0, max: 0.7 + rng() * 0.8,
      size: 7 + rng() * 15,
      boost: k.boost > 0,
    });
  }
  if (particles.length > 620) particles.splice(0, particles.length - 620);
}

export function stepParticles(particles, dt) {
  for (const p of particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.35, dt);
    p.vy *= Math.pow(0.35, dt);
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    if (particles[i].life > particles[i].max) particles.splice(i, 1);
  }
}

function roadPath(ctx, track, cam, widthScale) {
  const pts = track.pts;
  ctx.beginPath();
  for (let i = 0; i <= track.samples; i += 3) {
    const p = pts[i % track.samples];
    const x = p.x - cam.x, y = p.y - cam.y;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.lineWidth = track.def.width * widthScale;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}

function drawGround(ctx, track, cam, time) {
  const th = track.def.theme;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, th.ground);
  grad.addColorStop(1, th.ground2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Wind-rippled sand: offset sine bands that scroll with the camera.
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = '#fff0d0';
  ctx.lineWidth = 3;
  const off = ((cam.y % 92) + 92) % 92;
  for (let y = -92 + off; y < VIEW_H + 92; y += 46) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW_W; x += 64) {
      const yy = y + Math.sin((x + cam.x) * 0.008 + y * 0.05) * 9;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
  // Pebble speckle from a fixed hash grid so it never swims.
  ctx.fillStyle = 'rgba(90,45,18,0.35)';
  const cell = 74;
  const x0 = Math.floor(cam.x / cell), y0 = Math.floor(cam.y / cell);
  for (let gx = x0; gx < x0 + VIEW_W / cell + 2; gx++) {
    for (let gy = y0; gy < y0 + VIEW_H / cell + 2; gy++) {
      let h = (gx * 374761393 + gy * 668265263) >>> 0;
      h = (h ^ (h >> 13)) >>> 0;
      const px = gx * cell + (h % cell) - cam.x;
      const py = gy * cell + ((h >> 8) % cell) - cam.y;
      ctx.beginPath();
      ctx.ellipse(px, py, 3 + (h % 5), 2 + (h % 3), h % 3, 0, 6.29);
      ctx.fill();
    }
  }
  if (track.def.id === 'storm') {
    // Blowing sand sheets drifting across the final.
    ctx.save();
    ctx.globalAlpha = 0.13;
    ctx.fillStyle = '#ffe2b0';
    for (let i = 0; i < 5; i++) {
      const yy = ((i * 173 + time * 130) % (VIEW_H + 240)) - 120;
      ctx.beginPath();
      ctx.ellipse(VIEW_W / 2 + Math.sin(time * 0.7 + i) * 160, yy, VIEW_W * 0.72, 34 + i * 7, -0.12, 0, 6.29);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawRoad(ctx, track, cam) {
  const th = track.def.theme;
  // Shoulder shadow, pale edge, asphalt-dirt ribbon, worn center line.
  ctx.strokeStyle = 'rgba(70,32,10,0.4)';
  roadPath(ctx, track, { x: cam.x - 7, y: cam.y - 10 }, 1.1);
  ctx.stroke();
  ctx.strokeStyle = th.roadEdge;
  roadPath(ctx, track, cam, 1.07);
  ctx.stroke();
  ctx.strokeStyle = th.road;
  roadPath(ctx, track, cam, 1);
  ctx.stroke();
  // Tire-polished twin grooves.
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.strokeStyle = '#2e1a0c';
  for (const side of [-0.24, 0.24]) {
    ctx.beginPath();
    for (let i = 0; i <= track.samples; i += 4) {
      const p = track.pts[i % track.samples];
      const x = p.x + p.nx * side * track.def.width - cam.x;
      const y = p.y + p.ny * side * track.def.width - cam.y;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.lineWidth = 15;
    ctx.stroke();
  }
  ctx.restore();
  // Kerbs on the corners: alternating blocks hugging both edges.
  const w = track.def.width / 2;
  for (let i = 0; i < track.samples; i += 4) {
    const p = track.pts[i];
    if (p.curve < 0.1) continue;
    const x = p.x - cam.x, y = p.y - cam.y;
    if (x < -260 || x > VIEW_W + 260 || y < -260 || y > VIEW_H + 260) continue;
    ctx.fillStyle = (i / 4) % 2 < 1 ? th.kerbA : th.kerbB;
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(x + p.nx * s * (w + 7), y + p.ny * s * (w + 7));
      ctx.rotate(Math.atan2(p.ty, p.tx));
      ctx.fillRect(-17, -8, 34, 16);
      ctx.restore();
    }
  }
  // Start gantry line: chequered band across the road at sample 0.
  const s0 = track.pts[0];
  ctx.save();
  ctx.translate(s0.x - cam.x, s0.y - cam.y);
  ctx.rotate(Math.atan2(s0.ty, s0.tx));
  const cols = 10, cellW = track.def.width / cols;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#1c1108' : '#fff8ea';
      ctx.fillRect(-13 + r * 13, -track.def.width / 2 + c * cellW, 13, cellW);
    }
  }
  // Wooden gantry posts with a carved banner.
  for (const s of [-1, 1]) {
    const px = 0, py = s * (w + 34);
    const wood = ctx.createLinearGradient(px - 10, py, px + 10, py);
    wood.addColorStop(0, '#6e421f'); wood.addColorStop(0.5, '#9a6530'); wood.addColorStop(1, '#5d3517');
    ctx.fillStyle = wood;
    ctx.fillRect(px - 10, py - 12, 20, 24);
    ctx.fillStyle = '#3d220e';
    ctx.fillRect(px - 10, py - 12, 20, 4);
  }
  ctx.restore();
  // Boost pads: teal chevrons breathing on corner exits.
  for (const pad of track.pads) {
    const x = pad.x - cam.x, y = pad.y - cam.y;
    if (x < -120 || x > VIEW_W + 120 || y < -120 || y > VIEW_H + 120) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(pad.angle);
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i === 1 ? '#7df9e8' : '#12b5a5';
      ctx.beginPath();
      ctx.moveTo(-26 + i * 22, -30);
      ctx.lineTo(-4 + i * 22, 0);
      ctx.lineTo(-26 + i * 22, 30);
      ctx.lineTo(-14 + i * 22, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawDecoPiece(ctx, track, d, x, y, time) {
  const th = track.def.theme;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(d.size, d.size);
  // Long desert shadow thrown to the lower-left.
  ctx.fillStyle = 'rgba(80,38,12,0.3)';
  ctx.beginPath();
  ctx.ellipse(-16, 14, 30, 10, -0.4, 0, 6.29);
  ctx.fill();
  const kind = track.def.theme.deco;
  if (kind === 'cactus' || (kind === 'storm' && d.kind === 0)) {
    ctx.fillStyle = '#1e7d4f';
    ctx.strokeStyle = '#145c39';
    ctx.lineWidth = 2;
    const body = (bx, by, h, wdt) => {
      ctx.beginPath();
      ctx.roundRect(bx - wdt / 2, by - h, wdt, h, wdt / 2);
      ctx.fill(); ctx.stroke();
    };
    body(0, 16, 58, 19);
    body(-19, 2, 30, 12);
    body(19, -4, 36, 12);
    ctx.fillStyle = '#ff8fab';
    ctx.beginPath(); ctx.arc(0, -44, 6, 0, 6.29); ctx.fill();
  } else if (kind === 'palm') {
    ctx.strokeStyle = '#7a4a24';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.quadraticCurveTo(7, -22, 16, -48);
    ctx.stroke();
    ctx.strokeStyle = '#1f9d63';
    ctx.lineWidth = 6;
    for (let i = 0; i < 7; i++) {
      const a = -2.7 + i * 0.62 + Math.sin(time * 1.4 + d.seed * 9) * 0.05;
      ctx.beginPath();
      ctx.moveTo(16, -48);
      ctx.quadraticCurveTo(16 + Math.cos(a) * 34, -48 + Math.sin(a) * 30 - 12, 16 + Math.cos(a) * 56, -48 + Math.sin(a) * 44 + 16);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath(); ctx.arc(11, -42, 6, 0, 6.29); ctx.arc(21, -40, 6, 0, 6.29); ctx.fill();
  } else if (kind === 'salt') {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.strokeStyle = '#cbb894';
    for (let i = 0; i < 4; i++) {
      const a = d.rot + i * 1.7;
      const h = 26 + ((d.seed * 37 + i * 13) % 30);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 10, 14);
      ctx.lineTo(Math.cos(a) * 4, 14 - h);
      ctx.lineTo(Math.cos(a) * 18, 14);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(84,216,255,0.5)';
    ctx.beginPath(); ctx.ellipse(0, 16, 34, 9, 0, 0, 6.29); ctx.fill();
  } else if (kind === 'ruin') {
    const stone = ctx.createLinearGradient(-24, 0, 24, 0);
    stone.addColorStop(0, '#a97e4c'); stone.addColorStop(0.5, '#c9a468'); stone.addColorStop(1, '#8a6238');
    ctx.fillStyle = stone;
    if (d.kind % 2 === 0) {
      ctx.fillRect(-22, -52, 15, 68);
      ctx.fillRect(9, -38, 15, 54);
      ctx.fillRect(-27, -62, 58, 13);
    } else {
      ctx.beginPath();
      ctx.moveTo(-28, 16); ctx.lineTo(0, -46); ctx.lineTo(28, 16); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5d3f1e';
      ctx.beginPath(); ctx.arc(0, 2, 9, 0, 6.29); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(70,44,18,0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-22, -30, 15, 4);
  } else {
    // Storm rocks: layered mesas with a lit rim.
    ctx.fillStyle = th.rock;
    ctx.beginPath();
    ctx.moveTo(-38, 18); ctx.lineTo(-24, -22); ctx.lineTo(4, -38); ctx.lineTo(30, -16); ctx.lineTo(40, 18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = th.rockDark;
    ctx.beginPath();
    ctx.moveTo(4, -38); ctx.lineTo(30, -16); ctx.lineTo(40, 18); ctx.lineTo(8, 18);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,150,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-24, -22); ctx.lineTo(4, -38); ctx.lineTo(30, -16); ctx.stroke();
  }
  ctx.restore();
}

function drawScenery(ctx, track, cam, time) {
  const sorted = [];
  for (const d of track.deco) {
    const x = d.x - cam.x, y = d.y - cam.y;
    if (x < -170 || x > VIEW_W + 170 || y < -170 || y > VIEW_H + 170) continue;
    sorted.push({ d, x, y });
  }
  sorted.sort((a, b) => a.y - b.y);
  for (const s of sorted) drawDecoPiece(ctx, track, s.d, s.x, s.y, time);
}

function drawBoxes(ctx, track, cam, time) {
  for (const box of track.boxes) {
    if (box.taken > 0) continue;
    const x = box.x - cam.x, y = box.y - cam.y + Math.sin(time * 3 + box.phase) * 4;
    if (x < -80 || x > VIEW_W + 80 || y < -80 || y > VIEW_H + 80) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(80,38,12,0.32)';
    ctx.beginPath(); ctx.ellipse(3, 22, 20, 7, 0, 0, 6.29); ctx.fill();
    const pulse = 1 + Math.sin(time * 4 + box.phase) * 0.07;
    ctx.scale(pulse, pulse);
    ctx.rotate(Math.sin(time * 2 + box.phase) * 0.16);
    const g = ctx.createLinearGradient(-19, -19, 19, 19);
    g.addColorStop(0, '#7df9e8'); g.addColorStop(0.5, '#12b5a5'); g.addColorStop(1, '#0e7c86');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#e8fff9';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(-19, -19, 38, 38, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff8ea';
    ctx.font = '900 27px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
}

export function drawKart(ctx, k, cam, time) {
  const x = k.x - cam.x, y = k.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  // Contact shadow + boost flame behind the kart.
  ctx.fillStyle = 'rgba(70,32,10,0.38)';
  ctx.beginPath(); ctx.ellipse(4, 15, 27, 11, 0, 0, 6.29); ctx.fill();
  ctx.rotate(k.angle + (k.spin > 0 ? Math.sin(time * 26) * 0.4 : 0) + k.drift * 0.34);
  if (k.boost > 0) {
    const flame = 34 + Math.sin(time * 34 + k.index) * 9;
    const fg = ctx.createLinearGradient(-20, 0, -20 - flame, 0);
    fg.addColorStop(0, 'rgba(255,244,190,0.95)');
    fg.addColorStop(0.45, 'rgba(255,150,50,0.85)');
    fg.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-19, -9); ctx.lineTo(-20 - flame, 0); ctx.lineTo(-19, 9);
    ctx.closePath(); ctx.fill();
  }
  // Wheels with spinning hub marks.
  ctx.fillStyle = '#241207';
  for (const [wx, wy] of [[14, -17], [14, 17], [-15, -18], [-15, 18]]) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.beginPath(); ctx.roundRect(-9, -6, 18, 12, 5); ctx.fill();
    ctx.strokeStyle = '#c9a468';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(k.wheelSpin) * 5, Math.sin(k.wheelSpin) * 4);
    ctx.lineTo(-Math.cos(k.wheelSpin) * 5, -Math.sin(k.wheelSpin) * 4);
    ctx.stroke();
    ctx.restore();
  }
  // Body: shaded shell, nose stripe, rear wing, exhausts.
  const body = ctx.createLinearGradient(0, -19, 0, 19);
  body.addColorStop(0, k.trim);
  body.addColorStop(0.28, k.color);
  body.addColorStop(1, shade(k.color, -46));
  ctx.fillStyle = body;
  ctx.strokeStyle = 'rgba(42,20,8,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(27, 0);
  ctx.quadraticCurveTo(24, -15, 6, -17);
  ctx.lineTo(-16, -16);
  ctx.quadraticCurveTo(-24, -8, -24, 0);
  ctx.quadraticCurveTo(-24, 8, -16, 16);
  ctx.lineTo(6, 17);
  ctx.quadraticCurveTo(24, 15, 27, 0);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = k.trim;
  ctx.beginPath();
  ctx.moveTo(27, 0); ctx.lineTo(8, -6); ctx.lineTo(8, 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(k.color, -30);
  ctx.fillRect(-27, -19, 8, 38);
  ctx.fillStyle = '#3d220e';
  ctx.beginPath(); ctx.arc(-23, -8, 3.4, 0, 6.29); ctx.arc(-23, 8, 3.4, 0, 6.29); ctx.fill();
  // Driver: shaded helmet with sky visor, arms to the wheel, flying scarf.
  const scarfWave = Math.sin(time * 11 + k.index * 2) * 4 + k.drift * 7;
  ctx.strokeStyle = k.trim;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.quadraticCurveTo(-18, -6 + scarfWave * 0.4, -30 - Math.abs(k.speed) * 0.03, -3 + scarfWave);
  ctx.stroke();
  ctx.strokeStyle = shade(k.color, -18);
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(2, -8); ctx.lineTo(13, -7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(2, 8); ctx.lineTo(13, 7); ctx.stroke();
  ctx.strokeStyle = '#2a1408';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(15, 0, 7, 0, 6.29); ctx.stroke();
  const helm = ctx.createRadialGradient(-3, -5, 2, 0, 0, 13);
  helm.addColorStop(0, '#ffffff');
  helm.addColorStop(0.35, k.color);
  helm.addColorStop(1, shade(k.color, -52));
  ctx.fillStyle = helm;
  ctx.beginPath(); ctx.arc(-2, 0, 11.5, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(42,20,8,0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  const visor = ctx.createLinearGradient(2, -8, 10, 8);
  visor.addColorStop(0, '#bdf3ff'); visor.addColorStop(1, '#1c5d8a');
  ctx.fillStyle = visor;
  ctx.beginPath(); ctx.ellipse(6, 0, 5.5, 8, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = k.trim;
  ctx.fillRect(-13, -2.2, 9, 4.4);
  ctx.restore();

  // Name plate + place medallion, always upright.
  ctx.save();
  ctx.translate(x, y - 44);
  ctx.font = '800 11px Verdana, sans-serif';
  const label = k.place + ' ' + k.name;
  const wdt = ctx.measureText(label).width + 16;
  ctx.fillStyle = k.isPlayer ? 'rgba(14,124,134,0.92)' : 'rgba(42,20,8,0.72)';
  ctx.beginPath(); ctx.roundRect(-wdt / 2, -10, wdt, 19, 9); ctx.fill();
  ctx.strokeStyle = k.isPlayer ? '#7df9e8' : 'rgba(255,243,221,0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#fff8ea';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 0.5);
  if (k.shield > 0) {
    ctx.strokeStyle = 'rgba(84,216,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 44, 34 + Math.sin(time * 6) * 2.5, 0, 6.29); ctx.stroke();
  }
  ctx.restore();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255);
  const g = clamp(((n >> 8) & 255) + amt, 0, 255);
  const b = clamp((n & 255) + amt, 0, 255);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

function drawSlipstream(ctx, karts, cam, time) {
  for (const k of karts) {
    if (!k.drafting || k.chain >= 3) continue;
    const a = k.drafting, b = k;
    const ax = a.x - cam.x, ay = a.y - cam.y, bx = b.x - cam.x, by = b.y - cam.y;
    const strength = 0.35 + k.chain * 0.22 + k.chainMeter * 0.2;
    ctx.save();
    ctx.globalAlpha = clamp(strength, 0, 0.95);
    const grad = ctx.createLinearGradient(ax, ay, bx, by);
    grad.addColorStop(0, 'rgba(125,249,232,0)');
    grad.addColorStop(1, k.chain >= 2 ? 'rgba(255,190,70,0.9)' : 'rgba(125,249,232,0.9)');
    ctx.strokeStyle = grad;
    ctx.lineCap = 'round';
    for (const off of [-15, 0, 15]) {
      const nx = -(ay - by), ny = (ax - bx);
      const len = Math.hypot(nx, ny) || 1;
      const wob = Math.sin(time * 16 + off) * 4;
      ctx.lineWidth = off === 0 ? 5 : 3;
      ctx.beginPath();
      ctx.moveTo(ax + (nx / len) * off * 0.5, ay + (ny / len) * off * 0.5);
      ctx.quadraticCurveTo((ax + bx) / 2 + (nx / len) * (off + wob), (ay + by) / 2 + (ny / len) * (off + wob), bx, by);
      ctx.stroke();
    }
    // Chain pips floating over the drafting kart.
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < k.chain ? '#ffb454' : 'rgba(255,243,221,0.35)';
      ctx.beginPath();
      ctx.arc(bx - 16 + i * 16, by - 62, 5.5, 0, 6.29);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function drawWorld(ctx, state, time) {
  const { track, karts, cam, particles, world } = state;
  drawGround(ctx, track, cam, time);
  drawRoad(ctx, track, cam);
  drawScenery(ctx, track, cam, time);
  drawBoxes(ctx, track, cam, time);
  // Traps: rolling tumbleweed with a warning ring once armed.
  for (const trap of world.traps) {
    const x = trap.x - cam.x, y = trap.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    if (trap.arm <= 0) {
      ctx.strokeStyle = 'rgba(255,80,60,0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 30 + Math.sin(time * 7) * 3, 0, 6.29); ctx.stroke();
    }
    ctx.rotate(trap.rot);
    ctx.strokeStyle = '#a9743f';
    ctx.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, 9 + i * 3.2, i * 0.9, i * 0.9 + 4.4);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Dust particles under the karts.
  for (const p of particles) {
    const t = p.life / p.max;
    ctx.fillStyle = p.boost
      ? 'rgba(255,170,80,' + (0.4 * (1 - t)).toFixed(3) + ')'
      : 'rgba(240,205,160,' + (0.42 * (1 - t)).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, p.size * (0.6 + t * 1.15), 0, 6.29);
    ctx.fill();
  }
  drawSlipstream(ctx, karts, cam, time);
  const sorted = [...karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) drawKart(ctx, k, cam, time);
  // Dust-devil shots: spinning sand cones with a glowing core.
  for (const shot of world.shots) {
    const x = shot.x - cam.x, y = shot.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = 'rgba(255,180,84,' + (0.85 - i * 0.18) + ')';
      ctx.lineWidth = 5 - i;
      ctx.beginPath();
      ctx.arc(0, 0, 8 + i * 8, shot.spin + i, shot.spin + i + 4.2);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffe45e';
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, 6.29); ctx.fill();
    ctx.restore();
  }
  for (const f of world.flashes) {
    const t = f.t / 0.7;
    ctx.save();
    ctx.globalAlpha = 0.55 * (1 - t);
    const g = ctx.createRadialGradient(f.x - cam.x, f.y - cam.y, 10, f.x - cam.x, f.y - cam.y, 430 * t + 60);
    g.addColorStop(0, '#fffbe8');
    g.addColorStop(1, 'rgba(255,228,94,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();
  }
  // Volumetric sun shafts + warm vignette over everything.
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = 0.16;
  const sun = ctx.createLinearGradient(0, 0, VIEW_W * 0.7, VIEW_H);
  sun.addColorStop(0, '#fff2cf');
  sun.addColorStop(0.5, 'rgba(255,190,110,0.25)');
  sun.addColorStop(1, 'rgba(120,50,10,0.35)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.restore();
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(43,18,4,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
