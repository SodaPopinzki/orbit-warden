import { TARGET_FPS } from '../config.js';

const STEP = 1 / TARGET_FPS;
const MAX_ACCUMULATOR = 0.25;

export function startLoop(update, render) {
  let previous = performance.now();
  let accumulator = 0;
  let frameId = 0;

  function tick(time) {
    const dt = Math.min((time - previous) / 1000, MAX_ACCUMULATOR);
    previous = time;
    accumulator = Math.min(accumulator + dt, MAX_ACCUMULATOR);

    while (accumulator >= STEP) {
      update(STEP);
      accumulator -= STEP;
    }

    render();
    frameId = requestAnimationFrame(tick);
  }

  frameId = requestAnimationFrame(tick);

  return () => cancelAnimationFrame(frameId);
}
