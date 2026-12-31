// 重新產生 icons/*.png(只有改圖示設計時才需要):node scripts/make-icons.mjs
import { chromium } from '@playwright/test';

const html = `<body style="margin:0;width:512px;height:512px;background:#FFD62E;position:relative;overflow:hidden">
<div style="position:absolute;left:92px;top:156px;width:328px;height:200px;border-radius:44px;background:#6A35E8;transform:rotate(-8deg);display:flex;align-items:center;justify-content:center;color:#fff;font:900 170px 'Arial Rounded MT Bold',Arial">?</div></body>`;

const browser = await chromium.launch({ channel: 'chrome' });
for (const size of [180, 192, 512]) {
  const page = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: size / 512 });
  await page.setContent(html);
  await page.screenshot({ path: `icons/icon-${size}.png` });
}
await browser.close();
