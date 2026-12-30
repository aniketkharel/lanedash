import { TOUCH_STEERING, WORLD, touchLanePixels } from '../../core/config.js';
import { DEFAULT_BINDINGS, loadBindings, loadTouchSteering, saveBindings, saveTouchSteering } from '../../core/storage.js';
import { clamp } from '../../core/utils.js';

export function bindActionButton(element, action, immediateTouch = false) {
  if (!element) return;
  let touchAt = -Infinity;
  const isTouch = (event) => event.pointerType === 'touch' || event.pointerType === 'pen';
  const pointerDown = event => {
    if (!isTouch(event) || event.button > 0) return;
    event.preventDefault();
    touchAt = performance.now();
    action();
  };
  const pointerUp = event => {
    if (isTouch(event)) touchAt = performance.now();
  };
  const click = event => {
    event.currentTarget.blur();
    const syntheticTouch = isTouch(event) || event.sourceCapabilities?.firesTouchEvents || (!event.pointerType && performance.now() - touchAt < 800);
    if (immediateTouch && event.detail !== 0 && syntheticTouch) return;
    action();
  };
  if (immediateTouch) {
    element.addEventListener('pointerdown', pointerDown);
    element.addEventListener('pointerup', pointerUp);
  }
  element.addEventListener('click', click);
  return {
    destroy() {
      element.removeEventListener('click', click);
      if (immediateTouch) {
        element.removeEventListener('pointerdown', pointerDown);
        element.removeEventListener('pointerup', pointerUp);
      }
    },
  };
}

// Svelte attachment that keeps immediate touch activation and keyboard click semantics.
export function immediateAction(action) {
  return element => bindActionButton(element, action, true).destroy;
}

