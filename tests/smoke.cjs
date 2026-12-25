const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    headless: true,
    args: ['--no-sandbox']
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const base = process.env.BASE_URL || 'http://localhost:8000/final/';
    await page.goto(base);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    async function add(text, category = 'Навчання') {
      await page.locator('#task-text').fill(text);
      await page.locator('#task-category').selectOption(category);
      await page.locator('#task-form button').click();
    }
    await add('   ');
    assert.equal(await page.locator('#task-list li').count(), 0);
    assert.equal(await page.locator('#form-error').isVisible(), true);
    await add('Підготувати ОКР');
    await add('Купити продукти', 'Особисте');
    assert.equal(await page.locator('#total').textContent(), '2');
    await page.locator('.task-check').first().check();
    assert.equal(await page.locator('#done').textContent(), '1');
    await page.locator('[data-filter="done"]').click();
    assert.equal(await page.locator('.task:visible').count(), 1);
    await page.locator('[data-filter="all"]').click();
    await page.locator('#category-filter').selectOption('Особисте');
    assert.equal(await page.locator('.task:visible').count(), 1);
    await page.locator('[data-action="edit"]:visible').click();
    await page.locator('#edit-text').fill('Купити хліб');
    await page.locator('#edit-form button[type="submit"]').click();
    assert.equal(await page.locator('.task-title:visible').textContent(), 'Купити хліб');
    await page.reload();
    assert.equal(await page.locator('#total').textContent(), '2');
    assert.equal(await page.locator('#done').textContent(), '1');
    assert.equal(await page.locator('.task-title').last().textContent(), 'Купити хліб');
    await add('<img src=x onerror="window.xss=1">');
    assert.equal(await page.locator('.task-title').last().textContent(), '<img src=x onerror="window.xss=1">');
    assert.equal(await page.locator('#task-list img').count(), 0);
    assert.equal(await page.evaluate(() => window.xss), undefined);
    await page.locator('[data-action="delete"]').last().click();
    assert.equal(await page.locator('#total').textContent(), '2');
    await page.reload();
    assert.equal(await page.locator('#total').textContent(), '2');
    await page.screenshot({path: '/tmp/okr-desktop.png'});
    await page.setViewportSize({width:375,height:812});
    await page.screenshot({path: '/tmp/okr-mobile.png'});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.evaluate(() => localStorage.setItem('okr-todo-v1', 'invalid'));
    await page.reload();
    assert.equal(await page.locator('#total').textContent(), '0');
    assert.match(await page.locator('#storage-message').textContent(), /Не вдалося/);
    assert.deepEqual(errors, []);
    console.log('PASS: input validation, create, complete, filter, edit, persistence, XSS, delete, mobile layout, corrupt storage, no uncaught errors');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });
