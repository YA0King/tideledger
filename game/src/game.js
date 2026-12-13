// Core simulation: one fishing day from dawn to dusk. Cast, wait for the
// bite, hook inside the window, then fight the fish on a tension line —
// reel while it rests, ease off while it surges, lean against its runs.
import { Rng, clamp, lerp } from './rng.js';
import { SPECIES, UPGRADES } from './species.js';
import { SURFACE_Y, DOCK_X, ANGLER } from './art.js';

export const DAY_SECONDS = 360;      // six real minutes of daylight
export const TARGET_COINS = 650;     // what the day is worth if it goes well

export class Game {
  constructor(seed = 1) {
    this.rng = new Rng(seed);
    this.seed = seed;
    this.reset();
  }

  reset() {
    this.state = 'title';            // title|aim|charge|cast|wait|bite|fight|caught|ledger|dayend
    this.prevState = 'aim';
    this.time = 0;
    this.day = 0.02;                 // 0 dawn .. 1 dusk
    this.paused = false;
    this.coins = 25;
    this.earned = 0;
    this.caughtCount = 0;
    this.escaped = 0;
    this.snapped = 0;
    this.perfects = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.bestCatch = null;
    this.log = {};                   // species id -> {count, bestCm}
    this.upgrades = { rod: 0, line: 0, bait: 0, lantern: 0 };
    this.aimAngle = -0.62;           // radians from horizontal
    this.power = 0;
    this.powerDir = 1;
    this.bobber = null;              // {x,y,vx,vy,landed}
    this.hooked = null;              // the fish entity on the line
    this.biteTimer = 0;
    this.biteWindow = 0;
    this.nibbles = 0;
    this.fight = null;               // {distance,tension,stamina,surge,surgeIn,lean}
    this.lastCatch = null;
    this.catchTimer = 0;
    this.message = '';
    this.messageTimer = 0;
    this.particles = [];
    this.floaters = [];              // rising text
    this.reelSpin = 0;
    this.rodBend = 0;
    this.castAnim = 0;
    this.shake = 0;
    this.fish = [];
    for (let i = 0; i < 15; i++) this.fish.push(this.spawnFish(true));
    this.leaper = null;
    this.leapIn = this.rng.range(2, 5);
  }

  // ---- derived stats from upgrades ----
  get maxCast() { return 560 + this.upgrades.rod * 95; }
  get reelSpeed() { return 7.2 + this.upgrades.rod * 1.7; }        // metres/sec
  get tensionCap() { return 100 + this.upgrades.line * 26; }
  get biteSpeed() { return 1 + this.upgrades.bait * 0.34; }
  get rareBoost() { return 1 + this.upgrades.bait * 0.55; }
  get duskBonus() { return 1 + this.upgrades.lantern * 0.22; }
  get isDusk() { return this.day > 0.78 || this.day < 0.1; }
  phaseName() {
    if (this.day < 0.14) return 'Dawn';
    if (this.day < 0.38) return 'Morning';
    if (this.day < 0.62) return 'Midday';
    if (this.day < 0.84) return 'Afternoon';
    return 'Dusk';
  }
  logFound() { return Object.keys(this.log).length; }

  spawnFish(anywhere = false) {
    const sp = this.rollSpecies();
    const depthY = SURFACE_Y + 26 + lerp(sp.depth[0], sp.depth[1], this.rng.next()) * (720 - SURFACE_Y - 90);
    const dir = this.rng.chance(0.5) ? 1 : -1;
    return {
      sp,
      x: anywhere ? this.rng.range(360, 1220) : (dir > 0 ? 330 : 1250),
      y: depthY,
      homeY: depthY,
      dir,
      size: Math.min(158, lerp(sp.size[0], sp.size[1], this.rng.next()) * 1.62),
      speed: this.rng.range(14, 34) * (sp.long ? 0.8 : 1),
      phase: this.rng.range(0, Math.PI * 2),
      interest: 0,
      state: 'swim',       // swim|approach|nibble|hooked|flee
      fleeTimer: 0,
    };
  }

  rollSpecies() {
    const list = SPECIES.map((sp) => {
      let w = sp.weight;
      const rare = sp.rarity === 'Rare' || sp.rarity === 'Epic' || sp.rarity === 'Legendary';
      if (rare) w *= this.rareBoost * (this.isDusk ? 1.9 : 1);
      if (sp.id === 'king' && !this.isDusk) w *= 0.25;
      return { sp, weight: w };
    });
    return this.rng.weighted(list).sp;
  }

