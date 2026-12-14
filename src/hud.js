// HUD и оверлеи — тонкая обёртка над DOM.
import { PLAYER_MAX_HP } from './entities.js';

const $ = (id) => document.getElementById(id);

export class HUD {
  constructor(isTouch) {
    this.isTouch = isTouch;
    this.el = {
      hud: $('hud'),
      hearts: $('hearts'),
      score: $('score'),
      bossBar: $('boss-bar'),
      bossFill: $('boss-fill'),
      toast: $('toast'),
      touch: $('touch'),
      title: $('overlay-title'),
      pause: $('overlay-pause'),
      dead: $('overlay-dead'),
      win: $('overlay-win'),
      bestTitle: $('best-title'),
      pauseScore: $('pause-score'),
      deadScore: $('dead-score'),
      deadKills: $('dead-kills'),
      deadTime: $('dead-time'),
      winScore: $('win-score'),
      winKills: $('win-kills'),
      winTime: $('win-time'),
      winBest: $('win-best'),
      gearWeapon: $('gear-weapon'),
      gearWeaponName: $('gear-weapon-name'),
      gearAmmo: $('gear-ammo'),
      gearGrenade: $('gear-grenade'),
      gearGrenades: $('gear-grenades'),
      tbtnGrenade: $('tbtn-grenade'),
    };
    this._score = -1;
    this._hp = -1;
    this._bossFrac = -1;
    this._gearKey = '';
    this._buildHearts();
  }

  _buildHearts() {
    this.el.hearts.innerHTML = '';
    this.hearts = [];
    for (let i = 0; i < PLAYER_MAX_HP; i++) {
      const s = document.createElement('span');
      s.className = 'heart';
      s.textContent = '\u2665';
      this.el.hearts.appendChild(s);
      this.hearts.push(s);
    }
  }

  setHearts(hp) {
    if (hp === this._hp) return;
    const prev = this._hp;
    this._hp = hp;
    this.hearts.forEach((h, i) => {
      const full = i < hp;
      h.classList.toggle('empty', !full);
      if (full && i >= prev && prev >= 0) {
        h.classList.remove('pulse');
        void h.offsetWidth;
        h.classList.add('pulse');
      }
    });
  }

  setScore(v) {
    if (v === this._score) return;
    this._score = v;
    this.el.score.textContent = v.toLocaleString('ru-RU');
  }

  setScorePop() {
    this.el.score.classList.remove('pop');
    void this.el.score.offsetWidth;
    this.el.score.classList.add('pop');
  }

  setGear(weapon, ammo, grenades) {
    const key = `${weapon}:${ammo}:${grenades}`;
    if (key === this._gearKey) return;
    this._gearKey = key;
    const smg = weapon === 'smg';
    if (this.el.gearWeaponName) {
      this.el.gearWeaponName.textContent = smg ? 'АВТОМАТ' : 'ПИСТОЛЕТ';
      this.el.gearAmmo.textContent = smg ? String(ammo) : '∞';
      this.el.gearWeapon.classList.toggle('hot', smg);
    }
    if (this.el.gearGrenades) {
      this.el.gearGrenades.textContent = String(grenades);
      this.el.gearGrenade.classList.toggle('empty', grenades <= 0);
    }
    if (this.el.tbtnGrenade) {
      this.el.tbtnGrenade.classList.toggle('off', grenades <= 0);
      const c = this.el.tbtnGrenade.querySelector('.tbtn-count');
      if (c) c.textContent = String(grenades);
    }
  }

  showBoss() {
    this.el.bossBar.classList.remove('hidden');
    this.setBoss(1);
  }

  hideBoss() {
    this.el.bossBar.classList.add('hidden');
  }

  setBoss(frac) {
    const f = Math.max(0, Math.min(1, frac));
    if (Math.abs(f - this._bossFrac) < 0.005) return;
    this._bossFrac = f;
    this.el.bossFill.style.width = (f * 100).toFixed(1) + '%';
  }

  toast(text, danger = false, duration = 2.0) {
    this.el.toast.textContent = text;
    this.el.toast.classList.toggle('danger', danger);
    this.el.toast.classList.add('show');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => this.el.toast.classList.remove('show'), duration * 1000);
  }

  hideAllOverlays() {
    for (const k of ['title', 'pause', 'dead', 'win']) this.el[k].classList.add('hidden');
  }

  showTitle(best) {
    this.hideAllOverlays();
    this.el.title.classList.remove('hidden');
    this.el.hud.classList.add('hidden');
    this.el.touch.classList.add('hidden');
    if (best != null) this.el.bestTitle.textContent = best.toLocaleString('ru-RU');
  }

  showGame() {
    this.hideAllOverlays();
    this.el.hud.classList.remove('hidden');
    this.el.touch.classList.toggle('hidden', !this.isTouch);
  }

  showPause(score) {
    this.el.pauseScore.textContent = score.toLocaleString('ru-RU');
    this.el.pause.classList.remove('hidden');
  }

  hidePause() {
    this.el.pause.classList.add('hidden');
  }

  showDead(stats) {
    this.el.deadScore.textContent = stats.score.toLocaleString('ru-RU');
    this.el.deadKills.textContent = String(stats.kills);
    this.el.deadTime.textContent = stats.time;
    this.el.dead.classList.remove('hidden');
  }

  showWin(stats) {
    this.el.winScore.textContent = stats.score.toLocaleString('ru-RU');
    this.el.winKills.textContent = String(stats.kills);
    this.el.winTime.textContent = stats.time;
    this.el.winBest.textContent = stats.best.toLocaleString('ru-RU');
    this.el.win.classList.remove('hidden');
  }
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
