import { textOn } from '../color.js';

function createBand(deck, onPick) {
  const band = document.createElement('button');
  band.type = 'button';
  band.className = 'band';
  band.style.backgroundColor = deck.color;
  band.style.color = textOn(deck.color);
  const name = document.createElement('span');
  name.className = 'band-name';
  name.textContent = deck.name;
  const emoji = document.createElement('span');
  emoji.className = 'band-emoji';
  emoji.setAttribute('aria-hidden', 'true');
  emoji.textContent = deck.emoji;
  band.append(name, emoji);
  band.addEventListener('click', () => onPick(deck));
  return band;
}

export function renderHome(container, decks, onPick) {
  const bands = decks.map((deck) => createBand(deck, onPick));
  container.replaceChildren(...bands);
  return bands;
}
