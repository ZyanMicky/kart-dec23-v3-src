// main.js — Velvet Comet GP game shell: states (menu, countdown, race, podium),
// keyboard + mouse input, collisions, projectiles, particles, cup scoring,
// ghost time trial, and the staged ?shot= scenes used for screenshots.

import { TRACKS, buildTrack, findSegment, SEG_LEN } from './tracks.js';
import { makeKart, stepKart, advanceKart, rankKarts, MAX_SPEED, DRIFT_TIERS, driftTier } from './kart-physics.js';
import { drawItem, useItem, applyHit } from './items.js';
import { RIVALS, aiInput, aiPickup } from './ai-racers.js';
import { renderScene, VIEW } from './render-track.js';
import { drawKart } from './render-karts.js';
import { drawHud, drawCountdown, drawMenu, drawPodium } from './hud.js';
import { GameAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = new GameAudio();
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const CUP_POINTS = [10, 8, 6, 5, 4, 3, 2, 1];

const game = {
  state: 'menu', mode: 'cup', trackIdx: 0, cupRace: 1, cupPoints: 0, cupTable: {},
  track: null, karts: [], player: null, position: 0, skyOffset: 0,
  raceTime: 0, countdown: 0, countShown: 4, banner: '', bannerT: 9,
  projectiles: [], slicks: [], particles: [], takenTimers: new Map(),
  takenRows: new Set(), keys: {}, mouseX: null, mouseDown: false,
  ghost: null, ghostRec: [], ghostTimer: 0, finishTimer: 0, demoZ: 0,
  shortcutCooldown: 0, paused: false, t: 0,
};

function buildRace(trackIdx, mode) {
  game.track = buildTrack(TRACKS[trackIdx], 11 + trackIdx * 7);
  game.karts = RIVALS.map((r, i) => {
    const kart = makeKart(r.name, r.color, r.accent, i === 0);
    kart.skill = r.skill; kart.number = i + 1; kart.wobble = i * 1.7;
    return kart;
  });
  game.player = game.karts[0];
  if (mode === 'trial') game.karts = [game.player];
  // Starting grid: two columns, player at the back of the grid in a full field.
  const grid = [...game.karts].reverse();
  grid.forEach((kart, i) => {
    const row = Math.floor(i / 2), col = i % 2;
    kart.progress = -row * SEG_LEN * 2.2;
    kart.z = wrapZ(kart.progress);
    kart.x = col === 0 ? -0.42 : 0.42;
    kart.speed = 0; kart.lap = 1; kart.lapStart = 0;
  });
  game.projectiles = []; game.slicks = []; game.particles = [];
  game.takenTimers.clear(); game.raceTime = 0; game.finishTimer = 0;
  game.ghostRec = []; game.ghostTimer = 0;
  syncCamera();
}

function wrapZ(progress) {
  const L = game.track.trackLength;
  return ((progress % L) + L) % L;
}

function syncCamera() {
  game.position = game.player.z - VIEW.playerZ;
}

function startRace() {
  buildRace(game.trackIdx, game.mode);
  game.state = 'countdown';
  game.countdown = 3.6; game.countShown = 4;
  game.banner = ''; game.bannerT = 9;
  audio.ensure();
}

function ranked() { return rankKarts(game.karts); }
function playerPosition() { return ranked().indexOf(game.player) + 1; }

function showBanner(text) { game.banner = text; game.bannerT = 0; }

const world = {
  spawnProjectile(kind, from, slot = 0) {
    game.projectiles.push({
      kind, owner: from, x: from.x + (slot - 1) * 0.3,
      progress: from.progress + SEG_LEN, z: wrapZ(from.progress + SEG_LEN),
      speed: MAX_SPEED * 1.65, life: kind === 'lantern' ? 7 : 2.6, segIndex: 0,
    });
    if (from.isPlayer) audio.blip(660, 0.18, 'square', 0.12, 990);
  },
  dropSlick(from) {
    const behind = from.progress - SEG_LEN * 1.4;
    game.slicks.push({ x: from.x, progress: behind, segIndex: Math.floor(wrapZ(behind) / SEG_LEN), life: 26, owner: from });
    if (from.isPlayer) audio.blip(240, 0.2, 'sine', 0.14, 120);
  },
};

function burst(x, y, colors, count = 22, speed = 260) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.85);
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 130,
      life: 0.7 + Math.random() * 0.7, maxLife: 1.4,
      color: colors[i % colors.length], size: 3 + Math.random() * 5, gravity: 520, shape: 'rect',
    });
  }
}

