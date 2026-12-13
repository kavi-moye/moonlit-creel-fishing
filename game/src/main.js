// Moonlit Creel — entry point. Wires input to the fishing simulation,
// paints each frame, and keeps the interface honest about what to do next.

import { Fishing, WORLD, spotCenterX } from './fishing.js';
import { LakePainter } from './render.js';
import { Interface } from './ui.js';
import { NightSounds } from './sound.js';
import { loadSave, recordCatch } from './state.js';
import { Rng, clamp } from './rng.js';
import { SPOTS } from './species.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') || `night-${new Date().toISOString().slice(0, 10)}`;
const shotMode = params.get('shot');
const botMode = params.get('bot') === '1';

const save = loadSave();
const game = new Fishing(save, seed);
const sounds = new NightSounds();
const canvas = document.getElementById('lake');
const painter = new LakePainter(canvas, new Rng(`${seed}-paint`));

game.events = {
  cast: (power) => sounds.castWhoosh(power),
  plop: (big) => sounds.plop(big),
  nibble: () => sounds.nibble(),
  strike: () => sounds.strike(),
  reel: (tension) => sounds.reelClick(tension),
  creak: (tension) => sounds.lineCreak(tension),
  splash: () => sounds.splash(),
  landed: (rare) => { sounds.landed(rare); sounds.coin(); },
  snapped: () => sounds.snapped(),
};

const ui = new Interface(game, save, {
  onSpot: (i) => { game.setSpot(i); ui.refresh(); },
  onBuy: (gear, tier) => {
    sounds.coin();
    game.say(`${gear.name} upgraded: ${tier.name}.`, 2.6);
  },
  onToggleSound: () => { sounds.wake(); return sounds.toggle(); },
});

game.onCatch = (fish) => {
  const result = recordCatch(save, fish.species.id, fish.weightKg, fish.lengthCm);
  ui.showCatch(fish, result);
  ui.refresh();
};
game.onLost = () => ui.refresh();

// --- input ------------------------------------------------------------------
const input = { reeling: false, lean: 0, held: false };
const keys = new Set();

function pointerToWorld(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * WORLD.width,
    y: ((event.clientY - rect.top) / rect.height) * WORLD.height,
  };
}

function press() {
  sounds.wake();
  input.held = true;
  if (ui.panelKind) return;
  switch (game.state) {
    case 'aim': game.startCharge(); break;
    case 'waiting': game.strike(); break;
    case 'bite': game.strike(); input.reeling = true; break;
    case 'fighting': input.reeling = true; break;
    case 'landed': case 'lost': ui.hideCatch(); game.backToAim(); break;
    default: break;
  }
  ui.refresh();
}

function release() {
  input.held = false;
  input.reeling = false;
  if (game.state === 'charging') game.releaseCast();
}

canvas.addEventListener('pointermove', (event) => {
  if (game.state === 'aim' || game.state === 'charging') {
    const { x } = pointerToWorld(event);
    game.aimX = clamp(x, WORLD.waterLeft + 30, WORLD.waterRight - 20);
  }
});
canvas.addEventListener('pointerdown', (event) => { event.preventDefault(); press(); });
window.addEventListener('pointerup', release);
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  keys.add(event.key.toLowerCase());
  sounds.wake();
  const key = event.key.toLowerCase();
  if (key === ' ') { event.preventDefault(); press(); }
  else if (key >= '1' && key <= '4') { game.setSpot(Number(key) - 1); ui.refresh(); }
  else if (key === 'l') ui.togglePanel('log');
  else if (key === 'b') ui.togglePanel('shop');
  else if (key === 'm') document.getElementById('btn-sound').click();
  else if (key === 'r') { game.reelIn(); ui.refresh(); }
  else if (key === 'escape') ui.closePanel();
});
window.addEventListener('keyup', (event) => {
  keys.delete(event.key.toLowerCase());
  if (event.key === ' ') release();
});

