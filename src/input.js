// Ввод: клавиатура + тач-кнопки. Состояние читается игрой каждый шаг.

const JUMP_KEYS = new Set(['Space', 'KeyW', 'ArrowUp']);
const LEFT_KEYS = new Set(['KeyA', 'ArrowLeft']);
const RIGHT_KEYS = new Set(['KeyD', 'ArrowRight']);
const FIRE_KEYS = new Set(['KeyJ', 'KeyZ', 'KeyK', 'KeyX']);
const GRENADE_KEYS = new Set(['KeyG', 'KeyL']);

export class Input {
  constructor() {
    this.state = {
      left: false,
      right: false,
      up: false,
      jump: false,
      jumpPressed: false,
      fire: false,
      grenadePressed: false,
    };
    this.keys = new Set();
    this.touch = { left: false, right: false, jump: false, fire: false };
    this.mouseFire = false;
    this.onGesture = null;
    this.onPause = null;
    this.onMute = null;
    this.onConfirm = null;
    this.onAnyKey = null;
    this._bound = false;
  }

  attach(win = window) {
    if (this._bound) return;
    this._bound = true;

    win.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        this.onPause?.();
        return;
      }
      if (e.code === 'KeyM') {
        this.onMute?.();
        return;
      }
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        this.onConfirm?.();
        return;
      }
      if (e.repeat) return;
      if (JUMP_KEYS.has(e.code) || LEFT_KEYS.has(e.code) || RIGHT_KEYS.has(e.code) || FIRE_KEYS.has(e.code)) {
        e.preventDefault();
      }
      this.onGesture?.();
      this.onAnyKey?.();
      this.keys.add(e.code);
      if (JUMP_KEYS.has(e.code)) {
        this.state.jumpPressed = true;
        this.state.jump = true;
      }
      if (FIRE_KEYS.has(e.code)) this.state.fire = true;
      if (GRENADE_KEYS.has(e.code)) this.state.grenadePressed = true;
      this._sync();
    });

    win.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (JUMP_KEYS.has(e.code)) this.state.jump = false;
      this._sync();
    });

    win.addEventListener('blur', () => this.releaseAll());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.releaseAll();
    });
  }

  releaseAll() {
    this.keys.clear();
    this.state.left = this.state.right = this.state.up = false;
    this.state.jump = this.state.fire = false;
    this.state.jumpPressed = false;
    this.state.grenadePressed = false;
    this.mouseFire = false;
    for (const k of Object.keys(this.touch)) this.touch[k] = false;
  }

  _sync() {
    const k = this.keys;
    let left = false, right = false, jump = false, up = false, fire = false;
    for (const c of k) {
      if (LEFT_KEYS.has(c)) left = true;
      if (RIGHT_KEYS.has(c)) right = true;
      if (JUMP_KEYS.has(c)) { jump = true; up = true; }
      if (FIRE_KEYS.has(c)) fire = true;
    }
    this.state.left = left || this.touch.left;
    this.state.right = right || this.touch.right;
    this.state.jump = jump || this.touch.jump;
    this.state.up = up;
    this.state.fire = fire || this.touch.fire || this.mouseFire;
  }

  // Тач-кнопки: указатель зажимает действие, отпускание снимает.
  bindButton(el, action) {
    if (!el) return;
    const down = (e) => {
      e.preventDefault();
      this.onGesture?.();
      this.touch[action] = true;
      el.classList.add('pressed');
      if (action === 'jump') this.state.jumpPressed = true;
      if (action === 'grenade') this.state.grenadePressed = true;
      this._sync();
      try { el.setPointerCapture?.(e.pointerId); } catch (_) {}
    };
    const up = (e) => {
      e.preventDefault();
      this.touch[action] = false;
      el.classList.remove('pressed');
      this._sync();
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  consumeJump() {
    const p = this.state.jumpPressed;
    this.state.jumpPressed = false;
    return p;
  }
}
