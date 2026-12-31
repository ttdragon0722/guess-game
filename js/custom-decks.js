// 存在這支手機裡的題庫。id 以 my- 開頭的是新題庫,其他的是加在內建題庫上的題目。
import { load, save } from './storage.js';

const KEY = 'my-decks';
const CUSTOM_ID = /^my-[a-z0-9]+$/;
const ANY_ID = /^[a-z0-9-]+$/;
export const MAX_NAME_LENGTH = 12;
export const MAX_TEXT_LENGTH = 20_000;
const DEFAULT_EMOJI = '✨';
const COLORS = Object.freeze(['#FFE45C', '#5FD8F2', '#D6147A', '#6A35E8', '#FFB3D4', '#0E5A7A']);

export const isCustomId = (id) => CUSTOM_ID.test(id);
export const createId = (now = Date.now()) => `my-${now.toString(36)}`;
const textOf = (value, limit) => (typeof value === 'string' ? value : '').slice(0, limit);

// 手機資料和分享連結都不能直接相信,逐欄檢查後才使用。
export function normalizeContent(raw) {
  return Object.freeze({
    name: textOf(raw?.name, MAX_NAME_LENGTH).trim(),
    emoji: textOf(raw?.emoji, 16).trim() || DEFAULT_EMOJI,
    text: textOf(raw?.text, MAX_TEXT_LENGTH),
  });
}

export function normalizeMine(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => typeof item?.id === 'string' && ANY_ID.test(item.id))
    .map((item) => Object.freeze({ id: item.id, ...normalizeContent(item) }));
}

export const readMine = () => normalizeMine(load(KEY, []));
export const writeMine = (mine) => save(KEY, mine);
export const removeMine = (mine, id) => mine.filter((item) => item.id !== id);
export const upsertMine = (mine, next) => (mine.some(({ id }) => id === next.id)
  ? mine.map((item) => (item.id === next.id ? next : item))
  : [...mine, next]);

export function colorFor(id) {
  const total = [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return COLORS[total % COLORS.length];
}
