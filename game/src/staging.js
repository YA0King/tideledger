// Deterministic screenshot staging (?shot=cover|cast|fight|ledger&seed=N).
// Each shot freezes a real game state mid-action — same code path as play,
// just with the day, the fish and the line arranged for the camera.
import { SPECIES } from './species.js';
import { SURFACE_Y, DOCK_X } from './art.js';

function stockLog(game, entries) {
  for (const [id, count, bestCm] of entries) game.log[id] = { count, bestCm };
}

export function stageShot(game, name) {
  game.time = 7.35;
  if (name === 'cover') {
    game.state = 'title';
    game.day = 0.045;                       // dawn
    game.leaper = { sp: SPECIES[7], t: 0.46, dur: 0.95, x0: 760, x1: 910, size: 88 };
    game.bobber = null;
    return;
  }
  if (name === 'cast') {
    game.state = 'wait';
    game.day = 0.34;                        // morning
    game.coins = 142; game.earned = 218; game.caughtCount = 6; game.streak = 3;
    stockLog(game, [['minnow', 2, 15], ['perch', 2, 23], ['carp', 1, 38], ['trout', 1, 34]]);
    game.bobber = { x: 872, y: SURFACE_Y, vx: 0, vy: 0, landed: true, targetX: 872 };
    game.rodBend = 0.14;
    const curious = game.fish[0];
    Object.assign(curious, { sp: SPECIES[7], x: 946, y: SURFACE_Y + 58, dir: -1, size: 84, state: 'approach' });
    const second = game.fish[1];
    Object.assign(second, { sp: SPECIES[4], x: 790, y: SURFACE_Y + 96, dir: 1, size: 62, state: 'approach' });
    game.say('A Lantern Koi is circling the bait…', 99);
    return;
  }
  if (name === 'fight') {
    game.state = 'fight';
    game.day = 0.86;                        // dusk, lantern lit
    game.coins = 268; game.earned = 402; game.caughtCount = 11; game.streak = 4;
    game.upgrades = { rod: 1, line: 1, bait: 1, lantern: 2 };
    stockLog(game, [['minnow', 3, 15], ['perch', 2, 23], ['dace', 1, 25], ['carp', 2, 40],
      ['trout', 1, 34], ['bream', 1, 31], ['koi', 1, 44]]);
    const king = game.fish[0];
    Object.assign(king, { sp: SPECIES[11], x: 618, y: SURFACE_Y + 34, dir: 1, size: 136, state: 'hooked' });
    game.hooked = king;
    game.bobber = { x: 884, y: SURFACE_Y, vx: 0, vy: 0, landed: true, targetX: 884 };
    game.fight = {
      distance: 9.4, startDistance: 24, tension: 74, stamina: 62,
      surge: 1.1, surgeIn: 2, surgeDir: 1, lean: -1, reelHeld: true,
    };
    game.rodBend = 0.78;
    game.reelSpin = 2.4;
    for (let i = 0; i < 26; i++) {
      game.particles.push({
        kind: 'drop', x: 618 + (i * 37 % 90) - 45, y: SURFACE_Y - (i * 53 % 74),
        vx: 0, vy: 0, r: 2 + (i % 3), life: 0.95,
      });
    }
    game.particles.push({ kind: 'ring', x: 618, y: SURFACE_Y, r: 64, vr: 0, life: 0.8 });
    game.particles.push({ kind: 'ring', x: 618, y: SURFACE_Y, r: 34, vr: 0, life: 0.9 });
    game.say('The Aurora Kingfish surges for deep water!', 99);
    return;
  }
  if (name === 'ledger') {
    game.state = 'ledger';
    game.prevState = 'aim';
    game.day = 0.93;                        // late dusk behind the panel
    game.coins = 318; game.earned = 512; game.caughtCount = 14;
    game.escaped = 3; game.perfects = 4; game.bestStreak = 5; game.streak = 2;
    game.upgrades = { rod: 2, line: 1, bait: 1, lantern: 1 };
    stockLog(game, [['minnow', 3, 15], ['perch', 2, 23], ['dace', 2, 25], ['carp', 2, 40],
      ['trout', 1, 34], ['bream', 1, 31], ['pike', 1, 58], ['koi', 1, 44], ['catfish', 1, 66]]);
    game.bestCatch = { sp: SPECIES[8], cm: 66, kg: 5.9, value: 118, isNew: false };
    game.bobber = null;
  }
}
