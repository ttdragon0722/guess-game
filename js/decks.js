import { plainText, widthOf } from './fit-text.js';

export const MAX_WORD_LENGTH = 8; // 中文字數上限
export const MAX_WORD_WIDTH = 12; // 英文比較窄,例如 Stack Overflow 也放得下
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const DECK_ID = /^[a-z0-9-]+$/;
const DEFAULT_HOW_TO = '隊友用比的或描述，不能說出題目裡的字。';
const textOr = (value, fallback) => (typeof value === 'string' && value.trim() ? value.trim() : fallback);

// 題目可以是字串,或 { "word": "題目", "hint": "給隊友看的答案" }。
function toEntry(item) {
  if (typeof item === 'string') return { word: item.trim(), hint: '' };
  if (item && typeof item === 'object' && typeof item.word === 'string') {
    return { word: item.word.trim(), hint: typeof item.hint === 'string' ? item.hint.trim() : '' };
  }
  return null;
}

const isValidWord = (word) => {
  const text = plainText(word).trim();
  const wideChars = [...text].filter((char) => char.charCodeAt(0) >= 0x80).length;
  return text.length > 0 && wideChars <= MAX_WORD_LENGTH && widthOf(text) <= MAX_WORD_WIDTH;
};

// boosts 讓部分題目更常出現:[{ "weight": 4, "words": ["題目"] }]
function parseWeights(boosts, words, id) {
  if (boosts === undefined) return {};
  if (!Array.isArray(boosts)) throw new Error(`題庫 ${id} 的 boosts 要是陣列`);
  const pairs = boosts.flatMap((boost) => {
    if (!Number.isFinite(boost?.weight) || boost.weight <= 0 || !Array.isArray(boost.words)) {
      throw new Error(`題庫 ${id} 的 boosts 需要大於 0 的 weight 和 words`);
    }
    return boost.words.map((word) => [word, boost.weight]);
  });
  const known = pairs.filter(([word]) => words.includes(word));
  if (known.length < pairs.length) console.warn(`題庫 ${id} 的 boosts 有 ${pairs.length - known.length} 個不存在的題目`);
  return Object.fromEntries(known);
}

export function parseDeck(raw, id) {
  if (!raw || typeof raw !== 'object') throw new Error(`題庫 ${id} 不是有效的 JSON 物件`);
  const { name, emoji, color, words, about, howTo, boosts } = raw;
  if (typeof name !== 'string' || !name.trim()) throw new Error(`題庫 ${id} 缺少 name`);
  if (!HEX_COLOR.test(color)) throw new Error(`題庫 ${id} 的 color 要像 #FF6B98`);
  if (!Array.isArray(words)) throw new Error(`題庫 ${id} 缺少 words`);
  const entries = words.map(toEntry).filter((entry) => entry && isValidWord(entry.word));
  const unique = [...new Map(entries.map((entry) => [entry.word, entry])).values()];
  const valid = unique.map((entry) => entry.word);
  if (valid.length < words.length) {
    console.warn(`題庫 ${id} 略過 ${words.length - valid.length} 個重複、空白或太長的題目`);
  }
  if (valid.length === 0) throw new Error(`題庫 ${id} 沒有可用的題目`);
  return Object.freeze({
    id,
    name: name.trim(),
    emoji: typeof emoji === 'string' ? emoji : '❓',
    color,
    about: textOr(about, `${name.trim()}相關的題目。`),
    howTo: textOr(howTo, DEFAULT_HOW_TO),
    words: Object.freeze(valid),
    weights: Object.freeze(parseWeights(boosts, valid, id)),
    hints: Object.freeze(Object.fromEntries(unique.filter((entry) => entry.hint).map((entry) => [entry.word, entry.hint]))),
  });
}

async function fetchJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`讀取 ${path} 失敗(${response.status})`);
  return response.json();
}

// 單一題庫壞掉不影響其他題庫。
export async function loadDecks() {
  const index = await fetchJson('data/index.json');
  if (!Array.isArray(index?.decks)) throw new Error('data/index.json 缺少 decks');
  const results = await Promise.allSettled(index.decks.map(async (id) => {
    if (!DECK_ID.test(id)) throw new Error(`題庫代號不合法:${id}`);
    return parseDeck(await fetchJson(`data/${id}.json`), id);
  }));
  const failed = results.filter(({ status }) => status === 'rejected');
  failed.forEach(({ reason }) => console.error(reason));
  return {
    decks: results.filter(({ status }) => status === 'fulfilled').map(({ value }) => value),
    failedCount: failed.length,
  };
}
