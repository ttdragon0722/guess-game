import { textOn } from '../color.js';
import { plainText } from '../fit-text.js';
import { countUp } from '../motion.js';
import { CORRECT, PASS, score, wordsWith } from '../session.js';

const byId = (id) => document.getElementById(id);

function createList(title, className, words, hints) {
  const heading = document.createElement('h3');
  heading.className = className;
  heading.textContent = `${title} ${words.length} 題`;
  const list = document.createElement('ul');
  list.append(...words.map((word) => {
    const item = document.createElement('li');
    item.textContent = plainText(word);
    if (hints[word]) {
      const hint = document.createElement('small');
      hint.textContent = hints[word];
      item.append(hint);
    }
    return item;
  }));
  return [heading, list];
}

export function renderResults(deck, session) {
  const screen = byId('results');
  screen.style.setProperty('--deck', deck.color);
  screen.style.setProperty('--deck-text', textOn(deck.color));
  byId('results-title').textContent = `${deck.emoji} ${deck.name}`;

  const correct = wordsWith(session, CORRECT);
  const passed = wordsWith(session, PASS);
  const lists = [
    ...(correct.length ? createList('正確', 'is-correct', correct, deck.hints) : []),
    ...(passed.length ? createList('PASS', 'is-pass', passed, deck.hints) : []),
  ];
  if (lists.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'results-empty';
    empty.textContent = '這局沒有作答，再試一次吧。';
    lists.push(empty);
  }
  byId('results-lists').replaceChildren(...lists);
  countUp(byId('results-score'), score(session));
}
