import { colorFor, isCustomId } from './custom-decks.js';
import { BOOST_WEIGHT, isValidWord, parseLines } from './deck-text.js';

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

const MIXED_WEIGHT = 1;

// 把手機裡加的題目併進題庫。
function extendDeck(deck, extension) {
  if (!extension) return deck;
  const { entries } = parseLines(extension.text, deck.words);
  const pairsOf = (pick, value) => Object.fromEntries(entries.filter(pick).map((entry) => [entry.word, value(entry)]));
  return Object.freeze({
    ...deck,
    words: Object.freeze([...deck.words, ...entries.map(({ word }) => word)]),
    hints: Object.freeze({ ...deck.hints, ...pairsOf(({ hint }) => hint, ({ hint }) => hint) }),
    weights: Object.freeze({ ...deck.weights, ...pairsOf(({ boosted }) => boosted, () => BOOST_WEIGHT) }),
  });
}

// 歌詞題「哼哼哈兮|《雙截棍》周杰倫」改成題目是歌名、備註是歌手。
function useTitle(entry) {
  const [, title, artist] = entry.hint.match(/^《(.+)》(.*)$/) ?? [];
  return title ? { ...entry, word: title, hint: artist.trim() } : entry;
}

// 同一首歌只留一題,保留第一個備註和最高的權重。
function mergeEntries(entries) {
  const merged = entries.reduce((map, entry) => {
    const known = map.get(entry.word);
    const next = known ? { ...known, hint: known.hint || entry.hint, weight: Math.max(known.weight, entry.weight) } : entry;
    return new Map([...map, [entry.word, next]]);
  }, new Map());
  return [...merged.values()];
}

// include 的題庫沒有自己的題目,而是混合其他題庫。
// 自己的 boosts 會蓋過來源的權重,例如把冷門歌調低。
function mixDecks(raw, id, decks) {
  const sources = decks.filter((deck) => raw.include.includes(deck.id));
  const entries = sources.flatMap((deck) => {
    const own = deck.words.map((word) => ({ word, hint: deck.hints[word] ?? '', weight: deck.weights[word] ?? MIXED_WEIGHT }));
    return raw.titleFromHint?.includes(deck.id) ? own.map(useTitle) : own;
  });
  const merged = mergeEntries(entries);
  const inherited = merged.filter(({ weight }) => weight !== MIXED_WEIGHT).map(({ word, weight }) => ({ weight, words: [word] }));
  const words = merged.map(({ word, hint }) => ({ word, hint }));
  return parseDeck({ ...raw, words, boosts: [...inherited, ...(raw.boosts ?? [])] }, id);
}

function parseCustom({ id, name, emoji, text }) {
  const { entries } = parseLines(text);
  return parseDeck({
    name, emoji, color: colorFor(id), words: entries,
    about: '你在這支手機上新增的題庫。',
    boosts: [{ weight: BOOST_WEIGHT, words: entries.filter(({ boosted }) => boosted).map(({ word }) => word) }],
  }, id);
}

// 單一題庫壞掉不影響其他題庫。
function buildEach(items, build) {
  return items.flatMap((item) => {
    try {
      return [build(item)];
    } catch (error) {
      console.error(error);
      return [];
    }
  });
}

// mine 是存在手機裡的題庫和加題。
export function composeDecks(sources, mine = []) {
  const extensionOf = (id) => mine.find((item) => item.id === id);
  const isMixed = ({ raw }) => Array.isArray(raw?.include);
  const plain = buildEach(sources.filter((source) => !isMixed(source)), ({ id, raw }) => extendDeck(parseDeck(raw, id), extensionOf(id)));
  const mixed = buildEach(sources.filter(isMixed), ({ id, raw }) => extendDeck(mixDecks(raw, id, plain), extensionOf(id)));
  const custom = buildEach(mine.filter(({ id }) => isCustomId(id)), parseCustom);
  const builtIn = sources.flatMap(({ id }) => [...plain, ...mixed].filter((deck) => deck.id === id));
  return { decks: [...custom, ...builtIn], failedCount: sources.length - builtIn.length };
}

export async function fetchSources() {
  const index = await fetchJson('data/index.json');
  if (!Array.isArray(index?.decks)) throw new Error('data/index.json 缺少 decks');
  const results = await Promise.allSettled(index.decks.map(async (id) => {
    if (!DECK_ID.test(id)) throw new Error(`題庫代號不合法:${id}`);
    return { id, raw: await fetchJson(`data/${id}.json`) };
  }));
  const failed = results.filter(({ status }) => status === 'rejected');
  failed.forEach(({ reason }) => console.error(reason));
  return {
    sources: results.filter(({ status }) => status === 'fulfilled').map(({ value }) => value),
    failedCount: failed.length,
  };
}

export async function loadDecks(mine = []) {
  const { sources, failedCount } = await fetchSources();
  const composed = composeDecks(sources, mine);
  return { decks: composed.decks, failedCount: failedCount + composed.failedCount };
}
