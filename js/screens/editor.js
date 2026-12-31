// 新增或修改題庫。輸入時會存草稿,切換到其他 App 再回來也不會不見。
import { isCustomId } from '../custom-decks.js';
import { parseLines } from '../deck-text.js';
import { buildPrompt } from '../llm-prompt.js';
import { copyText, encodeShare } from '../share.js';
import { load, save } from '../storage.js';

const MAX_PROBLEMS = 5;
const byId = (id) => document.getElementById(id);
const fields = { name: byId('editor-name'), emoji: byId('editor-emoji'), text: byId('editor-text') };
const draftKey = (target) => `draft:${target.id ?? target.source}`;

function describe({ entries, problems }) {
  const boosted = entries.filter((entry) => entry.boosted).length;
  const summary = `可以用 ${entries.length} 題${boosted ? `，其中 ${boosted} 題加權` : ''}。`;
  if (problems.length === 0) return summary;
  const shown = problems.slice(0, MAX_PROBLEMS).map(({ word, reason }) => `${word || '空白'}（${reason}）`).join('、');
  return `${summary}會略過 ${problems.length} 題：${shown}${problems.length > MAX_PROBLEMS ? '…' : ''}`;
}

// target: { id, name, emoji, text, existing, source };id 是 null 代表新題庫。
export function createEditor({ onSave, onDelete, onClose, notify }) {
  let target = null;
  let confirmingDelete = false;

  const isExtension = () => target.id !== null && !isCustomId(target.id);
  const read = () => ({ name: fields.name.value.trim(), emoji: fields.emoji.value.trim(), text: fields.text.value });
  const parse = () => parseLines(fields.text.value, target.existing);

  function resetDelete() {
    confirmingDelete = false;
    byId('editor-delete').textContent = isExtension() ? '清除我加的題目' : '刪除題庫';
  }

  function refresh() {
    byId('editor-status').textContent = describe(parse());
    resetDelete();
  }

  function open(next) {
    target = next;
    const draft = load(draftKey(target), null);
    const hasDraft = typeof draft?.text === 'string';
    const content = hasDraft ? draft : target;
    byId('editor-title').textContent = isExtension() ? `加到${target.name}` : target.id ? '修改題庫' : '新增題庫';
    byId('editor-identity').hidden = isExtension();
    fields.name.value = content.name ?? '';
    fields.emoji.value = content.emoji ?? '';
    fields.text.value = content.text;
    byId('prompt-topic').value = isExtension() ? target.name : '';
    byId('editor-delete').hidden = target.id === null || !target.text;
    refresh();
    if (hasDraft) notify('已還原上次沒存的內容。');
  }

  function submit() {
    const content = read();
    const { entries } = parse();
    if (!isExtension() && !content.name) {
      fields.name.focus();
      return notify('先幫題庫取個名字。');
    }
    if (entries.length === 0) {
      fields.text.focus();
      return notify('至少要有一題可以用的題目。');
    }
    if (!onSave({ ...content, id: target.id, name: isExtension() ? target.name : content.name })) {
      return notify('存不進手機，可能是無痕模式或空間不足。先複製題目備份。');
    }
    save(draftKey(target), null);
    return onClose(`已存 ${entries.length} 題。`);
  }

  async function share() {
    const { entries } = parse();
    if (entries.length === 0) return notify('先加題目才能分享。');
    const content = { ...read(), name: isExtension() ? `${target.name}加料` : fields.name.value };
    const url = `${location.origin}${location.pathname}${encodeShare(content)}`;
    if (navigator.share) {
      try {
        return await navigator.share({ title: `Guess Game：${content.name}`, url });
      } catch (error) {
        if (error.name === 'AbortError') return undefined;
        console.warn('無法開啟分享選單,改用複製', error);
      }
    }
    return notify((await copyText(url)) ? '已複製分享連結。' : '無法複製連結。');
  }

  async function copyPrompt() {
    const topic = byId('prompt-topic').value.trim() || fields.name.value.trim();
    if (!topic) {
      byId('prompt-topic').focus();
      return notify('先寫想要什麼主題。');
    }
    const existing = [...target.existing, ...parse().entries.map(({ word }) => word)];
    const copied = await copyText(buildPrompt({ topic, existing }));
    return notify(copied ? '已複製。貼到 AI 聊天工具，再把結果貼回題目欄。' : '無法複製，請換個瀏覽器試試。');
  }

  function remove() {
    if (!confirmingDelete) {
      confirmingDelete = true;
      byId('editor-delete').textContent = '再按一次就刪除';
      return;
    }
    if (!onDelete(target.id)) {
      notify('刪除失敗，請再試一次。');
      return;
    }
    save(draftKey(target), null);
    onClose('已刪除。');
  }

  byId('editor-form').addEventListener('input', ({ target: field }) => {
    if (field.id === 'prompt-topic') return;
    save(draftKey(target), read());
    refresh();
  });
  byId('editor-form').addEventListener('submit', (event) => { event.preventDefault(); submit(); });
  byId('editor-share').addEventListener('click', share);
  byId('copy-prompt').addEventListener('click', copyPrompt);
  byId('editor-delete').addEventListener('click', remove);
  byId('close-editor').addEventListener('click', () => onClose());

  return Object.freeze({ open });
}
