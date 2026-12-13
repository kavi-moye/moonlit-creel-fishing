// DOM interface: HUD counters, spot tabs, the catch log and the tackle shop.
// Canvas paints the lake; this file keeps the words crisp and clickable.

import { SPECIES, SPOTS, GEAR } from './species.js';
import { creelValue, bestCatch, speciesDiscovered, storeSave } from './state.js';

export class Interface {
  constructor(game, save, hooks) {
    this.game = game;
    this.save = save;
    this.hooks = hooks; // { onSpot, onBuy, onToggleSound }
    this.el = {};
    for (const id of [
      'clock-line', 'stat-caught', 'stat-value', 'stat-coins', 'stat-best',
      'spot-bar', 'prompt', 'panel', 'panel-title', 'panel-body', 'panel-foot',
      'catch-card', 'catch-name', 'catch-detail', 'catch-price', 'status',
      'btn-log', 'btn-shop', 'btn-sound', 'panel-close',
    ]) {
      this.el[id] = document.getElementById(id);
    }
    this.panelKind = null;
    this.buildSpotTabs();
    this.el['btn-log'].addEventListener('click', () => this.togglePanel('log'));
    this.el['btn-shop'].addEventListener('click', () => this.togglePanel('shop'));
    this.el['btn-sound'].addEventListener('click', () => {
      const on = this.hooks.onToggleSound();
      this.el['btn-sound'].setAttribute('aria-pressed', String(on));
      this.el['btn-sound'].firstChild.textContent = on ? 'Sound ' : 'Muted ';
    });
    this.el['panel-close'].addEventListener('click', () => this.closePanel());
    this.refresh();
  }

  buildSpotTabs() {
    this.el['spot-bar'].innerHTML = '';
    SPOTS.forEach((spot, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'spot-tab';
      btn.setAttribute('role', 'tab');
      btn.innerHTML = `<span class="spot-name">${i + 1}. ${spot.name}</span>`
        + `<span class="spot-note">${spot.note}</span>`;
      btn.addEventListener('click', () => this.hooks.onSpot(i));
      this.el['spot-bar'].appendChild(btn);
    });
  }

  refresh() {
    const { game, save } = this;
    this.el['clock-line'].textContent =
      `${game.watch.name} · ${game.spot.name} · night ${save.nights}`;
    this.el['stat-caught'].textContent = String(save.totalCaught);
    this.el['stat-value'].textContent = `${creelValue(save)}c`;
    this.el['stat-coins'].textContent = `${save.coins}c`;
    const best = bestCatch(save);
    this.el['stat-best'].textContent = best ? `${best.kg.toFixed(2)} kg` : '—';
    [...this.el['spot-bar'].children].forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === game.spotIndex));
      tab.disabled = !['aim', 'landed', 'lost'].includes(game.state);
    });
    if (this.panelKind) this.renderPanel();
  }

  setPrompt(text, urgent = false) {
    const el = this.el.prompt;
    if (el.textContent !== text) el.textContent = text;
    el.classList.toggle('urgent', urgent);
    this.el.status.textContent = text;
  }

  togglePanel(kind) {
    if (this.panelKind === kind) this.closePanel();
    else this.openPanel(kind);
  }

  openPanel(kind) {
    this.panelKind = kind;
    this.el.panel.hidden = false;
    this.renderPanel();
  }

  closePanel() {
    this.panelKind = null;
    this.el.panel.hidden = true;
  }

  renderPanel() {
    if (this.panelKind === 'log') this.renderLog();
    else if (this.panelKind === 'shop') this.renderShop();
  }

  renderLog() {
    const { save } = this;
    this.el['panel-title'].textContent = 'Catch log';
    const rows = SPECIES.map((s) => {
      const entry = save.log[s.id];
      if (!entry) {
        return `<div class="log-row undiscovered">
          <span class="fish-swatch"></span>
          <div class="log-main">
            <div class="log-name">? ? ? <span class="rare">${s.rarity}</span></div>
            <div class="log-sub">Not yet met. ${s.note}</div>
          </div>
          <div class="log-count">—</div>
        </div>`;
      }
      return `<div class="log-row">
        <span class="fish-swatch" style="background:linear-gradient(180deg, ${s.body}, ${s.belly})"></span>
        <div class="log-main">
          <div class="log-name">${s.name} <span class="rare">${s.rarity}</span></div>
          <div class="log-sub">best ${entry.bestKg.toFixed(2)} kg · ${entry.bestCm} cm — ${s.note}</div>
        </div>
        <div class="log-count">× ${entry.count}<small>${entry.totalCoins}c earned</small></div>
      </div>`;
    }).join('');
    this.el['panel-body'].innerHTML = rows;
    this.el['panel-foot'].textContent =
      `${speciesDiscovered(save)} of ${SPECIES.length} species met · `
      + `${save.totalCaught} fish landed · ${save.totalEarned}c earned all told. `
      + 'The Bell Sturgeon keeps its own hours.';
  }

  renderShop() {
    const { save } = this;
    this.el['panel-title'].textContent = 'Tackle shop';
    this.el['panel-body'].innerHTML = '';
    for (const gear of GEAR) {
      const owned = save.gear[gear.id] || 0;
      const current = gear.tiers[owned];
      const next = gear.tiers[owned + 1];
      const row = document.createElement('div');
      row.className = 'shop-row';
      const main = document.createElement('div');
      main.className = 'shop-main';
      main.innerHTML = `<div class="shop-name">${gear.icon} ${gear.name}: ${current.name}</div>`
        + `<div class="shop-sub">${next ? `Next: ${next.name} — ${next.blurb}` : 'Finest there is. ' + current.blurb}</div>`;
      row.appendChild(main);
      if (next) {
        const buy = document.createElement('button');
        buy.type = 'button';
        buy.className = 'shop-buy';
        buy.textContent = `${next.price}c`;
        buy.disabled = save.coins < next.price;
        buy.addEventListener('click', () => {
          if (save.coins < next.price) return;
          save.coins -= next.price;
          save.gear[gear.id] = owned + 1;
          storeSave(save);
          this.hooks.onBuy(gear, next);
          this.refresh();
        });
        row.appendChild(buy);
      } else {
        const ownedTag = document.createElement('span');
        ownedTag.className = 'shop-owned';
        ownedTag.textContent = 'owned ★';
        row.appendChild(ownedTag);
      }
      this.el['panel-body'].appendChild(row);
    }
    this.el['panel-foot'].textContent =
      `Purse: ${save.coins} coins. Better gear casts farther, holds harder, `
      + 'and calls the deep fish up. Sell nothing — every catch pays on landing.';
  }

  showCatch(fish, result) {
    const s = fish.species;
    this.el['catch-name'].textContent = s.name;
    const tags = [];
    if (result.isFirst) tags.push('first of its kind in your log!');
    else if (result.isBest) tags.push('a new personal best!');
    this.el['catch-detail'].textContent =
      `${fish.weightKg.toFixed(2)} kg · ${fish.lengthCm} cm · ${s.rarity}`
      + (tags.length ? ` · ${tags.join(' ')}` : '');
    this.el['catch-price'].textContent =
      `Sold at the dock for ${result.price} coins — purse now ${this.save.coins}c`;
    this.el['catch-card'].hidden = false;
  }

  hideCatch() {
    this.el['catch-card'].hidden = true;
  }
}
