// 導覽裡的示範手機:重複播放「正確」和「PASS」的動作。
import { CORRECT, PASS } from './session.js';
import { CONTROL_TILT } from './settings.js';

const { gsap } = window;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const TILT_DEGREES = Object.freeze({ [CORRECT]: -52, [PASS]: 52 }); // 負值是螢幕朝地
const LABELS = Object.freeze({ [CORRECT]: '正確', [PASS]: 'PASS' });
const QUESTION = '長頸鹿';

// 回傳停止函式。sides 是畫面左右兩側各代表什麼。
export function playDemo(phone, { control, sides }) {
  const word = phone.querySelector('[data-demo-word]');
  const finger = phone.querySelector('[data-demo-finger]');
  const tilting = control === CONTROL_TILT;
  const paint = (result) => {
    phone.dataset.result = result ?? '';
    word.textContent = result ? LABELS[result] : QUESTION;
  };
  phone.querySelectorAll('[data-demo-edge]').forEach((edge) => {
    edge.hidden = tilting;
    edge.dataset.result = sides[edge.dataset.demoEdge];
  });
  gsap.set(phone, { rotationX: 0 });
  gsap.set(finger, { opacity: 0 });
  paint(null);
  if (reduced.matches) return () => {};

  const addAnswer = (timeline, result) => {
    if (tilting) {
      return timeline
        .to(phone, { rotationX: TILT_DEGREES[result], duration: 0.4, ease: 'power2.inOut' }, '+=0.9')
        .call(paint, [result])
        .to(phone, { rotationX: 0, duration: 0.4, ease: 'power2.inOut' }, '+=0.8')
        .call(paint, [null]);
    }
    const isLeft = sides.left === result;
    return timeline
      .set(finger, { left: isLeft ? '16%' : '84%', scale: 1.5 }, '+=0.9')
      .to(finger, { opacity: 1, scale: 1, duration: 0.25, ease: 'power2.out' })
      .call(paint, [result])
      .to(finger, { opacity: 0, duration: 0.2 }, '+=0.8')
      .call(paint, [null]);
  };
  const timeline = [CORRECT, PASS].reduce(addAnswer, gsap.timeline({ repeat: -1 }));
  return () => timeline.kill();
}