function confetti(count = 130) {
  const colors = ['#ffcf3f', '#ff6b81', '#57c8ff', '#7ae88a', '#c77dff', '#ffb347'];
  for (let i = 0; i < count; i++) {
    game.particles.push({
      x: Math.random() * 1280, y: -30 - Math.random() * 260,
      vx: (Math.random() - 0.5) * 90, vy: 130 + Math.random() * 190,
      life: 2.6 + Math.random() * 1.6, maxLife: 4.2,
      color: colors[i % colors.length], size: 5 + Math.random() * 6, gravity: 60, shape: 'rect',
      spin: Math.random() * 9,
    });
  }
}

function playerInput() {
  const k = game.keys;
  const input = {
    left: !!(k.ArrowLeft || k.KeyA), right: !!(k.ArrowRight || k.KeyD),
    up: !!(k.ArrowUp || k.KeyW), down: !!(k.ArrowDown || k.KeyS),
    drift: !!(k.ShiftLeft || k.ShiftRight || game.mouseDown),
  };
  if (game.mouseX !== null && !input.left && !input.right) {
    const rel = (game.mouseX - 640) / 640;
    if (rel < -0.14) input.left = true;
    else if (rel > 0.14) input.right = true;
  }
  return input;
}

function firePlayerItem() {
  if (game.state !== 'race' || !game.player.item || game.player.itemRoulette > 0) return;
  const used = useItem(game.player, world);
  if (used === 'comet' || used === 'starfall') audio.boost();
  burst(640, 560, ['#ffcf3f', '#fff3d0', '#ffb347'], 16, 200);
}

function checkPickups(kart, position) {
  const seg = findSegment(game.track, kart.z);
  if (seg.itemRow && Math.abs(kart.x) < 0.88 && !game.takenTimers.has(seg.index)) {
    if (kart.isPlayer) {
      if (!kart.item && kart.itemRoulette <= 0) {
        kart.itemRoulette = 0.95;
        kart.pendingItem = drawItem(position, game.karts.length);
        game.takenTimers.set(seg.index, 7);
        audio.pickup();
        burst(640, 520, ['#ffe066', '#ff9a3d', '#fff3d0'], 20, 240);
      }
    } else if (aiPickup(kart, position, game.karts.length)) {
      game.takenTimers.set(seg.index, 7);
    }
  }
  if (seg.boostPad && Math.abs(kart.x) < 0.52 && kart.boostTime <= 0) {
    kart.boostTime = 1.15; kart.boostPower = 1.4;
    if (kart.isPlayer) { audio.boost(); showBanner('COMET PAD!'); }
  }
  if (kart.isPlayer && seg.shortcut && kart.x > 0.42 && kart.speed > MAX_SPEED * 0.5 && game.shortcutCooldown <= 0) {
    game.shortcutCooldown = 14;
    kart.airTime = 1.0;
    const skip = SEG_LEN * 13;
    kart.progress += skip; kart.z = wrapZ(kart.progress);
    kart.boostTime = Math.max(kart.boostTime, 1.3); kart.boostPower = 1.42;
    showBanner('SHORTCUT!');
    audio.boost();
    burst(760, 500, ['#ffcf3f', '#57c8ff', '#fff3d0'], 30, 320);
  }
}

