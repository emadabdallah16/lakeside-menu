// Optional browser checks. Run with Playwright available to Node (see README).
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');

// Runs in the page, where clientWidth and scrollWidth are in native canvas pixels.
function measureMenu() {
  const errors = [];
  const selector = [
    '.item-name', '.item-description', '.section-title', '.item-price',
    '.scoop-prices dt', '.scoop-price', '.scoop-addons span', '.drink-size-heading',
    '.drink-status-banner', '.customization-lists li', '.customization-lists h2',
  ].join(',');
  const elements = [...document.querySelectorAll(selector)];
  for (const el of elements) {
    const expected = 1 + el.querySelectorAll('br').length + (el.textContent.match(/\n/g) || []).length;
    // Count visible text fragments, ignoring table padding and recommendation icons.
    const range = document.createRange();
    let actual = 0;
    for (const node of el.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      range.selectNodeContents(node);
      actual += [...range.getClientRects()].filter(rect => rect.width > 0).length;
    }
    if (actual !== expected || el.scrollWidth > el.clientWidth || !el.clientWidth) {
      errors.push(`${el.innerText}: ${actual}/${expected} lines, ${el.scrollWidth}/${el.clientWidth}px`);
    }
  }
  for (const title of document.querySelectorAll('.item-name')) {
    const price = title.nextElementSibling;
    const banner = title.closest('.cup-row')?.querySelector('.cup-style-banner');
    const rect = title.getBoundingClientRect();
    if (price && rect.right >= price.getBoundingClientRect().left) errors.push(title.innerText + ' touches price or sticker');
    if (banner && rect.top <= banner.getBoundingClientRect().bottom) errors.push('Banner overlaps ' + title.innerText);
  }
  return {
    errors,
    sizes: elements.map(el => parseFloat(getComputedStyle(el).fontSize)),
    names: [...document.querySelectorAll('.item-name')].map(el => el.innerText),
  };
}

for (const screen of [1, 2]) {
  test(`TV ${screen} keeps fixed lines and fits wide fonts and prices`, async t => {
    const { chromium } = require('playwright');
    const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.goto(pathToFileURL(resolve(__dirname, `../screen${screen}.html`)).href);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1920, 1280, 3840]) {
      await page.setViewportSize({ width, height: width * 9 / 16 });
      const normal = await page.evaluate(measureMenu);
      assert.deepEqual(normal.errors, []);
      assert.equal(normal.names.length, screen === 1 ? 7 : 8);
      assert.deepEqual(normal.names.filter(name => name.includes('\n')), screen === 1 ? [
        'Belgian Chocolate\nStrawberry Cup', 'Dubai Chocolate\nStrawberry Cup', 'Bubble Waffle\nFruit\u00a0Bowl',
      ] : []);

      const stress = await page.addStyleTag({ content: `
        .item-name, .section-title, .item-price, .item-description, .scoop-prices dt,
        .scoop-addons span, .customization-lists li, .drink-size-heading, .drink-status-banner {
          font-family: Verdana, monospace; letter-spacing: 3px;
        }` });
      const restore = await page.evaluateHandle(() => {
        const prices = [...document.querySelectorAll('.option-heading .item-price')];
        const original = prices.map(el => el.textContent);
        prices.forEach(el => { el.textContent = '$19.99'; });
        window.dispatchEvent(new Event('resize'));
        return () => {
          prices.forEach((el, i) => { el.textContent = original[i]; });
          window.dispatchEvent(new Event('resize'));
        };
      });
      const wide = await page.evaluate(measureMenu);
      assert.deepEqual(wide.errors, []);
      assert.deepEqual(wide.names, normal.names);
      assert.ok(wide.sizes.some((size, i) => size < normal.sizes[i]));
      await stress.evaluate(el => el.remove());
      await restore.evaluate(reset => reset());
      assert.deepEqual(await page.evaluate(measureMenu), normal);
    }
  });
}

test('TVs recover under a Pages subpath after missing scripts, styles and artwork', async t => {
  const { chromium } = require('playwright');
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
  t.after(() => browser.close());
  const base = 'http://127.0.0.1/lakeside-menu/';
  for (const screen of [1, 2]) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    // Serve the real files in memory. Fail each initial asset request, then
    // allow fresh URLs and the PNG fallbacks.
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      const file = url.pathname.slice('/lakeside-menu/'.length);
      if (!url.href.startsWith(base) || !/^(assets\/)?[\w.-]+$/.test(file)) return route.abort();
      if (!file.endsWith('.html') && !url.searchParams.has('retry')) return route.abort();
      return route.fulfill({ path: resolve(__dirname, '..', file) });
    });
    const url = base + 'screen' + screen + '.html';
    await page.goto(url);
    assert.deepEqual(errors, []);
    assert.equal(await page.locator('#stage.screen' + screen + ' main').count(), 1);
    assert.equal(await page.locator('#stage').evaluate(el => getComputedStyle(el).display), 'grid');
    const images = await page.evaluate(async () => {
      await Promise.all(Array.from(document.images, image => image.decode()));
      return Array.from(document.images, image => new URL(image.currentSrc).pathname);
    });
    assert.equal(images.length, screen === 1 ? 5 : 2);
    assert.ok(images.every(path => /\.(png|svg)$/.test(path)));

    // Permanent failure must stop after a single retry and give the operator a way forward.
    let attempts = 0;
    await page.route('**/app.js*', route => {
      attempts++;
      return route.abort();
    });
    await page.goto(url);
    assert.equal(attempts, 2);
    assert.match(await page.innerText('#stage'), /refresh/);
    await page.close();
  }
});
