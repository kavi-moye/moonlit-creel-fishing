// The fishing itself: casting, waiting, reading the bobber, and the fight.
// Pure simulation — render.js paints whatever state this produces.

import { Rng, clamp, lerp } from './rng.js';
import { SPECIES_BY_ID, SPOTS, gearTier, watchAt } from './species.js';

export const WORLD = {
  width: 1280,
  height: 800,
  surfaceY: 472,     // where air meets water
  floorY: 762,       // lake bed
  dockX: 236,        // angler stands here
  dockY: 462,
  waterLeft: 292,
  waterRight: 1252,
};

export function spotCenterX(spot) {
  return lerp(WORLD.waterLeft, WORLD.waterRight, spot.x);
}

export function depthToY(depth, spot) {
  const span = (WORLD.floorY - WORLD.surfaceY) * (spot ? spot.depthScale : 1);
  return WORLD.surfaceY + 14 + depth * (span - 26);
}

export class Fish {
  constructor(rng, speciesId, spot) {
    this.species = SPECIES_BY_ID[speciesId];
    this.spot = spot;
    const s = this.species;
    const sizeT = clamp(0.5 + rng.bell() * 0.55, 0, 1);
    this.lengthCm = Math.round(lerp(s.lengthCm[0], s.lengthCm[1], sizeT));
    this.weightKg = Math.round(lerp(s.weightKg[0], s.weightKg[1], sizeT ** 1.35) * 100) / 100;
    this.depth = rng.range(s.depth[0], s.depth[1]);
    this.x = spotCenterX(spot) + rng.range(-190, 190);
    this.dir = rng.chance(0.5) ? 1 : -1;
    this.speed = rng.range(9, 22) * (0.7 + s.fight * 0.3);
    this.phase = rng.range(0, Math.PI * 2);
    this.mood = 'cruise'; // cruise | curious | nibbling | hooked | fleeing
    this.stamina = 1;
    this.runDir = 1;
    this.runTimer = 0;
    this.burst = 0;
  }

  get y() {
    return depthToY(this.depth, this.spot) + Math.sin(this.phase) * 5;
  }

  get pixelLength() {
    return 20 + this.lengthCm * 0.58;
  }

  update(dt, rng) {
    this.phase += dt * (2.2 + this.speed * 0.05);
    if (this.mood === 'cruise') {
      this.x += this.dir * this.speed * dt;
      const c = spotCenterX(this.spot);
      if (this.x < c - 260) this.dir = 1;
      if (this.x > c + 260) this.dir = -1;
      if (rng.chance(dt * 0.05)) this.dir *= -1;
      this.depth = clamp(
        this.depth + Math.sin(this.phase * 0.37) * dt * 0.012,
        this.species.depth[0], this.species.depth[1]);
    }
  }
}

export class Fishing {
  constructor(save, seedText) {
    this.save = save;
    this.rng = new Rng(seedText || 'moonlit-creel');
    this.spotIndex = 1; // Lantern Jetty
    this.state = 'aim'; // aim|charging|casting|waiting|bite|fighting|landed|lost
    this.aimX = spotCenterX(SPOTS[1]);
    this.charge = 0;
    this.chargeDir = 1;
    this.bobber = null;      // {x, y, vx, vy, splash}
    this.hooked = null;      // Fish
    this.interested = null;  // Fish approaching the bait
    this.waitTimer = 0;
    this.nibbleTimer = 0;
    this.biteTimer = 0;
    this.bobberDip = 0;      // 0 floating .. 1 pulled under
    this.tension = 0;
    this.lineOut = 0;        // metres of line between rod and fish
    this.lean = 0;           // -1 left .. 1 right, player input
    this.message = '';
    this.messageTimer = 0;
    this.lastCatch = null;
    this.ripples = [];
    this.splashes = [];
    this.nightT = 0.08;      // 0 dusk .. 1 dawn
    this.castCount = 0;
    this.school = [];
    this.restockSchool();
  }

  get spot() {
    return SPOTS[this.spotIndex];
  }

  get watch() {
    return watchAt(this.nightT);
  }

