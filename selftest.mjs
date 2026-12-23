// selftest.mjs — drives the pure game modules in Node: physics, drift tiers,
// items, laps, ranking and track building. Run: node selftest.mjs
import { TRACKS, buildTrack, findSegment } from './game/src/tracks.js';
import { makeKart, stepKart, advanceKart, rankKarts, driftTier, MAX_SPEED } from './game/src/kart-physics.js';
import { drawItem, useItem, applyHit, ITEMS } from './game/src/items.js';

let pass = 0, fail = 0;
const check = (name, cond) => { if (cond) { pass++; console.log(`ok   ${name}`); } else { fail++; console.log(`FAIL ${name}`); } };
const DT = 1 / 60;
const road = { curve: 0, offroad: false };

// Acceleration reaches near top speed; braking stops the kart.
{
  const k = makeKart('T', '#fff', '#000', true);
  for (let i = 0; i < 60 * 6; i++) stepKart(k, { up: true }, road, DT);
  check('accelerates to top speed', k.speed > MAX_SPEED * 0.97);
  for (let i = 0; i < 60 * 3; i++) stepKart(k, { down: true }, road, DT);
  check('brakes to a stop', k.speed === 0);
}
// Steering moves laterally; offroad caps speed.
{
  const k = makeKart('T', '#fff', '#000', true);
  k.speed = MAX_SPEED;
  for (let i = 0; i < 30; i++) stepKart(k, { up: true, left: true }, road, DT);
  check('steers left', k.x < -0.5);
  const off = makeKart('T', '#fff', '#000', true);
  off.speed = MAX_SPEED;
  for (let i = 0; i < 60 * 2; i++) stepKart(off, { up: true }, { curve: 0, offroad: true }, DT);
  check('offroad slows kart', off.speed < MAX_SPEED * 0.45);
}
// Drift builds tiers and releasing fires a boost.
{
  check('drift tiers ordered', driftTier(0.2) === -1 && driftTier(0.6) === 0 && driftTier(1.4) === 1 && driftTier(2.4) === 2);
  const k = makeKart('T', '#fff', '#000', true);
  k.speed = MAX_SPEED * 0.9;
  for (let i = 0; i < 60 * 2.3; i++) stepKart(k, { up: true, right: true, drift: true }, road, DT);
  check('drift charges to COMET tier', driftTier(k.driftTime) === 2);
  stepKart(k, { up: true }, road, DT);
  check('releasing drift boosts', k.boostTime > 1.5 && k.boostPower > 1.4);
}
// Items: six defined, comeback weighting, effects, shield eats one hit.
{
  check('six items defined', ITEMS.length === 6);
  let starLeader = 0, starLast = 0;
  let seed = 42; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 4000; i++) { if (drawItem(1, 8, rnd) === 'starfall') starLeader++; if (drawItem(8, 8, rnd) === 'starfall') starLast++; }
  check('starfall only for the back of the pack', starLeader === 0 && starLast > 100);
  const k = makeKart('T', '#fff', '#000', true);
  const spawned = [];
  const world = { spawnProjectile: (kind) => spawned.push(kind), dropSlick: () => spawned.push('slick') };
  k.item = 'comet'; useItem(k, world);
  check('comet canister boosts', k.boostTime > 0 && k.item === null);
  k.item = 'lantern'; useItem(k, world);
  k.item = 'tar'; useItem(k, world);
  check('lantern + tar spawn into world', spawned.join(',') === 'lantern,slick');
  k.item = 'aegis'; useItem(k, world);
  check('shield blocks one hit', applyHit(k) === 'blocked' && k.spinTime === 0);
  check('second hit spins', applyHit(k) === 'spin' && k.spinTime > 0);
  k.starTime = 3; k.spinTime = 0;
  check('starfall is immune', applyHit(k) === 'immune');
}
// Laps, finish and ranking over a full simulated race.
{
  const track = buildTrack(TRACKS[0], 11);
  check('track builds with item rows + shortcut', track.segments.some(s => s.itemRow) && track.segments.some(s => s.shortcut));
  check('all four cup tracks build', TRACKS.every(def => buildTrack(def, 3).segments.length > 200));
  check('findSegment wraps', findSegment(track, -50).index === track.segments.length - 1);
  const karts = Array.from({ length: 8 }, (_, i) => {
    const k = makeKart(`K${i}`, '#fff', '#000', i === 0);
    k.speed = MAX_SPEED * (0.8 + i * 0.02);
    return k;
  });
  let t = 0, events = [];
  while (t < 400 && !karts.every(k => k.finished)) {
    t += DT;
    for (const k of karts) {
      const ev = advanceKart(k, DT, track.trackLength, 3, t);
      if (k.isPlayer && ev) events.push(ev);
    }
  }
  check('player laps then finishes', events.join(',') === 'lap,lap,finish');
  const order = rankKarts(karts);
  check('fastest kart ranks first', order[0].name === 'K7' && order[7].name === 'K0');
  check('best lap recorded', karts[0].bestLap > 20);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
