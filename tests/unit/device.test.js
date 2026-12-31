import test from 'node:test';
import assert from 'node:assert/strict';
import { enterFullscreen, leaveFullscreen, restFullscreen, willShowFullscreenNotice } from '../../js/device.js';

function fakeDevice({ fullscreen = true, lockFails = false, installed = false } = {}) {
  const calls = [];
  globalThis.screen = {
    orientation: {
      lock: async (type) => {
        calls.push(`lock:${type}`);
        if (lockFails) throw new Error('not supported');
      },
      unlock: () => calls.push('unlock'),
    },
  };
  globalThis.matchMedia = () => ({ matches: installed || fullscreen });
  globalThis.document = {
    documentElement: { requestFullscreen: async () => calls.push('request') },
    fullscreenElement: fullscreen ? {} : null, exitFullscreen: async () => calls.push('exit') };
  return calls;
}

test('離開全螢幕前先轉回直向,避免畫面卡在橫向', async () => {
  const calls = fakeDevice();
  await leaveFullscreen();
  assert.deepEqual(calls, ['lock:portrait', 'exit', 'unlock']);
});

test('無法轉向時仍會離開全螢幕', async () => {
  const calls = fakeDevice({ lockFails: true });
  await leaveFullscreen();
  assert.deepEqual(calls, ['lock:portrait', 'exit', 'unlock']);
});

test('不在全螢幕時只解鎖', async () => {
  const calls = fakeDevice({ fullscreen: false });
  await leaveFullscreen();
  assert.deepEqual(calls, ['unlock']);
});

test('只有從瀏覽器第一次進入全螢幕才會有提示', async () => {
  const browser = fakeDevice({ fullscreen: false });
  assert.equal(willShowFullscreenNotice(), true);
  await enterFullscreen();
  assert.deepEqual(browser, ['request', 'lock:landscape']);
  for (const device of [{ fullscreen: true }, { fullscreen: false, installed: true }]) {
    const calls = fakeDevice(device);
    assert.equal(willShowFullscreenNotice(), false);
    await enterFullscreen();
    assert.deepEqual(calls, ['lock:landscape']);
  }
});

test('結算時留在全螢幕,只轉回直向', async () => {
  const calls = fakeDevice();
  await restFullscreen();
  assert.deepEqual(calls, ['lock:portrait']);
});
