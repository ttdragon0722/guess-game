// 傾斜判定。角度 0 = 螢幕直立,正值 = 螢幕朝天,負值 = 螢幕朝地。
import { CORRECT, PASS } from './session.js';

const TRIGGER_DEGREES = 38;
const NEUTRAL_DEGREES = 18;
const MAX_BASELINE = 25;
const toRadians = (degrees) => (degrees * Math.PI) / 180;

// 重力在螢幕法線上的分量,手機往左或往右橫放結果都一樣。
export function screenAngle(beta, gamma) {
  const facingUp = Math.cos(toRadians(beta)) * Math.cos(toRadians(gamma));
  return (Math.asin(Math.max(-1, Math.min(1, facingUp))) * 180) / Math.PI;
}

// 以開始時的姿勢為準(額頭和胸前的角度不同),但不接受誇張的起始角度。
export function createTilt(startAngle = 0) {
  const baseline = Math.max(-MAX_BASELINE, Math.min(MAX_BASELINE, startAngle));
  return Object.freeze({ baseline, armed: false });
}

export function stepTilt(state, angle) {
  const offset = angle - state.baseline;
  if (!state.armed) {
    const armed = Math.abs(offset) < NEUTRAL_DEGREES;
    return { state: armed ? { ...state, armed } : state, result: null };
  }
  if (Math.abs(offset) < TRIGGER_DEGREES) return { state, result: null };
  return { state: { ...state, armed: false }, result: offset < 0 ? CORRECT : PASS };
}

// 必須在點擊事件中呼叫,iPhone 才會跳出授權視窗。
export async function requestTiltPermission() {
  const Sensor = globalThis.DeviceOrientationEvent;
  if (!Sensor) return false;
  if (typeof Sensor.requestPermission !== 'function') return true;
  try {
    return (await Sensor.requestPermission()) === 'granted';
  } catch (error) {
    console.warn('無法取得動作感測權限', error);
    return false;
  }
}

export function watchTilt(onAngle) {
  const listener = ({ beta, gamma }) => {
    if (beta !== null && gamma !== null) onAngle(screenAngle(beta, gamma));
  };
  window.addEventListener('deviceorientation', listener);
  return () => window.removeEventListener('deviceorientation', listener);
}
