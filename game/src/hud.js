// hud.js — everything drawn over the road: position and lap counters, item slot,
// speedometer, minimap with live dots, standings tower, drift meter, countdown
// lights, race banners, the title menu and the podium celebration.

import { formatTime, ordinal, DRIFT_TIERS, driftTier, MAX_SPEED } from './kart-physics.js';
import { itemById } from './items.js';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fillStyle = 'rgba(20,12,44,0.66)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,207,63,0.55)'; ctx.lineWidth = 2; ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#fff3d0', align = 'left', weight = 900) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(12,6,30,0.85)';
  ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, view) {
  const { player, position, fieldSize, lap, totalLaps, raceTime, track, karts, mode } = view;
  // Position — the biggest number on screen, top-left.
  panel(ctx, 22, 20, 196, 104);
  text(ctx, 'POS', 42, 44, 19, '#cdb8ff');
  text(ctx, `${position}`, 40, 92, 64, position === 1 ? '#ffcf3f' : '#ffffff');
  text(ctx, `/ ${fieldSize}`, 108, 100, 30, '#cdb8ff');
  text(ctx, ordinal(position).toUpperCase(), 158, 46, 20, '#ffb347', 'center');
  // Lap counter + race clock, top-centre.
  panel(ctx, 512, 20, 256, 76);
  text(ctx, `LAP ${Math.min(lap, totalLaps)}/${totalLaps}`, 640, 46, 34, '#ffffff', 'center');
  text(ctx, formatTime(raceTime), 640, 78, 21, '#9be7ff', 'center', 800);
  if (player.bestLap) text(ctx, `BEST ${formatTime(player.bestLap)}`, 640, 112, 16, '#cdb8ff', 'center', 800);
  // Track + mode chip, top-right.
  panel(ctx, 1010, 20, 248, 62);
  text(ctx, track.def.name.toUpperCase(), 1134, 42, 21, '#ffcf3f', 'center');
  text(ctx, mode === 'cup' ? `CUP RACE ${view.cupRace}/4 · ${view.cupPoints} PTS` : mode === 'trial' ? 'TIME TRIAL · GHOST' : 'GRAND PRIX', 1134, 66, 15, '#cdb8ff', 'center', 800);
  drawItemSlot(ctx, player, view.t);
  drawSpeedometer(ctx, player);
  drawMinimap(ctx, track, karts, player);
  drawStandings(ctx, view.ranked, player);
  if (player.driftDir !== 0) drawDriftMeter(ctx, player);
  if (view.banner) drawBanner(ctx, view.banner, view.bannerT);
  if (view.wrongWay) text(ctx, '⚠ WRONG WAY', 640, 200, 40, '#ff6b81', 'center');
}

function drawItemSlot(ctx, player, t) {
  const x = 36, y = 556, s = 118;
  panel(ctx, x, y, s, s, 18);
  text(ctx, 'ITEM', x + s / 2, y + 18, 15, '#cdb8ff', 'center', 800);
  if (player.itemRoulette > 0) {
    const ids = ['☄', '🏮', '✦', '★', '◯', '●'];
    const icon = ids[Math.floor(t * 14) % ids.length];
    text(ctx, icon, x + s / 2, y + 66, 52, '#ffe066', 'center');
  } else if (player.item) {
    const item = itemById(player.item);
    const pulse = 1 + Math.sin(t * 6) * 0.06;
    ctx.save(); ctx.translate(x + s / 2, y + 62); ctx.scale(pulse, pulse);
    text(ctx, item.icon, 0, 0, 54, item.color, 'center');
    ctx.restore();
    text(ctx, item.name.toUpperCase(), x + s / 2, y + s - 14, 12.5, '#fff3d0', 'center', 800);
  } else {
    text(ctx, '—', x + s / 2, y + 64, 40, 'rgba(205,184,255,0.5)', 'center');
    text(ctx, 'GRAB A ? BOX', x + s / 2, y + s - 14, 12.5, '#cdb8ff', 'center', 800);
  }
}