  restockSchool() {
    // Ambient fish for every spot, so the water is never empty.
    this.school = [];
    for (const spot of SPOTS) {
      const n = 4;
      for (let i = 0; i < n; i++) {
        const id = this.rng.weighted(spot.table);
        this.school.push(new Fish(this.rng, id, spot));
      }
    }
  }

  setSpot(index) {
    if (index === this.spotIndex) return;
    if (!['aim', 'landed', 'lost'].includes(this.state)) return;
    this.spotIndex = clamp(index, 0, SPOTS.length - 1);
    this.aimX = spotCenterX(this.spot);
    this.state = 'aim';
    this.say(`${this.spot.name} — ${this.spot.note}`);
  }

  say(text, seconds = 3.2) {
    this.message = text;
    this.messageTimer = seconds;
  }

  // --- casting -------------------------------------------------------------
  startCharge() {
    if (this.state !== 'aim') return;
    this.state = 'charging';
    this.charge = 0;
    this.chargeDir = 1;
  }

  releaseCast() {
    if (this.state !== 'charging') return;
    const rod = gearTier(this.save, 'rod');
    const power = clamp(this.charge, 0.08, 1);
    const reach = (this.aimX - WORLD.dockX) * (0.45 + power * 0.75) * rod.power;
    const targetX = clamp(WORLD.dockX + reach, WORLD.waterLeft + 24, WORLD.waterRight - 16);
    const flight = 0.85 + power * 0.55;
    this.bobber = {
      x: WORLD.dockX + 46, y: WORLD.dockY - 118,
      vx: (targetX - (WORLD.dockX + 46)) / flight,
      vy: -330 - power * 190,
      landed: false,
    };
    this.state = 'casting';
    this.castCount += 1;
    this.events?.cast?.(power);
  }

  landBobber() {
    const b = this.bobber;
    b.landed = true;
    b.y = WORLD.surfaceY;
    this.addRipple(b.x, 1);
    this.events?.plop?.(false);
    this.state = 'waiting';
    this.bobberDip = 0;
    // How long until something finds the bait: bait, lantern, watch and
    // landing near the spot's heart all shorten the wait.
    const bait = gearTier(this.save, 'bait').allure;
    const glow = gearTier(this.save, 'lantern').glow;
    const offHeart = Math.abs(b.x - spotCenterX(this.spot)) / 320;
    const base = this.rng.range(3.2, 8.5);
    this.waitTimer = base / (bait * 0.72 + glow * 0.28) / this.watch.bite * (1 + offHeart * 0.8);
    this.nibbleTimer = this.waitTimer * this.rng.range(0.35, 0.6);
    this.interested = null;
  }

  summonFish() {
    // A fish leaves the school (or arrives) to inspect the bait. Landing
    // far from the heart skews the table toward the small and bold.
    const offHeart = Math.abs(this.bobber.x - spotCenterX(this.spot)) / 320;
    const table = this.spot.table.map(([id, w]) => {
      const s = SPECIES_BY_ID[id];
      const boldness = s.curiosity ** (1 + offHeart * 2.2);
      return [id, w * boldness];
    });
    const id = this.rng.weighted(table);
    const fish = new Fish(this.rng, id, this.spot);
    fish.x = this.bobber.x + this.rng.pick([-1, 1]) * this.rng.range(150, 260);
    fish.depth = clamp(fish.depth, 0.15, 0.95);
    fish.mood = 'curious';
    this.interested = fish;
    this.school.push(fish);
    return fish;
  }

  // --- the bite ------------------------------------------------------------
  strike() {
    if (this.state === 'bite') {
      const fish = this.interested;
      fish.mood = 'hooked';
      fish.stamina = 1;
      this.hooked = fish;
      this.interested = null;
      this.state = 'fighting';
      this.lineOut = Math.max(6, (fish.x - WORLD.dockX) / 26);
      this.tension = 0.35;
      this.events?.strike?.();
      this.say('Hooked! Hold to reel — ease off when the line screams.', 2.6);
      return true;
    }
    if (this.state === 'waiting') {
      // Struck at shadows: the interested fish bolts.
      if (this.interested) {
        this.interested.mood = 'fleeing';
        this.interested = null;
      }
      this.waitTimer = Math.max(this.waitTimer, this.rng.range(2.5, 5));
      this.nibbleTimer = this.waitTimer * 0.5;
      this.bobberDip = 0.25;
      this.say('Too soon — you struck at a nibble.', 2.2);
      this.events?.nibble?.();
    }
    return false;
  }

