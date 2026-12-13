// Rendering: scene layers back-to-front, then the HUD that makes the day
// legible at a glance — coins, catch count, log progress, tension, ledger.
import {
  W, H, SURFACE_Y, DOCK_X, ANGLER, drawSky, drawShore, drawWater, drawSurface,
  drawDock, drawAngler, drawFish, drawBobber, drawParticles, panel,
} from './art.js';
import { SPECIES, UPGRADES, RARITY_COLOR } from './species.js';
import { clamp, lerp } from './rng.js';
import { TARGET_COINS } from './game.js';

const INK = '#f4ead2';
const GOLD = '#ffd166';

export function render(ctx, game) {
  const t = game.time;
  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake * 16, (Math.random() - 0.5) * game.shake * 10);
  }
  const { sunX } = drawSky(ctx, game.day, t, game.seed);
  drawShore(ctx, game.day, t);
  drawWater(ctx, game.day, t, sunX);

  // Fish under the surface, far (small, pale) first.
  const sorted = [...game.fish].sort((a, b) => a.size - b.size);
  for (const f of sorted) {
    const depthFade = clamp(1 - (f.y - SURFACE_Y) / 420, 0.45, 0.96);
    drawFish(ctx, f.sp, f.x, f.y, f.size, f.dir, t, {
      phase: f.phase, alpha: depthFade,
      panic: f.state === 'flee' || f.state === 'hooked',
      tilt: f.state === 'hooked' ? Math.sin(t * 9) * 0.24 : Math.sin(t * 1.4 + f.phase) * 0.05,
    });
  }
  // A fish leaping clear of the water.
  if (game.leaper) {
    const l = game.leaper;
    const x = lerp(l.x0, l.x1, l.t);
    const y = SURFACE_Y - Math.sin(l.t * Math.PI) * 118;
    drawFish(ctx, l.sp, x, y, l.size, 1, t, { tilt: lerp(-0.75, 0.8, l.t), panic: true });
  }
  drawSurface(ctx, t);
  drawDock(ctx, game.day, t, game.upgrades.lantern);

  const casting = game.state === 'charge' ? 0.55 + game.power / 220 : game.castAnim;
  const rod = drawAngler(ctx, t, game.rodBend, game.reelSpin, casting);
  drawLine(ctx, game, rod, t);
  drawParticles(ctx, game.particles);
  ctx.restore();

  drawHud(ctx, game);
  drawPrompt(ctx, game);
  for (const fl of game.floaters) {
    ctx.globalAlpha = clamp(fl.life, 0, 1);
    ctx.font = `700 ${fl.size}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = fl.color;
    ctx.strokeStyle = 'rgba(10,30,40,0.75)'; ctx.lineWidth = 4;
    ctx.strokeText(fl.text, fl.x, fl.y);
    ctx.fillText(fl.text, fl.x, fl.y);
    ctx.globalAlpha = 1;
  }

  if (game.state === 'title') drawTitle(ctx, game, t);
  if (game.state === 'caught' && game.lastCatch) drawCatchCard(ctx, game, t);
  if (game.state === 'ledger') drawLedger(ctx, game, t);
  if (game.state === 'dayend') drawDayEnd(ctx, game, t);
  if (game.paused) {
    ctx.fillStyle = 'rgba(8,24,34,0.55)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = INK; ctx.font = '700 44px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('Paused — press P to keep fishing', W / 2, H / 2);
  }
}

function drawLine(ctx, game, rod, t) {
  const b = game.bobber;
  ctx.lineCap = 'round';
  if (game.state === 'aim' || game.state === 'charge') {
    // Aim guide: dotted arc previewing the cast.
    const power = game.state === 'charge' ? game.power : 46;
    const dist = game.castDistance(power);
    const targetX = clamp(DOCK_X + dist, 360, 1236);
    ctx.fillStyle = 'rgba(255,244,214,0.85)';
    for (let i = 1; i <= 16; i++) {
      const u = i / 16;
      const x = lerp(rod.tipX, targetX, u);
      const y = lerp(rod.tipY, SURFACE_Y, u) - Math.sin(u * Math.PI) * (90 + power * 0.9);
      ctx.globalAlpha = 0.25 + u * 0.6;
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(targetX, SURFACE_Y + 3, 26 + Math.sin(t * 4) * 4, 8, 0, 0, Math.PI * 2); ctx.stroke();
    // The lure hangs from the tip while aiming.
    ctx.strokeStyle = 'rgba(244,234,210,0.9)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(rod.tipX, rod.tipY);
    ctx.lineTo(rod.tipX + 4, rod.tipY + 44); ctx.stroke();
    drawBobber(ctx, rod.tipX + 4, rod.tipY + 52, t, false);
    return;
  }
  if (!b) return;
  const hooked = game.state === 'fight' && game.hooked;
  const endX = hooked ? game.hooked.x + game.hooked.dir * game.hooked.size * 0.5 : b.x;
  const endY = hooked ? game.hooked.y : b.y;
  const sag = hooked ? 6 : clamp((endX - rod.tipX) * 0.16, 18, 86);
  ctx.strokeStyle = hooked && game.fight.tension > game.tensionCap * 0.8
    ? 'rgba(255,120,110,0.95)' : 'rgba(244,234,210,0.92)';
  ctx.lineWidth = hooked ? 2.2 : 1.7;
  ctx.beginPath();
  ctx.moveTo(rod.tipX, rod.tipY);
  ctx.quadraticCurveTo((rod.tipX + endX) / 2, Math.max(rod.tipY, endY) + sag, endX, endY);
  ctx.stroke();
  if (!hooked) {
    const dipped = game.state === 'bite';
    const bobY = drawBobber(ctx, b.x, b.y, t, dipped);
    // Bait and hook dangling below the bobber, underwater.
    ctx.strokeStyle = 'rgba(244,234,210,0.75)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(b.x, bobY + 6); ctx.lineTo(b.x, bobY + 40); ctx.stroke();
    ctx.fillStyle = '#e8a24b';
    ctx.beginPath(); ctx.ellipse(b.x, bobY + 44, 5, 7, 0.3, 0, Math.PI * 2); ctx.fill();
    if (game.state === 'bite') {
      const pulse = 1 + Math.sin(t * 18) * 0.16;
      ctx.save();
      ctx.translate(b.x, SURFACE_Y - 62); ctx.scale(pulse, pulse);
      ctx.fillStyle = '#d64541';
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = '900 30px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('!', 0, 11);
      ctx.restore();
      ctx.font = '700 21px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = 'rgba(10,30,40,0.8)'; ctx.lineWidth = 4;
      ctx.strokeText('STRIKE!  SPACE', b.x, SURFACE_Y - 98);
      ctx.fillText('STRIKE!  SPACE', b.x, SURFACE_Y - 98);
    }
  }
}

function chip(ctx, x, y, w, label, value, accent = GOLD) {
  ctx.fillStyle = 'rgba(10,32,44,0.78)';
  panel(ctx, x, y, w, 46, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(244,234,210,0.72)';
  ctx.font = '700 11px Verdana, sans-serif';
  ctx.fillText(label, x + 14, y + 18);
  ctx.fillStyle = accent;
  ctx.font = '700 21px Georgia, serif';
  ctx.fillText(value, x + 14, y + 37);
}

function drawHud(ctx, game) {
  if (game.state === 'title') return;
  // Day arc with the sun's progress.
  ctx.fillStyle = 'rgba(10,32,44,0.78)';
  panel(ctx, 18, 16, 252, 46, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.strokeStyle = 'rgba(244,234,210,0.4)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(64, 56, 30, Math.PI, 0); ctx.stroke();
  const a = Math.PI + game.day * Math.PI;
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(64 + Math.cos(a) * 30, 56 + Math.sin(a) * 30, 7, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = INK; ctx.font = '700 19px Georgia, serif';
  ctx.fillText(game.phaseName(), 108, 38);
  ctx.fillStyle = 'rgba(244,234,210,0.72)'; ctx.font = '12px Verdana, sans-serif';
  const left = Math.max(0, Math.ceil((1 - game.day) * 360));
  ctx.fillText(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} of daylight`, 108, 55);

  chip(ctx, 284, 16, 162, `COINS · +${game.earned} TODAY`, `${game.coins} coins`);
  chip(ctx, 456, 16, 138, 'CAUGHT', `${game.caughtCount} fish`, '#9fe8c9');
  chip(ctx, 604, 16, 158, 'FISH LOG', `${game.logFound()} / 12 species`, '#8fd0f2');
  chip(ctx, 772, 16, 172, `DAY TARGET ${TARGET_COINS}`, `${Math.min(game.earned, TARGET_COINS)} / ${TARGET_COINS}`,
    game.earned >= TARGET_COINS ? '#9fe8c9' : GOLD);
  // Target progress bar.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  panel(ctx, 786, 66, 144, 5, 2); ctx.fill();
  ctx.fillStyle = game.earned >= TARGET_COINS ? '#9fe8c9' : GOLD;
  panel(ctx, 786, 66, 144 * clamp(game.earned / TARGET_COINS, 0, 1), 5, 2); ctx.fill();
  if (game.streak >= 2) {
    chip(ctx, 954, 16, 118, 'STREAK', `×${game.streak} hot`, '#ffb37a');
  }
  chip(ctx, 1082, 16, 180, 'LEDGER & SHOP', 'press L', INK);

  if (game.state === 'charge') {
    const w = 420, x = (W - w) / 2, y = H - 96;
    ctx.fillStyle = 'rgba(10,32,44,0.82)';
    panel(ctx, x - 14, y - 30, w + 28, 62, 14); ctx.fill();
    ctx.fillStyle = INK; ctx.font = '700 14px Verdana, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('CAST POWER — release to throw', W / 2, y - 10);
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#7fd08c'); grad.addColorStop(0.65, GOLD); grad.addColorStop(1, '#e4572e');
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; panel(ctx, x, y, w, 18, 9); ctx.fill();
    ctx.fillStyle = grad; panel(ctx, x, y, w * game.power / 100, 18, 9); ctx.fill();
  }

  if (game.state === 'fight' && game.fight) drawFightHud(ctx, game);
}

