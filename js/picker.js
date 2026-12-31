// 出題順序:先出沒看過的題目,全部看過才重新一輪。
// 加權的題目比較容易排在前面,看過後會降低權重繼續參加抽題,不必等整輪結束。
const DEFAULT_WEIGHT = 1;
const SEEN_DIVISOR = 4;

export function shuffle(items, random = Math.random) {
  return items.reduce((shuffled, item, index) => {
    const at = Math.floor(random() * (index + 1));
    return [...shuffled.slice(0, at), item, ...shuffled.slice(at)];
  }, []);
}

// 權重越大,越容易抽到接近 1 的分數而排在前面。
export function weightedShuffle(items, weightOf, random = Math.random) {
  return items
    .map((item) => ({ item, rank: random() ** (1 / weightOf(item)) }))
    .sort((a, b) => b.rank - a.rank)
    .map(({ item }) => item);
}

export function buildQueue(words, seen, weights = {}, random = Math.random) {
  const seenSet = new Set(seen);
  const baseWeight = (word) => weights[word] ?? DEFAULT_WEIGHT;
  const weightOf = (word) => (seenSet.has(word) ? baseWeight(word) / SEEN_DIVISOR : baseWeight(word));
  const isAvailable = (word) => !seenSet.has(word) || baseWeight(word) > DEFAULT_WEIGHT;
  return [
    ...weightedShuffle(words.filter(isAvailable), weightOf, random),
    ...shuffle(words.filter((word) => !isAvailable(word)), random),
  ];
}

export function markSeen(words, seen, word) {
  const valid = seen.filter((item) => words.includes(item) && item !== word);
  const everythingSeen = words.every((item) => seen.includes(item));
  return everythingSeen ? [word] : [...valid, word];
}