  say(text, seconds = 2.6) { this.message = text; this.messageTimer = seconds; }

  splash(x, big = false) {
    const n = big ? 34 : 16;
    for (let i = 0; i < n; i++) {
      this.particles.push({
        kind: 'drop', x: x + this.rng.range(-8, 8), y: SURFACE_Y,
        vx: this.rng.range(-70, 70), vy: this.rng.range(-230, -70) * (big ? 1.35 : 1),
        r: this.rng.range(1.6, 3.6), life: this.rng.range(0.5, 1),
      });
    }
    this.particles.push({ kind: 'ring', x, y: SURFACE_Y, r: 8, vr: big ? 130 : 80, life: 0.9 });
  }

  floater(x, y, text, color = '#ffd166', size = 26) {
    this.floaters.push({ x, y, text, color, size, life: 1.6 });
  }

  // ---- player actions (called from input) ----
  startDay() {
    if (this.state !== 'title' && this.state !== 'dayend') return;
    const seed = this.seed;
    this.reset();
    this.seed = seed;
    this.state = 'aim';
    this.say('Aim with the mouse or ↑ ↓ — hold SPACE to charge your cast', 4);
  }

  beginCharge() {
    if (this.state !== 'aim') return;
    this.state = 'charge';
    this.power = 0; this.powerDir = 1;
  }

  // Aim matters: a higher arc (aimAngle toward -1.15) carries the cast
  // farther for the same charge, and far water genuinely hides rarer fish.
  castDistance(power) {
    const arc = clamp((-this.aimAngle - 0.18) / 0.97, 0, 1);
    return (130 + (power / 100) * this.maxCast) * (0.82 + arc * 0.36);
  }

  releaseCast(sound) {
    if (this.state !== 'charge') return;
    const dist = this.castDistance(this.power);
    const targetX = clamp(DOCK_X + dist, 360, 1236);
    const fromX = ANGLER.x + 150, fromY = ANGLER.y - 190;
    const flight = 0.85 + this.power / 160;
    this.bobber = {
      x: fromX, y: fromY,
      vx: (targetX - fromX) / flight,
      vy: (SURFACE_Y - fromY) / flight - 0.5 * 620 * flight,
      landed: false, targetX,
    };
    this.state = 'cast';
    this.castAnim = 1;
    sound.cast();
  }

  pressHook(sound) {
    if (this.state === 'bite') {
      const perfect = this.biteWindow > 0.62;
      this.hooked.state = 'hooked';
      const startDist = clamp((this.bobber.x - DOCK_X) / 26, 6, 34);
      this.fight = {
        distance: startDist, startDistance: startDist,
        tension: perfect ? 22 : 38,
        stamina: 55 + this.hooked.sp.fight * 55,
        surge: 0, surgeIn: this.rng.range(1.2, 2.4), surgeDir: 1,
        lean: 0, reelHeld: false,
      };
      if (perfect) {
        this.perfects++;
        this.floater(this.bobber.x, SURFACE_Y - 70, 'PERFECT HOOK!', '#ffd166', 30);
      }
      this.state = 'fight';
      this.splash(this.bobber.x, true);
      sound.hook(); sound.splash(true);
      this.say('Hold SPACE to reel — ease off when it surges!', 3);
    } else if (this.state === 'wait') {
      // Striking at shadows scares the curious fish away.
      this.say('Too soon — that was only a nibble', 1.8);
      this.scareFish();
      this.endCast();
      sound.escape();
    }
  }

  scareFish() {
    for (const f of this.fish) {
      if (f.state === 'approach' || f.state === 'nibble') {
        f.state = 'flee'; f.fleeTimer = 2.2; f.dir = f.x < 800 ? -1 : 1;
      }
    }
  }

  endCast() {
    this.bobber = null;
    this.hooked = null;
    this.fight = null;
    // No fish keeps circling a bait that is no longer there.
    for (const f of this.fish) {
      if (f.state === 'approach' || f.state === 'nibble') f.state = 'swim';
    }
    if (this.state !== 'dayend') this.state = 'aim';
  }

  openLedger() {
    if (['aim', 'caught'].includes(this.state)) {
      this.prevState = this.state === 'caught' ? 'aim' : this.state;
      this.state = 'ledger';
    }
  }
  closeLedger() { if (this.state === 'ledger') this.state = this.prevState; }