function drawFightHud(ctx, game) {
  const f = game.fight;
  const w = 560, x = (W - w) / 2, y = H - 118;
  ctx.fillStyle = 'rgba(10,32,44,0.85)';
  panel(ctx, x - 16, y - 34, w + 32, 104, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = INK; ctx.font = '700 17px Georgia, serif';
  ctx.fillText(`${game.hooked.sp.name} on the line`, x, y - 12);
  ctx.textAlign = 'right';
  ctx.fillStyle = GOLD;
  ctx.fillText(`${f.distance.toFixed(1)} m to the dock`, x + w, y - 12);
  // Tension bar with the danger zone marked.
  const frac = clamp(f.tension / game.tensionCap, 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.15)'; panel(ctx, x, y, w, 20, 10); ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#7fd08c'); grad.addColorStop(0.62, GOLD); grad.addColorStop(0.85, '#e4572e'); grad.addColorStop(1, '#d64541');
  ctx.fillStyle = grad; panel(ctx, x, y, w * frac, 20, 10); ctx.fill();
  ctx.fillStyle = 'rgba(214,69,65,0.5)';
  ctx.fillRect(x + w * 0.86, y, w * 0.14, 20);
  ctx.fillStyle = '#ffffff'; ctx.font = '700 12px Verdana, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('LINE TENSION', x + 10, y + 14);
  ctx.textAlign = 'right'; ctx.fillText('SNAP!', x + w - 8, y + 14);
  // Fish stamina.
  const stamMax = 55 + game.hooked.sp.fight * 55;
  ctx.fillStyle = 'rgba(255,255,255,0.15)'; panel(ctx, x, y + 30, w, 12, 6); ctx.fill();
  ctx.fillStyle = '#5fb6e8';
  panel(ctx, x, y + 30, w * clamp(f.stamina / stamMax, 0, 1), 12, 6); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = '700 10px Verdana, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('FISH STAMINA — reel while it rests', x + 10, y + 40);
  if (f.surge > 0) {
    ctx.fillStyle = '#ff9a8a'; ctx.font = '900 19px Georgia, serif'; ctx.textAlign = 'center';
    const arrow = f.surgeDir > 0 ? '▶▶' : '◀◀';
    const lean = f.surgeDir > 0 ? 'lean LEFT (A)' : 'lean RIGHT (D)';
    ctx.strokeStyle = 'rgba(10,30,40,0.85)'; ctx.lineWidth = 5;
    const surgeText = `${arrow} IT SURGES ${f.surgeDir > 0 ? 'RIGHT' : 'LEFT'} — ease off, ${lean}`;
    ctx.strokeText(surgeText, W / 2, y - 48);
    ctx.fillText(surgeText, W / 2, y - 48);
  }
}

