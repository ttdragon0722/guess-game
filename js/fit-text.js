// 題目排版:在一行和兩行之間,選字級比較大的那一種。
const LINE_HEIGHT = 1.08;
const DIGIT_WIDTH = 0.66;
const LATIN_WIDTH = 0.85;
const TOKEN = /[!-~]+|[^!-~]/gu; // 英文和數字連在一起,不會被拆到兩行
export const LINE_BREAK = '/';

const charWidth = (char) => {
  if (/\d/.test(char)) return DIGIT_WIDTH;
  return char.charCodeAt(0) < 0x80 ? LATIN_WIDTH : 1;
};
export const widthOf = (text) => [...text].reduce((total, char) => total + charWidth(char), 0);
const widest = (lines) => Math.max(...lines.map(widthOf), 1);

export const plainText = (word) => word.replaceAll(LINE_BREAK, '');

export function fitFontSize(lines, width, height) {
  return Math.max(0, Math.floor(Math.min(width / widest(lines), height / (lines.length * LINE_HEIGHT))));
}

// 可能的排法:一行,以及左右寬度最平均的兩行。題目中有 / 時只照它斷行。
export function candidateLayouts(word) {
  if (word.includes(LINE_BREAK)) return [word.split(LINE_BREAK).map((line) => line.trim()).filter(Boolean)];
  const tokens = word.match(TOKEN) ?? [word];
  const splits = tokens.slice(1).map((_, index) => [
    tokens.slice(0, index + 1).join('').trim(),
    tokens.slice(index + 1).join('').trim(),
  ]);
  if (splits.length === 0) return [[word]];
  const balanced = splits.reduce((best, pair) => (widest(pair) < widest(best) ? pair : best));
  return [[word], balanced];
}

export function layoutWord(word, width, height) {
  return candidateLayouts(word)
    .map((lines) => ({ lines, fontSize: fitFontSize(lines, width, height) }))
    .reduce((best, option) => (option.fontSize > best.fontSize ? option : best));
}
