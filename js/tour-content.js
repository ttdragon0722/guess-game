// 導覽的文字和推薦題庫。要換推薦,改 RECOMMENDED 就好。
import { MAX_SECONDS, MIN_SECONDS, PRESET_SECONDS } from './settings.js';

export const RECOMMENDED = Object.freeze([
  { id: 'people', reason: '歌手、偉人、動漫角色都有' },
  { id: 'guess-songs', reason: '用哼的，會唱歌的人最強' },
  { id: 'adult', reason: '尺度很大，滿 18 歲再點' },
  { id: 'nonsense', reason: '想笑到不行就選這個' },
  { id: 'animals', reason: '最好演，第一次玩先選它' },
]);

export const SETTING_NOTES = Object.freeze([
  { name: '每局時間', note: `${PRESET_SECONDS.join('、')} 秒，或自訂 ${MIN_SECONDS}～${MAX_SECONDS} 秒` },
  { name: '操作方式', note: '按左右，或傾斜手機' },
  { name: '左右對調', note: '按左右時，把正確和 PASS 換邊' },
  { name: '音效', note: '開或關' },
]);

// 題庫讀取失敗時,只推薦讀得到的。
export function recommend(decks) {
  return RECOMMENDED.flatMap(({ id, reason }) => {
    const deck = decks.find((item) => item.id === id);
    return deck ? [{ deck, reason }] : [];
  });
}
