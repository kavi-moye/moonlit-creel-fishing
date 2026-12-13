// Painting the lake: sky, water, dock, angler, fish and the fight meters.
// Everything is drawn with canvas paths — no image assets anywhere.

import { clamp, lerp, smoothstep } from './rng.js';
import { WORLD, spotCenterX } from './fishing.js';
import { gearTier } from './species.js';

function hexLerp(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const mixed = pa.map((v, i) => Math.round(lerp(v, pb[i], t)));
  return `rgb(${mixed[0]},${mixed[1]},${mixed[2]})`;
}

export class LakePainter {
  constructor(canvas, rng) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.stars = Array.from({ length: 170 }, () => ({
      x: rng.range(0, WORLD.width),
      y: rng.range(0, WORLD.surfaceY - 130),
      r: rng.range(0.6, 1.9),
      tw: rng.range(0, Math.PI * 2),
    }));
    this.fireflies = Array.from({ length: 26 }, () => ({
      x: rng.range(60, WORLD.width - 60),
      y: rng.range(240, WORLD.surfaceY - 16),
      phase: rng.range(0, Math.PI * 2),
      drift: rng.range(4, 13),
    }));
    this.reeds = Array.from({ length: 90 }, (_, i) => ({
      x: 300 + (i / 90) * 940 + rng.range(-8, 8),
      h: rng.range(38, 96),
      lean: rng.range(-7, 7),
      seed: rng.range(0, 9),
    }));
    this.time = 0;
  }

  draw(game, save) {
    const { ctx } = this;
    this.time += 1 / 60;
    const t = this.time;
    ctx.save();
    this.paintSky(game, t);
    this.paintHills(game);
    this.paintWater(game, t);
    this.paintSpotGlow(game, t);
    this.paintFishSchool(game, t);
    this.paintReeds(game, t, false);
    this.paintDockAndAngler(game, save, t);
    this.paintLineAndBobber(game, t);
    this.paintRipples(game);
    this.paintSplashes(game);
    this.paintReeds(game, t, true);
    this.paintFireflies(t);
    this.paintMeters(game);
    this.paintVignette();
    ctx.restore();
  }

  paintSky(game, t) {
    const { ctx } = this;
    const [top, mid, low] = game.watch.sky;
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD.surfaceY);
    grad.addColorStop(0, top);
    grad.addColorStop(0.62, mid);
    grad.addColorStop(1, low);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD.width, WORLD.surfaceY + 2);

    const starAlpha = 0.25 + smoothstep(0.2, 0.55, game.nightT) * 0.75
      - smoothstep(0.88, 1, game.nightT) * 0.6;
    for (const star of this.stars) {
      const twinkle = 0.65 + 0.35 * Math.sin(t * 1.7 + star.tw);
      ctx.globalAlpha = clamp(starAlpha, 0, 1) * twinkle;
      ctx.fillStyle = '#f7efda';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // The moon climbs as the night deepens.
    const moonX = lerp(980, 760, game.nightT);
    const moonY = lerp(150, 84, Math.sin(clamp(game.nightT, 0, 1) * Math.PI));
    const halo = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 130);
    halo.addColorStop(0, 'rgba(247,239,218,0.5)');
    halo.addColorStop(1, 'rgba(247,239,218,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(moonX - 140, moonY - 140, 280, 280);
    ctx.fillStyle = '#f7efda';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(190,180,150,0.5)';
    for (const [dx, dy, r] of [[-9, -6, 6], [10, 8, 4.5], [4, -13, 3.5]]) {
      ctx.beginPath();
      ctx.arc(moonX + dx, moonY + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    this.moonX = moonX;
  }

  paintHills() {
    const { ctx } = this;
    const ridge = (baseY, amp, colour, seed) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(0, WORLD.surfaceY + 2);
      for (let x = 0; x <= WORLD.width; x += 32) {
        const y = baseY
          - Math.sin(x * 0.004 + seed) * amp
          - Math.sin(x * 0.011 + seed * 2.7) * amp * 0.45;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(WORLD.width, WORLD.surfaceY + 2);
      ctx.closePath();
      ctx.fill();
    };
    ridge(392, 34, 'rgba(24,34,58,0.75)', 1.3);
    ridge(420, 22, 'rgba(14,24,42,0.92)', 4.1);
    // Pine silhouettes on the far shore.
    ctx.fillStyle = 'rgba(9,17,30,0.95)';
    for (let i = 0; i < 46; i++) {
      const x = 18 + i * 28 + Math.sin(i * 7.3) * 9;
      const h = 26 + ((i * 37) % 30);
      const y = WORLD.surfaceY - 4 - Math.sin(x * 0.011 + 11) * 8;
      ctx.beginPath();
      ctx.moveTo(x, y - h);
      ctx.lineTo(x - h * 0.26, y);
      ctx.lineTo(x + h * 0.26, y);
      ctx.closePath();
      ctx.fill();
    }
  }

  paintWater(game, t) {
    const { ctx } = this;
    const grad = ctx.createLinearGradient(0, WORLD.surfaceY, 0, WORLD.height);
    grad.addColorStop(0, '#274b63');
    grad.addColorStop(0.25, '#1b3a52');
    grad.addColorStop(0.7, '#10263c');
    grad.addColorStop(1, '#081826');
    ctx.fillStyle = grad;
    ctx.fillRect(0, WORLD.surfaceY, WORLD.width, WORLD.height - WORLD.surfaceY);

    // Moon glitter path.
    const moonX = this.moonX || 900;
    for (let i = 0; i < 46; i++) {
      const y = WORLD.surfaceY + 8 + i * 5.6;
      const spread = 16 + i * 2.6;
      const wobble = Math.sin(t * 1.6 + i * 1.9) * spread * 0.4;
      const w = 12 + ((i * 53) % 34);
      ctx.globalAlpha = 0.16 * (1 - i / 60);
      ctx.fillStyle = '#f7efda';
      ctx.fillRect(moonX + wobble - w / 2, y, w, 2);
    }
    ctx.globalAlpha = 1;

    // Surface wavelets.
    ctx.strokeStyle = 'rgba(190,220,230,0.20)';
    ctx.lineWidth = 1.4;
    for (let row = 0; row < 7; row++) {
      const y = WORLD.surfaceY + 6 + row * 15;
      ctx.beginPath();
      for (let x = 0; x <= WORLD.width; x += 26) {
        const yy = y + Math.sin(x * 0.02 + t * 1.4 + row * 1.7) * 1.8;
        if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.globalAlpha = 0.5 - row * 0.055;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // The deepening dark toward the lake bed.
    const bed = ctx.createLinearGradient(0, WORLD.floorY - 90, 0, WORLD.height);
    bed.addColorStop(0, 'rgba(4,10,18,0)');
    bed.addColorStop(1, 'rgba(4,10,18,0.75)');
    ctx.fillStyle = bed;
    ctx.fillRect(0, WORLD.floorY - 90, WORLD.width, WORLD.height - WORLD.floorY + 90);
  }

  paintSpotGlow(game, t) {
    const { ctx } = this;
    const cx = spotCenterX(game.spot);
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.3);
    const grad = ctx.createRadialGradient(cx, WORLD.surfaceY + 26, 6, cx, WORLD.surfaceY + 26, 240);
    grad.addColorStop(0, `rgba(255,196,107,${0.10 + pulse * 0.05})`);
    grad.addColorStop(1, 'rgba(255,196,107,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 250, WORLD.surfaceY - 60, 500, 300);

    if (game.state === 'aim' || game.state === 'charging') {
      // Aim marker: where the cast wants to land.
      ctx.strokeStyle = 'rgba(255,196,107,0.85)';
      ctx.lineWidth = 2;
      const r = 13 + Math.sin(t * 3) * 2.5;
      ctx.beginPath();
      ctx.ellipse(game.aimX, WORLD.surfaceY + 4, r * 1.7, r * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(game.aimX, WORLD.surfaceY + 4, r * 0.8, r * 0.26, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  paintFishSchool(game, t) {
    for (const fish of game.school) {
      if (fish === game.hooked) continue;
      const near = fish === game.interested;
      const sameSpot = fish.spot === game.spot;
      this.paintFish(fish, t, near ? 0.97 : sameSpot ? 0.66 : 0.3);
    }
    if (game.hooked) this.paintFish(game.hooked, t, 1);
  }

  paintFish(fish, t, alpha) {
    const { ctx } = this;
    const s = fish.species;
    const len = fish.pixelLength;
    const hgt = len * (s.id === 'eel' ? 0.13 : 0.27);
    const wag = Math.sin(fish.phase * 2.4) * (fish.mood === 'hooked' ? 0.5 : 0.28);
    ctx.save();
    ctx.translate(fish.x, fish.y);
    ctx.scale(fish.dir, 1);
    ctx.globalAlpha = alpha;

    // Tail.
    ctx.fillStyle = s.fin;
    ctx.beginPath();
    ctx.moveTo(-len * 0.42, 0);
    ctx.quadraticCurveTo(-len * 0.62, -hgt * (0.75 + wag), -len * 0.66, -hgt * 0.95 + wag * 8);
    ctx.quadraticCurveTo(-len * 0.56, 0, -len * 0.66, hgt * 0.95 + wag * 8);
    ctx.quadraticCurveTo(-len * 0.62, hgt * (0.75 - wag), -len * 0.42, 0);
    ctx.fill();

    // Body.
    const bodyGrad = ctx.createLinearGradient(0, -hgt, 0, hgt);
    bodyGrad.addColorStop(0, s.body);
    bodyGrad.addColorStop(0.72, s.body);
    bodyGrad.addColorStop(1, s.belly);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(len * 0.5, 0);
    ctx.quadraticCurveTo(len * 0.28, -hgt, -len * 0.18, -hgt * 0.82);
    ctx.quadraticCurveTo(-len * 0.5, -hgt * 0.4, -len * 0.5, 0);
    ctx.quadraticCurveTo(-len * 0.5, hgt * 0.4, -len * 0.18, hgt * 0.82);
    ctx.quadraticCurveTo(len * 0.28, hgt, len * 0.5, 0);
    ctx.fill();

    // Back stripe / markings.
    ctx.strokeStyle = s.stripe;
    ctx.globalAlpha = alpha * 0.75;
    ctx.lineWidth = Math.max(2, hgt * 0.3);
    ctx.beginPath();
    ctx.moveTo(len * 0.34, -hgt * 0.42);
    ctx.quadraticCurveTo(0, -hgt * 0.72, -len * 0.4, -hgt * 0.3);
    ctx.stroke();
    if (s.id === 'perch' || s.id === 'pike') {
      ctx.lineWidth = Math.max(2.5, hgt * 0.34);
      for (let i = 0; i < 4; i++) {
        const x = len * (0.22 - i * 0.17);
        ctx.beginPath();
        ctx.moveTo(x, -hgt * 0.66);
        ctx.quadraticCurveTo(x - 4, 0, x, hgt * 0.6);
        ctx.stroke();
      }
    }
    if (s.id === 'trout' || s.id === 'sturgeon') {
      ctx.fillStyle = s.stripe;
      for (let i = 0; i < 9; i++) {
        const x = len * (0.3 - i * 0.085);
        const y = Math.sin(i * 2.4) * hgt * 0.4;
        ctx.beginPath();
        ctx.arc(x, y, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Dorsal + pectoral fins.
    ctx.globalAlpha = alpha;
    ctx.fillStyle = s.fin;
    ctx.beginPath();
    ctx.moveTo(len * 0.12, -hgt * 0.78);
    ctx.quadraticCurveTo(-len * 0.08, -hgt * 1.5, -len * 0.3, -hgt * 0.72);
    ctx.quadraticCurveTo(-len * 0.05, -hgt * 0.6, len * 0.12, -hgt * 0.78);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(len * 0.16, hgt * 0.4);
    ctx.quadraticCurveTo(len * 0.02, hgt * 1.05, -len * 0.14, hgt * 0.62);
    ctx.quadraticCurveTo(len * 0.02, hgt * 0.42, len * 0.16, hgt * 0.4);
    ctx.fill();

    // Gill curve and eye.
    ctx.strokeStyle = 'rgba(10,20,30,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(len * 0.3, 0, hgt * 0.62, -1.1, 1.1);
    ctx.stroke();
    ctx.fillStyle = '#10161f';
    ctx.beginPath();
    ctx.arc(len * 0.36, -hgt * 0.22, Math.max(2.2, hgt * 0.13), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(len * 0.375, -hgt * 0.28, 1.1, 0, Math.PI * 2);
    ctx.fill();

    // A soft sheen along the flank, stronger near the surface.
    ctx.globalAlpha = alpha * 0.16;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(len * 0.05, -hgt * 0.34, len * 0.34, hgt * 0.24, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  paintReeds(game, t, foreground) {
    const { ctx } = this;
    const density = game.spot.reediness;
    for (let i = 0; i < this.reeds.length; i++) {
      const reed = this.reeds[i];
      const isFront = i % 3 === 0;
      if (isFront !== foreground) continue;
      const nearSpot = 1 - clamp(Math.abs(reed.x - spotCenterX(game.spot)) / 520, 0, 1);
      if (nearSpot * density < ((i * 29) % 10) / 14) continue;
      const sway = Math.sin(t * 1.1 + reed.seed * 3) * 4;
      const baseY = WORLD.surfaceY + (foreground ? 26 : 8);
      ctx.strokeStyle = foreground ? 'rgba(16,34,30,0.95)' : 'rgba(24,48,42,0.8)';
      ctx.lineWidth = foreground ? 3.4 : 2.4;
      ctx.beginPath();
      ctx.moveTo(reed.x, baseY);
      ctx.quadraticCurveTo(
        reed.x + reed.lean * 0.4, baseY - reed.h * 0.6,
        reed.x + reed.lean + sway, baseY - reed.h);
      ctx.stroke();
      // Cattail head.
      ctx.fillStyle = 'rgba(84,54,30,0.95)';
      ctx.beginPath();
      ctx.ellipse(reed.x + reed.lean + sway, baseY - reed.h + 8, 3.4, 11, reed.lean * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  paintDockAndAngler(game, save, t) {
    const { ctx } = this;
    const glow = gearTier(save, 'lantern').glow;

    // Dock planks reaching from the left bank.
    ctx.fillStyle = '#2c2118';
    ctx.fillRect(0, WORLD.dockY + 6, 318, 13);
    ctx.fillStyle = '#3d2d1f';
    for (let x = 6; x < 312; x += 34) ctx.fillRect(x, WORLD.dockY + 6, 29, 13);
    ctx.fillStyle = '#241a12';
    for (const x of [52, 168, 292]) ctx.fillRect(x, WORLD.dockY + 16, 12, 96);
    // Bank grass.
    ctx.fillStyle = '#14261f';
    ctx.beginPath();
    ctx.moveTo(0, WORLD.dockY + 8);
    ctx.quadraticCurveTo(120, WORLD.dockY - 26, 268, WORLD.dockY + 4);
    ctx.lineTo(268, WORLD.surfaceY + 40);
    ctx.lineTo(0, WORLD.surfaceY + 40);
    ctx.closePath();
    ctx.fill();

    // Lantern post and its pool of light.
    const lampX = 296;
    const lampY = WORLD.dockY - 86;
    ctx.strokeStyle = '#1c1410';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(lampX, WORLD.dockY + 8);
    ctx.lineTo(lampX, lampY);
    ctx.stroke();
    const haloR = 120 * glow;
    const halo = ctx.createRadialGradient(lampX, lampY, 4, lampX, lampY, haloR);
    halo.addColorStop(0, 'rgba(255,196,107,0.55)');
    halo.addColorStop(0.4, 'rgba(255,170,80,0.18)');
    halo.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(lampX - haloR, lampY - haloR, haloR * 2, haloR * 2);
    // Lantern body.
    ctx.fillStyle = '#241a12';
    ctx.fillRect(lampX - 11, lampY - 16, 22, 30);
    const flicker = 0.85 + Math.sin(t * 11) * 0.08 + Math.sin(t * 23.7) * 0.07;
    ctx.fillStyle = `rgba(255,214,140,${flicker})`;
    ctx.fillRect(lampX - 7, lampY - 12, 14, 22);
    ctx.fillStyle = '#ffd98f';
    ctx.beginPath();
    ctx.ellipse(lampX, lampY, 3.6, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Light spilling onto the water.
    ctx.globalAlpha = 0.07 * glow;
    ctx.fillStyle = '#ffc46b';
    ctx.beginPath();
    ctx.ellipse(lampX + 70, WORLD.surfaceY + 34, 150 * glow * 0.7, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    this.paintAngler(game, t);
  }

  paintAngler(game, t) {
    const { ctx } = this;
    const x = WORLD.dockX;
    const y = WORLD.dockY + 6;
    const lean = game.state === 'fighting' ? game.lean * 7 : Math.sin(t * 0.8) * 1.6;
    const fighting = game.state === 'fighting';
    const bend = fighting ? game.tension : game.state === 'charging' ? game.charge * 0.4 : 0.08;

    ctx.save();
    ctx.translate(x + lean, y);
    // Legs and boots.
    ctx.strokeStyle = '#1d2436';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-4, -52); ctx.lineTo(-12, -4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -52); ctx.lineTo(16, -4); ctx.stroke();
    ctx.fillStyle = '#14100c';
    ctx.fillRect(-22, -7, 20, 7);
    ctx.fillRect(8, -7, 20, 7);
    // Coat.
    const coat = ctx.createLinearGradient(0, -128, 0, -44);
    coat.addColorStop(0, '#37505e');
    coat.addColorStop(1, '#22343f');
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.moveTo(-17, -46);
    ctx.quadraticCurveTo(-21, -96, -13, -122);
    ctx.quadraticCurveTo(0, -132, 15, -122);
    ctx.quadraticCurveTo(22, -92, 18, -46);
    ctx.quadraticCurveTo(0, -38, -17, -46);
    ctx.fill();
    // Scarf.
    ctx.fillStyle = '#b4656f';
    ctx.fillRect(-11, -126, 24, 9);
    ctx.beginPath();
    ctx.moveTo(-11, -120);
    ctx.quadraticCurveTo(-24, -104 + Math.sin(t * 2.1) * 3, -20, -88);
    ctx.lineTo(-9, -92);
    ctx.quadraticCurveTo(-13, -106, -6, -118);
    ctx.closePath();
    ctx.fill();
    // Head and hat.
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath();
    ctx.arc(2, -140, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a3826';
    ctx.beginPath();
    ctx.ellipse(2, -150, 24, 6, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-12, -150);
    ctx.quadraticCurveTo(-10, -168, 2, -169);
    ctx.quadraticCurveTo(15, -168, 16, -150);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffc46b';
    ctx.fillRect(-12, -154, 28, 4);

    // Arms to the rod grip.
    const gripX = 34;
    const gripY = -96 - bend * 14;
    ctx.strokeStyle = '#2c4250';
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(8, -114); ctx.quadraticCurveTo(26, -106, gripX, gripY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, -102); ctx.quadraticCurveTo(20, -92, gripX - 6, gripY + 9); ctx.stroke();
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath(); ctx.arc(gripX, gripY, 5.5, 0, Math.PI * 2); ctx.fill();

    // The rod: a quadratic whose tip bows toward the fish under tension.
    const rodLen = 196;
    const baseAngle = -0.72 + bend * 0.34;
    const tipX = gripX + Math.cos(baseAngle) * rodLen;
    const tipY = gripY + Math.sin(baseAngle) * rodLen + bend * 66;
    const ctrlX = gripX + Math.cos(baseAngle) * rodLen * 0.55;
    const ctrlY = gripY + Math.sin(baseAngle) * rodLen * 0.55 + bend * 16;
    ctx.strokeStyle = '#6b4a2c';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(gripX - 16, gripY + 12);
    ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,217,143,0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(gripX, gripY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
    ctx.stroke();
    // Reel.
    ctx.fillStyle = '#8b93a5';
    ctx.beginPath();
    ctx.arc(gripX + 3, gripY + 13, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3c4252';
    ctx.beginPath();
    ctx.arc(gripX + 3, gripY + 13, 3.4, 0, Math.PI * 2);
    ctx.fill();

    this.rodTip = { x: x + lean + tipX, y: y + tipY };
    ctx.restore();

    // Creel basket beside the angler, lid ajar when something is caught.
    ctx.save();
    ctx.translate(x - 58, y);
    ctx.fillStyle = '#7a5a34';
    ctx.beginPath();
    ctx.moveTo(-24, -34);
    ctx.lineTo(24, -34);
    ctx.lineTo(18, 0);
    ctx.lineTo(-18, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,26,14,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-23 + i * 1.6, -26 + i * 8);
      ctx.lineTo(23 - i * 1.6, -26 + i * 8);
      ctx.stroke();
    }
    ctx.fillStyle = '#8f6c3e';
    ctx.save();
    ctx.translate(-24, -34);
    ctx.rotate(game.state === 'landed' ? -0.7 : -0.12);
    ctx.fillRect(0, -6, 48, 7);
    ctx.restore();
    ctx.restore();
  }

  paintLineAndBobber(game, t) {
    const { ctx } = this;
    const tip = this.rodTip || { x: WORLD.dockX + 150, y: WORLD.dockY - 190 };
    let target = null;
    if (game.state === 'fighting' && game.hooked) {
      target = { x: game.hooked.x + game.hooked.dir * game.hooked.pixelLength * 0.5, y: game.hooked.y };
    } else if (game.bobber) {
      target = { x: game.bobber.x, y: game.bobber.y };
    }
    if (target) {
      const sag = game.state === 'fighting'
        ? clamp(26 - game.tension * 30, 0, 26)
        : 34;
      ctx.strokeStyle = game.state === 'fighting' && game.tension > 0.8
        ? 'rgba(255,150,130,0.95)'
        : 'rgba(244,234,210,0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo((tip.x + target.x) / 2, Math.max(tip.y, target.y) + sag, target.x, target.y);
      ctx.stroke();
    }

    if (game.bobber && game.state !== 'fighting') {
      const b = game.bobber;
      const bobY = b.landed
        ? WORLD.surfaceY + Math.sin(t * 2.2 + b.x) * 2.2 + game.bobberDip * 13
        : b.y;
      // Reflection.
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#e2543e';
      ctx.beginPath();
      ctx.ellipse(b.x, WORLD.surfaceY + 12 + game.bobberDip * 8, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      // Bobber body: red top, cream belly, antenna.
      ctx.strokeStyle = '#f4ead2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x, bobY - 4);
      ctx.lineTo(b.x, bobY - 17);
      ctx.stroke();
      ctx.fillStyle = '#ffc46b';
      ctx.beginPath();
      ctx.arc(b.x, bobY - 19, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e2543e';
      ctx.beginPath();
      ctx.arc(b.x, bobY, 8, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#f7efda';
      ctx.beginPath();
      ctx.arc(b.x, bobY, 8, 0, Math.PI);
      ctx.fill();
      if (game.state === 'bite') {
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 34px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', b.x + 22, bobY - 26 + Math.sin(t * 14) * 3);
      }
    }
  }

  paintRipples(game) {
    const { ctx } = this;
    for (const r of game.ripples) {
      ctx.strokeStyle = `rgba(210,235,240,${r.alpha})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(r.x, WORLD.surfaceY + 5, r.r * 1.8, r.r * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  paintSplashes(game) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(220,242,248,0.9)';
    for (const splash of game.splashes) {
      for (const d of splash.drops) {
        ctx.beginPath();
        ctx.arc(d.x, d.y, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  paintFireflies(t) {
    const { ctx } = this;
    for (const fly of this.fireflies) {
      const x = fly.x + Math.sin(t * 0.4 + fly.phase) * 26;
      const y = fly.y + Math.cos(t * 0.53 + fly.phase * 1.7) * 13;
      const glow = Math.max(0, Math.sin(t * 1.4 + fly.phase * 3));
      if (glow < 0.25) continue;
      ctx.globalAlpha = glow * 0.85;
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = glow * 0.22;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  paintMeters(game) {
    const { ctx } = this;
    if (game.state === 'charging') {
      const x = WORLD.dockX + 60;
      const y = WORLD.dockY - 196;
      ctx.fillStyle = 'rgba(10,16,28,0.78)';
      ctx.beginPath();
      ctx.roundRect(x, y, 190, 30, 9);
      ctx.fill();
      ctx.fillStyle = '#f4ead2';
      ctx.font = '13px Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillText('Cast power', x + 12, y + 20);
      const grad = ctx.createLinearGradient(x + 86, 0, x + 178, 0);
      grad.addColorStop(0, '#7fd8c9');
      grad.addColorStop(0.7, '#ffc46b');
      grad.addColorStop(1, '#ff7a6b');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x + 86, y + 9, 92 * game.charge, 12, 6);
      ctx.fill();
    }

    if (game.state === 'fighting' && game.hooked) {
      const fish = game.hooked;
      const w = 340;
      const x = WORLD.width / 2 - w / 2;
      const y = WORLD.height - 164;
      ctx.fillStyle = 'rgba(10,16,28,0.82)';
      ctx.beginPath();
      ctx.roundRect(x - 16, y - 34, w + 32, 92, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(244,234,210,0.25)';
      ctx.stroke();

      ctx.fillStyle = '#f4ead2';
      ctx.font = '600 16px Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${fish.species.name} · ${fish.weightKg.toFixed(2)} kg`, x, y - 12);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#cbbfa3';
      ctx.font = 'italic 14px Georgia, serif';
      ctx.fillText(`${Math.max(0, game.lineOut).toFixed(1)} m of line out`, x + w, y - 12);

      // Tension bar with a danger zone.
      ctx.textAlign = 'left';
      ctx.font = '12px Georgia, serif';
      ctx.fillStyle = '#cbbfa3';
      ctx.fillText('TENSION', x, y + 12);
      ctx.fillStyle = 'rgba(244,234,210,0.16)';
      ctx.beginPath(); ctx.roundRect(x + 74, y + 2, w - 74, 13, 6); ctx.fill();
      const tensionT = clamp(game.tension, 0, 1);
      ctx.fillStyle = tensionT > 0.82 ? '#ff7a6b' : tensionT > 0.58 ? '#ffc46b' : '#7fd8c9';
      ctx.beginPath(); ctx.roundRect(x + 74, y + 2, (w - 74) * tensionT, 13, 6); ctx.fill();
      ctx.fillStyle = 'rgba(255,122,107,0.5)';
      ctx.fillRect(x + 74 + (w - 74) * 0.86, y + 2, (w - 74) * 0.14, 13);

      // Fish stamina.
      ctx.fillStyle = '#cbbfa3';
      ctx.fillText('STAMINA', x, y + 36);
      ctx.fillStyle = 'rgba(244,234,210,0.16)';
      ctx.beginPath(); ctx.roundRect(x + 74, y + 26, w - 74, 11, 5); ctx.fill();
      ctx.fillStyle = '#9fd8d2';
      ctx.beginPath(); ctx.roundRect(x + 74, y + 26, (w - 74) * clamp(fish.stamina, 0, 1), 11, 5); ctx.fill();

      // Run direction arrow.
      const dir = fish.runDir;
      ctx.fillStyle = fish.burst > 0.4 ? '#ffc46b' : 'rgba(203,191,163,0.7)';
      ctx.font = '700 19px Georgia, serif';
      ctx.textAlign = 'center';
      const arrow = dir < 0 ? '◀ running left — lean right ▶' : '◀ lean left — running right ▶';
      ctx.fillText(fish.burst > 0.4 ? arrow : '· steady ·', WORLD.width / 2, y + 58);
    }
  }

  paintVignette() {
    const { ctx } = this;
    const grad = ctx.createRadialGradient(
      WORLD.width / 2, WORLD.height / 2, WORLD.height * 0.42,
      WORLD.width / 2, WORLD.height / 2, WORLD.width * 0.72);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(2,6,12,0.42)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  }
}
