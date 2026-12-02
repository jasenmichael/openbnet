import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { logIn, toLogin } from './helpers.ts';

for (const theme of ['wc2bne', 'plain']) {
  test(`no serious accessibility problems (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('openbnet-chat:theme', JSON.stringify(t)), theme);
    const check = async () => {
      const results = await new AxeBuilder({ page }).analyze();
      const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    };
    await page.goto('./');
    await check();
    await toLogin(page);
    await check();
    await logIn(page, 'Jaina', 'secret');
    await check();
  });
}

test('the whole flow works with the keyboard alone', async ({ page }) => {
  await page.goto('./');
  await page.locator('#connect').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#agree')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('input[name=name]')).toBeFocused();
  await page.keyboard.type('Jaina');
  await page.keyboard.press('Tab');
  await page.keyboard.type('secret');
  await page.keyboard.press('Enter');
  await expect(page.locator('#chat-input')).toBeFocused();
  await page.keyboard.type('hello');
  await page.keyboard.press('Enter');
  await expect(page.locator('#chat-log .msg-self')).toHaveText('<Jaina> hello');
});
