// All scenery and creatures are drawn with canvas paths at runtime —
// no image assets. The lake is a side-on cross-section: sky and shore above
// the waterline, the living water below it, so the line, the bobber and the
// fish under it are always visible together.
import { clamp, lerp } from './rng.js';

export const W = 1280, H = 720;
export const SURFACE_Y = 404;          // the waterline
export const DOCK_X = 292;             // end of the dock
export const ANGLER = { x: 218, y: SURFACE_Y - 6 };

// Sky palettes keyed by day fraction: dawn, morning, noon, afternoon, dusk.
const SKIES = [
  { at: 0.00, top: '#2e4a72', mid: '#e8906f', low: '#f7c98b', sun: '#ffd9a0', water: ['#2e6b7e', '#123a4d'], glow: 0.9 },
  { at: 0.22, top: '#4a90c4', mid: '#a8d4e8', low: '#f2e3bc', sun: '#fff3c4', water: ['#3d8fa8', '#17506b'], glow: 0.35 },
  { at: 0.50, top: '#3d8fd1', mid: '#9fd8ef', low: '#eaf6ef', sun: '#ffffff', water: ['#35a3b8', '#145a75'], glow: 0.15 },
  { at: 0.78, top: '#4a6fa5', mid: '#e8a87c', low: '#f7d08b', sun: '#ffcf87', water: ['#33718c', '#143f57'], glow: 0.6 },
  { at: 1.00, top: '#232a52', mid: '#8a4a6b', low: '#e87a5f', sun: '#ffb37a', water: ['#274b66', '#0d2a40'], glow: 1.0 },
];

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mix(a, b, t) {
  const ca = hexRgb(a), cb = hexRgb(b);
  return `rgb(${ca.map((v, i) => Math.round(lerp(v, cb[i], t))).join(',')})`;
}
export function skyAt(day) {
  let i = 0;
  while (i < SKIES.length - 2 && day > SKIES[i + 1].at) i++;
  const a = SKIES[i], b = SKIES[i + 1];
  const t = clamp((day - a.at) / (b.at - a.at), 0, 1);
  return {
    top: mix(a.top, b.top, t), mid: mix(a.mid, b.mid, t), low: mix(a.low, b.low, t),
    sun: mix(a.sun, b.sun, t),
    waterTop: mix(a.water[0], b.water[0], t), waterDeep: mix(a.water[1], b.water[1], t),
    glow: lerp(a.glow, b.glow, t),
  };
}

export function drawSky(ctx, day, t, rngSeed) {
  const sky = skyAt(day);
  const grad = ctx.createLinearGradient(0, 0, 0, SURFACE_Y);
  grad.addColorStop(0, sky.top); grad.addColorStop(0.62, sky.mid); grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, SURFACE_Y);

  // Sun travelling its arc; at the ends of the day it hugs the horizon.
  const sunX = lerp(150, 1130, day);
  const sunY = SURFACE_Y - 46 - Math.sin(day * Math.PI) * 268;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  halo.addColorStop(0, sky.sun); halo.addColorStop(0.18, 'rgba(255,214,150,0.55)');
  halo.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = halo; ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = sky.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, Math.PI * 2); ctx.fill();

  // Drifting clouds, two parallax layers.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 211 + rngSeed * 37 + t * (4 + i)) % (W + 260)) - 130;
    const cy = 44 + (i * 53) % 150;
    const s = 0.7 + (i % 3) * 0.35;
    cloud(ctx, cx, cy, s);
  }
  // Birds on a slow circuit.
  ctx.strokeStyle = 'rgba(30,45,66,0.8)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const bx = ((i * 317 + t * 26) % (W + 120)) - 60;
    const by = 84 + i * 26 + Math.sin(t * 0.9 + i * 2) * 9;
    const flap = Math.sin(t * 7 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap); ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 4, bx + 11, by + flap);
    ctx.stroke();
  }
  return { sky, sunX, sunY };
}

function cloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.ellipse(x, y, 58 * s, 17 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 34 * s, y + 5 * s, 38 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 36 * s, y + 6 * s, 42 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 2 * s, y - 12 * s, 36 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawShore(ctx, day, t) {
  const dusk = clamp((day - 0.72) / 0.28, 0, 1) + clamp((0.16 - day) / 0.16, 0, 1);
  // Far mountains with snow caps.
  ctx.fillStyle = mix('#5d7ea6', '#3c4a72', clamp(dusk, 0, 1));
  mountain(ctx, -60, SURFACE_Y, 520, 252);
  mountain(ctx, 330, SURFACE_Y, 640, 196);
  mountain(ctx, 760, SURFACE_Y, 580, 268);
  // Pine treeline along the far shore.
  ctx.fillStyle = mix('#2c5a4a', '#1d3550', clamp(dusk, 0, 1));
  ctx.beginPath();
  ctx.moveTo(0, SURFACE_Y);
  for (let x = 0; x <= W; x += 16) {
    const h = 34 + 26 * Math.abs(Math.sin(x * 0.021)) + 12 * Math.sin(x * 0.11);
    ctx.lineTo(x + 8, SURFACE_Y - h); ctx.lineTo(x + 16, SURFACE_Y - 12);
  }
  ctx.lineTo(W, SURFACE_Y); ctx.closePath(); ctx.fill();
  // A cabin on the far shore, windows lit as the light fails.
  const cx = 1052, cy = SURFACE_Y - 58;
  ctx.fillStyle = '#4a3527'; ctx.fillRect(cx, cy, 74, 46);
  ctx.fillStyle = '#33241a';
  ctx.beginPath(); ctx.moveTo(cx - 9, cy + 2); ctx.lineTo(cx + 37, cy - 26); ctx.lineTo(cx + 83, cy + 2); ctx.closePath(); ctx.fill();
  const lit = clamp(dusk, 0.12, 1);
  ctx.fillStyle = `rgba(255,196,92,${0.35 + lit * 0.65})`;
  ctx.fillRect(cx + 10, cy + 14, 15, 17); ctx.fillRect(cx + 47, cy + 14, 15, 17);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 3; i++) {
    const puff = ((t * 0.14 + i / 3) % 1);
    ctx.beginPath();
    ctx.ellipse(cx + 60 + puff * 26, cy - 30 - puff * 44, 6 + puff * 13, 4 + puff * 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Mist band hugging the water at dawn and dusk.
  const mist = clamp(dusk, 0, 1) * 0.34;
  if (mist > 0.02) {
    const g = ctx.createLinearGradient(0, SURFACE_Y - 66, 0, SURFACE_Y + 6);
    g.addColorStop(0, 'rgba(255,240,220,0)');
    g.addColorStop(1, `rgba(255,240,220,${mist})`);
    ctx.fillStyle = g; ctx.fillRect(0, SURFACE_Y - 66, W, 72);
  }
}

function mountain(ctx, x, base, width, height) {
  const rock = ctx.fillStyle;
  ctx.beginPath();
  ctx.moveTo(x, base);
  ctx.lineTo(x + width * 0.34, base - height * 0.72);
  ctx.lineTo(x + width * 0.52, base - height);
  ctx.lineTo(x + width * 0.68, base - height * 0.66);
  ctx.lineTo(x + width, base);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const px = x + width * 0.52, py = base - height;
  ctx.beginPath();
  ctx.moveTo(px - width * 0.075, py + height * 0.17);
  ctx.lineTo(px, py);
  ctx.lineTo(px + width * 0.07, py + height * 0.15);
  ctx.lineTo(px + width * 0.02, py + height * 0.11);
  ctx.lineTo(px - width * 0.015, py + height * 0.19);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = rock;
}

export function drawWater(ctx, day, t, sunX) {
  const sky = skyAt(day);
  const grad = ctx.createLinearGradient(0, SURFACE_Y, 0, H);
  grad.addColorStop(0, sky.waterTop); grad.addColorStop(1, sky.waterDeep);
  ctx.fillStyle = grad; ctx.fillRect(0, SURFACE_Y, W, H - SURFACE_Y);

  // Sun glitter path on the surface.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 30; i++) {
    const y = SURFACE_Y + 4 + i * 5.4;
    const spread = 26 + i * 5.2;
    const x = sunX + Math.sin(i * 12.9898) * spread + Math.sin(t * 1.7 + i * 2.3) * 9;
    ctx.fillStyle = `rgba(255,220,160,${0.26 - i * 0.007})`;
    ctx.fillRect(x - (10 + i * 0.7), y, 20 + i * 1.4, 2);
  }
  // God rays slanting into the depths.
  for (let i = 0; i < 6; i++) {
    const x = 340 + i * 165 + Math.sin(t * 0.24 + i * 1.9) * 26;
    const ray = ctx.createLinearGradient(x, SURFACE_Y, x + 130, H);
    ray.addColorStop(0, 'rgba(190,240,235,0.13)'); ray.addColorStop(1, 'rgba(190,240,235,0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(x, SURFACE_Y); ctx.lineTo(x + 54, SURFACE_Y);
    ctx.lineTo(x + 196, H); ctx.lineTo(x + 96, H);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // Sandy bed with stones.
  ctx.fillStyle = 'rgba(214,192,140,0.5)';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, H - 26 - 14 * Math.sin(x * 0.008 + 2));
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(70,90,100,0.75)';
  for (let i = 0; i < 14; i++) {
    const x = (i * 173 + 60) % W, y = H - 18 - ((i * 37) % 26);
    ctx.beginPath(); ctx.ellipse(x, y, 16 + (i % 4) * 7, 8 + (i % 3) * 3, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Swaying weed beds.
  ctx.strokeStyle = 'rgba(46,140,96,0.8)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x = 330 + i * 37 + Math.sin(i * 7.3) * 12;
    const hgt = 52 + ((i * 41) % 74);
    const sway = Math.sin(t * 0.9 + i * 1.3) * 13;
    ctx.beginPath();
    ctx.moveTo(x, H - 22);
    ctx.quadraticCurveTo(x + sway * 0.4, H - 22 - hgt * 0.6, x + sway, H - 22 - hgt);
    ctx.stroke();
  }
  // Rising bubbles.
  ctx.fillStyle = 'rgba(220,248,255,0.55)';
  for (let i = 0; i < 22; i++) {
    const speed = 12 + (i % 5) * 5;
    const y = H - ((t * speed + i * 97) % (H - SURFACE_Y - 16));
    const x = 350 + ((i * 149) % 880) + Math.sin(t * 2 + i) * 5;
    ctx.beginPath(); ctx.arc(x, y, 1.6 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
}

export function drawSurface(ctx, t) {
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 14) {
    const y = SURFACE_Y + Math.sin(x * 0.028 + t * 2.1) * 2.4 + Math.sin(x * 0.011 - t * 1.3) * 1.8;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.6;
  for (let row = 0; row < 3; row++) {
    ctx.beginPath();
    for (let x = 300; x <= W; x += 22) {
      const y = SURFACE_Y + 14 + row * 17 + Math.sin(x * 0.02 + t * 1.6 + row * 2) * 2;
      if (x === 300) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Lily pads with one pink bloom, right-hand shallows.
  const pads = [[1158, 428, 30], [1216, 446, 22], [1096, 450, 18]];
  for (const [x, y, r] of pads) {
    ctx.fillStyle = '#3f8a52';
    ctx.beginPath(); ctx.ellipse(x, y + Math.sin(t * 1.4 + x) * 1.6, r, r * 0.34, 0, 0.35, Math.PI * 2 - 0.35);
    ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#f2a7c3';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.55;
    ctx.beginPath();
    ctx.ellipse(1158 + Math.cos(a) * 8, 420 + Math.sin(a) * 6, 7, 4.4, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(1158, 421, 4, 0, Math.PI * 2); ctx.fill();
  // Reeds at the right edge.
  ctx.strokeStyle = '#2f6b45'; ctx.lineWidth = 4;
  for (let i = 0; i < 9; i++) {
    const x = 1236 + i * 6, sway = Math.sin(t * 1.1 + i) * 6;
    ctx.beginPath(); ctx.moveTo(x, SURFACE_Y + 26);
    ctx.quadraticCurveTo(x + sway * 0.3, SURFACE_Y - 52, x + sway, SURFACE_Y - 96 - (i % 4) * 16);
    ctx.stroke();
    if (i % 3 === 0) {
      ctx.fillStyle = '#6b4a2f';
      ctx.beginPath(); ctx.ellipse(x + sway, SURFACE_Y - 100 - (i % 4) * 16, 4.5, 13, sway * 0.02, 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function drawDock(ctx, day, t, lanternLevel) {
  // Pilings into the water.
  ctx.fillStyle = '#4c3826';
  for (const x of [36, 132, 228, 282]) ctx.fillRect(x, SURFACE_Y - 2, 15, 118);
  ctx.fillStyle = 'rgba(30,60,70,0.45)';
  for (const x of [36, 132, 228, 282]) ctx.fillRect(x, SURFACE_Y + 34, 15, 84);
  // Planks.
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#7d5a38' : '#8a653f';
    ctx.fillRect(i * 38, SURFACE_Y - 14, 36, 13);
  }
  ctx.fillStyle = '#5d422a'; ctx.fillRect(0, SURFACE_Y - 3, DOCK_X + 8, 5);
  // Tackle box, bucket of the day's catch, coiled rope.
  ctx.fillStyle = '#b5452f'; ctx.fillRect(96, SURFACE_Y - 40, 52, 27);
  ctx.fillStyle = '#8f3623'; ctx.fillRect(96, SURFACE_Y - 46, 52, 9);
  ctx.strokeStyle = '#5d2a1c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(122, SURFACE_Y - 46, 13, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#3d6e8c';
  ctx.beginPath();
  ctx.moveTo(158, SURFACE_Y - 38); ctx.lineTo(196, SURFACE_Y - 38);
  ctx.lineTo(190, SURFACE_Y - 13); ctx.lineTo(164, SURFACE_Y - 13);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#d9c08a'; ctx.lineWidth = 3.4;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.ellipse(52, SURFACE_Y - 16 - i * 3, 20 - i * 4, 6 - i, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // Lantern post: brighter with the Dock Lantern upgrade and as dusk falls.
  const lx = 268, ly = SURFACE_Y - 118;
  ctx.fillStyle = '#4c3826'; ctx.fillRect(lx - 3, ly, 7, 104);
  ctx.fillRect(lx - 3, ly - 4, 30, 6);
  const dusk = clamp((day - 0.66) / 0.3, 0, 1) + clamp((0.2 - day) / 0.2, 0, 1);
  const glowAmt = clamp(0.25 + dusk, 0, 1.25) * (0.7 + lanternLevel * 0.35);
  const glow = ctx.createRadialGradient(lx + 22, ly + 18, 2, lx + 22, ly + 18, 92 + lanternLevel * 26);
  glow.addColorStop(0, `rgba(255,205,110,${0.75 * glowAmt})`);
  glow.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(lx + 22, ly + 18, 92 + lanternLevel * 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e2a26'; ctx.fillRect(lx + 12, ly + 2, 20, 30);
  ctx.fillStyle = '#2e2a26';
  ctx.beginPath(); ctx.moveTo(lx + 9, ly + 3); ctx.lineTo(lx + 22, ly - 8); ctx.lineTo(lx + 35, ly + 3); ctx.closePath(); ctx.fill();
  const flame = 0.82 + Math.sin(t * 9) * 0.1 + clamp(dusk, 0, 1) * 0.18;
  ctx.fillStyle = `rgba(255,176,66,${clamp(flame, 0, 1)})`;
  ctx.fillRect(lx + 15, ly + 6, 14, 22);
  ctx.fillStyle = 'rgba(255,240,200,0.95)';
  ctx.beginPath(); ctx.ellipse(lx + 22, ly + 18, 3.6, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2e2a26'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(lx + 22, ly + 2); ctx.lineTo(lx + 22, ly + 32); ctx.stroke();
  // Fireflies once the light goes.
  if (dusk > 0.35) {
    ctx.fillStyle = 'rgba(255,236,160,0.9)';
    for (let i = 0; i < 16; i++) {
      const fx = 60 + ((i * 173 + Math.sin(t * 0.6 + i * 2.4) * 60 + W) % 1160);
      const fy = SURFACE_Y - 30 - ((i * 61) % 150) + Math.sin(t * 1.3 + i * 3.1) * 12;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i * 1.7));
      ctx.globalAlpha = tw * clamp(dusk, 0, 1);
      ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

// The angler: seated silhouette with a bending rod. `bend` 0..1 pulls the
// tip down under tension; `reelSpin` rotates the reel handle.
export function drawAngler(ctx, t, bend, reelSpin, casting) {
  const { x, y } = ANGLER;
  ctx.save();
  ctx.translate(x, y);
  // Legs dangling off the dock edge, boots swinging gently.
  ctx.strokeStyle = '#33414f'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  const swing = Math.sin(t * 1.6) * 5;
  ctx.beginPath(); ctx.moveTo(6, -34); ctx.lineTo(34, -30); ctx.lineTo(38 + swing, 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(2, -32); ctx.lineTo(26, -26); ctx.lineTo(28 - swing, 8); ctx.stroke();
  ctx.fillStyle = '#26313d';
  ctx.fillRect(32 + swing, 2, 17, 8); ctx.fillRect(22 - swing, 6, 17, 8);
  // Coat body leaning into the cast.
  const lean = casting * 0.16 + bend * 0.1;
  ctx.rotate(lean);
  ctx.fillStyle = '#c65b39';
  ctx.beginPath();
  ctx.moveTo(-16, -30); ctx.quadraticCurveTo(-22, -84, -4, -102);
  ctx.quadraticCurveTo(16, -108, 20, -86); ctx.quadraticCurveTo(22, -52, 14, -30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a84a2d'; ctx.fillRect(-16, -44, 32, 7); // belt
  // Head, wide hat, scarf.
  ctx.fillStyle = '#e8b58c';
  ctx.beginPath(); ctx.arc(8, -118, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7d5a38';
  ctx.beginPath(); ctx.ellipse(8, -128, 27, 7, -0.08, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(8, -134, 15, 10, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#2e7d8c';
  ctx.beginPath();
  ctx.moveTo(-4, -106); ctx.quadraticCurveTo(10, -98, 20, -104);
  ctx.quadraticCurveTo(12, -92, -2, -94); ctx.closePath(); ctx.fill();
  const scarfWave = Math.sin(t * 3.2) * 4;
  ctx.beginPath();
  ctx.moveTo(-6, -100); ctx.quadraticCurveTo(-26, -94 + scarfWave, -34, -78 + scarfWave);
  ctx.lineTo(-24, -74 + scarfWave); ctx.quadraticCurveTo(-16, -88, -2, -92);
  ctx.closePath(); ctx.fill();
  // Arms reaching to the rod grip.
  ctx.strokeStyle = '#c65b39'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(12, -92); ctx.quadraticCurveTo(38, -82, 52, -66); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -80); ctx.quadraticCurveTo(30, -70, 44, -58); ctx.stroke();
  ctx.fillStyle = '#e8b58c';
  ctx.beginPath(); ctx.arc(53, -65, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(45, -57, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Rod: a tapered curve from the grip, tip dragged down by tension.
  const gripX = x + 50, gripY = y - 64;
  const rodLen = 218;
  const baseAngle = -0.72 - casting * 0.55 + bend * 0.34;
  const tipX = gripX + Math.cos(baseAngle) * rodLen;
  const tipY = gripY + Math.sin(baseAngle) * rodLen + bend * 66;
  const midX = gripX + Math.cos(baseAngle) * rodLen * 0.55;
  const midY = gripY + Math.sin(baseAngle) * rodLen * 0.55 + bend * 20;
  ctx.strokeStyle = '#5d422a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(gripX - 16, gripY + 9);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY); ctx.stroke();
  ctx.strokeStyle = '#8a653f'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(midX, midY); ctx.quadraticCurveTo((midX + tipX) / 2, (midY + tipY) / 2 + bend * 12, tipX, tipY); ctx.stroke();
  // Guides along the rod.
  ctx.fillStyle = '#c9d4dc';
  for (let i = 1; i <= 4; i++) {
    const u = i / 5;
    const gx = lerp(lerp(gripX, midX, u), lerp(midX, tipX, u), u);
    const gy = lerp(lerp(gripY, midY, u), lerp(midY, tipY, u), u);
    ctx.beginPath(); ctx.arc(gx, gy + 4, 3, 0, Math.PI * 2); ctx.fill();
  }
  // Reel with spinning handle.
  ctx.fillStyle = '#33414f';
  ctx.beginPath(); ctx.arc(gripX + 4, gripY + 12, 10, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c9d4dc'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(gripX + 4, gripY + 12);
  ctx.lineTo(gripX + 4 + Math.cos(reelSpin) * 14, gripY + 12 + Math.sin(reelSpin) * 14);
  ctx.stroke();
  return { tipX, tipY, gripX, gripY };
}

// One fish, drawn facing +x when dir=1. `size` is body length in pixels.
export function drawFish(ctx, sp, x, y, size, dir, t, opts = {}) {
  const wag = Math.sin(t * (opts.panic ? 16 : 6) + (opts.phase || 0)) * (opts.panic ? 0.5 : 0.28);
  const len = size, hgt = size * (sp.long ? 0.24 : 0.42);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate(opts.tilt || 0);
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  // Tail fin, wagging.
  ctx.fillStyle = sp.fin;
  ctx.save();
  ctx.translate(-len * 0.46, 0); ctx.rotate(wag);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(-len * 0.25, -hgt * 0.66);
  ctx.quadraticCurveTo(-len * 0.15, 0, -len * 0.25, hgt * 0.66);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // Body.
  const bodyGrad = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  bodyGrad.addColorStop(0, sp.body); bodyGrad.addColorStop(0.55, sp.body); bodyGrad.addColorStop(1, sp.belly);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(len * 0.52, 0);
  ctx.quadraticCurveTo(len * 0.3, -hgt * 0.58, -len * 0.08, -hgt * 0.5);
  ctx.quadraticCurveTo(-len * 0.42, -hgt * 0.34, -len * 0.48, 0);
  ctx.quadraticCurveTo(-len * 0.42, hgt * 0.34, -len * 0.08, hgt * 0.5);
  ctx.quadraticCurveTo(len * 0.3, hgt * 0.58, len * 0.52, 0);
  ctx.closePath(); ctx.fill();
  ctx.save(); ctx.clip();
  // Pattern layer.
  if (sp.pattern === 'bars') {
    ctx.fillStyle = 'rgba(30,60,55,0.4)';
    for (let i = 0; i < 4; i++) ctx.fillRect(-len * 0.3 + i * len * 0.18, -hgt / 2, len * 0.07, hgt);
  } else if (sp.pattern === 'stripe') {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(-len * 0.5, -hgt * 0.1, len, hgt * 0.18);
  } else if (sp.pattern === 'spots') {
    ctx.fillStyle = 'rgba(40,30,20,0.45)';
    for (let i = 0; i < 9; i++) {
      const sx = -len * 0.36 + ((i * 37) % 70) / 70 * len * 0.72;
      const sy = -hgt * 0.3 + ((i * 53) % 60) / 60 * hgt * 0.55;
      ctx.beginPath(); ctx.arc(sx, sy, size * 0.035, 0, Math.PI * 2); ctx.fill();
    }
  } else if (sp.pattern === 'scales') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.4;
    for (let row = 0; row < 3; row++) for (let col = 0; col < 6; col++) {
      ctx.beginPath();
      ctx.arc(-len * 0.34 + col * len * 0.13, -hgt * 0.24 + row * hgt * 0.24, size * 0.07, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  } else if (sp.pattern === 'patches') {
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.ellipse(-len * 0.12, -hgt * 0.16, len * 0.17, hgt * 0.3, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(len * 0.24, hgt * 0.14, len * 0.12, hgt * 0.24, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#33414f';
    ctx.beginPath(); ctx.ellipse(len * 0.02, hgt * 0.2, len * 0.08, hgt * 0.16, 0.2, 0, Math.PI * 2); ctx.fill();
  } else if (sp.pattern === 'plates') {
    ctx.fillStyle = 'rgba(230,238,244,0.55)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(-len * 0.34 + i * len * 0.14, -hgt * 0.18, size * 0.045, size * 0.03, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sp.pattern === 'aurora') {
    const bands = ['rgba(94,234,212,0.65)', 'rgba(167,139,250,0.6)', 'rgba(255,209,102,0.65)'];
    bands.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.ellipse(-len * 0.05, -hgt * 0.28 + i * hgt * 0.26, len * 0.44, hgt * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  // Gill curve.
  ctx.strokeStyle = 'rgba(20,40,50,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(len * 0.26, 0, hgt * 0.36, -1.1, 1.1); ctx.stroke();
  ctx.restore();
  // Dorsal and pectoral fins.
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.16, -hgt * 0.44);
  ctx.quadraticCurveTo(len * 0.02, -hgt * 0.86, len * 0.2, -hgt * 0.42);
  ctx.quadraticCurveTo(0, -hgt * 0.34, -len * 0.16, -hgt * 0.44);
  ctx.fill();
  ctx.save();
  ctx.translate(len * 0.14, hgt * 0.2); ctx.rotate(0.7 + wag * 0.5);
  ctx.beginPath(); ctx.ellipse(0, size * 0.09, size * 0.05, size * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (sp.whiskers) {
    ctx.strokeStyle = sp.fin; ctx.lineWidth = 2.2;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(len * 0.5, s * hgt * 0.12);
      ctx.quadraticCurveTo(len * 0.72, s * hgt * 0.3, len * 0.8, s * hgt * 0.12 + Math.sin(t * 5) * 3);
      ctx.stroke();
    }
  }
  // Eye and mouth.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(len * 0.36, -hgt * 0.14, size * 0.055, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#16222c';
  ctx.beginPath(); ctx.arc(len * 0.375, -hgt * 0.14, size * 0.03, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(20,40,50,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(len * 0.47, hgt * 0.06, size * 0.045, 0.4, 2.4); ctx.stroke();
  ctx.restore();
}

export function drawBobber(ctx, x, y, t, dipped) {
  const bob = Math.sin(t * 2.6) * 2.2 + (dipped ? 7 : 0);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    const r = 12 + ((t * 22 + i * 13) % 34);
    ctx.globalAlpha = clamp(0.55 - r / 80, 0, 0.55);
    ctx.beginPath(); ctx.ellipse(x, SURFACE_Y + 3, r, r * 0.26, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f4f1e8';
  ctx.beginPath(); ctx.arc(x, y + bob, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d64541';
  ctx.beginPath(); ctx.arc(x, y + bob, 8, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#8a2f2b'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y + bob - 8); ctx.lineTo(x, y + bob - 17); ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(x, y + bob - 18, 3.4, 0, Math.PI * 2); ctx.fill();
  return y + bob;
}

// Splash droplets + expanding rings; particles live in game state.
export function drawParticles(ctx, particles) {
  for (const p of particles) {
    if (p.kind === 'drop') {
      ctx.fillStyle = `rgba(225,248,255,${clamp(p.life, 0, 1) * 0.9})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = `rgba(255,255,255,${clamp(p.life, 0, 1) * 0.6})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(p.x, SURFACE_Y + 3, p.r, p.r * 0.24, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (p.kind === 'spark') {
      ctx.fillStyle = `rgba(255,209,102,${clamp(p.life, 0, 1)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'coin') {
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#c9962e'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, Math.abs(Math.cos(p.spin)) * 7 + 1.5, 7, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
  }
}

export function panel(ctx, x, y, w, h, r = 16) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
