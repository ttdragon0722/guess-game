import { expect, test } from '@playwright/test';

async function hold(page, selector, ms = 1300) {
  const box = await page.locator(selector).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
  await page.waitForTimeout(700);
}
const savedWord = (page) => page.evaluate(() => {
  const { queue, answers } = JSON.parse(localStorage.getItem('guess-game:dont:game'));
  return queue[answers.length];
});

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

test('只能長按換題,重新開啟會回到同一題而且先蓋住', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: '不要做挑戰' }).click();
  await page.locator('#start').click();
  await expect(page.locator('#cover')).toBeVisible();
  await expect(page.locator('#cover')).toBeHidden({ timeout: 8000 });
  const first = await savedWord(page);
  await expect(page.locator('#word')).toHaveText(first);
  await page.screenshot({ path: `test-results/dont-${page.viewportSize().width}.png` });
  await hold(page, '#hold-fail', 300);
  await hold(page, '#word-area', 1300);
  expect(await savedWord(page)).toBe(first);
  await hold(page, '#hold-fail');
  await expect(page.locator('#fails')).toHaveText('失敗 1 次');
  const second = await savedWord(page);
  expect(second).not.toBe(first);
  await page.reload();
  await expect(page.locator('#cover')).toBeVisible();
  await page.screenshot({ path: `test-results/dont-cover-${page.viewportSize().width}.png` });
  expect(await savedWord(page)).toBe(second);
  await hold(page, '#hold-reveal');
  await expect(page.locator('#cover')).toBeHidden();
  await expect(page.locator('#word')).toHaveText(second);
  await hold(page, '#hold-pass');
  await expect(page.locator('#fails')).toHaveText('失敗 1 次');
  await hold(page, '#hold-end');
  await expect(page.locator('#summary-fails')).toHaveText('1');
  await expect(page.locator('#summary-lists')).toContainText(`不要${first}`);
  await page.reload();
  await expect(page.locator('#setup')).toBeVisible();
});

test('螢幕關掉再打開會蓋住題目,文字和按鈕都不重疊', async ({ page }) => {
  await page.goto('/dont/');
  await page.locator('#start').click();
  await expect(page.locator('#cover')).toBeHidden({ timeout: 8000 });
  const problems = await page.evaluate(async () => {
    const { layoutWord } = await import('/js/fit-text.js');
    await document.fonts.ready;
    const area = document.getElementById('word-area');
    const word = document.getElementById('word');
    const { words } = await (await fetch('/data/dont.json')).json();
    return words.filter((text) => {
      const { lines, fontSize } = layoutWord(text, area.clientWidth, area.clientHeight);
      word.replaceChildren(...lines.map((line) => Object.assign(document.createElement('span'), { textContent: line })));
      word.style.fontSize = `${fontSize}px`;
      return word.offsetWidth > area.clientWidth + 1 || word.offsetHeight > area.clientHeight + 1;
    });
  });
  expect(problems).toEqual([]);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('#cover')).toBeVisible();
});

test('離線也能玩', async ({ page, context }) => {
  await page.goto('/?sw');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.goto('/dont/');
  await expect(page.locator('#start')).toBeEnabled();
});
