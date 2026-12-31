// 長按按鈕。手指移開、第二個觸點或螢幕關閉都會取消,手機倒下時不容易誤觸。
import { cancelHold, holdProgress } from '../motion.js';

export const HOLD_SECONDS = 1;
const MAX_MOVE = 30;
const activePointers = new Set();
const cancelAll = new Set();

const stopEverything = () => cancelAll.forEach((cancel) => cancel());
window.addEventListener('pointerdown', ({ pointerId }) => {
  activePointers.add(pointerId);
  if (activePointers.size > 1) stopEverything();
}, true);
['pointerup', 'pointercancel'].forEach((type) => {
  window.addEventListener(type, ({ pointerId }) => activePointers.delete(pointerId), true);
});
document.addEventListener('visibilitychange', () => {
  activePointers.clear();
  stopEverything();
});

export function bindHold(button, onComplete) {
  const bar = button.firstElementChild;
  let origin = null;

  function cancel() {
    if (!origin) return;
    origin = null;
    cancelHold(bar);
  }
  cancelAll.add(cancel);

  button.addEventListener('pointerdown', ({ clientX, clientY }) => {
    if (activePointers.size > 1) return;
    origin = { clientX, clientY };
    holdProgress(bar, HOLD_SECONDS, () => {
      cancel();
      onComplete();
    });
  });
  button.addEventListener('pointermove', ({ clientX, clientY }) => {
    if (origin && Math.hypot(clientX - origin.clientX, clientY - origin.clientY) > MAX_MOVE) cancel();
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((type) => button.addEventListener(type, cancel));
  button.addEventListener('contextmenu', (event) => event.preventDefault());
}
