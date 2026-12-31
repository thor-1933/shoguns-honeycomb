/**
 * Unified Laptop (WASD/Arrows + Mouse Drag / Q-E Look + Space Dive-Roll + C TV Peek)
 * and Phone (Joystick + Right Swipe + Dive Roll & TV Cam buttons) input controller.
 */
export class InputController {
  constructor({
    canvas,
    touchControlsEl,
    desktopHintsEl,
    joystickZoneEl,
    joystickKnobEl,
    cameraSwipeZoneEl,
    btnDashEl,
    btnPeekEl,
    onCameraDelta,
  }) {
    this.touchControlsEl = touchControlsEl;
    this.desktopHintsEl = desktopHintsEl;
    this.joystickKnobEl = joystickKnobEl;
    this.onCameraDelta = onCameraDelta;

    this.moveX = 0;
    this.moveY = 0;

    this._keys = new Set();
    this._dashQueued = false;
    this._peekQueued = false;

    this._joyId = null;
    this._joyOriginX = 0;
    this._joyOriginY = 0;
    this._joyX = 0;
    this._joyY = 0;

    this._camTouchId = null;
    this._camLastX = 0;
    this._camLastY = 0;

    this._mouseDragging = false;
    this._mouseLastX = 0;
    this._mouseLastY = 0;

    const isTouch =
      window.matchMedia('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0;
    this.mode = isTouch ? 'touch' : 'desktop';
    this._applyUI();

    this._bindKeyboard();
    this._bindMouse(canvas);
    this._bindJoystick(joystickZoneEl);
    this._bindCameraSwipe(cameraSwipeZoneEl);
    this._bindTouchButtons({ btnDashEl, btnPeekEl });
  }

  setMode(mode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this._applyUI();
  }

  _applyUI() {
    this.touchControlsEl.classList.toggle('hidden', this.mode !== 'touch');
    this.desktopHintsEl.classList.toggle('hidden', this.mode === 'touch');
    document.body.classList.toggle('is-touch', this.mode === 'touch');
  }

  consumeDash() {
    const v = this._dashQueued;
    this._dashQueued = false;
    return v;
  }

  consumePeek() {
    const v = this._peekQueued;
    this._peekQueued = false;
    return v;
  }

  triggerDash() {
    this._dashQueued = true;
  }

  triggerPeek() {
    this._peekQueued = true;
  }

  reset() {
    this._keys.clear();
    this._dashQueued = false;
    this._peekQueued = false;
    this._joyId = null;
    this._joyX = 0;
    this._joyY = 0;
    this._camTouchId = null;
    this._mouseDragging = false;
    this.moveX = 0;
    this.moveY = 0;
    if (this.joystickKnobEl) {
      this.joystickKnobEl.style.transform = 'translate(0px, 0px)';
    }
  }

  update(dt) {
    let kx = 0;
    let ky = 0;
    if (this._keys.has('KeyW') || this._keys.has('ArrowUp')) ky -= 1;
    if (this._keys.has('KeyS') || this._keys.has('ArrowDown')) ky += 1;
    if (this._keys.has('KeyA') || this._keys.has('ArrowLeft')) kx -= 1;
    if (this._keys.has('KeyD') || this._keys.has('ArrowRight')) kx += 1;

    const len = Math.hypot(kx, ky);
    if (len > 0) {
      kx /= len;
      ky /= len;
    }

    // Q / E keyboard camera rotation for laptop players who prefer keys over mouse drag
    if (this._keys.has('KeyQ')) this.onCameraDelta?.(-2.4 * dt, 0);
    if (this._keys.has('KeyE')) this.onCameraDelta?.(2.4 * dt, 0);

    if (Math.hypot(this._joyX, this._joyY) > 0.04) {
      this.moveX = this._joyX;
      this.moveY = this._joyY;
    } else {
      this.moveX = kx;
      this.moveY = ky;
    }
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      this.setMode('desktop');
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        if (e.code === 'Space') this._dashQueued = true;
        if (e.code === 'KeyC') this._peekQueued = true;
      }
      this._keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this._keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this._keys.clear();
      this._mouseDragging = false;
    });
  }

  _bindMouse(canvas) {
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') {
        this.setMode('desktop');
        this._mouseDragging = true;
        this._mouseLastX = e.clientX;
        this._mouseLastY = e.clientY;
        canvas.setPointerCapture?.(e.pointerId);
      } else if (e.pointerType === 'touch') {
        this.setMode('touch');
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && this._mouseDragging) {
        const dx = e.clientX - this._mouseLastX;
        const dy = e.clientY - this._mouseLastY;
        this._mouseLastX = e.clientX;
        this._mouseLastY = e.clientY;
        this.onCameraDelta?.(dx * 0.0065, dy * 0.0045);
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'mouse') this._mouseDragging = false;
    });
  }

  _bindJoystick(zoneEl) {
    const maxR = 40;
    zoneEl.addEventListener(
      'touchstart',
      (e) => {
        this.setMode('touch');
        if (this._joyId !== null) return;
        const t = e.changedTouches[0];
        this._joyId = t.identifier;
        const rect = zoneEl.querySelector('#joystick-base').getBoundingClientRect();
        this._joyOriginX = rect.left + rect.width / 2;
        this._joyOriginY = rect.top + rect.height / 2;
        this._updateJoy(t.clientX, t.clientY, maxR);
        e.preventDefault();
      },
      { passive: false }
    );

    zoneEl.addEventListener(
      'touchmove',
      (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this._joyId) {
            this._updateJoy(t.clientX, t.clientY, maxR);
            e.preventDefault();
            break;
          }
        }
      },
      { passive: false }
    );

    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this._joyId) {
          this._joyId = null;
          this._joyX = 0;
          this._joyY = 0;
          this.joystickKnobEl.style.transform = 'translate(0px, 0px)';
          break;
        }
      }
    };
    zoneEl.addEventListener('touchend', end);
    zoneEl.addEventListener('touchcancel', end);
  }

  _updateJoy(cx, cy, maxR) {
    let dx = cx - this._joyOriginX;
    let dy = cy - this._joyOriginY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    this.joystickKnobEl.style.transform = `translate(${dx}px, ${dy}px)`;
    this._joyX = dx / maxR;
    this._joyY = dy / maxR;
  }

  _bindCameraSwipe(swipeEl) {
    if (!swipeEl) return;
    swipeEl.addEventListener(
      'touchstart',
      (e) => {
        this.setMode('touch');
        if (this._camTouchId !== null) return;
        const t = e.changedTouches[0];
        this._camTouchId = t.identifier;
        this._camLastX = t.clientX;
        this._camLastY = t.clientY;
        e.preventDefault();
      },
      { passive: false }
    );

    swipeEl.addEventListener(
      'touchmove',
      (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this._camTouchId) {
            const dx = t.clientX - this._camLastX;
            const dy = t.clientY - this._camLastY;
            this._camLastX = t.clientX;
            this._camLastY = t.clientY;
            this.onCameraDelta?.(dx * 0.0075, dy * 0.005);
            e.preventDefault();
            break;
          }
        }
      },
      { passive: false }
    );

    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this._camTouchId) {
          this._camTouchId = null;
          break;
        }
      }
    };
    swipeEl.addEventListener('touchend', end);
    swipeEl.addEventListener('touchcancel', end);
  }

  _bindTouchButtons({ btnDashEl, btnPeekEl }) {
    const bind = (el, fn) => {
      el.addEventListener(
        'touchstart',
        (e) => {
          this.setMode('touch');
          fn();
          e.preventDefault();
          e.stopPropagation();
        },
        { passive: false }
      );
    };
    bind(btnDashEl, () => {
      this._dashQueued = true;
    });
    bind(btnPeekEl, () => {
      this._peekQueued = true;
    });
  }
}
