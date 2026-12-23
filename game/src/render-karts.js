// render-karts.js — every sprite is drawn with canvas paths at render time:
// eight distinct karts (body, spoiler, helmet, exhaust), item boxes, and the
// roadside dressing for all four circuits. No image files, no network.

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

// Rear three-quarter kart, w = on-screen width in px, anchored bottom-centre.
export function drawKart(ctx, x, y, w, kart, opts = {}) {
  const h = w * 0.78;
  const lean = (opts.steer || 0) * w * 0.05;
  const bounce = opts.bounce || 0;
  ctx.save();
  ctx.translate(x, y + bounce);
  // ground shadow
  ctx.fillStyle = 'rgba(10,6,24,0.38)';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.52, w * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(lean, -h * (opts.air || 0));
  if (opts.spin) ctx.rotate(Math.sin(opts.spin * 20) * 0.35);
  ctx.rotate((opts.steer || 0) * 0.045);

  const dark = shade(kart.color, 0.55), mid = kart.color, light = shade(kart.color, 1.25);
  // rear wheels (big, chunky) + front wheels peeking out
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#17171f';
    rr(ctx, s * w * 0.34 - w * 0.11, -h * 0.34, w * 0.22, h * 0.34, w * 0.07); ctx.fill();
    ctx.fillStyle = '#2c2c38';
    rr(ctx, s * w * 0.34 - w * 0.075, -h * 0.30, w * 0.15, h * 0.26, w * 0.05); ctx.fill();
    ctx.fillStyle = kart.accent;
    ctx.beginPath(); ctx.arc(s * w * 0.34, -h * 0.17, w * 0.045, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#17171f';
    rr(ctx, s * w * 0.40 - w * 0.07, -h * 0.52, w * 0.14, h * 0.24, w * 0.05); ctx.fill();
  }
  // chassis + body shell with a glossy top highlight
  ctx.fillStyle = dark;
  rr(ctx, -w * 0.40, -h * 0.46, w * 0.80, h * 0.30, w * 0.10); ctx.fill();
  const bodyGrad = ctx.createLinearGradient(0, -h * 0.78, 0, -h * 0.16);
  bodyGrad.addColorStop(0, light); bodyGrad.addColorStop(0.55, mid); bodyGrad.addColorStop(1, dark);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, -h * 0.20);
  ctx.quadraticCurveTo(-w * 0.44, -h * 0.62, -w * 0.24, -h * 0.70);
  ctx.lineTo(w * 0.24, -h * 0.70);
  ctx.quadraticCurveTo(w * 0.44, -h * 0.62, w * 0.42, -h * 0.20);
  ctx.quadraticCurveTo(0, -h * 0.10, -w * 0.42, -h * 0.20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(-w * 0.16, -h * 0.60, w * 0.20, h * 0.055, -0.25, 0, Math.PI * 2); ctx.fill();
  // racing stripe + number roundel
  ctx.fillStyle = kart.accent;
  ctx.fillRect(-w * 0.055, -h * 0.70, w * 0.11, h * 0.52);
  ctx.fillStyle = '#fff8ec';
  ctx.beginPath(); ctx.arc(0, -h * 0.40, w * 0.105, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#241243';
  ctx.font = `900 ${Math.max(9, w * 0.13)}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(opts.number || 1), 0, -h * 0.395);
  // spoiler on two struts
  ctx.fillStyle = dark;
  ctx.fillRect(-w * 0.30, -h * 0.86, w * 0.05, h * 0.20);
  ctx.fillRect(w * 0.25, -h * 0.86, w * 0.05, h * 0.20);
  ctx.fillStyle = kart.accent;
  rr(ctx, -w * 0.46, -h * 0.96, w * 0.92, h * 0.11, w * 0.04); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(-w * 0.46, -h * 0.96, w * 0.92, h * 0.035);
  // driver: suit shoulders, arms to the wheel, glossy helmet with visor stripe
  ctx.fillStyle = shade(kart.accent, 0.8);
  ctx.beginPath(); ctx.ellipse(0, -h * 0.66, w * 0.21, h * 0.16, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = shade(kart.accent, 0.8); ctx.lineWidth = w * 0.075; ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * w * 0.17, -h * 0.70);
    ctx.quadraticCurveTo(s * w * 0.26, -h * 0.60, s * w * 0.13, -h * 0.56); ctx.stroke();
  }
  const helmGrad = ctx.createRadialGradient(-w * 0.05, -h * 1.02, w * 0.02, 0, -h * 0.92, w * 0.20);
  helmGrad.addColorStop(0, '#ffffff'); helmGrad.addColorStop(0.35, light); helmGrad.addColorStop(1, dark);
  ctx.fillStyle = helmGrad;
  ctx.beginPath(); ctx.arc(0, -h * 0.92, w * 0.165, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.accent;
  ctx.beginPath(); ctx.arc(0, -h * 0.92, w * 0.165, Math.PI * 1.12, Math.PI * 1.88); ctx.fill();
  ctx.fillStyle = 'rgba(20,16,40,0.85)';
  rr(ctx, -w * 0.13, -h * 0.955, w * 0.26, h * 0.07, w * 0.03); ctx.fill();
  // twin exhausts + boost flames
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#3a3a46';
    rr(ctx, s * w * 0.20 - w * 0.045, -h * 0.24, w * 0.09, h * 0.10, w * 0.02); ctx.fill();
    if (opts.flame) {
      const fl = w * (0.16 + opts.flame * 0.22) * (0.85 + Math.random() * 0.3);
      const fg = ctx.createLinearGradient(0, -h * 0.18, 0, -h * 0.18 + fl);
      fg.addColorStop(0, '#fff3c4'); fg.addColorStop(0.4, opts.flameColor || '#ff9a3d'); fg.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(s * w * 0.20 - w * 0.055, -h * 0.17);
      ctx.quadraticCurveTo(s * w * 0.20, -h * 0.17 + fl, s * w * 0.20 + w * 0.055, -h * 0.17);
      ctx.closePath(); ctx.fill();
    }
  }
  // aegis bubble / starfall aura
  if (opts.shield || opts.star) {
    ctx.strokeStyle = opts.star ? 'rgba(255,224,102,0.9)' : 'rgba(87,200,255,0.85)';
    ctx.lineWidth = Math.max(2, w * 0.016);
    ctx.fillStyle = opts.star ? 'rgba(255,224,102,0.13)' : 'rgba(87,200,255,0.12)';
    ctx.beginPath(); ctx.arc(0, -h * 0.52, w * 0.58, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  if (opts.nameTag && w > 46) {
    ctx.save();
    ctx.font = `800 ${Math.min(17, Math.max(10, w * 0.11))}px "Trebuchet MS", sans-serif`;
    const tw = ctx.measureText(opts.nameTag).width + 16;
    const ty = y - h * 1.18 - (opts.air || 0) * h;
    ctx.fillStyle = 'rgba(18,10,38,0.72)';
    rr(ctx, x - tw / 2, ty - 11, tw, 22, 11); ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#ffcf3f' : '#fff3d0';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(opts.nameTag, x, ty + 1);
    ctx.restore();
  }
}

// Glowing rotating item box with a comet glyph — readable before you reach it.
export function drawItemBox(ctx, x, y, w, t, taken) {
  if (taken) return;
  const bob = Math.sin(t * 3 + x * 0.01) * w * 0.08;
  ctx.save();
  ctx.translate(x, y - w * 0.55 + bob);
  const glow = ctx.createRadialGradient(0, 0, w * 0.1, 0, 0, w * 0.95);
  glow.addColorStop(0, 'rgba(255,207,63,0.55)'); glow.addColorStop(1, 'rgba(255,207,63,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, w * 0.95, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(Math.sin(t * 2.2 + x * 0.01) * 0.14);
  const g = ctx.createLinearGradient(-w / 2, -w / 2, w / 2, w / 2);
  g.addColorStop(0, '#ffe066'); g.addColorStop(0.5, '#ff9a3d'); g.addColorStop(1, '#e2603f');
  ctx.fillStyle = g;
  rr(ctx, -w / 2, -w / 2, w, w, w * 0.18); ctx.fill();
  ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = Math.max(1.5, w * 0.045); ctx.stroke();
  ctx.fillStyle = '#7b2d6e';
  ctx.font = `900 ${w * 0.62}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, w * 0.03);
  ctx.restore();
}

