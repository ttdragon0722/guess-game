// 用 Web Audio 即時合成音效,不需要音檔。
const PEAK = 0.35;

// 每個音:[頻率, 開始秒數, 長度, 波形]
const SOUNDS = Object.freeze({
  count: [[523, 0, 0.12, 'triangle']],
  start: [[784, 0, 0.1, 'triangle'], [1047, 0.1, 0.3, 'triangle']],
  correct: [[784, 0, 0.1, 'triangle'], [1175, 0.09, 0.22, 'triangle']],
  pass: [[330, 0, 0.12, 'square'], [220, 0.11, 0.2, 'square']],
  tick: [[988, 0, 0.06, 'square']],
  end: [[659, 0, 0.18, 'square'], [523, 0.2, 0.18, 'square'], [392, 0.4, 0.5, 'square']],
});
const VIBRATIONS = Object.freeze({ correct: 60, pass: [40, 50, 40], end: 500 });

export function createAudio(isEnabled) {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  const context = Context ? new Context() : null;

  function playNote([frequency, delay, length, type]) {
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(type === 'square' ? PEAK / 2 : PEAK, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + length);
  }

  return Object.freeze({
    // 瀏覽器規定要在點擊時啟動聲音。
    unlock() {
      context?.resume().catch((error) => console.warn('無法啟動音效', error));
    },
    play(name) {
      if (VIBRATIONS[name]) navigator.vibrate?.(VIBRATIONS[name]);
      if (context && isEnabled()) SOUNDS[name].forEach(playNote);
    },
  });
}