  buy(index, sound) {
    const up = UPGRADES[index];
    if (!up) return;
    const level = this.upgrades[up.id];
    if (level >= 3) { sound.denied(); return; }
    const cost = up.costs[level];
    if (this.coins < cost) { sound.denied(); this.say(`Not enough coins for ${up.name}`, 1.8); return; }
    this.coins -= cost;
    this.upgrades[up.id]++;
    sound.buy();
    this.say(`${up.name} upgraded to level ${level + 1}`, 2.2);
  }

  landFish(sound) {
    const f = this.hooked;
    const cm = Math.round(f.size / 1.62);
    const sizeFrac = clamp((cm - f.sp.size[0]) / (f.sp.size[1] - f.sp.size[0]), 0, 1);
    let value = Math.round(f.sp.value * (0.65 + sizeFrac * 0.9));
    if (this.isDusk) value = Math.round(value * this.duskBonus);
    if (this.streak >= 3) value = Math.round(value * 1.15);
    const isNew = !this.log[f.sp.id];
    const entry = this.log[f.sp.id] || { count: 0, bestCm: 0 };
    entry.count++; entry.bestCm = Math.max(entry.bestCm, cm);
    this.log[f.sp.id] = entry;
    this.coins += value; this.earned += value;
    this.caughtCount++;
    this.streak++; this.bestStreak = Math.max(this.bestStreak, this.streak);
    const record = { sp: f.sp, cm, kg: +(Math.pow(cm / 38, 2.6) * 1.4).toFixed(1), value, isNew };
    if (!this.bestCatch || value > this.bestCatch.value) this.bestCatch = record;
    this.lastCatch = record;
    this.state = 'caught';
    this.catchTimer = 0;
    this.splash(DOCK_X + 46, true);
    for (let i = 0; i < 12; i++) {
      this.particles.push({
        kind: 'coin', x: DOCK_X + 40, y: SURFACE_Y - 60,
        vx: this.rng.range(-40, 130), vy: this.rng.range(-260, -120),
        spin: this.rng.range(0, 6), life: 1.1,
      });
    }
    sound.fanfare(f.sp.rarity === 'Epic' || f.sp.rarity === 'Legendary');
    sound.coin();
    // The caught fish leaves the lake; a fresh one drifts in.
    this.fish = this.fish.filter((other) => other !== f);
    for (const other of this.fish) {
      if (other.state === 'approach' || other.state === 'nibble') other.state = 'swim';
    }
    this.fish.push(this.spawnFish());
    this.hooked = null; this.fight = null; this.bobber = null;
  }

  loseFish(reason, sound) {
    this.escaped++;
    this.streak = 0;
    if (reason === 'snap') {
      this.snapped++;
      this.say('The line snapped! Ease off during a surge', 3);
      sound.snap();
    } else {
      this.say('It shook the hook and slipped away…', 2.6);
      sound.escape();
    }
    if (this.hooked) {
      this.hooked.state = 'flee'; this.hooked.fleeTimer = 3;
      this.hooked.dir = 1;
      this.splash(this.hooked.x, true);
    }
    this.shake = 0.35;
    this.endCast();
  }

