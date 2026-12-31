import test from 'node:test';
import assert from 'node:assert/strict';
import { leaveFullscreen } from '../../js/device.js';

function fakeDevice({ fullscreen = true, lockFails = false } = {}) {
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
  globalThis.document = { fullscreenElement: fullscreen ? {} : null, exitFullscreen: async () => calls.push('exit') };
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