function drawPrompt(ctx, game) {
  const prompts = {
    aim: 'Mouse / ↑↓ aim  ·  hold SPACE (or mouse) to charge  ·  L ledger & shop  ·  P pause  ·  M mute',
    charge: 'Release to cast!',
    cast: '…',
    wait: 'Wait for the plunge — striking at a nibble scares them off',
    bite: 'STRIKE NOW — SPACE or click!',
    fight: 'Hold SPACE to reel  ·  release during a surge  ·  A / D lean against its run',
    caught: 'SPACE or click to cast again  ·  L to open the ledger & shop',
    ledger: 'Click an upgrade or press 1–4 to buy  ·  L / Esc to return to the dock',
    dayend: 'SPACE to fish another day',
  };
  const text = game.messageTimer > 0 ? game.message : prompts[game.state];
  if (!text || game.state === 'title') return;
  ctx.font = '600 16px Verdana, sans-serif';
  const w = ctx.measureText(text).width + 44;
  ctx.fillStyle = 'rgba(10,32,44,0.8)';
  panel(ctx, (W - w) / 2, H - 48, w, 34, 17); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.3)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = game.messageTimer > 0 ? GOLD : INK;
  ctx.textAlign = 'center';
  ctx.fillText(text, W / 2, H - 26);
}

