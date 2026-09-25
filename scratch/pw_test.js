import { chromium } from 'playwright';

(async () => {
  try {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.goto('http://localhost:5174');
    console.log(await page.title());
    await browser.close();
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
})();