  reelIn() {
    // Player reels the bobber back with nothing on.
    if (this.state !== 'waiting' && this.state !== 'bite') return;
    if (this.interested) this.interested.mood = 'cruise';
    this.interested = null;
    this.bobber = null;
    this.state = 'aim';
    this.say('Reeled in. Cast again when ready.', 2);
  }

  // --- the fight -----------------------------------------------------------
  updateFight(dt, reeling) {
    const fish = this.hooked;
    const line = gearTier(this.save, 'line');
    const strength = fish.species.fight * (0.65 + fish.weightKg / 9);
    fish.runTimer -= dt;
    if (fish.runTimer <= 0) {
      fish.runTimer = this.rng.range(0.9, 2.4);
      fish.runDir = this.rng.pick([-1, 1]);
      fish.burst = this.rng.chance(0.55) ? this.rng.range(0.5, 1) : 0;
      if (fish.burst > 0.7 && fish.species.id === 'trout') {
        this.addSplash(fish.x, 1.4);
        this.events?.splash?.();
      }
    }
    const tired = 1 - fish.stamina * 0.55;
    const pull = strength * (0.34 + fish.burst * 0.75) * tired;
    // Leaning against the run bleeds tension; leaning with it invites slack.
    const leanHelp = -this.lean * fish.runDir * 0.16;
    if (reeling) {
      this.tension += (pull + 0.34 + leanHelp) * dt * 1.15;
      this.lineOut -= dt * (2.6 + (1 - pull) * 2.2) * (this.tension > 0.92 ? 0.25 : 1);
      fish.stamina -= dt * (0.05 + this.tension * 0.075) / strength;
      this.events?.reel?.(this.tension);
    } else {
      this.tension -= dt * 0.85;
      this.lineOut += dt * pull * 3.4;
      fish.stamina = Math.min(1, fish.stamina + dt * 0.016);
    }
    this.tension = clamp(this.tension, 0, 1.25);
    this.events?.creak?.(this.tension);
    fish.x += fish.runDir * (14 + fish.burst * 66) * strength * dt;
    fish.x = clamp(fish.x, WORLD.waterLeft + 30, WORLD.waterRight - 20);
    fish.depth = clamp(fish.depth + Math.sin(fish.phase * 1.7) * dt * 0.05, 0.06, 0.98);
    if (this.rng.chance(dt * (1.5 + fish.burst * 4))) this.addRipple(fish.x, 0.7);

    const snapAt = 1.02 * line.strength ** 0.55;
    if (this.tension >= snapAt) {
      this.loseFish('The line snapped! A stronger line would have held.', true);
      return;
    }
    if (this.lineOut > 46) {
      this.loseFish('It ran the spool bare and was gone into the dark.', false);
      return;
    }
    if (this.lineOut <= 1.6) {
      this.landFish();
    }
  }

  landFish() {
    const fish = this.hooked;
    this.hooked = null;
    this.bobber = null;
    this.state = 'landed';
    this.lastCatch = fish;
    this.addSplash(WORLD.dockX + 70, 1.6);
    this.events?.splash?.();
    this.events?.landed?.(fish.species.rarity === 'rare' || fish.species.rarity === 'legendary');
    this.onCatch?.(fish);
    // The school shuffles: a fresh fish takes the landed one's place.
    this.school = this.school.filter((f) => f !== fish);
    this.school.push(new Fish(this.rng, this.rng.weighted(this.spot.table), this.spot));
  }

  loseFish(text, snapped) {
    if (this.hooked) {
      this.hooked.mood = 'fleeing';
      this.hooked = null;
    }
    this.bobber = null;
    this.state = 'lost';
    this.say(text, 3.4);
    if (snapped) this.events?.snapped?.();
    this.onLost?.(text);
  }

  backToAim() {
    if (this.state === 'landed' || this.state === 'lost') {
      this.state = 'aim';
      this.lastCatch = null;
    }
  }

