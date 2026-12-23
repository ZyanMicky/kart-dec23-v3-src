// items.js — the six Velvet Comet pickup items and what each one does when fired.
// Comeback weighting: karts further back draw stronger items, leaders draw defence.

export const ITEMS = [
  { id: 'comet',   name: 'Comet Canister', icon: '☄', color: '#ffb347', blurb: 'Instant comet boost' },
  { id: 'lantern', name: 'Homing Lantern', icon: '🏮', color: '#ff6b81', blurb: 'Chases the kart ahead' },
  { id: 'tar',     name: 'Tar Slick',      icon: '●',  color: '#8a7dff', blurb: 'Drops a spin slick behind' },
  { id: 'aegis',   name: 'Aegis Bubble',   icon: '◯',  color: '#57c8ff', blurb: 'Shield that eats one hit' },
  { id: 'trispark',name: 'Tri-Spark',      icon: '✦',  color: '#ffe066', blurb: 'Three sparks orbit you' },
  { id: 'starfall',name: 'Starfall',       icon: '★',  color: '#c77dff', blurb: 'Invincible comet speed' },
];

export function itemById(id) { return ITEMS.find(i => i.id === id) || ITEMS[0]; }

// position 1..8, fieldSize 8. Returns an item id.
export function drawItem(position, fieldSize, rnd = Math.random) {
  const backness = fieldSize > 1 ? (position - 1) / (fieldSize - 1) : 0; // 0 leader, 1 last
  const weights = [
    3 + backness * 2,        // comet: useful everywhere
    1 + backness * 5,        // lantern: comeback weapon
    4 - backness * 2.5,      // tar: leader defence
    3.5 - backness * 1.5,    // aegis: leader defence
    2 + backness * 2,        // tri-spark: midfield brawl
    backness * backness * 4, // starfall: only the back of the pack
  ];
  let total = 0;
  for (const w of weights) total += Math.max(0, w);
  let roll = rnd() * total;
  for (let i = 0; i < ITEMS.length; i++) {
    roll -= Math.max(0, weights[i]);
    if (roll <= 0) return ITEMS[i].id;
  }
  return 'comet';
}

// Apply a fired item. world supplies spawn helpers so this stays testable:
// world = { spawnProjectile(kind, from), dropSlick(from), karts }
export function useItem(kart, world) {
  if (!kart.item) return null;
  const id = kart.item;
  kart.item = null;
  if (id === 'comet') { kart.boostTime = Math.max(kart.boostTime, 1.6); kart.boostPower = 1.45; }
  else if (id === 'starfall') { kart.starTime = Math.max(kart.starTime, 6); }
  else if (id === 'aegis') { kart.shieldTime = Math.max(kart.shieldTime, 12); }
  else if (id === 'lantern') world.spawnProjectile('lantern', kart);
  else if (id === 'trispark') { for (let i = 0; i < 3; i++) world.spawnProjectile('spark', kart, i); }
  else if (id === 'tar') world.dropSlick(kart);
  return id;
}

// A hit lands unless shielded or star-powered. Returns 'spin' | 'blocked' | 'immune'.
export function applyHit(kart) {
  if (kart.starTime > 0) return 'immune';
  if (kart.shieldTime > 0) { kart.shieldTime = 0; return 'blocked'; }
  kart.spinTime = 1.15;
  kart.driftDir = 0; kart.driftTime = 0; kart.boostTime = 0;
  kart.squash = 1;
  return 'spin';
}
