// Neon Harbor Nights — keyboard and mouse input. Arrows/WASD drive, SPACE
// spends a boost charge, P pauses, R restarts, M mutes, ENTER starts.
export class Input {
  constructor() {
    this.up = false;
    this.down = false;
    this.left = false;
    this.right = false;
    this.boost = false;
    this._keys = new Set();
    this.onStart = null;    // called on ENTER / START click
    this.onPause = null;    // called on P / Escape
    this.onRestart = null;  // called on R
    this.onMute = null;     // called on M
    window.addEventListener('keydown', (e) => this._keydown(e));
    window.addEventListener('keyup', (e) => this._keyup(e));
    window.addEventListener('blur', () => this._keys.clear());
  }

  _keydown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    this._keys.add(e.key.toLowerCase());
    this._sync();
    if (e.key === 'Enter' && this.onStart) this.onStart();
    if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && this.onPause) this.onPause();
    if ((e.key === 'r' || e.key === 'R') && this.onRestart) this.onRestart();
    if ((e.key === 'm' || e.key === 'M') && this.onMute) this.onMute();
  }

  _keyup(e) {
    this._keys.delete(e.key.toLowerCase());
    this._sync();
  }

  _sync() {
    const k = this._keys;
    this.up = k.has('w') || k.has('arrowup');
    this.down = k.has('s') || k.has('arrowdown');
    this.left = k.has('a') || k.has('arrowleft');
    this.right = k.has('d') || k.has('arrowright');
    this.boost = k.has(' ');
  }

  /** True while the player holds the throttle. */
  get driving() {
    return this.up || this.down || this.left || this.right;
  }
}
