// kart-physics.js — pure kart movement: acceleration, steering, drift tiers,
// boost, spin-out and lap/position maths. No DOM here, so the selftest imports
// this file in Node and drives the same code the browser game runs.

export const MAX_SPEED = 12000;        // world units per second at full chat
export const ACCEL = MAX_SPEED / 4.2;  // reach top speed in about four seconds
export const BRAKE = -MAX_SPEED / 1.1;
export const DECEL = -MAX_SPEED / 6;
export const OFFROAD_LIMIT = MAX_SPEED / 3.4;
export const CENTRIFUGAL = 0.31;       // how hard curves push a kart outward
export const DRIFT_TIERS = [
  { at: 0.55, name: 'SPARK', color: '#57c8ff', boost: 0.85, power: 1.28 },
  { at: 1.25, name: 'FLAME', color: '#ff9a3d', boost: 1.45, power: 1.42 },
  { at: 2.10, name: 'COMET', color: '#c77dff', boost: 2.20, power: 1.58 },
];

export function makeKart(name, color, accent, isPlayer = false) {
  return {
    name, color, accent, isPlayer,
    z: 0, x: 0, speed: 0, steer: 0, lap: 1, progress: 0,
    finished: false, finishTime: 0, bestLap: 0, lapStart: 0,
    driftTime: 0, driftDir: 0, boostTime: 0, boostPower: 1,
    spinTime: 0, shieldTime: 0, starTime: 0, item: null, itemRoulette: 0,
    airTime: 0, squash: 0, skill: 1, wobble: Math.random() * 10,
  };
}

export function driftTier(driftTime) {
  let tier = -1;
  for (let i = 0; i < DRIFT_TIERS.length; i++) if (driftTime >= DRIFT_TIERS[i].at) tier = i;
  return tier;
}

// One physics step for a kart. input: {left,right,up,down,drift}; road: {curve, offroad}
export function stepKart(kart, input, road, dt) {
  const speedPct = kart.speed / MAX_SPEED;
  const dx = dt * 2.1 * speedPct;                       // lateral travel scales with speed
  const startX = kart.x;

  if (kart.spinTime > 0) {
    kart.spinTime -= dt;
    kart.speed = Math.max(0, kart.speed - MAX_SPEED * 1.4 * dt);
    kart.steer = Math.sin(kart.spinTime * 22) * 0.9;
  } else {
    const wantDrift = input.drift && kart.speed > MAX_SPEED * 0.42 && (input.left || input.right);
    if (wantDrift) {
      if (kart.driftDir === 0) kart.driftDir = input.left ? -1 : 1;
      kart.driftTime += dt;
      kart.x += kart.driftDir * dx * 1.55;
      kart.steer = kart.driftDir * 1.0;
    } else {
      if (kart.driftDir !== 0) {                          // releasing a drift fires the boost
        const tier = driftTier(kart.driftTime);
        if (tier >= 0) {
          kart.boostTime = Math.max(kart.boostTime, DRIFT_TIERS[tier].boost);
          kart.boostPower = DRIFT_TIERS[tier].power;
        }
        kart.driftDir = 0; kart.driftTime = 0;
      }
      if (input.left) { kart.x -= dx; kart.steer = -1; }
      else if (input.right) { kart.x += dx; kart.steer = 1; }
      else kart.steer *= Math.max(0, 1 - dt * 9);
    }
    kart.x -= dx * speedPct * road.curve * CENTRIFUGAL;   // centrifugal push on bends
  }

  const boosting = kart.boostTime > 0 || kart.starTime > 0;
  const topSpeed = MAX_SPEED * (kart.starTime > 0 ? 1.5 : kart.boostTime > 0 ? kart.boostPower : 1);
  if (kart.boostTime > 0) kart.boostTime -= dt;
  if (kart.starTime > 0) kart.starTime -= dt;
  if (kart.shieldTime > 0) kart.shieldTime -= dt;
  if (kart.airTime > 0) kart.airTime -= dt;

  if (input.up || boosting) kart.speed += ACCEL * (boosting ? 2.1 : 1) * dt;
  else if (input.down) kart.speed += BRAKE * dt;
  else kart.speed += DECEL * dt;
  if (road.offroad && kart.speed > OFFROAD_LIMIT && kart.airTime <= 0) {
    kart.speed += (OFFROAD_LIMIT - kart.speed) * Math.min(1, dt * 2.4);
  }
  kart.speed = Math.max(0, Math.min(topSpeed, kart.speed));
  kart.x = Math.max(-2.6, Math.min(2.6, kart.x));
  kart.squash = Math.max(0, kart.squash - dt * 5);
  return { movedX: kart.x - startX, speedPct: kart.speed / MAX_SPEED, boosting };
}

// Advance a kart along the loop; returns 'lap' / 'finish' when a line is crossed.
export function advanceKart(kart, dt, trackLength, totalLaps, raceTime) {
  const before = kart.progress;
  kart.z += kart.speed * dt;
  if (kart.z >= trackLength) kart.z -= trackLength;
  if (kart.z < 0) kart.z += trackLength;
  kart.progress += kart.speed * dt;
  const lapBefore = Math.floor(before / trackLength);
  const lapAfter = Math.floor(kart.progress / trackLength);
  if (lapAfter > lapBefore && !kart.finished) {
    const lapTime = raceTime - kart.lapStart;
    if (lapBefore >= 0 && lapTime > 3 && (kart.bestLap === 0 || lapTime < kart.bestLap)) kart.bestLap = lapTime;
    kart.lapStart = raceTime;
    kart.lap = lapAfter + 1;
    if (lapAfter >= totalLaps) {
      kart.finished = true; kart.finishTime = raceTime;
      return 'finish';
    }
    return 'lap';
  }
  return null;
}

// Rank karts by total progress; finished karts keep their finish order at the top.
export function rankKarts(karts) {
  return [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

export function formatTime(seconds) {
  if (!isFinite(seconds) || seconds <= 0) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

export function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`;
}
