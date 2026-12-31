import { expect, test } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

const expectFits = async (page) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await expect(page.locator('#tour-next')).toBeInViewport({ ratio: 1 });
};

test('第一次進站看完四頁,選操作方式會存檔,推薦題庫可以直接打開', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#tour-control-note')).toHaveText('右手按是正確，左手按是 PASS。');
  await page.getByLabel('傾斜手機').first().click();
  await expect(page.locator('#tour-control-note')).toContainText('往下翻是正確');
  await expectFits(page);
  await page.locator('#tour-next').click();
  await expect(page.locator('#tour-settings')).toContainText('每局時間');
  await page.waitForTimeout(450);
  await expectFits(page);
  await page.locator('#tour-next').click();
  await expect(page.locator('#tour-deck-count')).toHaveText('21 個題庫');
  await expect(page.locator('#tour-decks li')).toHaveCount(21);
  await page.waitForTimeout(450);
  await expectFits(page);
  await page.locator('#tour-next').click();
  await expect(page.locator('.tour-pick')).toHaveCount(5);
  await page.waitForTimeout(450);
  await expectFits(page);
  await page.locator('.tour-pick').first().click();
  await expect(page.locator('#info-name')).toHaveText('人物');
  await page.waitForTimeout(600);
  await page.locator('#info-back').click();
  await expect(page.locator('#home')).toBeVisible();
  await page.reload();
  await expect(page.locator('.band')).toHaveCount(21);
  await expect(page.locator('#tour')).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('guess-game:settings')).control)).toBe('tilt');
});

test('可以跳過,再從設定重看,也可以用返回鍵離開', async ({ page }) => {
  await page.goto('/');
  await page.locator('#tour-skip').click();
  await expect(page.locator('#home')).toBeVisible();
  await page.reload();
  await expect(page.locator('.band')).toHaveCount(21);
  await expect(page.locator('#tour')).toBeHidden();
  await page.locator('#open-settings').click();
  await page.waitForTimeout(450);
  await page.locator('#replay-tour').click();
  await expect(page.locator('#tour-progress')).toHaveText('1 / 4');
  await page.goBack();
  await expect(page.locator('#home')).toBeVisible();
});

test('打開分享連結時不先跳導覽', async ({ page }) => {
  await page.goto('/#deck=broken');
  await expect(page.locator('#toast')).toContainText('分享連結不完整');
  await expect(page.locator('#tour')).toBeHidden();
});