  // ---- per-frame update ----
  update(dt, input, sound) {
    this.time += dt;
    if (this.messageTimer > 0) this.messageTimer -= dt;
    if (this.shake > 0) this.shake -= dt;
    this.castAnim = Math.max(0, this.castAnim - dt * 2.2);
    this.updateParticles(dt);
    this.updateFish(dt);
    this.updateLeaper(dt, sound);
    if (this.paused || this.state === 'title' || this.state === 'dayend') return;

    // Daylight drains except while reading the ledger.
    if (this.state !== 'ledger') {
      this.day += dt / DAY_SECONDS;
      if (this.day >= 1) {
        this.day = 1;
        this.state = 'dayend';
        sound.fanfare(this.earned >= TARGET_COINS);
        return;
      }
    }

    switch (this.state) {
      case 'aim': {
        if (input.up) this.aimAngle = clamp(this.aimAngle - dt * 0.9, -1.15, -0.18);
        if (input.down) this.aimAngle = clamp(this.aimAngle + dt * 0.9, -1.15, -0.18);
        this.rodBend = lerp(this.rodBend, 0.06, dt * 6);
        break;
      }
      case 'charge': {
        this.power += this.powerDir * dt * 118;
        if (this.power >= 100) { this.power = 100; this.powerDir = -1; }
        if (this.power <= 0) { this.power = 0; this.powerDir = 1; }
        this.rodBend = 0.1 + (this.power / 100) * 0.3;
        break;
      }
      case 'cast': {
        const b = this.bobber;
        b.vy += 620 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.y >= SURFACE_Y) {
          b.y = SURFACE_Y; b.landed = true;
          this.state = 'wait';
          this.biteTimer = this.rng.range(2.6, 6.4) / this.biteSpeed;
          this.nibbles = 0;
          this.splash(b.x);
          sound.splash();
          this.attractFish();
          this.say('Watch the bobber… strike when it plunges!', 2.6);
        }
        break;
      }
      case 'wait': {
        this.biteTimer -= dt;
        const curious = this.fish.find((f) => f.state === 'approach' || f.state === 'nibble');
        if (curious && this.biteTimer < 1.1 && curious.state === 'approach') {
          curious.state = 'nibble';
        }
        if (this.biteTimer <= 0) {
          // The nearest curious fish commits; if none came, one is summoned
          // from the depths so a patient cast is never wasted.
          let f = curious;
          if (!f) {
            f = this.spawnFish();
            f.x = this.bobber.x + 130; f.y = SURFACE_Y + 90; f.dir = -1;
            this.fish.push(f);
          }
          this.hooked = f;
          f.state = 'nibble';
          this.state = 'bite';
          this.biteWindow = 0.85;
          this.splash(this.bobber.x);
          sound.bite();
        }
        this.rodBend = lerp(this.rodBend, 0.12, dt * 5);
        break;
      }
      case 'bite': {
        this.biteWindow -= dt;
        if (this.biteWindow <= 0) {
          this.say('It stole the bait… strike faster next time', 2.4);
          this.streak = 0;
          this.scareFish();
          this.endCast();
          sound.escape();
        }
        break;
      }
      case 'fight': this.updateFight(dt, input, sound); break;
      case 'caught': {
        this.catchTimer += dt;
        this.rodBend = lerp(this.rodBend, 0.05, dt * 5);
        break;
      }
      default: break;
    }
  }

  attractFish() {
    // One or two fish notice the splash and drift over to inspect the bait.
    // A long cast lands over deep water: the fish that answers is re-rolled
    // with a rarity bonus, so far water really does hide rarer fish.
    const sorted = [...this.fish].sort((a, b) =>
      Math.abs(a.x - this.bobber.x) - Math.abs(b.x - this.bobber.x));
    const count = this.rng.chance(0.4) ? 2 : 1;
    const far = this.bobber.x > 900;
    for (let i = 0; i < count && i < sorted.length; i++) {
      const f = sorted[i];
      if (far && i === 0) {
        const savedBoost = this.upgrades.bait;
        this.upgrades.bait = Math.min(3, savedBoost + 2);
        f.sp = this.rollSpecies();
        this.upgrades.bait = savedBoost;
        f.size = Math.min(158, lerp(f.sp.size[0], f.sp.size[1], this.rng.next()) * 1.62);
      }
      f.state = 'approach';
    }
  }

  updateFight(dt, input, sound) {
    const f = this.fight, fish = this.hooked;
    const strength = fish.sp.fight;
    // Surge cycle: telegraphed runs where reeling is dangerous.
    f.surgeIn -= dt;
    if (f.surge > 0) {
      f.surge -= dt;
    } else if (f.surgeIn <= 0) {
      f.surge = this.rng.range(0.9, 1.7);
      f.surgeIn = this.rng.range(1.6, 3.2) / Math.max(0.6, strength);
      f.surgeDir = this.rng.chance(0.5) ? -1 : 1;
      this.splash(fish.x, true);
      sound.splash(true);
    }
    const surging = f.surge > 0;
    // Leaning against the run (A/D or ←/→) bleeds tension.
    f.lean = (input.left ? -1 : 0) + (input.right ? 1 : 0);
    const countering = surging && f.lean === -f.surgeDir;

    f.reelHeld = !!input.reel;
    if (f.reelHeld) {
      const gain = this.reelSpeed * (surging ? 0.34 : 1) * (f.stamina <= 0 ? 1.5 : 1);
      f.distance -= gain * dt;
      f.tension += (surging ? 46 : 17) * strength * (countering ? 0.45 : 1) * dt;
      f.stamina -= (surging ? 3.2 : 8.5) * dt;
      this.reelSpin += dt * 17;
      if (this.rng.chance(dt * 9)) sound.reelTick();
      if (f.tension > this.tensionCap * 0.78 && this.rng.chance(dt * 3)) sound.strain();
    } else {
      f.tension -= 34 * dt;
      f.distance += (surging ? 2.6 * strength : 0.55) * dt;
      f.stamina += 2.4 * dt;
    }
    if (countering) f.tension -= 13 * dt;
    f.tension = clamp(f.tension, 0, this.tensionCap + 30);
    f.stamina = clamp(f.stamina, 0, 55 + strength * 55);
    f.distance = clamp(f.distance, 0, f.startDistance + 14);
    this.rodBend = clamp(0.18 + (f.tension / this.tensionCap) * 0.82, 0, 1);

    // The fish rides the line: nearer and higher as distance closes.
    const frac = clamp(f.distance / f.startDistance, 0, 1);
    fish.x = DOCK_X + 60 + frac * (this.bobber.x - DOCK_X - 60) + (surging ? f.surgeDir * 26 : 0);
    fish.y = SURFACE_Y + 16 + frac * 120 + Math.sin(this.time * 7) * 7;
    fish.dir = surging ? f.surgeDir : -1;
    if (this.rng.chance(dt * (surging ? 7 : 2.4))) this.splash(fish.x, surging);

    if (f.tension >= this.tensionCap) { this.loseFish('snap', sound); return; }
    if (f.distance >= f.startDistance + 13.5) { this.loseFish('escape', sound); return; }
    if (f.distance <= 0.4) this.landFish(sound);
  }

  updateFish(dt) {
    for (const f of this.fish) {
      if (f.state === 'hooked') continue;
      if (f.state === 'flee') {
        f.fleeTimer -= dt;
        f.x += f.dir * 190 * dt;
        f.y += (f.homeY - f.y) * dt * 2;
        if (f.fleeTimer <= 0) f.state = 'swim';
      } else if ((f.state === 'approach' || f.state === 'nibble') && this.bobber) {
        const tx = this.bobber.x + (f.state === 'nibble' ? 26 : 74);
        const ty = SURFACE_Y + (f.state === 'nibble' ? 30 : 62);
        const dx = tx - f.x, dy = ty - f.y;
        const dist = Math.hypot(dx, dy) || 1;
        const speed = f.state === 'nibble' ? 46 : 68;
        if (dist > 6) { f.x += (dx / dist) * speed * dt; f.y += (dy / dist) * speed * dt; }
        f.dir = dx >= 0 ? 1 : -1;
        if (f.state === 'nibble' && this.rng.chance(dt * 1.4)) {
          this.particles.push({ kind: 'ring', x: this.bobber.x, y: SURFACE_Y, r: 5, vr: 46, life: 0.7 });
        }
      } else {
        f.x += f.dir * f.speed * dt;
        f.y = f.homeY + Math.sin(this.time * 0.8 + f.phase) * 13;
        if (f.x > 1246) f.dir = -1;
        if (f.x < 344) f.dir = 1;
      }
      f.x = clamp(f.x, 326, 1258);
      f.y = clamp(f.y, SURFACE_Y + 18, 690);
    }
    // Keep the lake stocked.
    while (this.fish.length < 15) this.fish.push(this.spawnFish());
  }

  updateLeaper(dt, sound) {
    if (this.leaper) {
      const l = this.leaper;
      l.t += dt / l.dur;
      if (l.t >= 1) { this.splash(l.x1, true); this.leaper = null; this.leapIn = this.rng.range(3, 8); }
      return;
    }
    this.leapIn -= dt;
    if (this.leapIn <= 0 && this.state !== 'ledger') {
      const sp = this.rollSpecies();
      this.leaper = {
        sp, t: 0, dur: 0.95,
        x0: this.rng.range(560, 1080), size: lerp(sp.size[0], sp.size[1], 0.7) * 1.9,
      };
      this.leaper.x1 = this.leaper.x0 + this.rng.range(90, 170);
      this.splash(this.leaper.x0, true);
      if (sound) sound.splash();
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= dt * (p.kind === 'ring' ? 1.1 : 0.85);
      if (p.kind === 'drop' || p.kind === 'coin' || p.kind === 'spark') {
        p.vy += 560 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.spin !== undefined) p.spin += dt * 11;
      } else if (p.kind === 'ring') {
        p.r += p.vr * dt;
      }
    }
    this.particles = this.particles.filter((p) => p.life > 0 && p.y < 730);
    for (const fl of this.floaters) { fl.y -= 34 * dt; fl.life -= dt; }
    this.floaters = this.floaters.filter((fl) => fl.life > 0);
  }

  grade() {
    const score = this.earned + this.logFound() * 45 + this.perfects * 12;
    if (score >= 1150) return 'S';
    if (score >= 850) return 'A';
    if (score >= 560) return 'B';
    if (score >= 320) return 'C';
    return 'D';
  }
}
