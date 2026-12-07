// Smoke and behaviour tests. Outside claude.ai there is no shared database,
// so the app runs in "this browser only" mode, which is exactly what we can test here.
const { test, expect } = require('@playwright/test');

const ignorable = m => /fonts\.g|cdnjs|ERR_|Content-Security-Policy|favicon/i.test(m);

test.beforeEach(async ({ page }) => {
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !ignorable(m.text() + ' ' + (m.location().url || ''))) page.errors.push(m.text()); });
  await page.goto('/#summary');
  await expect(page.locator('#syncState')).toHaveText(/browser only/i);
});

test.afterEach(async ({ page }) => {
  expect(page.errors, 'no JavaScript errors on the page').toEqual([]);
});

const isMobile = p => p.viewportSize().width < 1024;

test('loads the Summary page', async ({ page }) => {
  await expect(page.locator('#view h1')).toBeVisible();
  await expect(page.locator('.kpi')).toHaveCount(6);
});

test('sidebar lists every page in groups', async ({ page }) => {
  for (const name of ['Summary', 'Mobile Numbers', 'WhatsApp', 'Gmail', 'WATI Accounts', 'Team Members', 'Inventory', 'Data Quality', 'Public Verify', 'Activity Log'])
    await expect(page.locator('#nav')).toContainText(name);
  await expect(page.locator('.ngh')).toHaveText(['Overview', 'Accounts', 'People & stock', 'Tools']);
});

test('add a team member, then find them by search', async ({ page }) => {
  await page.goto('/#team');
  await page.locator('[data-act="add"][data-c="team"]').first().click();
  await page.fill('#f_name', 'Test Person');
  await page.fill('#f_empId', 'E-9999');
  await page.fill('#f_leader', 'Test Leader');
  await page.locator('#mFoot button[type="submit"]').click();
  await expect(page.locator('#toast')).toContainText('Test Person');
  await page.fill('#q', 'E-9999');
  await expect(page.locator('#view tbody')).toContainText('Test Person');
});

test('mobile number: duplicates are rejected', async ({ page }) => {
  await page.goto('/#numbers');
  for (let i = 0; i < 2; i++) {
    await page.locator('[data-act="add"][data-c="numbers"]').first().click();
    await page.fill('#f_number', '98765 00001');
    await page.locator('#mFoot button[type="submit"]').click();
  }
  await expect(page.locator('#mErr')).toContainText(/already exists/i);
});

test('gmail: invalid address is rejected', async ({ page }) => {
  await page.goto('/#gmail');
  await page.locator('[data-act="add"][data-c="gmail"]').first().click();
  await page.fill('#f_email', 'name@localhost'); // passes the browser's check, fails the app's stricter one
  await page.locator('#mFoot button[type="submit"]').click();
  await expect(page.locator('#mErr')).toContainText(/valid email/i);
});

test('public verify finds a saved number', async ({ page }) => {
  await page.goto('/#numbers');
  await page.locator('[data-act="add"][data-c="numbers"]').first().click();
  await page.fill('#f_number', '91234 56789');
  await page.locator('#mFoot button[type="submit"]').click();
  await page.goto('/#verify');
  await page.fill('#vq', '+91 9123456789');
  await expect(page.locator('#vres')).toContainText(/Verified company number/i);
});

test('data quality flags a fake-looking number', async ({ page }) => {
  await page.goto('/#numbers');
  await page.locator('[data-act="add"][data-c="numbers"]').first().click();
  await page.fill('#f_number', '7324000000');
  await page.locator('#mFoot button[type="submit"]').click();
  await page.goto('/#quality');
  await expect(page.locator('#view')).toContainText('Suspicious numbers');
});

test('dark / light switch', async ({ page }) => {
  const root = page.locator('html');
  const before = await root.getAttribute('data-theme');
  await page.click('#themeBtn');
  await expect(root).not.toHaveAttribute('data-theme', before || 'dark');
});

test('bottom tab bar shows on phones only', async ({ page }) => {
  const bar = page.locator('.btab');
  if (isMobile(page)) await expect(bar).toBeVisible(); else await expect(bar).toBeHidden();
});