function updateProjectiles(dt) {
  for (const proj of game.projectiles) {
    proj.life -= dt;
    // Homing lantern steers toward the nearest kart ahead of its owner.
    if (proj.kind === 'lantern') {
      let target = null, best = 1e12;
      for (const kart of game.karts) {
        if (kart === proj.owner || kart.finished) continue;
        const ahead = kart.progress - proj.progress;
        if (ahead > 0 && ahead < best) { best = ahead; target = kart; }
      }
      if (target) proj.x += Math.max(-dt * 2.4, Math.min(dt * 2.4, target.x - proj.x));
    }
    proj.progress += proj.speed * dt;
    proj.z = wrapZ(proj.progress);
    proj.segIndex = Math.floor(proj.z / SEG_LEN);
    for (const kart of game.karts) {
      if (kart === proj.owner || proj.life <= 0) continue;
      if (Math.abs(kart.progress - proj.progress) < SEG_LEN * 0.85 && Math.abs(kart.x - proj.x) < 0.42) {
        const result = applyHit(kart);
        proj.life = 0;
        if (kart.isPlayer) { audio.hit(); showBanner(result === 'blocked' ? 'SHIELD POP!' : 'SPUN OUT!'); }
        else if (proj.owner.isPlayer) { audio.shieldPop(); showBanner(`HIT ${kart.name}!`); }
        burst(640, 480, ['#ff6b81', '#ffe066', '#fff3d0'], 18, 240);
      }
    }
  }
  game.projectiles = game.projectiles.filter(p => p.life > 0);
  for (const slick of game.slicks) {
    slick.life -= dt;
    for (const kart of game.karts) {
      if (kart === slick.owner || slick.life <= 0 || kart.spinTime > 0) continue;
      if (Math.abs(kart.progress - slick.progress) < SEG_LEN * 0.7 && Math.abs(kart.x - slick.x) < 0.4) {
        const result = applyHit(kart);
        slick.life = 0;
        if (kart.isPlayer) { audio.hit(); showBanner(result === 'blocked' ? 'SHIELD POP!' : 'TAR SLICK!'); }
      }
    }
  }
  game.slicks = game.slicks.filter(s => s.life > 0);
}

function updateKartCollisions() {
  for (let i = 0; i < game.karts.length; i++) {
    for (let j = i + 1; j < game.karts.length; j++) {
      const a = game.karts[i], b = game.karts[j];
      if (Math.abs(a.progress - b.progress) < SEG_LEN * 0.72 && Math.abs(a.x - b.x) < 0.4) {
        const push = a.x < b.x ? -1 : 1;
        a.x += push * 0.012; b.x -= push * 0.012;
        const behind = a.progress < b.progress ? a : b;
        const ahead = behind === a ? b : a;
        if (behind.starTime > 0 && ahead.spinTime <= 0) applyHit(ahead);
        else if (behind.speed > ahead.speed) behind.speed = ahead.speed * 0.985;
      }
    }
  }
}

