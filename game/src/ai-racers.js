// ai-racers.js — the seven rival drivers: names, colours, racing-line AI with
// rubber-banding, item use and drift habits, so the pack stays a fight to the line.

import { MAX_SPEED } from './kart-physics.js';
import { drawItem, useItem } from './items.js';

export const RIVALS = [
  { name: 'YOU',    color: '#ffcf3f', accent: '#e33f4e', skill: 1.0 },
  { name: 'MIRA',   color: '#ff6b81', accent: '#7b2d6e', skill: 0.985 },
  { name: 'JUNO',   color: '#57c8ff', accent: '#1d4e89', skill: 0.975 },
  { name: 'PIP',    color: '#7ae88a', accent: '#1e6e3e', skill: 0.96 },
  { name: 'ORLA',   color: '#c77dff', accent: '#4a2a7a', skill: 0.95 },
  { name: 'BRAM',   color: '#ff9a3d', accent: '#8a4a12', skill: 0.94 },
  { name: 'SABLE',  color: '#f6f0e6', accent: '#33333f', skill: 0.93 },
  { name: 'TIKO',   color: '#2ad4c4', accent: '#0e5e56', skill: 0.92 },
];

// Decide one AI kart's input for this frame. ctx: {curveAhead, playerProgress,
// position, time, world} — world is only touched when an item is fired.
export function aiInput(kart, ctx, dt) {
  const input = { left: false, right: false, up: true, down: false, drift: false };
  if (kart.spinTime > 0 || kart.finished) { input.up = !kart.finished; return input; }

  // Racing line: aim inside the coming bend, wander a little so lines differ.
  const wander = Math.sin(ctx.time * 0.35 + kart.wobble) * 0.35;
  const targetX = Math.max(-0.78, Math.min(0.78, -ctx.curveAhead * 0.16 + wander));
  if (kart.x < targetX - 0.06) input.right = true;
  else if (kart.x > targetX + 0.06) input.left = true;

  // Drift the hard bends, release on the straight for the boost.
  if (Math.abs(ctx.curveAhead) > 2.6 && kart.speed > MAX_SPEED * 0.55) {
    input.drift = true;
    if (ctx.curveAhead > 0) { input.right = true; input.left = false; }
    else { input.left = true; input.right = false; }
  }

  // Rubber-band: rivals far behind get brave, runaway leaders ease off a touch.
  const gap = ctx.playerProgress - kart.progress;
  let pace = kart.skill;
  if (gap > 9000) pace += 0.035;
  else if (gap < -9000) pace -= 0.03;
  kart.paceCap = MAX_SPEED * pace;

  // Item brain: fire after a short think, sooner when someone is in range.
  if (kart.item && kart.itemRoulette <= 0) {
    kart.itemThink = (kart.itemThink ?? (1.5 + Math.random() * 3)) - dt;
    if (kart.itemThink <= 0) {
      useItem(kart, ctx.world);
      kart.itemThink = undefined;
      kart.justUsedItem = true;
    }
  }
  return input;
}

// AI karts grab item boxes too, with the same comeback weighting as the player.
export function aiPickup(kart, position, fieldSize) {
  if (kart.item || kart.itemRoulette > 0) return false;
  kart.itemRoulette = 0.9;
  kart.pendingItem = drawItem(position, fieldSize);
  return true;
}
