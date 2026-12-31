import { clampSeconds, CONTROL_TAP, CONTROL_TILT, normalizeSettings, PRESET_SECONDS } from '../settings.js';
import { sideResults } from '../stage.js';
import { CORRECT } from '../session.js';

const CUSTOM = 'custom';
const byId = (id) => document.getElementById(id);

function renderSecondsChoices() {
  const options = [...PRESET_SECONDS.map((value) => [value, String(value)]), [CUSTOM, '自訂']];
  byId('seconds-choices').replaceChildren(...options.map(([value, text]) => {
    const label = document.createElement('label');
    label.className = 'choice';
    const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'seconds', value });
    const caption = document.createElement('span');
    caption.textContent = text;
    label.append(input, caption);
    return label;
  }));
}

function renderHands(settings) {
  // 畫面左側對應右手,因為螢幕是朝外拿的。
  const sides = sideResults(settings.swapSides);
  const byHand = { left: sides.right, right: sides.left };
  byId('hands').querySelectorAll('[data-hand]').forEach((cell) => {
    const isCorrect = byHand[cell.dataset.hand] === CORRECT;
    cell.className = isCorrect ? 'is-correct' : 'is-pass';
    cell.querySelector('strong').textContent = isCorrect ? '正確' : 'PASS';
  });
  const tapping = settings.control === CONTROL_TAP;
  byId('hands').hidden = !tapping;
  byId('swap-row').hidden = !tapping;
  byId('tilt-help').hidden = tapping;
}

export function createSettingsScreen({ getSettings, onChange, requestTilt }) {
  const form = byId('settings-form');
  renderSecondsChoices();

  function render() {
    const settings = getSettings();
    const isPreset = PRESET_SECONDS.includes(settings.seconds);
    form.elements.seconds.value = isPreset ? String(settings.seconds) : CUSTOM;
    form.elements.customSeconds.value = String(settings.seconds);
    form.elements.control.value = settings.control;
    form.elements.swapSides.checked = settings.swapSides;
    form.elements.sound.checked = settings.sound;
    byId('custom-seconds').hidden = isPreset;
    renderHands(settings);
  }

  function readForm() {
    const { seconds, customSeconds, control, swapSides, sound } = form.elements;
    return normalizeSettings({
      seconds: seconds.value === CUSTOM ? clampSeconds(customSeconds.value) : Number(seconds.value),
      control: control.value,
      swapSides: swapSides.checked,
      sound: sound.checked,
    });
  }

  form.addEventListener('change', async ({ target }) => {
    if (target.name === 'control' && target.value === CONTROL_TILT && !(await requestTilt())) {
      form.elements.control.value = CONTROL_TAP;
    }
    onChange(readForm());
    render();
    if (target.name === 'seconds' && target.value === CUSTOM) {
      form.elements.seconds.value = CUSTOM;
      byId('custom-seconds').hidden = false;
      form.elements.customSeconds.focus();
    }
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    document.activeElement?.blur();
  });

  return Object.freeze({ render });
}
