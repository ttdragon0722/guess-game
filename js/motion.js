// 所有 GSAP 動畫。只動 transform 與 opacity,讓手機維持流暢。
const { gsap } = window;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const time = (seconds) => (reduced.matches ? 0.01 : seconds);

export function dealBands(bands) {
  gsap.from(bands, {
    yPercent: 130, duration: time(0.6), stagger: time(0.05), ease: 'back.out(1.2)', clearProps: 'transform',
  });
}

export function slideIn(screen, fromRight = true) {
  gsap.fromTo(screen, { xPercent: fromRight ? 100 : -30 }, {
    xPercent: 0, duration: time(0.35), ease: 'power3.out', clearProps: 'transform',
  });
}

// 從點擊處長出色塊蓋滿畫面,再執行 onCovered 換頁。
export function coverFrom(blob, { x, y, color }, onCovered) {
  const reach = Math.hypot(window.innerWidth, window.innerHeight);
  blob.hidden = false;
  gsap.killTweensOf(blob);
  gsap.set(blob, { left: x, top: y, backgroundColor: color, scale: 0, opacity: 1 });
  gsap.timeline({ onComplete: () => { blob.hidden = true; } })
    .to(blob, { scale: reach / 48, duration: time(0.42), ease: 'power2.in' })
    .call(onCovered)
    .to(blob, { opacity: 0, duration: time(0.12) }, '+=0.02');
}

export function openSheet(sheet, card) {
  gsap.fromTo(sheet, { opacity: 0 }, { opacity: 1, duration: time(0.2), clearProps: 'opacity' });
  gsap.fromTo(card, { yPercent: 100 }, { yPercent: 0, duration: time(0.45), ease: 'back.out(1.1)', clearProps: 'transform' });
}

export function popNumber(element) {
  gsap.fromTo(element, { scale: 0.3, opacity: 0, x: 0, rotation: 0 }, {
    scale: 1, opacity: 1, duration: time(0.4), ease: 'back.out(2.2)', overwrite: true,
  });
}

export function popWord(element) {
  gsap.fromTo(element, { scale: 0.7, opacity: 0 }, {
    scale: 1, opacity: 1, duration: time(0.28), ease: 'back.out(1.7)', overwrite: true,
  });
}

// 全螢幕閃色蓋住舊題,在蓋滿時換成新題。
export function flashAnswer(flash, onCovered) {
  const label = flash.firstElementChild;
  gsap.killTweensOf([flash, label]);
  return gsap.timeline()
    .set(flash, { opacity: 1 })
    .fromTo(label, { scale: 0.5 }, { scale: 1, duration: time(0.22), ease: 'back.out(3)' })
    .call(onCovered)
    .to(flash, { opacity: 0, duration: time(0.16), ease: 'power1.in' }, '+=0.12');
}

export function pulse(element) {
  gsap.fromTo(element, { scale: 1.25 }, { scale: 1, duration: time(0.4), ease: 'power2.out', overwrite: true });
}

export function holdProgress(bar, seconds, onComplete) {
  gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: seconds, ease: 'none', overwrite: true, onComplete });
}

export function cancelHold(bar) {
  gsap.to(bar, { scaleX: 0, duration: time(0.15), overwrite: true });
}

export function countUp(element, total) {
  const counter = { value: 0 };
  gsap.to(counter, {
    value: total, duration: time(Math.min(1, 0.15 * total)), ease: 'power1.out',
    onUpdate: () => { element.textContent = String(Math.round(counter.value)); },
    onComplete: () => { element.textContent = String(total); },
  });
  gsap.fromTo(element, { scale: 0.5 }, { scale: 1, duration: time(0.6), ease: 'back.out(2)' });
}

export function showToast(element, message) {
  element.textContent = message;
  element.hidden = false;
  gsap.killTweensOf(element);
  gsap.timeline()
    .fromTo(element, { y: 80, opacity: 0 }, { y: 0, opacity: 1, duration: time(0.3), ease: 'back.out(1.5)' })
    .to(element, { opacity: 0, duration: time(0.25), delay: 3.5, onComplete: () => { element.hidden = true; } });
}
