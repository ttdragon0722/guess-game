export const MIN_SECONDS = 10;
export const MAX_SECONDS = 600;
export const PRESET_SECONDS = Object.freeze([30, 60, 90, 120]);
export const CONTROL_TAP = 'tap';
export const CONTROL_TILT = 'tilt';

export const DEFAULTS = Object.freeze({
  seconds: 60,
  control: CONTROL_TAP,
  swapSides: false,
  sound: true,
});

export function clampSeconds(value) {
  const seconds = Math.round(Number(value));
  if (!Number.isFinite(seconds) || seconds === 0) return DEFAULTS.seconds;
  return Math.max(MIN_SECONDS, Math.min(MAX_SECONDS, seconds));
}

const boolean = (value, fallback) => (typeof value === 'boolean' ? value : fallback);

// 手機裡存的資料可能過期或損壞,逐欄檢查後才使用。
export function normalizeSettings(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return Object.freeze({
    seconds: clampSeconds(source.seconds ?? DEFAULTS.seconds),
    control: source.control === CONTROL_TILT ? CONTROL_TILT : CONTROL_TAP,
    swapSides: boolean(source.swapSides, DEFAULTS.swapSides),
    sound: boolean(source.sound, DEFAULTS.sound),
  });
}
