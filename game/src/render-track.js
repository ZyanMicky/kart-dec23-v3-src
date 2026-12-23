// render-track.js — the pseudo-3D road renderer: projected segments with hills
// and curves, parallax sky (sun, sea, mountains, lighthouse), roadside sprites,
// item boxes, boost pads, rival karts and distance fog, painter-sorted.

import { SEG_LEN, ROAD_W, findSegment, percentRemaining } from './tracks.js';
import { drawKart, drawItemBox, drawBoostPad, drawSprite } from './render-karts.js';

export const VIEW = { w: 1280, h: 720, drawDistance: 110, cameraHeight: 1150, cameraDepth: 0.84, playerZ: 0 };
VIEW.playerZ = VIEW.cameraHeight * VIEW.cameraDepth;

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

export function drawSky(ctx, theme, skyOffset, hillOffset, t) {
  const { w, h } = VIEW;
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  g.addColorStop(0, theme.sky[0]); g.addColorStop(0.45, theme.sky[1]);
  g.addColorStop(0.78, theme.sky[2]); g.addColorStop(1, theme.sky[3]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // stars up top
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 70; i++) {
    const sx = ((i * 173.3 - skyOffset * 22) % w + w) % w;
    const sy = (i * 61.7) % (h * 0.34);
    ctx.globalAlpha = 0.25 + ((i * 37) % 10) / 14;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // low sun with a halo, drifting slowly against steering
  const sunX = w * 0.72 - skyOffset * 60, sunY = h * 0.40 - hillOffset * 14;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 240);
  halo.addColorStop(0, 'rgba(255,215,110,0.85)'); halo.addColorStop(0.35, 'rgba(255,170,80,0.35)'); halo.addColorStop(1, 'rgba(255,150,80,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sunX, sunY, 240, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = theme.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.arc(sunX - 14, sunY - 14, 30, 0, Math.PI * 2); ctx.fill();
  // comet streaking the dusk — the cup's namesake
  const cx = ((t * 90) % (w + 500)) - 250, cy = 70 + Math.sin(t * 0.7) * 16;
  const cg = ctx.createLinearGradient(cx, cy, cx - 190, cy + 44);
  cg.addColorStop(0, 'rgba(255,255,255,0.95)'); cg.addColorStop(1, 'rgba(140,220,255,0)');
  ctx.strokeStyle = cg; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - 190, cy + 44); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
  // clouds
  ctx.fillStyle = 'rgba(255,220,200,0.5)';
  for (let i = 0; i < 7; i++) {
    const clx = (((i * 311 - skyOffset * 90 - t * 6) % (w + 320)) + w + 320) % (w + 320) - 160;
    const cly = 56 + (i % 3) * 44;
    for (const [ox, oy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [8, -14, 24]]) {
      ctx.beginPath(); ctx.ellipse(clx + ox, cly + oy, r * 1.7, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // far mountains, then nearer hills (two parallax layers)
  mountainLayer(ctx, skyOffset * 130, h * 0.565, 120, 'rgba(58,32,96,0.75)', 0.9);
  mountainLayer(ctx, skyOffset * 260, h * 0.60, 78, 'rgba(38,24,72,0.92)', 1.7);
  // sea strip with sun glitter on the right
  ctx.fillStyle = theme.sea;
  ctx.fillRect(0, h * 0.585, w, h * 0.05);
  ctx.fillStyle = 'rgba(255,215,110,0.5)';
  for (let i = 0; i < 26; i++) {
    const gx = sunX - 90 + ((i * 47 + Math.sin(t * 3 + i) * 8) % 180);
    ctx.fillRect(gx, h * 0.59 + (i % 5) * 7, 22 - (i % 4) * 4, 2.5);
  }
  if (theme.decor === 'harbor') drawLighthouse(ctx, w * 0.13 - skyOffset * 200, h * 0.60, t);
  if (theme.decor === 'frost') drawAurora(ctx, t);
}

function mountainLayer(ctx, offset, baseY, amp, color, freq) {
  const { w } = VIEW;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, baseY);
  for (let x = 0; x <= w; x += 16) {
    const y = baseY - Math.abs(Math.sin((x + offset) * 0.004 * freq) * amp + Math.sin((x + offset) * 0.011 * freq) * amp * 0.4);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, baseY); ctx.closePath(); ctx.fill();
}

function drawLighthouse(ctx, x, baseY, t) {
  ctx.save(); ctx.translate(x, baseY);
  const beam = ctx.createLinearGradient(0, -128, 300, -96);
  beam.addColorStop(0, 'rgba(255,240,180,0.55)'); beam.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = beam;
  ctx.beginPath(); ctx.moveTo(0, -128); ctx.lineTo(310, -160 + Math.sin(t * 0.8) * 26); ctx.lineTo(310, -70 + Math.sin(t * 0.8) * 26); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#f6f0e6' : '#e33f4e';
    const wTop = 17 - i * 1.6, wBot = 19 - i * 1.6;
    ctx.beginPath();
    ctx.moveTo(-wBot, -i * 30); ctx.lineTo(wBot, -i * 30);
    ctx.lineTo(wTop, -(i + 1) * 30); ctx.lineTo(-wTop, -(i + 1) * 30);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#2c2438'; ctx.fillRect(-13, -140, 26, 20);
  ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(0, -130, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2c2438';
  ctx.beginPath(); ctx.moveTo(-16, -140); ctx.lineTo(0, -158); ctx.lineTo(16, -140); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawAurora(ctx, t) {
  const { w } = VIEW;
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 20) {
      const y = 60 + band * 34 + Math.sin(x * 0.006 + t * 0.7 + band * 1.7) * 26;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(${90 + band * 40},255,${190 - band * 30},${0.34 - band * 0.08})`;
    ctx.lineWidth = 20 - band * 4; ctx.lineCap = 'round'; ctx.stroke();
  }
}

function project(p, cameraX, cameraY, cameraZ, width, height) {
  const dz = p.world.z - cameraZ;
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = dz;
  p.screen.scale = VIEW.cameraDepth / Math.max(1, dz);
  p.screen.x = Math.round(width / 2 + p.screen.scale * p.camera.x * width / 2);
  p.screen.y = Math.round(height / 2 - p.screen.scale * p.camera.y * height / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * width / 2);
}

// Render the whole scene from the player's kart. state carries karts, projectiles,
// slicks, taken item rows, particles are drawn by main over the top.
export function renderScene(ctx, track, player, state, t) {
  const { w, h } = VIEW;
  const theme = track.def;
  const baseSegment = findSegment(track, state.position);
  const basePct = percentRemaining(state.position);
  const playerSegment = findSegment(track, state.position + VIEW.playerZ);
  const playerPct = percentRemaining(state.position + VIEW.playerZ);
  const playerY = playerSegment.p1.world.y + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPct;

  drawSky(ctx, theme, state.skyOffset, playerY / 2600, t);

  let maxY = h;
  let x = 0, dx = -(baseSegment.curve * basePct);
  const n = track.segments.length;
  const drawn = [];
  for (let i = 0; i < VIEW.drawDistance; i++) {
    const seg = track.segments[(baseSegment.index + i) % n];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = Math.pow(i / VIEW.drawDistance, 2.1);
    seg.clip = maxY;
    const camZ = state.position - (seg.looped ? track.trackLength : 0);
    project(seg.p1, player.x * ROAD_W - x, playerY + VIEW.cameraHeight, camZ, w, h);
    project(seg.p2, player.x * ROAD_W - x - dx, playerY + VIEW.cameraHeight, camZ, w, h);
    x += dx; dx += seg.curve;
    seg.screenX = x; // remembered for sprite placement
    if (seg.p1.camera.z <= VIEW.cameraDepth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    drawn.push(seg);
    renderSegment(ctx, theme, seg);
    maxY = seg.p1.screen.y;
  }
  // Painter's algorithm: far segments' sprites and karts first.
  for (let i = drawn.length - 1; i >= 0; i--) {
    const seg = drawn[i];
    renderSegmentObjects(ctx, track, seg, state, t);
  }
  return { playerSegment, playerY };
}

function renderSegment(ctx, theme, seg) {
  const { w } = VIEW;
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const r1 = p1.w / 7, r2 = p2.w / 7;
  const l1 = p1.w / 42, l2 = p2.w / 42;
  ctx.fillStyle = seg.color ? theme.grassA : theme.grassB;
  ctx.fillRect(0, p2.y, w, p1.y - p2.y);
  // golden shortcut shoulder glows on the right where the ramp waits
  if (seg.shortcut) {
    poly(ctx, p1.x + p1.w, p1.y, p1.x + p1.w * 1.55, p1.y, p2.x + p2.w * 1.55, p2.y, p2.x + p2.w, p2.y, '#e8a83e');
  }
  poly(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, seg.color ? theme.rumbleA : theme.rumbleB);
  poly(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, seg.color ? theme.rumbleA : theme.rumbleB);
  poly(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, seg.color ? theme.roadA : theme.roadB);
  if (seg.finish) {
    const cols = 8;
    for (let c = 0; c < cols; c++) {
      const fx1 = p1.x - p1.w + (2 * p1.w * c) / cols, fx2 = p1.x - p1.w + (2 * p1.w * (c + 1)) / cols;
      const gx1 = p2.x - p2.w + (2 * p2.w * c) / cols, gx2 = p2.x - p2.w + (2 * p2.w * (c + 1)) / cols;
      poly(ctx, fx1, p1.y, fx2, p1.y, gx2, p2.y, gx1, p2.y, (c + seg.index) % 2 ? '#17171f' : '#f6f0e6');
    }
  } else if (seg.color) {
    for (const laneX of [-0.34, 0.34]) {
      poly(ctx, p1.x + p1.w * laneX - l1, p1.y, p1.x + p1.w * laneX + l1, p1.y,
        p2.x + p2.w * laneX + l2, p2.y, p2.x + p2.w * laneX - l2, p2.y, theme.lane);
    }
  }
  if (seg.fog > 0.02) {
    ctx.globalAlpha = Math.min(0.55, seg.fog * 0.72);
    ctx.fillStyle = theme.fog;
    ctx.fillRect(0, p2.y, w, p1.y - p2.y);
    ctx.globalAlpha = 1;
  }
}

function renderSegmentObjects(ctx, track, seg, state, t) {
  const { w, h } = VIEW;
  const scale = seg.p1.screen.scale;
  const destY = seg.p1.screen.y;
  const clipH = Math.max(0, destY - seg.clip);
  const place = (offset) => seg.p1.screen.x + scale * offset * ROAD_W * w / 2;

  for (const spr of seg.sprites) {
    const sprW = seg.p1.screen.w * 0.34 * (spr.scale || 1);
    if (sprW < 3) continue;
    const sx = spr.kind === 'gantry' ? seg.p1.screen.x : place(spr.offset);
    const sprH = sprW * 1.35;
    ctx.save();
    if (clipH > 0) { ctx.beginPath(); ctx.rect(0, 0, w, h - clipH); ctx.clip(); }
    drawSprite(ctx, spr.kind, sx, destY, spr.kind === 'gantry' ? seg.p1.screen.w * 2.15 : sprW, t, track.def);
    ctx.restore();
    void sprH;
  }
  if (seg.boostPad) {
    drawBoostPad(ctx, seg.p1.screen.x, destY, seg.p1.screen.w * 0.9, Math.max(2, (seg.p1.screen.y - seg.p2.screen.y) * 2.2), t);
  }
  if (seg.itemRow) {
    const taken = state.takenRows.has(seg.index);
    for (const off of [-0.68, -0.34, 0, 0.34, 0.68]) {
      const bw = seg.p1.screen.w * 0.14;
      if (bw > 4) drawItemBox(ctx, place(off), destY, bw, t, taken);
    }
  }
  for (const slick of state.slicks) {
    if (slick.segIndex !== seg.index) continue;
    const sw = seg.p1.screen.w * 0.22;
    if (sw < 4) continue;
    ctx.fillStyle = 'rgba(24,16,44,0.88)';
    ctx.beginPath(); ctx.ellipse(place(slick.x), destY, sw, sw * 0.24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(140,120,255,0.5)';
    ctx.beginPath(); ctx.ellipse(place(slick.x) - sw * 0.25, destY - sw * 0.05, sw * 0.4, sw * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  }
  for (const proj of state.projectiles) {
    if (proj.segIndex !== seg.index) continue;
    const pw = seg.p1.screen.w * 0.15;
    if (pw < 4) continue;
    const px = place(proj.x), py = destY - pw * 0.55;
    const glow = ctx.createRadialGradient(px, py, 2, px, py, pw * 1.5);
    glow.addColorStop(0, proj.kind === 'lantern' ? 'rgba(255,120,110,0.8)' : 'rgba(255,224,102,0.8)');
    glow.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(px, py, pw * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.font = `${pw}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(proj.kind === 'lantern' ? '🏮' : '✦', px, py);
  }
  for (const kart of seg.karts) {
    if (kart.isPlayer) continue;
    const kw = seg.p1.screen.w * 0.20;
    if (kw < 5) continue;
    ctx.save();
    if (clipH > 0) { ctx.beginPath(); ctx.rect(0, 0, w, h - clipH); ctx.clip(); }
    drawKart(ctx, place(kart.x), destY, kw, kart, {
      steer: kart.steer, number: kart.number, nameTag: kart.name,
      flame: kart.boostTime > 0 || kart.starTime > 0 ? 1 : 0,
      flameColor: kart.starTime > 0 ? '#c77dff' : '#ff9a3d',
      shield: kart.shieldTime > 0, star: kart.starTime > 0,
      spin: kart.spinTime > 0 ? kart.spinTime : 0,
      air: kart.airTime > 0 ? Math.sin(Math.min(1, kart.airTime) * Math.PI) * 0.5 : 0,
      bounce: Math.sin(t * 22 + kart.wobble) * Math.min(3, kw * 0.012) * (kart.speed / 12000),
    });
    ctx.restore();
  }
  void scale;
}
