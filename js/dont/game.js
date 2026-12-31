// 不要做挑戰的一局。每次變動都會存檔,所以狀態必須能轉成 JSON。
export const FAIL = 'fail';
export const PASS = 'pass';

export const createGame = (queue) => Object.freeze({ queue: Object.freeze([...queue]), answers: Object.freeze([]) });
export const currentWord = (game) => game.queue[game.answers.length] ?? null;

export function record(game, result) {
  if (result !== FAIL && result !== PASS) throw new Error(`未知的結果:${result}`);
  const word = currentWord(game);
  if (word === null) return game;
  return Object.freeze({ ...game, answers: Object.freeze([...game.answers, Object.freeze({ word, result })]) });
}

export const wordsWith = (game, result) => game.answers.filter((entry) => entry.result === result).map(({ word }) => word);

// 存檔可能損壞或來自舊題庫,不能用就回傳 null。
export function restoreGame(raw, words) {
  if (!Array.isArray(raw?.queue) || !Array.isArray(raw?.answers)) return null;
  const isKnown = (word) => words.includes(word);
  const validAnswers = raw.answers.every((entry, index) => entry?.word === raw.queue[index] && [FAIL, PASS].includes(entry?.result));
  if (!raw.queue.every(isKnown) || !validAnswers || raw.answers.length >= raw.queue.length) return null;
  return Object.freeze({
    queue: Object.freeze([...raw.queue]),
    answers: Object.freeze(raw.answers.map(({ word, result }) => Object.freeze({ word, result }))),
  });
}