  // --- helpers -------------------------------------------------------------
  addRipple(x, scale) {
    this.ripples.push({ x, r: 4, alpha: 0.55, scale });
    if (this.ripples.length > 40) this.ripples.shift();
  }

  addSplash(x, scale) {
    const drops = [];
    for (let i = 0; i < 26 * scale; i++) {
      drops.push({
        x: x + this.rng.range(-14, 14) * scale,
        y: WORLD.surfaceY,
        vx: this.rng.range(-70, 70) * scale,
        vy: this.rng.range(-260, -90) * scale,
      });
    }
    this.splashes.push({ drops });
  }

  // --- main tick -----------------------------------------------------------
  update(dt, input) {
    this.nightT = (this.nightT + dt / 720) % 1; // a night lasts ~12 minutes
    if (this.messageTimer > 0) this.messageTimer -= dt;
    this.lean = input.lean;

    for (const fish of this.school) {
      if (fish !== this.hooked && fish !== this.interested) fish.update(dt, this.rng);
      if (fish.mood === 'fleeing') {
        fish.x += fish.dir * 190 * dt;
        fish.phase += dt * 9;
        if (fish.x < WORLD.waterLeft - 80 || fish.x > WORLD.waterRight + 80) fish.mood = 'cruise';
      }
    }
    this.ripples = this.ripples.filter((r) => (r.alpha -= dt * 0.5) > 0);
    for (const r of this.ripples) r.r += dt * 46 * r.scale;
    for (const splash of this.splashes) {
      for (const d of splash.drops) {
        d.vy += 780 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
      }
      splash.drops = splash.drops.filter((d) => d.y < WORLD.surfaceY + 6);
    }
    this.splashes = this.splashes.filter((s) => s.drops.length > 0);

    switch (this.state) {
      case 'charging': {
        this.charge += this.chargeDir * dt * 0.85;
        if (this.charge >= 1) { this.charge = 1; this.chargeDir = -1; }
        if (this.charge <= 0) { this.charge = 0; this.chargeDir = 1; }
        break;
      }
      case 'casting': {
        const b = this.bobber;
        b.vy += 620 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y >= WORLD.surfaceY && b.vy > 0) this.landBobber();
        break;
      }
      case 'waiting': {
        this.waitTimer -= dt;
        this.nibbleTimer -= dt;
        this.bobberDip = Math.max(0, this.bobberDip - dt * 2.4);
        if (!this.interested && this.waitTimer < 2.6) this.summonFish();
        if (this.interested) {
          const f = this.interested;
          f.phase += dt * 3.4;
          const targetDepth = 0.16;
          f.depth = lerp(f.depth, targetDepth, dt * 0.7);
          const dx = this.bobber.x - f.x;
          f.dir = dx >= 0 ? 1 : -1;
          f.x += clamp(dx, -1, 1) * Math.min(Math.abs(dx), 52 * dt);
          if (this.nibbleTimer <= 0 && Math.abs(dx) < 90) {
            this.bobberDip = this.rng.range(0.35, 0.7);
            this.addRipple(this.bobber.x, 0.55);
            this.events?.nibble?.();
            this.nibbleTimer = this.rng.range(0.7, 1.8);
          }
        }
        if (this.waitTimer <= 0 && this.interested) {
          this.state = 'bite';
          // Keener bait and bolder fish give a longer strike window.
          const bait = gearTier(this.save, 'bait').allure;
          this.biteTimer = (0.85 + bait * 0.28) * (0.7 + this.interested.species.curiosity * 0.6);
          this.bobberDip = 1;
          this.addRipple(this.bobber.x, 1.1);
          this.events?.plop?.(true);
        }
        break;
      }
      case 'bite': {
        this.biteTimer -= dt;
        this.bobberDip = 1;
        if (this.biteTimer <= 0) {
          if (this.interested) this.interested.mood = 'fleeing';
          this.interested = null;
          this.state = 'waiting';
          this.waitTimer = this.rng.range(3, 6.5);
          this.nibbleTimer = this.waitTimer * 0.5;
          this.say('It felt the hook and spat the bait. Wait for the next.', 2.6);
        }
        break;
      }
      case 'fighting': {
        this.hooked.phase += dt * 6;
        this.updateFight(dt, input.reeling);
        break;
      }
      default:
        break;
    }
  }
}
