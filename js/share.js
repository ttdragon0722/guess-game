// 分享連結把整個題庫放在網址 # 後面,不會送到伺服器。
import { normalizeContent } from './custom-decks.js';

const PREFIX = '#deck=';

export function encodeShare(content) {
  const bytes = new TextEncoder().encode(JSON.stringify(normalizeContent(content)));
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return PREFIX + btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export const isShareHash = (hash) => hash.startsWith(PREFIX);

// 連結不完整時回傳 null。
export function decodeShare(hash) {
  try {
    const binary = atob(hash.slice(PREFIX.length).replaceAll('-', '+').replaceAll('_', '/'));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const content = normalizeContent(JSON.parse(new TextDecoder().decode(bytes)));
    return content.text.trim() ? content : null;
  } catch (error) {
    console.warn('分享連結無法讀取', error);
    return null;
  }
}

function copyWithSelection(text) {
  const area = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
  area.style.cssText = 'position:fixed;top:0;opacity:0';
  document.body.append(area);
  area.select();
  const copied = document.execCommand('copy');
  area.remove();
  return copied;
}

// 不是 HTTPS 時沒有 navigator.clipboard,改用舊方法。
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (error) {
    console.warn('改用舊的複製方式', error);
    return copyWithSelection(text);
  }
}
