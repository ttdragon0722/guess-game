import { expect, test } from '@playwright/test';

const useSettings = (page, settings) => page.addInitScript((value) => {
  if (!localStorage.getItem('guess-game:settings')) localStorage.setItem('guess-game:settings', JSON.stringify(value));
}, settings);

const pickDeck = async (page, name = '動物') => {
  await page.goto('/');
  await page.waitForTimeout(1100);
  await page.getByRole('button', { name }).click();
  await page.getByRole('button', { name: '開始' }).click();
};
const waitForPlay = (page) => expect(page.locator('#word')).not.toHaveText(/^(\d?|舉到額頭)$/, { timeout: 8000 });

// 舞台左右側在直向畫面中對應螢幕的上下半部。
const tapSide = (page, side) => {
  const { width, height } = page.viewportSize();
  const ratio = side === 'left' ? 0.25 : 0.75;
  return height > width ? page.mouse.click(width / 2, height * ratio) : page.mouse.click(width * ratio, height / 2);
};
const tiltTo = (page, beta) => page.evaluate((value) => {
  window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: value, gamma: 0 }));
}, beta);

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

test('點題庫先看說明,可以換一個或用返回鍵關閉', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(1100);
  await page.getByRole('button', { name: '歌詞猜歌' }).click();
  await expect(page.locator('#deck-info')).toBeVisible();
  await expect(page.locator('#info-count')).toHaveText('125 題');
  await expect(page.locator('#info-howto')).toContainText('歌名');
  await expect(page.locator('#info-start')).toBeFocused();
  await page.getByRole('button', { name: '換一個' }).click();
  await expect(page.locator('#deck-info')).toBeHidden();
  await page.getByRole('button', { name: '大人限定' }).click();
  await expect(page.locator('#info-about')).toContainText('報稅');
  await page.goBack();
  await expect(page.locator('#deck-info')).toBeHidden();
  await expect(page.locator('#home')).toBeVisible();
});

test('完整一局:作答、時間到、結算、再玩一次、換題庫', async ({ page }) => {
  await useSettings(page, { seconds: 10 });
  await pickDeck(page);
  await waitForPlay(page);
  const first = await page.locator('#word').textContent();
  await tapSide(page, 'left');
  await tapSide(page, 'left');
  await expect(page.locator('#game-score')).toHaveText('1 分');
  await expect(page.locator('#word')).not.toHaveText(first);
  await page.waitForTimeout(600);
  await tapSide(page, 'right');
  await expect(page.locator('#game-score')).toHaveText('1 分');
  await expect(page.locator('#results')).toBeVisible({ timeout: 14_000 });
  await expect(page.locator('#results-score')).toHaveText('1');
  await expect(page.locator('#results-lists')).toContainText('正確 1 題');
  await expect(page.locator('#results-lists')).toContainText('PASS 1 題');
  expect(await page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
  await page.getByRole('button', { name: '再玩一次' }).click();
  await expect(page.locator('#word')).toHaveText('3', { timeout: 2000 }); // 已在全螢幕,不必再等提示
  await waitForPlay(page);
  await page.goBack();
  await expect(page.locator('#home')).toBeVisible();
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
});

test('兩側色條位在畫面左右兩端', async ({ page }) => {
  await pickDeck(page);
  await waitForPlay(page);
  const [left, right, stage] = await Promise.all(['.edge-left', '.edge-right', '#stage'].map((selector) => (
    page.locator(selector).evaluate(({ offsetLeft, offsetWidth, offsetHeight }) => ({ offsetLeft, offsetWidth, offsetHeight }))
  )));
  expect(left.offsetLeft).toBe(0);
  expect(right.offsetLeft + right.offsetWidth).toBe(stage.offsetWidth);
  expect([left.offsetHeight, right.offsetHeight]).toEqual([stage.offsetHeight, stage.offsetHeight]);
});

test('歌詞題目下方顯示歌名,結算頁也看得到', async ({ page }) => {
  await useSettings(page, { seconds: 10 });
  await pickDeck(page, '歌詞猜歌');
  await waitForPlay(page);
  await expect(page.locator('#word-hint')).toContainText('《');
  await tapSide(page, 'left');
  await expect(page.locator('#results')).toBeVisible({ timeout: 14_000 });
  await expect(page.locator('#results-lists small')).toContainText('《');
});

test('其他題庫不顯示答案列', async ({ page }) => {
  await pickDeck(page);
  await waitForPlay(page);
  await expect(page.locator('#word-hint')).toBeHidden();
});

test('左右對調後,畫面右側才是正確', async ({ page }) => {
  await useSettings(page, { swapSides: true });
  await pickDeck(page);
  await waitForPlay(page);
  await tapSide(page, 'right');
  await expect(page.locator('#game-score')).toHaveText('1 分');
});

test('傾斜:往下翻正確、往上翻 pass,點螢幕不計分', async ({ page }) => {
  await useSettings(page, { control: 'tilt' });
  await pickDeck(page);
  await expect(page.locator('#game')).toBeVisible();
  await tiltTo(page, 90);
  await waitForPlay(page);
  await tapSide(page, 'left');
  await expect(page.locator('#game-score')).toHaveText('0 分');
  await tiltTo(page, 90);
  await tiltTo(page, 150);
  await expect(page.locator('#game-score')).toHaveText('1 分');
  await page.waitForTimeout(600);
  await tiltTo(page, 90);
  await tiltTo(page, 30);
  await expect(page.locator('#flash')).toHaveAttribute('data-result', 'pass');
  await expect(page.locator('#game-score')).toHaveText('1 分');
});

test('沒有感測資料時自動改用按左右', async ({ page }) => {
  await useSettings(page, { control: 'tilt' });
  await pickDeck(page);
  await waitForPlay(page);
  await expect(page.locator('#toast')).toContainText('改用按左右');
  await tapSide(page, 'left');
  await expect(page.locator('#game-score')).toHaveText('1 分');
});

test('退出鍵短按無效、長按離開,而且不計分', async ({ page }) => {
  await pickDeck(page);
  await waitForPlay(page);
  const box = await page.locator('#exit').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(1000);
  await expect(page.locator('#game')).toBeVisible();
  await expect(page.locator('#flash')).not.toHaveAttribute('data-result', /.+/);
  await page.mouse.down();
  await expect(page.locator('#home')).toBeVisible({ timeout: 3000 });
  await page.mouse.up();
});

test('設定會保存,自訂秒數會限制範圍', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '設定' }).click();
  await page.waitForTimeout(500);
  await page.getByLabel('自訂').click();
  await page.locator('[name=customSeconds]').fill('5');
  await page.locator('[name=customSeconds]').blur();
  await expect(page.locator('[name=customSeconds]')).toHaveValue('10');
  await page.getByRole('radio', { name: '傾斜手機' }).click();
  await expect(page.locator('#tilt-help')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: '設定' }).click();
  await expect(page.locator('[name=customSeconds]')).toHaveValue('10');
  await expect(page.locator('[name=control][value=tilt]')).toBeChecked();
});

