import { expect, test } from '@playwright/test';
import { isPhone, logIn, openMenu, openUsers, toLogin } from './helpers.ts';

async function noSideScroll(page: import('@playwright/test').Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test('no horizontal scroll on any screen; the input stays visible', async ({ page }) => {
  await page.goto('./');
  await noSideScroll(page);
  await toLogin(page);
  await noSideScroll(page);
  await logIn(page, 'Jaina', 'secret');
  await noSideScroll(page);
  await expect(page.locator('#chat-input')).toBeInViewport();
  await expect(page.locator('#send')).toBeInViewport();
});

test('phones: drawers open and close; desktop: panels are always there', async ({ page }) => {
  await logIn(page, 'Jaina', 'secret');
  if (!isPhone(page)) {
    await expect(page.locator('#btn-quit')).toBeVisible();
    await expect(page.locator('.user-list')).toBeVisible();
    return;
  }
  await expect(page.locator('#btn-quit')).toBeHidden();
  await openMenu(page);
  await expect(page.locator('#btn-quit')).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(page.locator('#btn-quit')).toBeHidden();
  await openUsers(page);
  await expect(page.locator('.user-list')).toBeInViewport();
  await page.locator('.scrim').click({ position: { x: 5, y: 5 } });
  await expect(page.locator('.user-list')).toBeHidden();
});

test('landscape phone still shows the log and the input', async ({ page }) => {
  test.skip(!isPhone(page), 'phones only');
  await page.setViewportSize({ width: 844, height: 390 });
  await logIn(page, 'Jaina', 'secret');
  await expect(page.locator('#chat-log')).toBeInViewport();
  await expect(page.locator('#chat-input')).toBeInViewport();
  await noSideScroll(page);
});