function drawSpeedometer(ctx, player) {
  const cx = 1148, cy = 612, r = 86;
  panel(ctx, cx - r - 14, cy - r - 14, (r + 14) * 2, (r + 14) * 2, 22);
  const kmh = Math.round(player.speed / MAX_SPEED * 168);
  const frac = Math.min(1.18, player.speed / MAX_SPEED);
  ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.arc(cx, cy, r - 12, Math.PI * 0.78, Math.PI * 2.22); ctx.stroke();
  const grad = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
  grad.addColorStop(0, '#57c8ff'); grad.addColorStop(0.6, '#ffcf3f'); grad.addColorStop(1, '#ff5a3d');
  ctx.strokeStyle = grad;
  ctx.beginPath(); ctx.arc(cx, cy, r - 12, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * Math.min(1, frac))); ctx.stroke();
  text(ctx, `${kmh}`, cx, cy - 8, 52, player.boostTime > 0 || player.starTime > 0 ? '#ffcf3f' : '#ffffff', 'center');
  text(ctx, 'km/h', cx, cy + 30, 17, '#cdb8ff', 'center', 800);
  if (player.boostTime > 0 || player.starTime > 0) text(ctx, 'BOOST!', cx, cy + 56, 18, '#ffb347', 'center');
}

function drawMinimap(ctx, track, karts, player) {
  const x = 1052, y = 300, w = 196, h = 196;
  panel(ctx, x, y, w, h, 18);
  text(ctx, 'TRACK', x + w / 2, y + 20, 14, '#cdb8ff', 'center', 800);
  const pts = track.outline;
  const px = p => x + 18 + p.x * (w - 36), py = p => y + 36 + p.y * (h - 54);
  ctx.strokeStyle = 'rgba(255,243,208,0.9)'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => { if (i === 0) ctx.moveTo(px(p), py(p)); else ctx.lineTo(px(p), py(p)); });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = 'rgba(123,45,110,0.9)'; ctx.lineWidth = 2; ctx.stroke();
  // start/finish tick
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px(pts[0]) - 5, py(pts[0]) - 2, 10, 4);
  for (const kart of karts) {
    const f = ((kart.z / track.trackLength) % 1 + 1) % 1;
    const p = pts[Math.floor(f * pts.length) % pts.length];
    ctx.fillStyle = kart.color;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(12,6,30,0.8)';
    ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(px(p), py(p), kart.isPlayer ? 7 : 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  void player;
}

function drawStandings(ctx, ranked, player) {
  const x = 22, y = 146, w = 196, rowH = 27;
  panel(ctx, x, y, w, rowH * ranked.length + 16, 14);
  ranked.forEach((kart, i) => {
    const ry = y + 22 + i * rowH;
    if (kart.isPlayer) { ctx.fillStyle = 'rgba(255,207,63,0.22)'; ctx.fillRect(x + 6, ry - 12, w - 12, 24); }
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.arc(x + 24, ry, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(12,6,30,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, `${i + 1}`, x + 44, ry, 17, '#cdb8ff');
    text(ctx, kart.name, x + 66, ry, 17, kart.isPlayer ? '#ffcf3f' : '#fff3d0');
    if (kart.finished) text(ctx, '🏁', x + w - 24, ry, 15, '#fff', 'center');
  });
}

function drawDriftMeter(ctx, player) {
  const x = 440, y = 648, w = 400, h = 30;
  panel(ctx, x, y, w, h + 26, 14);
  const tier = driftTier(player.driftTime);
  const label = player.boostTime > 0 && player.driftDir === 0
    ? 'COMET BOOST!'
    : tier >= 0 ? `${DRIFT_TIERS[tier].name} DRIFT — RELEASE!` : 'DRIFTING…';
  text(ctx, label, x + w / 2, y + 17, 17, tier >= 0 ? DRIFT_TIERS[tier].color : '#cdb8ff', 'center');
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(x + 14, y + 32, w - 28, 13);
  const frac = Math.min(1, player.driftTime / DRIFT_TIERS[2].at);
  ctx.fillStyle = tier >= 0 ? DRIFT_TIERS[tier].color : '#57c8ff';
  ctx.fillRect(x + 14, y + 32, (w - 28) * frac, 13);
  for (const tDef of DRIFT_TIERS) {
    const tx = x + 14 + (w - 28) * (tDef.at / DRIFT_TIERS[2].at);
    ctx.fillStyle = '#fff3d0'; ctx.fillRect(tx - 1.5, y + 30, 3, 17);
  }
}

export function drawBanner(ctx, banner, bannerT) {
  const scale = bannerT < 0.25 ? 0.6 + bannerT * 1.6 : 1;
  const alpha = bannerT > 1.7 ? Math.max(0, 1 - (bannerT - 1.7) / 0.5) : 1;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.translate(640, 262); ctx.scale(scale, scale);
  text(ctx, banner, 0, 0, 74, '#ffcf3f', 'center');
  ctx.restore();
}

export function drawCountdown(ctx, count, t) {
  // Traffic-light gantry lights + a huge number; count 3..1, then 0 = GO.
  const cx = 640, y = 150;
  panel(ctx, cx - 118, y - 44, 236, 88, 20);
  for (let i = 0; i < 3; i++) {
    const lit = count > 0 && i < 4 - count;
    const go = count <= 0;
    ctx.fillStyle = go ? '#3ddc6e' : lit ? '#ff3d4e' : 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(cx - 66 + i * 66, y, 26, 0, Math.PI * 2); ctx.fill();
    if (lit || go) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(cx - 74 + i * 66, y - 9, 8, 0, Math.PI * 2); ctx.fill();
    }
  }
  const label = count > 0 ? `${count}` : 'GO!';
  const pop = 1 + Math.max(0, 0.25 - (t % 1)) * 0.9;
  ctx.save(); ctx.translate(640, 330); ctx.scale(pop, pop);
  text(ctx, label, 0, 0, 118, count > 0 ? '#ffffff' : '#3ddc6e', 'center');
  ctx.restore();
}

export function drawMenu(ctx, view, t) {
  const { tracks, selected, mode } = view;
  ctx.fillStyle = 'rgba(16,8,38,0.42)'; ctx.fillRect(0, 0, 1280, 720);
  text(ctx, 'VELVET COMET GP', 640, 108, 84, '#ffcf3f', 'center');
  text(ctx, '8 karts · 4-track cup · 6 items · 3-tier drift boost · shortcut ramps · ghost time trial', 640, 158, 23, '#fff3d0', 'center', 800);
  // mode buttons
  const modes = [['cup', '🏆 CUP — 4 TRACKS'], ['gp', '🏁 GRAND PRIX'], ['trial', '👻 TIME TRIAL']];
  modes.forEach(([id, label], i) => {
    const x = 250 + i * 272, y = 196;
    panel(ctx, x, y, 252, 54, 16);
    if (mode === id) { ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 4; ctx.strokeRect(x + 3, y + 3, 246, 48); }
    text(ctx, label, x + 126, y + 28, 21, mode === id ? '#ffcf3f' : '#fff3d0', 'center');
  });
  // track cards
  tracks.forEach((def, i) => {
    const x = 92 + i * 282, y = 288, w = 258, h = 236;
    panel(ctx, x, y, w, h, 18);
    if (i === selected) { ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 4; ctx.strokeRect(x + 3, y + 3, w - 6, h - 6); }
    const g = ctx.createLinearGradient(0, y + 14, 0, y + 118);
    g.addColorStop(0, def.sky[1]); g.addColorStop(1, def.sky[3]);
    ctx.fillStyle = g; ctx.fillRect(x + 14, y + 14, w - 28, 104);
    ctx.fillStyle = def.sun; ctx.beginPath(); ctx.arc(x + w - 58, y + 52, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = def.grassA; ctx.fillRect(x + 14, y + 92, w - 28, 26);
    ctx.fillStyle = def.roadA;
    ctx.beginPath();
    ctx.moveTo(x + w / 2 - 16, y + 92); ctx.lineTo(x + w / 2 + 16, y + 92);
    ctx.lineTo(x + w / 2 + 62, y + 118); ctx.lineTo(x + w / 2 - 62, y + 118);
    ctx.closePath(); ctx.fill();
    text(ctx, def.name.toUpperCase(), x + w / 2, y + 142, 23, '#ffffff', 'center');
    wrapText(ctx, def.tagline, x + w / 2, y + 172, w - 30, 16, '#cdb8ff');
    text(ctx, `${def.laps} LAPS · 8 KARTS`, x + w / 2, y + h - 24, 15, '#ffb347', 'center', 800);
  });
  const pulse = 1 + Math.sin(t * 4) * 0.03;
  ctx.save(); ctx.translate(640, 592); ctx.scale(pulse, pulse);
  text(ctx, '▶  CLICK A TRACK OR PRESS ENTER TO RACE', 0, 0, 34, '#3ddc6e', 'center');
  ctx.restore();
  text(ctx, 'Arrows/WASD drive · SHIFT drift (release for boost) · SPACE item · mouse steers · P pause', 640, 644, 19, '#cdb8ff', 'center', 800);
  text(ctx, 'Items: ☄ Comet Canister · 🏮 Homing Lantern · ● Tar Slick · ◯ Aegis Bubble · ✦ Tri-Spark · ★ Starfall', 640, 678, 18, '#fff3d0', 'center', 800);
}

function wrapText(ctx, str, cx, y, maxW, size, color) {
  ctx.font = `700 ${size}px ${FONT}`;
  const words = str.split(' ');
  let line = '', ly = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      text(ctx, line.trim(), cx, ly, size, color, 'center', 700);
      line = ''; ly += size + 5;
    }
    line += word + ' ';
  }
  if (line.trim()) text(ctx, line.trim(), cx, ly, size, color, 'center', 700);
}