test('每題文字都不超出畫面', async ({ page }) => {
  await pickDeck(page, '電影卡通');
  await waitForPlay(page);
  const overflowing = await page.evaluate(async () => {
    const { layoutWord } = await import('/js/fit-text.js');
    await document.fonts.ready;
    const area = document.getElementById('word-area');
    const { decks } = await (await fetch('/data/index.json')).json();
    const all = await Promise.all(decks.map(async (id) => ((await (await fetch(`/data/${id}.json`)).json()).words ?? [])
      .map((entry) => (typeof entry === 'string' ? entry : entry.word))));
    const probe = document.createElement('div');
    probe.className = 'word';
    probe.style.position = 'absolute';
    area.append(probe);
    return all.flat().filter((word) => {
      const { lines, fontSize } = layoutWord(word, area.clientWidth, area.clientHeight);
      probe.replaceChildren(...lines.map((line) => Object.assign(document.createElement('span'), { textContent: line })));
      probe.style.fontSize = `${fontSize}px`;
      return probe.offsetWidth > area.clientWidth + 1 || probe.offsetHeight > area.clientHeight + 1;
    });
  });
  expect(overflowing).toEqual([]);
});

test('離線仍可開啟並載入題庫', async ({ page, context }) => {
  await page.goto('/?sw');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.band')).toHaveCount(21);
});

test('首頁手動進入全螢幕後,開局不必等提示,回首頁也不會退出', async ({ page }) => {
  const isFullscreen = () => page.evaluate(() => Boolean(document.fullscreenElement));
  await page.goto('/');
  await page.waitForTimeout(1500);
  const button = page.locator('#toggle-fullscreen');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: `test-results/full-${page.viewportSize().width}.png` });
  await page.getByRole('button', { name: '動物' }).click();
  await page.waitForTimeout(600);
  await page.locator('#info-start').click();
  await expect(page.locator('#word')).toHaveText('3', { timeout: 2000 });
  await waitForPlay(page);
  await page.goBack();
  await expect(page.locator('#home')).toBeVisible();
  await page.waitForTimeout(300);
  expect(await isFullscreen()).toBe(true);
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  expect(await isFullscreen()).toBe(false);
});
