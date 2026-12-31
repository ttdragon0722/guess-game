// 自訂題目的文字格式:一行一題,「*題目｜提示」,開頭的 * 代表加權。
import { plainText, widthOf } from './fit-text.js';

export const MAX_WORD_LENGTH = 8; // 中文字數上限
export const MAX_WORD_WIDTH = 12; // 英文比較窄,例如 Stack Overflow 也放得下
export const BOOST_WEIGHT = 6;
const MAX_HINT_LENGTH = 30;
const LIST_MARK = /^(?:[-•・]\s+|\d+[.)]\s+|\d+、\s*)/; // LLM 常自己加上編號
const CODE_FENCE = /^```/;

export const isValidWord = (word) => {
  const text = plainText(word).trim();
  const wideChars = [...text].filter((char) => char.charCodeAt(0) >= 0x80).length;
  return text.length > 0 && wideChars <= MAX_WORD_LENGTH && widthOf(text) <= MAX_WORD_WIDTH;
};

function parseLine(line) {
  const content = line.replace(LIST_MARK, '');
  const boosted = /^[*＊]/.test(content);
  const [word, ...rest] = content.replace(/^[*＊]+\s*/, '').split(/[|｜]/);
  return { word: word.trim(), hint: rest.join(' ').trim().slice(0, MAX_HINT_LENGTH), boosted };
}

// 回傳可用的題目,以及每個被略過的題目和原因。
export function parseLines(text, existing = []) {
  const known = new Set(existing);
  const lines = String(text).split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !CODE_FENCE.test(line));
  return lines.map(parseLine).reduce(({ entries, problems }, entry) => {
    const reject = (reason) => ({ entries, problems: [...problems, { word: entry.word, reason }] });
    if (!entry.word) return reject('沒有題目');
    if (!isValidWord(entry.word)) return reject('太長');
    if (known.has(entry.word) || entries.some(({ word }) => word === entry.word)) return reject('重複');
    return { entries: [...entries, entry], problems };
  }, { entries: [], problems: [] });
}