export function drawBoostPad(ctx, cx, y, w, h, t) {
  ctx.save();
  ctx.fillStyle = `rgba(87,200,255,${0.55 + Math.sin(t * 8) * 0.2})`;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, y); ctx.lineTo(cx + w / 2, y);
  ctx.lineTo(cx + w * 0.32, y - h); ctx.lineTo(cx - w * 0.32, y - h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8fbff';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.22, y - h * 0.18); ctx.lineTo(cx, y - h * 0.82); ctx.lineTo(cx + w * 0.22, y - h * 0.18);
  ctx.lineTo(cx + w * 0.10, y - h * 0.18); ctx.lineTo(cx, y - h * 0.52); ctx.lineTo(cx - w * 0.10, y - h * 0.18);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// Roadside sprites. w is the sprite's on-screen width; anchored bottom-centre.
export function drawSprite(ctx, kind, x, y, w, t, theme) {
  ctx.save();
  ctx.translate(x, y);
  const u = w / 100;
  if (kind === 'palm') {
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 7 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(14 * u, -70 * u, 26 * u, -118 * u); ctx.stroke();
    ctx.strokeStyle = '#2e9e5b'; ctx.lineWidth = 6 * u;
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.08 + i * 0.14);
      ctx.beginPath(); ctx.moveTo(26 * u, -118 * u);
      ctx.quadraticCurveTo(26 * u + Math.cos(a) * 44 * u, -118 * u - Math.sin(a) * 34 * u - 8 * u,
        26 * u + Math.cos(a) * 68 * u, -118 * u - Math.sin(a) * 30 * u + 20 * u);
      ctx.stroke();
    }
    ctx.fillStyle = '#a86a34';
    ctx.beginPath(); ctx.arc(20 * u, -112 * u, 7 * u, 0, Math.PI * 2); ctx.arc(33 * u, -110 * u, 6 * u, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'pine') {
    ctx.fillStyle = '#5a3d22'; ctx.fillRect(-4 * u, -26 * u, 8 * u, 26 * u);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = ['#1e6e4e', '#25855e', '#2e9e6e'][i];
      ctx.beginPath();
      ctx.moveTo(-(46 - i * 11) * u, -(22 + i * 34) * u);
      ctx.lineTo(0, -(78 + i * 34) * u);
      ctx.lineTo((46 - i * 11) * u, -(22 + i * 34) * u);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.moveTo(-16 * u, -(58 + i * 34) * u); ctx.lineTo(0, -(78 + i * 34) * u); ctx.lineTo(16 * u, -(58 + i * 34) * u); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'cactus') {
    ctx.fillStyle = '#2e8e5b';
    rr(ctx, -10 * u, -104 * u, 20 * u, 104 * u, 10 * u); ctx.fill();
    rr(ctx, -34 * u, -78 * u, 14 * u, 44 * u, 7 * u); ctx.fill();
    rr(ctx, 20 * u, -92 * u, 14 * u, 52 * u, 7 * u); ctx.fill();
    ctx.fillStyle = '#ff6b81';
    ctx.beginPath(); ctx.arc(0, -108 * u, 7 * u, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'lamp' || kind === 'lantern') {
    ctx.fillStyle = '#2c2438'; ctx.fillRect(-3 * u, -118 * u, 6 * u, 118 * u);
    ctx.fillRect(-3 * u, -118 * u, 30 * u, 5 * u);
    const glow = ctx.createRadialGradient(28 * u, -104 * u, 2, 28 * u, -104 * u, 42 * u);
    glow.addColorStop(0, kind === 'lantern' ? 'rgba(255,140,90,0.85)' : 'rgba(255,224,150,0.8)');
    glow.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(28 * u, -104 * u, 42 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = kind === 'lantern' ? '#ff7a59' : '#ffe9a8';
    if (kind === 'lantern') { ctx.beginPath(); ctx.ellipse(28 * u, -100 * u, 13 * u, 17 * u, 0, 0, Math.PI * 2); ctx.fill(); }
    else { rr(ctx, 19 * u, -114 * u, 18 * u, 20 * u, 4 * u); ctx.fill(); }
  } else if (kind === 'banner') {
    ctx.fillStyle = '#3a2c50'; ctx.fillRect(-38 * u, -128 * u, 6 * u, 128 * u); ctx.fillRect(32 * u, -128 * u, 6 * u, 128 * u);
    const cols = ['#e33f4e', '#ffb347', '#57c8ff', '#7ae88a', '#c77dff'];
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = cols[i];
      const bx = -32 * u + i * 13 * u, sway = Math.sin(t * 3 + i) * 2 * u;
      ctx.beginPath(); ctx.moveTo(bx, -126 * u); ctx.lineTo(bx + 13 * u, -126 * u); ctx.lineTo(bx + 6.5 * u + sway, -104 * u); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'grandstand') {
    ctx.fillStyle = '#4a3566'; rr(ctx, -95 * u, -92 * u, 190 * u, 92 * u, 6 * u); ctx.fill();
    ctx.fillStyle = '#e33f4e'; rr(ctx, -102 * u, -108 * u, 204 * u, 20 * u, 6 * u); ctx.fill();
    const cols = ['#ffcf3f', '#57c8ff', '#ff6b81', '#7ae88a', '#f6f0e6', '#c77dff'];
    for (let row = 0; row < 4; row++) for (let i = 0; i < 22; i++) {
      ctx.fillStyle = cols[(i * 3 + row * 5) % cols.length];
      const bob = Math.sin(t * 6 + i * 1.3 + row) * 2.2 * u;
      ctx.beginPath(); ctx.arc((-84 + i * 8) * u, (-72 + row * 17) * u + bob, 3.4 * u, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#fff3d0'; ctx.font = `900 ${17 * u}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText('VELVET COMET GP', 0, -92 * u);
  } else if (kind === 'billboard') {
    ctx.fillStyle = '#2c2438'; ctx.fillRect(-5 * u, -64 * u, 10 * u, 64 * u);
    const g = ctx.createLinearGradient(0, -132 * u, 0, -62 * u);
    g.addColorStop(0, '#7b2d6e'); g.addColorStop(1, '#e2603f');
    ctx.fillStyle = g; rr(ctx, -72 * u, -134 * u, 144 * u, 74 * u, 8 * u); ctx.fill();
    ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 3 * u; ctx.stroke();
    ctx.fillStyle = '#fff3d0'; ctx.textAlign = 'center';
    ctx.font = `900 ${24 * u}px "Trebuchet MS", sans-serif`; ctx.fillText('DRIFT!', 0, -102 * u);
    ctx.font = `800 ${15 * u}px "Trebuchet MS", sans-serif`; ctx.fillText('3-TIER BOOST', 0, -78 * u);
  } else if (kind === 'gantry') {
    ctx.fillStyle = '#2c2438';
    ctx.fillRect(-118 * u, -150 * u, 12 * u, 150 * u); ctx.fillRect(106 * u, -150 * u, 12 * u, 150 * u);
    for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#17171f' : '#f6f0e6';
      ctx.fillRect((-118 + i * 20) * u, (-168 + j * 13) * u, 20 * u, 13 * u);
    }
    ctx.fillStyle = '#7b2d6e'; rr(ctx, -86 * u, -142 * u, 172 * u, 34 * u, 8 * u); ctx.fill();
    ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 3 * u; ctx.stroke();
    ctx.fillStyle = '#fff3d0'; ctx.textAlign = 'center';
    ctx.font = `900 ${21 * u}px "Trebuchet MS", sans-serif`;
    ctx.fillText(theme ? theme.name.toUpperCase() : 'START', 0, -118 * u);
  } else if (kind === 'shortcutSign') {
    ctx.fillStyle = '#5a3d22'; ctx.fillRect(-4 * u, -86 * u, 8 * u, 86 * u);
    ctx.fillStyle = '#ffcf3f'; rr(ctx, -52 * u, -128 * u, 104 * u, 46 * u, 8 * u); ctx.fill();
    ctx.strokeStyle = '#7b2d6e'; ctx.lineWidth = 4 * u; ctx.stroke();
    ctx.fillStyle = '#7b2d6e'; ctx.textAlign = 'center';
    ctx.font = `900 ${19 * u}px "Trebuchet MS", sans-serif`; ctx.fillText('SHORTCUT', 0, -104 * u);
    ctx.font = `900 ${22 * u}px "Trebuchet MS", sans-serif`; ctx.fillText('⇢ RAMP', 0, -86 * u);
  } else if (kind === 'ramp') {
    ctx.fillStyle = '#8a6a34';
    ctx.beginPath(); ctx.moveTo(-52 * u, 0); ctx.lineTo(52 * u, 0); ctx.lineTo(52 * u, -34 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffcf3f';
    for (let i = 0; i < 4; i++) ctx.fillRect((-46 + i * 24) * u, (-6 - i * 7) * u, 15 * u, 5 * u);
  } else if (kind === 'stall') {
    ctx.fillStyle = '#6e3a2a'; rr(ctx, -52 * u, -62 * u, 104 * u, 62 * u, 4 * u); ctx.fill();
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#f6f0e6' : '#e33f4e'; ctx.fillRect((-58 + i * 20) * u, -86 * u, 20 * u, 26 * u); }
    ctx.fillStyle = '#ffcf3f';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc((-36 + i * 18) * u, -38 * u, 7 * u, 0, Math.PI * 2); ctx.fill(); }
  } else if (kind === 'snowman') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -22 * u, 24 * u, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -58 * u, 17 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e33f4e'; ctx.fillRect(-14 * u, -48 * u, 28 * u, 7 * u);
    ctx.fillStyle = '#ff9a3d';
    ctx.beginPath(); ctx.moveTo(0, -58 * u); ctx.lineTo(18 * u, -54 * u); ctx.lineTo(0, -52 * u); ctx.closePath(); ctx.fill();
  } else if (kind === 'crate') {
    ctx.fillStyle = '#a8763e'; rr(ctx, -30 * u, -52 * u, 60 * u, 52 * u, 3 * u); ctx.fill();
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 4 * u;
    ctx.strokeRect(-30 * u, -52 * u, 60 * u, 52 * u);
    ctx.beginPath(); ctx.moveTo(-30 * u, -52 * u); ctx.lineTo(30 * u, 0); ctx.moveTo(30 * u, -52 * u); ctx.lineTo(-30 * u, 0); ctx.stroke();
  } else { // rock
    ctx.fillStyle = '#6a6a7a';
    ctx.beginPath();
    ctx.moveTo(-42 * u, 0); ctx.lineTo(-26 * u, -38 * u); ctx.lineTo(2 * u, -52 * u);
    ctx.lineTo(34 * u, -30 * u); ctx.lineTo(44 * u, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.moveTo(-26 * u, -38 * u); ctx.lineTo(2 * u, -52 * u); ctx.lineTo(14 * u, -26 * u); ctx.lineTo(-10 * u, -20 * u); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