export function drawPodium(ctx, view, drawKartFn, t) {
  const { ranked, player, cupPoints, isCupFinal } = view;
  ctx.fillStyle = 'rgba(16,8,38,0.55)'; ctx.fillRect(0, 0, 1280, 720);
  const pos = ranked.indexOf(player) + 1;
  text(ctx, pos === 1 ? '🏆 YOU WIN!' : `${ordinal(pos).toUpperCase()} PLACE`, 640, 92, 76, pos === 1 ? '#ffcf3f' : '#ffffff', 'center');
  text(ctx, isCupFinal ? `CUP TOTAL ${cupPoints} PTS` : `FINISH ${formatTime(player.finishTime)} · BEST LAP ${formatTime(player.bestLap)}`, 640, 146, 24, '#9be7ff', 'center', 800);
  // three podium steps with the top three karts on them
  const steps = [
    { kart: ranked[1], x: 400, top: 470, h: 120, label: '2' },
    { kart: ranked[0], x: 640, top: 410, h: 180, label: '1' },
    { kart: ranked[2], x: 880, top: 500, h: 90, label: '3' },
  ];
  for (const step of steps) {
    if (!step.kart) continue;
    const g = ctx.createLinearGradient(0, step.top, 0, step.top + step.h);
    g.addColorStop(0, step.label === '1' ? '#ffcf3f' : '#8a7dff');
    g.addColorStop(1, step.label === '1' ? '#c9862a' : '#4a3a8a');
    ctx.fillStyle = g;
    ctx.fillRect(step.x - 118, step.top, 236, step.h);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(step.x - 118, step.top, 236, 10);
    text(ctx, step.label, step.x, step.top + step.h / 2 + 8, 64, 'rgba(36,18,67,0.75)', 'center');
    const bob = Math.abs(Math.sin(t * 5 + step.x)) * 10;
    drawKartFn(ctx, step.x, step.top - bob, 190, step.kart, { number: ranked.indexOf(step.kart) + 1, nameTag: step.kart.name });
  }
  // full results list under the podium
  ranked.forEach((kart, i) => {
    const x = 240 + (i % 4) * 210, y = 632 + Math.floor(i / 4) * 36;
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${i + 1}. ${kart.name}${kart.finished ? ' ' + formatTime(kart.finishTime) : ''}`, x + 18, y, 19, kart.isPlayer ? '#ffcf3f' : '#fff3d0');
  });
  text(ctx, 'ENTER / CLICK — next race', 640, 700, 20, '#3ddc6e', 'center', 800);
}