function updateRace(dt) {
  game.raceTime += dt;
  game.shortcutCooldown = Math.max(0, game.shortcutCooldown - dt);
  const order = ranked();
  for (const kart of game.karts) {
    const seg = findSegment(game.track, kart.z);
    const aheadSeg = findSegment(game.track, kart.z + SEG_LEN * 14);
    let input;
    if (kart.isPlayer) input = playerInput();
    else {
      input = aiInput(kart, {
        curveAhead: aheadSeg.curve, playerProgress: game.player.progress,
        position: order.indexOf(kart) + 1, time: game.raceTime, world,
      }, dt);
    }
    if (kart.finished) input = { left: false, right: false, up: true, down: false, drift: false };
    const wasDrifting = kart.driftDir !== 0;
    const prevTier = driftTier(kart.driftTime);
    stepKart(kart, input, { curve: seg.curve, offroad: Math.abs(kart.x) > 1 }, dt);
    if (!kart.isPlayer && kart.paceCap && kart.boostTime <= 0 && kart.starTime <= 0) {
      kart.speed = Math.min(kart.speed, kart.paceCap);
    }
    if (kart.isPlayer && wasDrifting && kart.driftDir === 0 && prevTier >= 0) {
      audio.boost();
      burst(640, 640, [DRIFT_TIERS[prevTier].color, '#fff3d0'], 26, 300);
    }
    if (kart.itemRoulette > 0) {
      kart.itemRoulette -= dt;
      if (kart.itemRoulette <= 0 && kart.pendingItem) {
        kart.item = kart.pendingItem; kart.pendingItem = null;
        if (kart.isPlayer) audio.rouletteDone();
      }
    }
    const event = advanceKart(kart, dt, game.track.trackLength, game.track.def.laps, game.raceTime);
    if (kart.isPlayer && event === 'lap') {
      const lapNow = Math.min(kart.lap, game.track.def.laps);
      showBanner(lapNow >= game.track.def.laps ? 'FINAL LAP!' : `LAP ${lapNow}!`);
      audio.lap();
    }
    if (kart.isPlayer && event === 'finish') {
      showBanner(playerPosition() === 1 ? '🏆 1st — FINISH!' : 'FINISH!');
      audio.fanfare(); confetti(150);
      game.finishTimer = 3.2;
    }
    checkPickups(kart, order.indexOf(kart) + 1);
  }
  updateKartCollisions();
  updateProjectiles(dt);
  for (const [segIdx, timer] of [...game.takenTimers]) {
    if (timer - dt <= 0) game.takenTimers.delete(segIdx);
    else game.takenTimers.set(segIdx, timer - dt);
  }
  game.takenRows = new Set(game.takenTimers.keys());
  // Ghost recording for time trial.
  if (game.mode === 'trial') {
    game.ghostTimer -= dt;
    if (game.ghostTimer <= 0) {
      game.ghostTimer = 0.1;
      game.ghostRec.push({ t: game.raceTime, progress: game.player.progress, x: game.player.x });
    }
  }
  syncCamera();
  game.skyOffset += findSegment(game.track, game.player.z).curve * (game.player.speed / MAX_SPEED) * dt * 0.55;
  audio.engine(game.player.speed / MAX_SPEED, game.player.boostTime > 0);
  audio.music(dt, true);
  // Player drift sparks + boost trail, screen-space.
  const p = game.player;
  if (p.driftDir !== 0 && p.speed > MAX_SPEED * 0.3) {
    const tier = driftTier(p.driftTime);
    const color = tier >= 0 ? DRIFT_TIERS[tier].color : '#cfe8ff';
    for (const s of [-1, 1]) {
      game.particles.push({
        x: 640 + s * 92 + p.steer * 26, y: 668, vx: -s * (60 + Math.random() * 130) - p.steer * 90,
        vy: -30 - Math.random() * 90, life: 0.45, maxLife: 0.45, color, size: 3.5 + Math.random() * 3.5,
        gravity: 300, shape: 'spark',
      });
    }
  }
  if (game.finishTimer > 0) {
    game.finishTimer -= dt;
    if (game.finishTimer <= 0) finishRace();
  }
}

function finishRace() {
  const order = ranked();
  if (game.mode === 'cup') {
    order.forEach((kart, i) => { game.cupTable[kart.name] = (game.cupTable[kart.name] || 0) + CUP_POINTS[i]; });
    game.cupPoints = game.cupTable.YOU || 0;
  }
  if (game.mode === 'trial') game.ghost = game.ghostRec;
  game.state = 'podium';
  audio.engineOff(); audio.fanfare(); confetti(90);
}

function nextAfterPodium() {
  if (game.mode === 'cup') {
    if (game.cupRace >= 4) { game.state = 'menu'; game.cupRace = 1; game.cupPoints = 0; game.cupTable = {}; return; }
    game.cupRace++;
    game.trackIdx = (game.trackIdx + 1) % TRACKS.length;
  }
  startRace();
}

function updateParticles(dt) {
  for (const p of game.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.gravity || 0) * dt;
    if (p.spin) p.spin += dt * 7;
  }
  game.particles = game.particles.filter(p => p.life > 0 && p.y < 780);
}

function drawParticles() {
  for (const p of game.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / (p.maxLife * 0.55)));
    ctx.fillStyle = p.color;
    ctx.translate(p.x, p.y);
    if (p.spin) ctx.rotate(p.spin);
    if (p.shape === 'spark') { ctx.beginPath(); ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2); ctx.fill(); }
    else ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    ctx.restore();
  }
}

function assignKartsToSegments() {
  for (const seg of game.track.segments) seg.karts.length = 0;
  for (const kart of game.karts) {
    findSegment(game.track, kart.z).karts.push(kart);
  }
  if (game.mode === 'trial' && game.ghost && game.state === 'race') {
    const sample = game.ghost.reduce((best, s) => (Math.abs(s.t - game.raceTime) < Math.abs(best.t - game.raceTime) ? s : best), game.ghost[0]);
    if (sample) {
      const ghostKart = { ...game.player, name: 'GHOST', color: '#cdb8ff', accent: '#7b2d6e', isPlayer: false, x: sample.x, z: wrapZ(sample.progress), steer: 0, number: 0, spinTime: 0, boostTime: 0, starTime: 0, shieldTime: 0, airTime: 0, speed: MAX_SPEED * 0.8, wobble: 3 };
      findSegment(game.track, ghostKart.z).karts.push(ghostKart);
    }
  }
}

