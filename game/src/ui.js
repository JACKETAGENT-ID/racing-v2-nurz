// Neon Harbor Nights — HUD: lap, position, speed, gear, timers, boost bar,
// minimap, countdown and finish messages. All DOM, updated from race state.
import { TRACK_LENGTH, pointAt } from './track.js';

export function formatTime(ms) {
  if (ms === null || ms === undefined) return '--:--.--';
  const totalSeconds = ms / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export class Hud {
  constructor() {
    this.el = {
      lapNow: document.getElementById('lapNow'),
      lapNote: document.getElementById('lapNote'),
      posNow: document.getElementById('posNow'),
      speedNow: document.getElementById('speedNow'),
      gearBox: document.getElementById('gearBox'),
      driftTag: document.getElementById('driftTag'),
      timeNow: document.getElementById('timeNow'),
      bestNow: document.getElementById('bestNow'),
      lastNow: document.getElementById('lastNow'),
      boostBar: document.getElementById('boostBar'),
      centerMsg: document.getElementById('centerMsg'),
      subMsg: document.getElementById('subMsg'),
      pauseTag: document.getElementById('pauseTag'),
      menu: document.getElementById('menu'),
      results: document.getElementById('results'),
      minimap: document.getElementById('minimap'),
    };
    this._mapCtx = this.el.minimap.getContext('2d');
    this._mapPoints = [];
    for (let i = 0; i < 160; i++) {
      const p = pointAt(i / 160);
      this._mapPoints.push([p.x, p.z]);
    }
    this._mapBounds = this._computeBounds();
  }

  _computeBounds() {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of this._mapPoints) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    }
    return { minX, maxX, minZ, maxZ };
  }

  _mapXY(x, z) {
    const b = this._mapBounds;
    const pad = 12;
    const w = this.el.minimap.width - pad * 2;
    const h = this.el.minimap.height - pad * 2;
    return [
      pad + ((x - b.minX) / (b.maxX - b.minX)) * w,
      pad + ((z - b.minZ) / (b.maxZ - b.minZ)) * h,
    ];
  }

  /** Full HUD refresh from the current race state. */
  update(state) {
    const { physics, position, rivals } = state;
    this.el.lapNow.textContent = String(Math.min(3, physics.lap));
    this.el.lapNote.textContent = physics.lap === 3 ? 'FINAL LAP — HARBOR GP' : 'NEON HARBOR GP';
    this.el.posNow.textContent = `P${position}`;
    const kmh = Math.round(Math.abs(physics.speed) * 3.6);
    this.el.speedNow.textContent = String(kmh);
    const gear = physics.speed <= 0.5 ? 1 : Math.min(6, 1 + Math.floor(Math.abs(physics.speed) / 11));
    this.el.gearBox.firstChild.textContent = `GEAR ${gear} · `;
    this.el.driftTag.textContent = physics.drifting ? 'DRIFT!' : '';
    this.el.timeNow.textContent = formatTime(Math.round(physics.raceTime * 1000));
    this.el.bestNow.textContent = formatTime(physics.bestLapMs);
    this.el.lastNow.textContent = formatTime(physics.lastLapMs);
    this.el.boostBar.style.width = `${Math.round(physics.boostCharge * 100)}%`;
    this.drawMinimap(physics, rivals);
  }

  /** Track outline + car dots (player cyan, rivals in their colors). */
  drawMinimap(physics, rivals) {
    const ctx = this._mapCtx;
    const W = this.el.minimap.width;
    const H = this.el.minimap.height;
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    this._mapPoints.forEach(([x, z], i) => {
      const [mx, my] = this._mapXY(x, z);
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    });
    ctx.closePath();
    ctx.stroke();
    const dot = (u, d, color, r) => {
      const p = pointAt(u);
      // Offset the dot laterally like the car: approximate with a small shift.
      const [mx, my] = this._mapXY(p.x, p.z);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
    };
    for (const rival of rivals) dot(rival.u, rival.d, `#${rival.def.color.toString(16).padStart(6, '0')}`, 4);
    dot(physics.u, physics.d, '#ffffff', 5);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    const [px, py] = this._mapXY(pointAt(physics.u).x, pointAt(physics.u).z);
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  showCenter(text, sub = '') {
    this.el.centerMsg.textContent = text;
    this.el.centerMsg.classList.remove('hidden');
    if (sub) {
      this.el.subMsg.textContent = sub;
      this.el.subMsg.classList.remove('hidden');
    }
  }

  hideCenter() {
    this.el.centerMsg.classList.add('hidden');
    this.el.subMsg.classList.add('hidden');
  }

  showPause(paused) {
    this.el.pauseTag.style.display = paused ? 'block' : 'none';
  }

  showMenu(show) {
    this.el.menu.classList.toggle('hidden', !show);
  }

  /** Fill and reveal the results panel. */
  showResults(physics, position) {
    document.getElementById('resultTitle').textContent =
      position === 1 ? 'YOU WIN THE HARBOR!' : 'FINISH!';
    document.getElementById('resultLine').textContent =
      position === 1
        ? 'First across the gantry under the lighthouse beam.'
        : `You finished P${position} — the harbor crowd still cheers.`;
    document.getElementById('resPos').textContent = `P${position}`;
    document.getElementById('resTime').textContent = formatTime(physics.finishTimeMs);
    document.getElementById('resBest').textContent = formatTime(physics.bestLapMs);
    document.getElementById('resTop').textContent = `${Math.round(physics.topSpeed)} km/h`;
    this.el.results.classList.remove('hidden');
  }

  hideResults() {
    this.el.results.classList.add('hidden');
  }
}
