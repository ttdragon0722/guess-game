// localStorage 在無痕模式可能不能用,失敗時遊戲仍要能玩。
const PREFIX = 'guess-game:';

export function load(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (error) {
    console.warn(`讀取 ${key} 失敗,改用預設值`, error);
    return fallback;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.warn(`儲存 ${key} 失敗`, error);
    return false;
  }
}