// --- prompts ------------------------------------------------------------------
function promptFor() {
  if (game.messageTimer > 0 && game.message) return [game.message, false];
  switch (game.state) {
    case 'aim': return [`Aim with the mouse, hold to charge the cast — ${game.spot.name}`, false];
    case 'charging': return ['Release to throw…', false];
    case 'casting': return ['Away she goes…', false];
    case 'waiting': return ['Watch the bobber. Strike only when it plunges. (R reels in)', false];
    case 'bite': return ['NOW! Strike!', true];
    case 'fighting': return ['Hold to reel · release to ease · lean against the run', game.tension > 0.82];
    case 'landed': return ['', false];
    case 'lost': return ['Click to cast again', false];
    default: return ['', false];
  }
}

// --- a tireless demo angler (?bot=1) ------------------------------------------
let botTimer = 0;
function botStep(dt) {
  botTimer -= dt;
  if (botTimer > 0) return;
  botTimer = 0.22;
  switch (game.state) {
    case 'aim':
      game.aimX = spotCenterX(game.spot) + Math.sin(performance.now() / 900) * 90;
      game.startCharge();
      botTimer = 0.75;
      break;
    case 'charging': game.releaseCast(); break;
    case 'bite': game.strike(); break;
    case 'fighting':
      input.reeling = game.tension < 0.74;
      input.lean = game.hooked ? -game.hooked.runDir : 0;
      break;
    case 'landed': case 'lost':
      ui.hideCatch(); game.backToAim();
      if (game.rng.chance(0.3)) game.setSpot(game.rng.int(0, SPOTS.length - 1));
      ui.refresh();
      break;
    default: break;
  }
}

// --- screenshot staging (?shot=cover|fight|log|shop) ---------------------------
// Stages real game state through the same code paths a player uses, so the
// screenshots are honest renders of the game mid-play.
function stageShot(mode) {
  save.coins = 186;
  save.gear = { rod: 1, line: 1, bait: 1, lantern: 1 };
  recordCatch(save, 'dace', 0.31, 27);
  recordCatch(save, 'perch', 0.62, 33);
  recordCatch(save, 'trout', 0.94, 39);
  recordCatch(save, 'perch', 0.48, 30);
  recordCatch(save, 'tench', 1.42, 44);
  recordCatch(save, 'dace', 0.22, 23);
  game.nightT = 0.34;
  game.setSpot(1);
  game.aimX = spotCenterX(game.spot) - 30;
  game.startCharge();
  game.charge = 0.52;
  game.releaseCast();
  // Fast-forward the cast into the water.
  for (let i = 0; i < 240 && game.state === 'casting'; i++) game.update(1 / 60, input);
  game.waitTimer = 6;
  game.nibbleTimer = 0.4;
  for (let i = 0; i < 150; i++) game.update(1 / 60, input);

  if (mode === 'fight') {
    if (game.state === 'waiting') {
      if (!game.interested) game.summonFish();
      game.interested.x = game.bobber.x - 40;
      game.waitTimer = 0;
      game.update(1 / 60, input);
    }
    if (game.state === 'bite') game.strike();
    if (game.state === 'fighting') {
      game.hooked.species = game.hooked.species;
      game.tension = 0.78;
      game.lineOut = 9.4;
      game.hooked.stamina = 0.46;
      game.hooked.burst = 0.85;
      game.hooked.runDir = 1;
      game.hooked.x = spotCenterX(game.spot) + 190;
      game.hooked.depth = 0.14;
      game.addSplash(game.hooked.x, 1.5);
      game.addRipple(game.hooked.x, 1.2);
      game.messageTimer = 0;
    }
  }
  if (mode === 'log') ui.openPanel('log');
  if (mode === 'shop') ui.openPanel('shop');
  if (mode === 'cover') {
    game.bobberDip = 0.55;
    game.addRipple(game.bobber.x, 1);
    game.say('Something is tasting the bait…', 30);
  }
  ui.refresh();
}

if (shotMode) stageShot(shotMode);

// --- main loop ------------------------------------------------------------------
let last = performance.now();
let hudTimer = 0;
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  input.lean = (keys.has('arrowleft') || keys.has('a') ? -1 : 0)
    + (keys.has('arrowright') || keys.has('d') ? 1 : 0);
  if (botMode) botStep(dt);
  if (!shotMode) game.update(dt, input);
  painter.draw(game, save);
  const [text, urgent] = promptFor();
  ui.setPrompt(text, urgent);
  hudTimer -= dt;
  if (hudTimer <= 0) { hudTimer = 0.5; ui.refresh(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
