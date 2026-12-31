import { expect, test } from '@playwright/test';

const openHome = async (page, path = '/') => {
  await page.goto(path);
  await page.waitForTimeout(1500);
};

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

test('新增題庫、保留草稿、重新整理還在、可以玩、可以刪除', async ({ page }) => {
  await openHome(page);
  await page.locator('#add-deck').click();
  await page.waitForTimeout(500);
  await page.locator('#editor-save').click();
  await expect(page.locator('#toast')).toContainText('名字');
  await page.locator('#editor-name').fill('測試梗');
  await page.locator('#editor-text').fill('*被詐騙的企鵝｜南極\n一二三四五六七八九');
  await expect(page.locator('#editor-status')).toContainText('可以用 1 題，其中 1 題加權。會略過 1 題');
  await openHome(page);
  await page.locator('#add-deck').click();
  await expect(page.locator('#editor-name')).toHaveValue('測試梗');
  await page.waitForTimeout(500);
  await page.locator('#editor-save').click();
  await expect(page.locator('.band')).toHaveCount(22);
  await openHome(page);
  await page.getByRole('button', { name: '測試梗' }).click();
  await expect(page.locator('#info-count')).toHaveText('1 題');
  await page.waitForTimeout(600);
  await page.locator('#info-start').click();
  await expect(page.locator('#word')).toHaveText('被詐騙的企鵝', { timeout: 8000 });
  await expect(page.locator('#word-hint')).toHaveText('南極');
  await page.goBack();
  await page.getByRole('button', { name: '測試梗' }).click();
  await page.waitForTimeout(600);
  await page.locator('#info-edit').click();
  await page.waitForTimeout(500);
  await page.locator('#editor-delete').click();
  await page.locator('#editor-delete').click();
  await expect(page.locator('#home')).toBeVisible();
  await expect(page.locator('.band')).toHaveCount(21);
});

test('可以在內建題庫加題目,並複製 prompt', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openHome(page);
  await page.getByRole('button', { name: '歌詞猜歌' }).click();
  await page.waitForTimeout(600);
  await page.locator('#info-edit').click();
  await page.waitForTimeout(500);
  await expect(page.locator('#editor-identity')).toBeHidden();
  await page.locator('#copy-prompt').click();
  await expect(page.locator('#toast')).toContainText('已複製');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('主題：歌詞猜歌');
  await page.locator('#editor-text').fill('測試歌詞｜《測試》');
  await page.locator('#editor-save').click();
  await expect(page.locator('#home')).toBeVisible();
  await page.getByRole('button', { name: '歌詞猜歌' }).click();
  await expect(page.locator('#info-count')).toHaveText('126 題');
});

test('打開分享連結可以預覽並儲存', async ({ page }) => {
  await openHome(page);
  const hash = await page.evaluate(async () => (await import('/js/share.js')).encodeShare({ name: '朋友的梗', emoji: '🐧', text: '企鵝報稅' }));
  await page.goto('about:blank');
  await openHome(page, `/${hash}`);
  await expect(page.locator('#editor-text')).toHaveValue('企鵝報稅');
  expect(new URL(page.url()).hash).toBe('');
  await page.locator('#editor-save').click();
  await expect(page.getByRole('button', { name: '朋友的梗' })).toBeVisible();
});

test('編輯頁和結算按鈕不會超出畫面寬度', async ({ page }) => {
  await openHome(page);
  await page.screenshot({ path: `test-results/home-${page.viewportSize().width}.png` });
  await page.locator('#add-deck').click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `test-results/editor-${page.viewportSize().width}.png`, fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const clipped = await page.evaluate(() => {
    document.getElementById('editor').hidden = true;
    document.getElementById('results').hidden = false;
    return [...document.querySelectorAll('.results-actions .pill')].filter((pill) => pill.scrollWidth > pill.clientWidth || pill.offsetHeight > 70).length;
  });
  expect(clipped).toBe(0);
});
