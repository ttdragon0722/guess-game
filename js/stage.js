// 舞台永遠是橫的:畫面為直向時旋轉 90 度,並換算觸控位置。
import { CORRECT, PASS } from './session.js';

export const isPortrait = () => window.innerHeight > window.innerWidth;

export function layoutStage(stage) {
  const { innerWidth, innerHeight } = window;
  stage.classList.toggle('is-rotated', isPortrait());
  stage.style.setProperty('--stage-width', `${Math.max(innerWidth, innerHeight)}px`);
  stage.style.setProperty('--stage-height', `${Math.min(innerWidth, innerHeight)}px`);
}

// 螢幕朝外時,拿手機的人的右手在畫面左側,所以預設左側是「正確」。
export const sideResults = (swapSides) =>
  (swapSides ? { left: PASS, right: CORRECT } : { left: CORRECT, right: PASS });

export function resultAt({ clientX, clientY }, swapSides) {
  const ratio = isPortrait() ? clientY / window.innerHeight : clientX / window.innerWidth;
  const sides = sideResults(swapSides);
  return ratio < 0.5 ? sides.left : sides.right;
}