function drawTitle(ctx, game, t) {
  ctx.fillStyle = 'rgba(8,26,38,0.34)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,209,102,0.95)';
  ctx.font = '700 19px Verdana, sans-serif';
  ctx.fillText('O N E   D A Y   ·   T W E L V E   S P E C I E S   ·   O N E   L E D G E R', W / 2, 118);
  ctx.font = '900 104px Georgia, serif';
  ctx.strokeStyle = 'rgba(8,30,44,0.85)'; ctx.lineWidth = 10;
  ctx.strokeText('TIDELEDGER', W / 2, 218);
  const grad = ctx.createLinearGradient(0, 130, 0, 224);
  grad.addColorStop(0, '#fff6dd'); grad.addColorStop(0.6, GOLD); grad.addColorStop(1, '#e8906f');
  ctx.fillStyle = grad;
  ctx.fillText('TIDELEDGER', W / 2, 218);
  ctx.font = 'italic 600 25px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.strokeStyle = 'rgba(8,30,44,0.8)'; ctx.lineWidth = 5;
  const sub = 'Cast at dawn. Fight the line. Fill the log before dusk.';
  ctx.strokeText(sub, W / 2, 262); ctx.fillText(sub, W / 2, 262);

  const cards = [
    ['CAST', 'Aim, charge, throw.\nFar water hides\nrarer fish.'],
    ['HOOK', 'Strike the instant\nthe bobber plunges\nfor a perfect hook.'],
    ['FIGHT', 'Reel while it rests.\nEase off in a surge\nor the line snaps.'],
    ['LEDGER', 'Log all 12 species,\nspend coins on gear,\nbeat the day target.'],
  ];
  cards.forEach(([head, body], i) => {
    const x = 196 + i * 232, y = 486;
    ctx.fillStyle = 'rgba(10,32,44,0.82)';
    panel(ctx, x, y, 204, 132, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.45)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = GOLD; ctx.font = '900 22px Georgia, serif';
    ctx.fillText(head, x + 102, y + 36);
    ctx.fillStyle = INK; ctx.font = '15px Verdana, sans-serif';
    body.split('\n').forEach((line, j) => ctx.fillText(line, x + 102, y + 66 + j * 22));
  });
  const pulse = 0.72 + Math.sin(t * 3.4) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff'; ctx.font = '900 27px Georgia, serif';
  ctx.strokeStyle = 'rgba(8,30,44,0.85)'; ctx.lineWidth = 6;
  ctx.strokeText('Press SPACE or click to start the day', W / 2, 452);
  ctx.fillText('Press SPACE or click to start the day', W / 2, 452);
  ctx.globalAlpha = 1;
  ctx.font = '14px Verdana, sans-serif'; ctx.fillStyle = 'rgba(244,234,210,0.85)';
  ctx.fillText(`Day target: earn ${TARGET_COINS} coins before dusk  ·  keyboard + mouse  ·  sound on for the splash`, W / 2, 660);
}