function drawPlayerKart() {
  const p = game.player;
  const speedPct = p.speed / MAX_SPEED;
  const bounce = Math.sin(game.t * 26) * 2.2 * speedPct + (Math.abs(p.x) > 1 ? Math.sin(game.t * 47) * 3.4 * speedPct : 0);
  const air = p.airTime > 0 ? Math.sin(Math.min(1, p.airTime) * Math.PI) * 0.85 : 0;
  drawKart(ctx, 640 + p.steer * 30, 708, 224, p, {
    steer: p.steer, number: 1, bounce, air,
    flame: p.boostTime > 0 || p.starTime > 0 ? 1 : speedPct > 0.92 ? 0.35 : 0,
    flameColor: p.starTime > 0 ? '#c77dff' : p.driftDir !== 0 ? '#57c8ff' : '#ff9a3d',
    shield: p.shieldTime > 0, star: p.starTime > 0,
    spin: p.spinTime > 0 ? p.spinTime : 0,
  });
}

function render() {
  assignKartsToSegments();
  renderScene(ctx, game.track, game.player, {
    position: game.position, skyOffset: game.skyOffset,
    takenRows: game.takenRows, projectiles: game.projectiles, slicks: game.slicks,
  }, game.t);
  if (game.state !== 'menu') drawPlayerKart();
  drawParticles();
  if (game.state === 'menu') {
    drawMenu(ctx, { tracks: TRACKS, selected: game.trackIdx, mode: game.mode }, game.t);
  } else if (game.state === 'podium') {
    drawHud(ctx, hudView());
    drawPodium(ctx, {
      ranked: ranked(), player: game.player, cupPoints: game.cupPoints,
      isCupFinal: game.mode === 'cup' && game.cupRace >= 4,
    }, drawKart, game.t);
  } else {
    drawHud(ctx, hudView());
    if (game.state === 'countdown') {
      const count = Math.max(0, Math.ceil(game.countdown - 0.6));
      drawCountdown(ctx, game.countdown <= 0.6 ? 0 : count, game.t);
    }
    if (game.paused) {
      ctx.fillStyle = 'rgba(16,8,38,0.55)'; ctx.fillRect(0, 0, 1280, 720);
      ctx.font = `900 64px "Trebuchet MS", sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#ffcf3f';
      ctx.fillText('PAUSED', 640, 350);
      ctx.font = `800 24px "Trebuchet MS", sans-serif`; ctx.fillStyle = '#fff3d0';
      ctx.fillText('P resume · R restart race · ESC menu', 640, 398);
    }
  }
}

function hudView() {
  return {
    player: game.player, position: playerPosition(), fieldSize: game.karts.length,
    lap: game.player.lap, totalLaps: game.track.def.laps, raceTime: game.raceTime,
    track: game.track, karts: game.karts, ranked: ranked(), mode: game.mode,
    cupRace: game.cupRace, cupPoints: game.cupPoints, t: game.t,
    banner: game.bannerT < 2.2 ? game.banner : '', bannerT: game.bannerT,
    wrongWay: false,
  };
}

let lastTs = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  if (SHOT) { render(); return; }       // staged screenshot scenes stay frozen
  game.t += dt;
  game.bannerT += dt;
  updateParticles(dt);
  if (game.state === 'menu') {
    // Attract mode: camera glides around the selected circuit behind the menu.
    if (!game.track || game.track.def !== TRACKS[game.trackIdx]) buildRace(game.trackIdx, 'gp');
    game.demoZ = (game.demoZ + MAX_SPEED * 0.55 * dt) % game.track.trackLength;
    game.player.z = game.demoZ; game.player.x = Math.sin(game.t * 0.4) * 0.4;
    game.player.speed = MAX_SPEED * 0.55;
    for (const kart of game.karts) {
      if (kart.isPlayer) continue;
      kart.z = wrapZ(game.demoZ + kart.number * SEG_LEN * 6 + Math.sin(game.t + kart.wobble) * 300);
      kart.progress = kart.z; kart.speed = MAX_SPEED * 0.6;
    }
    syncCamera();
    game.skyOffset += findSegment(game.track, game.player.z).curve * dt * 0.3;
    audio.music(dt, false);
  } else if (game.state === 'countdown') {
    game.countdown -= dt;
    const shown = game.countdown <= 0.6 ? 0 : Math.ceil(game.countdown - 0.6);
    if (shown !== game.countShown && shown <= 3) { game.countShown = shown; audio.countBeep(shown === 0); }
    if (game.countdown <= 0) { game.state = 'race'; showBanner('GO!'); }
    syncCamera();
  } else if (game.state === 'race' && !game.paused) {
    updateRace(dt);
  } else if (game.state === 'podium') {
    if (Math.random() < dt * 2.2) confetti(26);
    audio.music(dt, false);
  }
  render();
}

// ---- input ---------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  game.keys[e.code] = true;
  audio.ensure();
  if (e.code === 'Space') firePlayerItem();
  if (e.code === 'KeyM') audio.toggleMute();
  if (e.code === 'KeyP' && game.state === 'race') game.paused = !game.paused;
  if (e.code === 'KeyR' && (game.state === 'race' || game.state === 'countdown')) startRace();
  if (e.code === 'Escape') { game.state = 'menu'; game.paused = false; audio.engineOff(); }
  if (e.code === 'Enter') {
    if (game.state === 'menu') { if (game.mode === 'cup') { game.cupRace = 1; game.cupPoints = 0; game.cupTable = {}; } startRace(); }
    else if (game.state === 'podium') nextAfterPodium();
  }
  if (game.state === 'menu' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
    game.trackIdx = (game.trackIdx + (e.code === 'ArrowRight' ? 1 : TRACKS.length - 1)) % TRACKS.length;
  }
});
window.addEventListener('keyup', (e) => { game.keys[e.code] = false; });

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: (e.clientX - rect.left) / rect.width * 1280, y: (e.clientY - rect.top) / rect.height * 720 };
}
canvas.addEventListener('mousemove', (e) => { game.mouseX = canvasPos(e).x; });
canvas.addEventListener('mouseleave', () => { game.mouseX = null; game.mouseDown = false; });
canvas.addEventListener('mousedown', (e) => {
  audio.ensure();
  const { x, y } = canvasPos(e);
  if (game.state === 'menu') {
    const modes = ['cup', 'gp', 'trial'];
    modes.forEach((id, i) => { if (x > 250 + i * 272 && x < 502 + i * 272 && y > 196 && y < 250) game.mode = id; });
    TRACKS.forEach((def, i) => {
      const cx = 92 + i * 282;
      if (x > cx && x < cx + 258 && y > 288 && y < 524) {
        if (game.trackIdx === i) { if (game.mode === 'cup') { game.cupRace = 1; game.cupPoints = 0; game.cupTable = {}; } startRace(); }
        else game.trackIdx = i;
      }
    });
    return;
  }
  if (game.state === 'podium') { nextAfterPodium(); return; }
  game.mouseDown = true;   // hold mouse to drift, click item slot to fire
  if (x > 30 && x < 170 && y > 545 && y < 690) firePlayerItem();
});
window.addEventListener('mouseup', () => { game.mouseDown = false; });
canvas.addEventListener('dblclick', () => firePlayerItem());

// ---- staged screenshot scenes ---------------------------------------------
function stageShot(name) {
  game.mode = 'cup'; game.cupRace = 2; game.cupPoints = 18;
  buildRace(0, 'gp');
  game.t = 12.4;
  const L = game.track.trackLength;
  const place = (kart, progress, x, speedPct = 0.9) => {
    kart.progress = progress; kart.z = wrapZ(progress); kart.x = x;
    kart.speed = MAX_SPEED * speedPct; kart.lap = 1 + Math.floor(Math.max(0, progress) / L);
  };
  const rivals = game.karts.slice(1);
  if (name === 'grid') {
    game.state = 'countdown'; game.countdown = 2.2;
    const grid = [...game.karts].reverse();
    grid.forEach((kart, i) => {
      const row = Math.floor(i / 2), col = i % 2;
      place(kart, -row * SEG_LEN * 2.6 - SEG_LEN * 1.2, col === 0 ? -0.38 : 0.38, 0);
    });
    game.player.x = 0; // camera centred behind the grid for the countdown shot
    game.player.item = 'comet';
    game.raceTime = 0;
  } else if (name === 'race') {
    game.state = 'race';
    const rowSeg = game.track.segments.find(s => s.itemRow && s.index > 40);
    const base = L + rowSeg.index * SEG_LEN - SEG_LEN * 16;   // lap 2, item row ahead
    place(game.player, base, -0.18, 0.96);
    game.player.item = 'lantern'; game.player.boostTime = 0.8; game.player.boostPower = 1.4;
    game.player.bestLap = 48.32;
    const spots = [[5.2, 0.40], [2.4, -0.58], [-2.2, 0.52], [-4.4, -0.38], [-7, 0.12], [-10, -0.2], [-13, 0.55]];
    rivals.forEach((kart, i) => place(kart, base + spots[i][0] * SEG_LEN, spots[i][1], 0.9));
    rivals[0].item = 'aegis'; rivals[0].shieldTime = 6;
    rivals[1].driftDir = -1; rivals[1].driftTime = 1.4; rivals[1].steer = -1;
    game.projectiles.push({ kind: 'lantern', owner: rivals[2], x: 0.05, progress: base + SEG_LEN * 9, z: wrapZ(base + SEG_LEN * 9), speed: MAX_SPEED * 1.6, life: 5, segIndex: Math.floor(wrapZ(base + SEG_LEN * 9) / SEG_LEN) });
    game.raceTime = 74.6;
    showBanner(''); game.bannerT = 9;
  } else if (name === 'drift') {
    game.state = 'race';
    const scSeg = game.track.segments.find(s => s.shortcut);
    const base = L + (scSeg.index - 19) * SEG_LEN;
    place(game.player, base, 0.34, 0.94);
    game.player.driftDir = 1; game.player.driftTime = 2.35; game.player.steer = 1;
    game.player.item = 'trispark'; game.player.bestLap = 47.85;
    const spots = [[6.0, -0.42], [3.0, 0.66], [-2.6, -0.52], [-5.4, 0.3], [-8.5, 0.05], [-11.5, -0.2], [-15, 0.5]];
    rivals.forEach((kart, i) => place(kart, base + spots[i][0] * SEG_LEN, spots[i][1], 0.9));
    game.raceTime = 96.2;
    for (let i = 0; i < 80; i++) {
      game.particles.push({
        x: 495 + Math.random() * 290, y: 596 + Math.random() * 46,
        vx: -140 + Math.random() * 90, vy: -60 - Math.random() * 110,
        life: 0.5, maxLife: 0.5, color: ['#c77dff', '#ff9a3d', '#fff3d0'][i % 3],
        size: 5.5 + Math.random() * 5, gravity: 300, shape: 'spark',
      });
    }
  } else if (name === 'finish') {
    game.state = 'race';
    const base = 3 * L - SEG_LEN * 2.2;                        // crossing the line, lap 3 done
    place(game.player, base, 0.05, 1.0);
    game.player.lap = 3; game.player.item = 'starfall'; game.player.starTime = 2;
    game.player.bestLap = 46.97;
    const spots = [[-4.2, -0.48], [-6.5, 0.44], [-9.5, -0.1], [-13, 0.55], [-17, -0.55], [-21, 0.2], [-26, -0.3]];
    rivals.forEach((kart, i) => { place(kart, base + spots[i][0] * SEG_LEN, spots[i][1], 0.92); kart.lap = 3; });
    game.raceTime = 148.35;
    showBanner('🏆 1st — FINISH!'); game.bannerT = 0.5;
    confetti(170);
    for (const p of game.particles) p.y = Math.random() * 560;
  } else if (name === 'menu') {
    game.state = 'menu';
    game.player.z = SEG_LEN * 30; game.player.x = 0.1; game.player.speed = MAX_SPEED * 0.6;
    rivals.forEach((kart, i) => { kart.z = wrapZ(SEG_LEN * (36 + i * 7)); kart.x = (i % 3 - 1) * 0.45; kart.progress = kart.z; });
  }
  syncCamera();
  game.skyOffset = 2.4;
  game.takenRows = new Set();
}

if (SHOT) stageShot(SHOT);
else buildRace(0, 'gp');
requestAnimationFrame(frame);
