// 全螢幕、鎖定橫向、螢幕保持開啟。各手機支援不一,失敗時遊戲照常進行。
const ignore = (feature) => (error) => console.info(`這台裝置不支援${feature}`, error?.message);
let wakeLock = null;

// 從主畫面開啟時本來就是全螢幕,不必再要求,瀏覽器也就不會跳出提示。
const isInstalledFullscreen = () =>
  !document.fullscreenElement && Boolean(globalThis.matchMedia?.('(display-mode: fullscreen)').matches);

// 進入全螢幕時瀏覽器會蓋上一段無法關閉的提示,要在進入之前先判斷。
export const willShowFullscreenNotice = () =>
  Boolean(document.documentElement.requestFullscreen) && !document.fullscreenElement && !isInstalledFullscreen();

export const canToggleFullscreen = () =>
  Boolean(document.documentElement.requestFullscreen) && !isInstalledFullscreen();

// orientation 是 null 時不鎖定方向,給首頁的全螢幕按鈕使用。
export async function enterFullscreen(orientation = 'landscape') {
  const needsRequest = willShowFullscreenNotice();
  if (!needsRequest && !document.fullscreenElement && !isInstalledFullscreen()) return;
  try {
    if (needsRequest) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    if (orientation) await screen.orientation?.lock?.(orientation);
  } catch (error) {
    ignore('全螢幕或鎖定橫向')(error);
  }
}

// 結算時留在全螢幕但轉回直向,再玩一次就不會又跳出提示。
export async function restFullscreen() {
  if (!document.fullscreenElement) return leaveFullscreen();
  return screen.orientation?.lock?.('portrait')?.catch(ignore('轉回直向'));
}

// Android 關閉自動旋轉時,只解鎖會讓畫面停在橫向,所以先轉回直向再離開全螢幕。
export async function leaveFullscreen() {
  try {
    if (document.fullscreenElement || isInstalledFullscreen()) {
      await screen.orientation?.lock?.('portrait')?.catch(ignore('轉回直向'));
    }
    if (document.fullscreenElement) await document.exitFullscreen();
    screen.orientation?.unlock?.();
  } catch (error) {
    ignore('離開全螢幕')(error);
  }
}

export async function keepAwake() {
  try {
    wakeLock = (await navigator.wakeLock?.request('screen')) ?? null;
  } catch (error) {
    ignore('保持螢幕開啟')(error);
  }
}

export function allowSleep() {
  wakeLock?.release().catch(ignore('釋放螢幕鎖定'));
  wakeLock = null;
}
