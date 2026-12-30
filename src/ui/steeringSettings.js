import { TOUCH_STEERING, WORLD, touchLanePixels } from '../core/config.js';
import { DriftSteering } from '../game/steering.js';

// The preview uses the same drag distance and steering response as a real run.
export function setupSteeringSettings(stage, input) {
  const buttons = [...stage.querySelectorAll('[data-touch-steering]')];
  const hints = [...stage.querySelectorAll('[data-steering-hint]')];
  const labels = [...stage.querySelectorAll('[data-steering-current]')];
  const preview = stage.querySelector('#steeringPreview');
  const car = preview.querySelector('.preview-car');
  const motion = new DriftSteering();
  let pointer = null;
  let frame = 0;
  let lastTime = 0;

  function render() {
    // The car centres occupy the same 3-lane road proportions as gameplay.
    car.style.left = `${50 + motion.x / WORLD.roadHalf * 50}%`;
    car.style.transform = `translateX(-50%) rotate(${motion.roll * -38}deg)`;
  }

  function animate(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    motion.update(dt);
    render();
    if (motion.touchTarget !== null || Math.abs(motion.velocity) > 0.02 || Math.abs(motion.roll) > 0.01) {
      frame = requestAnimationFrame(animate);
    } else {
      frame = 0;
    }
  }

  function sync() {
    const preset = TOUCH_STEERING[input.touchSteering];
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.touchSteering === input.touchSteering));
    for (const hint of hints) hint.textContent = preset.description;
    for (const label of labels) label.textContent = preset.label;
    for (const button of buttons) {
      if (button.closest('#settingsScreen')) button.toggleAttribute('data-initial-focus', button.dataset.touchSteering === input.touchSteering);
    }
    motion.reset();
    render();
  }

  for (const button of buttons) {
    button.addEventListener('click', () => {
      input.setTouchSteering(button.dataset.touchSteering);
      sync();
    });
  }
  preview.addEventListener('pointerdown', (event) => {
    if (pointer || event.button > 0) return;
    pointer = { id: event.pointerId, x: event.clientX };
    preview.setPointerCapture(event.pointerId);
  });
  preview.addEventListener('pointermove', (event) => {
    if (pointer?.id !== event.pointerId) return;
    const delta = event.clientX - pointer.x;
    pointer.x = event.clientX;
    motion.moveTouch(delta * WORLD.laneStep / touchLanePixels(stage.clientWidth, input.touchSteering));
    if (!frame) {
      lastTime = performance.now();
      frame = requestAnimationFrame(animate);
    }
  });
  const release = (event) => {
    if (pointer?.id === event.pointerId) pointer = null;
  };
  preview.addEventListener('pointerup', release);
  preview.addEventListener('pointercancel', release);
  preview.addEventListener('lostpointercapture', release);
  sync();
}