export class Input {
  constructor(stage, handlers, shell) {
    this.stage = stage;
    this.handlers = handlers;
    this.pointer = null;
    this.heldLeft = false;
    this.heldRight = false;
    this.lastSteer = 0;
    this.touchSteering = loadTouchSteering();
    this.bindings = loadBindings();
    this.gamepadSteer = 0;
    this.gamepadPrev = [];
    this.pollGamepad = this.pollGamepad.bind(this);

    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
    this.onBlur = this.onBlur.bind(this);
    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerMove = this.onPointerMove.bind(this);
    this.onPointerUp = this.onPointerUp.bind(this);
    this.onPointerCancel = this.onPointerCancel.bind(this);

    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp, { passive: false });
    window.addEventListener('blur', this.onBlur);
    stage.addEventListener('pointerdown', this.onPointerDown);
    stage.addEventListener('pointermove', this.onPointerMove);
    stage.addEventListener('pointerup', this.onPointerUp);
    stage.addEventListener('pointercancel', this.onPointerCancel);
    stage.addEventListener('lostpointercapture', this.onPointerCancel);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.onBlur(); });
    let previousState;
    let previousOverlay;
    shell?.subscribe(({ state, overlay }) => {
      if (state === previousState && overlay === previousOverlay) return;
      previousState = state;
      previousOverlay = overlay;
      if (this.handlers.canPlay && !this.handlers.canPlay()) this.onBlur();
    });
    if (typeof requestAnimationFrame === 'function') this.pollGamepad();
  }

  setBinding(action, code) {
    if (!Object.hasOwn(DEFAULT_BINDINGS, action) || typeof code !== 'string' || !code) return false;
    this.bindings = { ...this.bindings, [action]: code };
    saveBindings(this.bindings);
    return true;
  }

  isLeftCode(code) { return code === 'ArrowLeft' || code === this.bindings.left; }
  isRightCode(code) { return code === 'ArrowRight' || code === this.bindings.right; }
  isBoostCode(code) {
    return code === this.bindings.boost || code === 'ArrowUp' || code === 'KeyW'
      || code === 'ShiftLeft' || code === 'ShiftRight';
  }
  isFireCode(code) { return code === this.bindings.fire; }

  pollGamepad() {
    const canPlay = !this.handlers.canPlay || this.handlers.canPlay();
    let steer = 0;
    if (typeof navigator !== 'undefined' && navigator.getGamepads) {
      const pad = [...navigator.getGamepads()].find(item => item && item.connected);
      if (pad && canPlay) {
        const axis = Math.abs(pad.axes?.[0] ?? 0) > 0.18 ? pad.axes[0] : 0;
        const dpad = (pad.buttons?.[15]?.pressed ? 1 : 0) - (pad.buttons?.[14]?.pressed ? 1 : 0);
        steer = clamp(axis || dpad, -1, 1);
        if (!this.gamepadPrev.length) this.gamepadPrev = (pad.buttons || []).map(button => Boolean(button?.pressed));
        const pressed = index => Boolean(pad.buttons?.[index]?.pressed);
        const fire = pressed(0) || pressed(5);
        const boost = pressed(7) || pressed(6);
        if (fire && !this.gamepadPrev[0]) {
          this.handlers.fire?.();
        }
        if (boost && !this.gamepadPrev[7]) {
          this.handlers.boost?.();
        }
        if (pressed(9) && !this.gamepadPrev[9]) this.handlers.pause?.();
        this.gamepadPrev = (pad.buttons || []).map(button => Boolean(button?.pressed));
      } else if (!pad) {
        this.gamepadPrev = [];
      }
    }
    if (steer !== this.gamepadSteer) {
      this.gamepadSteer = steer;
      this.updateSteer();
    }
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(this.pollGamepad);
  }

  setTouchSteering(preset) {
    if (!Object.hasOwn(TOUCH_STEERING, preset)) return;
    this.touchSteering = preset;
    saveTouchSteering(preset);
  }

  static isInteractive(target) {
    return target instanceof Element && Boolean(target.closest('button, a, input, select, textarea'));
  }

  static isSteerCode(code) {
    return code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowRight' || code === 'KeyD';
  }

  updateSteer() {
    const keyboard = (this.heldRight ? 1 : 0) - (this.heldLeft ? 1 : 0);
    const analog = this.pointer ? this.pointer.steer : 0;
    const value = clamp(keyboard + analog + this.gamepadSteer, -1, 1);
    if (value !== this.lastSteer) {
      this.lastSteer = value;
      this.handlers.steer?.(value);
    }
  }

  onKeyDown(event) {
    if (event.defaultPrevented) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (this.handlers.menuKey?.(event)) return;

    const { code } = event;
    if (Input.isInteractive(event.target) && (code === 'Space' || code === 'Enter')) return;

    if (this.isLeftCode(code) || this.isRightCode(code)) {
      event.preventDefault();
      if (event.repeat) return;
      if (this.isLeftCode(code)) this.heldLeft = true;
      else this.heldRight = true;
      this.updateSteer();
      return;
    }

    if (event.repeat) return;

    let handled = true;
    if (this.isBoostCode(code)) {
      this.handlers.boost?.();
    } else if (this.isFireCode(code)) {
      this.handlers.fire?.();
    } else {
      switch (code) {
        case 'Enter':
          this.handlers.enter?.();
          break;
        case 'KeyR':
          this.handlers.restart?.();
          break;
        case 'KeyP':
        case 'Escape':
          this.handlers.pause?.();
          break;
        case 'KeyU':
          this.handlers.upgrade?.();
          break;
        case 'KeyM':
          this.handlers.mute?.();
          break;
        default:
          handled = false;
      }
    }
    if (handled) event.preventDefault();
  }

  onKeyUp(event) {
    const { code } = event;
    if (!this.isLeftCode(code) && !this.isRightCode(code)) return;
    if (!this.handlers.canPlay || this.handlers.canPlay()) event.preventDefault();
    if (this.isLeftCode(code)) this.heldLeft = false;
    else this.heldRight = false;
    this.updateSteer();
  }

  onBlur() {
    const id = this.pointer?.id;
    this.heldLeft = false;
    this.heldRight = false;
    if (this.gamepadSteer !== 0) this.gamepadSteer = 0;
    this.gamepadPrev = [];
    this.pointer = null;
    this.handlers.cancelTouch?.();
    if (id !== undefined && this.stage.hasPointerCapture?.(id)) this.stage.releasePointerCapture(id);
    this.updateSteer();
  }

  onPointerDown(event) {
    if (this.handlers.canPlay && !this.handlers.canPlay()) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (Input.isInteractive(event.target) || this.pointer) return;
    this.pointer = {
      id: event.pointerId,
      type: event.pointerType,
      x: event.clientX,
      y: event.clientY,
      lastX: event.clientX,
      gesture: null,
      startTime: performance.now(),
      steer: 0,
      swipedUp: false,
      maxDist: 0,
    };
    try {
      this.stage.setPointerCapture(event.pointerId);
    } catch {
      this.pointer = null;
    }
  }

  onPointerMove(event) {
    if (this.handlers.canPlay && !this.handlers.canPlay()) return;
    const pointer = this.pointer;
    if (!pointer || pointer.id !== event.pointerId) return;

    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    pointer.maxDist = Math.max(pointer.maxDist, Math.hypot(dx, dy));

    const width = this.stage.clientWidth;
    if (pointer.type === 'touch' || pointer.type === 'pen') {
      this.moveTouchPointer(pointer, event, dx, dy, width);
      return;
    }
    const deadzone = Math.max(8, width * 0.018);
    const range = deadzone + Math.max(24, width * 0.085);

    let steer = 0;
    if (absX > deadzone && absX > absY * 0.75) {
      steer = Math.sign(dx) * clamp((absX - deadzone) / (range - deadzone), 0, 1);
    }
    if (steer !== pointer.steer) {
      pointer.steer = steer;
      this.updateSteer();
    }

    const boostThreshold = Math.max(26, width * 0.055);
    if (!pointer.swipedUp && dy < -boostThreshold && absY > absX * 1.4) {
      pointer.swipedUp = true;
      pointer.steer = 0;
      this.updateSteer();
      this.handlers.boost?.();
    }
  }

  moveTouchPointer(pointer, event, dx, dy, width) {
    let delta = event.clientX - pointer.lastX;
    pointer.lastX = event.clientX;
    if (!pointer.gesture) {
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      if (!pointer.swipedUp && dy < -Math.max(26, width * 0.055) && absY > absX * 1.4) {
        pointer.swipedUp = true;
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        this.handlers.boost?.();
        return;
      }
      if (absX < 4 || absX < absY * 0.75) return;
      pointer.gesture = 'drag';
      delta = dx;
    }
    if (this.heldLeft || this.heldRight || delta === 0) return;
    const pixelsPerLane = touchLanePixels(width, this.touchSteering);
    this.handlers.moveTouch?.(delta * WORLD.laneStep / pixelsPerLane);
  }

  onPointerUp(event) {
    const pointer = this.pointer;
    if (!pointer || pointer.id !== event.pointerId) return;
    this.pointer = null;
    try {
      this.stage.releasePointerCapture(event.pointerId);
    } catch {
      this.pointer = null;
    }
    this.updateSteer();
    if (!pointer.swipedUp && pointer.maxDist < 14 && performance.now() - pointer.startTime < 450) {
      this.handlers.tap?.();
    }
  }

  onPointerCancel(event) {
    if (!this.pointer || this.pointer.id !== event.pointerId) return;
    if (this.pointer.gesture === 'drag') this.handlers.cancelTouch?.();
    this.pointer = null;
    this.updateSteer();
  }
}
