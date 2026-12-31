// 全螢幕、鎖定橫向、螢幕保持開啟。各手機支援不一,失敗時遊戲照常進行。
const ignore = (feature) => (error) => console.info(`這台裝置不支援${feature}`, error?.message);
let wakeLock = null;

export async function enterFullscreen() {
  const root = document.documentElement;
  if (!root.requestFullscreen) return;
  try {
    await root.requestFullscreen({ navigationUI: 'hide' });
    await screen.orientation?.lock?.('landscape');
  } catch (error) {
    ignore('全螢幕或鎖定橫向')(error);
  }
}

// Android 關閉自動旋轉時,只解鎖會讓畫面停在橫向,所以先轉回直向再離開全螢幕。
export async function leaveFullscreen() {
  try {
    if (document.fullscreenElement) {
      await screen.orientation?.lock?.('portrait')?.catch(ignore('轉回直向'));
      await document.exitFullscreen();
    }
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