function drawCatchCard(ctx, game, t) {
  const c = game.lastCatch;
  const rise = clamp(game.catchTimer * 3.2, 0, 1);
  const x = W / 2 - 250, y = 128 + (1 - rise) * 46, w = 500, h = 252;
  ctx.fillStyle = 'rgba(10,32,44,0.9)';
  panel(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = RARITY_COLOR[c.sp.rarity]; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = RARITY_COLOR[c.sp.rarity];
  ctx.font = '700 15px Verdana, sans-serif';
  ctx.fillText(`★ ${c.sp.rarity.toUpperCase()} CATCH ★`, W / 2, y + 34);
  ctx.fillStyle = INK; ctx.font = '900 40px Georgia, serif';
  ctx.fillText(c.sp.name, W / 2, y + 78);
  drawFish(ctx, c.sp, W / 2, y + 128, clamp(c.cm * 2.5, 90, 230), 1, t, { panic: true });
  ctx.font = '600 19px Verdana, sans-serif'; ctx.fillStyle = INK;
  ctx.fillText(`${c.cm} cm  ·  ${c.kg} kg  ·  sold for ${c.value} coins`, W / 2, y + 196);
  ctx.fillStyle = GOLD; ctx.font = '700 17px Verdana, sans-serif';
  ctx.fillText(
    `${game.caughtCount} caught today  ·  log ${game.logFound()}/12  ·  ${game.coins} coins in purse`,
    W / 2, y + 226);
  if (c.isNew) {
    ctx.save();
    ctx.translate(x + w - 84, y + 52); ctx.rotate(0.24);
    ctx.strokeStyle = '#ff9a8a'; ctx.lineWidth = 3;
    panel(ctx, -62, -20, 124, 40, 8); ctx.stroke();
    ctx.fillStyle = '#ff9a8a'; ctx.font = '900 19px Verdana, sans-serif';
    ctx.fillText('NEW!', 0, 7);
    ctx.restore();
  }
}

function drawLedger(ctx, game, t) {
  ctx.fillStyle = 'rgba(8,26,38,0.62)'; ctx.fillRect(0, 0, W, H);
  const x = 92, y = 74, w = W - 184, h = 552;
  ctx.fillStyle = 'rgba(13,38,52,0.96)';
  panel(ctx, x, y, w, h, 22); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD; ctx.font = '900 34px Georgia, serif';
  ctx.fillText('The Day Ledger', x + 34, y + 50);
  ctx.fillStyle = INK; ctx.font = '600 17px Verdana, sans-serif';
  ctx.fillText(
    `${game.caughtCount} caught  ·  ${game.earned} coins earned  ·  purse ${game.coins}  ·  ` +
    `escaped ${game.escaped}  ·  perfect hooks ${game.perfects}  ·  best streak ×${Math.max(game.bestStreak, game.streak)}`,
    x + 34, y + 80);
  ctx.fillStyle = 'rgba(244,234,210,0.75)'; ctx.font = '14px Verdana, sans-serif';
  ctx.fillText(game.bestCatch
    ? `Best of the day so far: ${game.bestCatch.sp.name}, ${game.bestCatch.cm} cm, ${game.bestCatch.value} coins`
    : 'No catch yet — the ledger is waiting for its first line.', x + 34, y + 104);

  // Species log grid, 6 x 2.
  SPECIES.forEach((sp, i) => {
    const gx = x + 34 + (i % 6) * 172, gy = y + 122 + Math.floor(i / 6) * 138;
    const entry = game.log[sp.id];
    ctx.fillStyle = entry ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.03)';
    panel(ctx, gx, gy, 158, 124, 14); ctx.fill();
    ctx.strokeStyle = entry ? RARITY_COLOR[sp.rarity] : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = entry ? 2 : 1.2; ctx.stroke();
    if (entry) {
      drawFish(ctx, sp, gx + 79, gy + 42, 92, 1, t, { phase: i });
      ctx.fillStyle = INK; ctx.font = '700 14.5px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText(sp.name, gx + 79, gy + 84);
      ctx.fillStyle = RARITY_COLOR[sp.rarity]; ctx.font = '700 11px Verdana, sans-serif';
      ctx.fillText(sp.rarity.toUpperCase(), gx + 79, gy + 100);
      ctx.fillStyle = 'rgba(244,234,210,0.8)'; ctx.font = '12px Verdana, sans-serif';
      ctx.fillText(`×${entry.count}  ·  best ${entry.bestCm} cm`, gx + 79, gy + 116);
    } else {
      ctx.fillStyle = 'rgba(244,234,210,0.32)';
      ctx.font = '900 40px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('?', gx + 79, gy + 58);
      ctx.font = '700 12px Verdana, sans-serif';
      ctx.fillText('NOT YET LOGGED', gx + 79, gy + 88);
      ctx.fillStyle = RARITY_COLOR[sp.rarity];
      ctx.fillText(sp.rarity.toUpperCase(), gx + 79, gy + 108);
    }
    ctx.textAlign = 'left';
  });

  // Shop row.
  const sy = y + 410;
  ctx.fillStyle = GOLD; ctx.font = '900 22px Georgia, serif';
  ctx.fillText(`Tackle Shop — purse ${game.coins} coins`, x + 34, sy);
  UPGRADES.forEach((up, i) => {
    const gx = x + 34 + i * 262, gy = sy + 16;
    const level = game.upgrades[up.id];
    const maxed = level >= 3;
    const cost = maxed ? null : up.costs[level];
    const afford = !maxed && game.coins >= cost;
    ctx.fillStyle = afford ? 'rgba(255,209,102,0.14)' : 'rgba(255,255,255,0.05)';
    panel(ctx, gx, gy, 246, 92, 14); ctx.fill();
    ctx.strokeStyle = afford ? GOLD : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = afford ? 2.2 : 1.2; ctx.stroke();
    ctx.fillStyle = INK; ctx.font = '700 17px Georgia, serif';
    ctx.fillText(`${i + 1}. ${up.name}`, gx + 16, gy + 28);
    ctx.font = '12.5px Verdana, sans-serif'; ctx.fillStyle = 'rgba(244,234,210,0.78)';
    ctx.fillText(up.blurb, gx + 16, gy + 50);
    // Level pips.
    for (let p = 0; p < 3; p++) {
      ctx.fillStyle = p < level ? GOLD : 'rgba(255,255,255,0.2)';
      ctx.beginPath(); ctx.arc(gx + 22 + p * 20, gy + 72, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.textAlign = 'right';
    ctx.font = '900 17px Georgia, serif';
    ctx.fillStyle = maxed ? '#9fe8c9' : afford ? GOLD : '#ff9a8a';
    ctx.fillText(maxed ? 'MAX' : `${cost} coins`, gx + 230, gy + 76);
    ctx.textAlign = 'left';
  });
}

function drawDayEnd(ctx, game, t) {
  ctx.fillStyle = 'rgba(8,26,38,0.58)'; ctx.fillRect(0, 0, W, H);
  const x = W / 2 - 330, y = 92, w = 660, h = 500;
  ctx.fillStyle = 'rgba(13,38,52,0.96)';
  panel(ctx, x, y, w, h, 24); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.6)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD; ctx.font = '900 46px Georgia, serif';
  ctx.fillText('Dusk — the ledger closes', W / 2, y + 66);
  ctx.fillStyle = INK; ctx.font = 'italic 600 20px Georgia, serif';
  ctx.fillText(game.earned >= TARGET_COINS
    ? 'The day paid for itself, and then some.'
    : 'The lake keeps a few secrets for tomorrow.', W / 2, y + 100);
  // Grade seal.
  ctx.save();
  ctx.translate(x + w - 96, y + 128); ctx.rotate(0.18);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = GOLD; ctx.font = '900 52px Georgia, serif';
  ctx.fillText(game.grade(), 0, 19);
  ctx.restore();
  const rows = [
    ['Fish caught', `${game.caughtCount}`],
    ['Coins earned', `${game.earned}  (target ${TARGET_COINS})`],
    ['Species logged', `${game.logFound()} / 12`],
    ['Best catch', game.bestCatch ? `${game.bestCatch.sp.name} · ${game.bestCatch.cm} cm · ${game.bestCatch.value} coins` : '—'],
    ['Perfect hooks', `${game.perfects}`],
    ['Best streak', `×${Math.max(game.bestStreak, game.streak)}`],
    ['Escaped / snapped', `${game.escaped} / ${game.snapped}`],
    ['Purse at dusk', `${game.coins} coins`],
  ];
  ctx.font = '600 20px Verdana, sans-serif';
  rows.forEach(([label, value], i) => {
    const ry = y + 158 + i * 38;
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(244,234,210,0.75)';
    ctx.fillText(label, x + 64, ry);
    ctx.textAlign = 'right'; ctx.fillStyle = INK;
    ctx.fillText(value, x + w - 64, ry);
    ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 64, ry + 12); ctx.lineTo(x + w - 64, ry + 12); ctx.stroke();
  });
  // The day's catch, swimming across the foot of the page.
  const found = SPECIES.filter((sp) => game.log[sp.id]);
  found.slice(0, 8).forEach((sp, i) => {
    drawFish(ctx, sp, x + 90 + i * 72, y + h - 42 + Math.sin(t * 2 + i) * 4, 58, 1, t, { phase: i * 1.3 });
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff'; ctx.font = '900 22px Georgia, serif';
  ctx.fillText('Press SPACE to fish another day', W / 2, y + h + 44);
}
