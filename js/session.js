// 一局遊戲的狀態。所有函式都回傳新物件,不修改傳入的狀態。
export const CORRECT = 'correct';
export const PASS = 'pass';

export function createSession(queue) {
  return Object.freeze({ queue: Object.freeze([...queue]), answers: Object.freeze([]) });
}

export const currentWord = (session) => session.queue[session.answers.length] ?? null;

export const isFinished = (session) => currentWord(session) === null;

export function answer(session, result) {
  if (result !== CORRECT && result !== PASS) throw new Error(`未知的作答結果:${result}`);
  const word = currentWord(session);
  if (word === null) return session;
  return Object.freeze({
    ...session,
    answers: Object.freeze([...session.answers, Object.freeze({ word, result })]),
  });
}

export const wordsWith = (session, result) =>
  session.answers.filter((entry) => entry.result === result).map((entry) => entry.word);

export const score = (session) => wordsWith(session, CORRECT).length;
