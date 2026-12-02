import { expect, test } from '@playwright/test';
import { logIn, openMenu } from './helpers.ts';

test('a server-side close (the game logged in) never reconnects', async ({ page }) => {
  await logIn(page, 'Jaina', 'secret');
  let sockets = 0;
  page.on('websocket', () => sockets++);
  await page.request.get('__fake/kick?name=Jaina');
  await expect(page.getByRole('dialog', { name: 'Disconnected' })).toContainText('one account can be online once');
  await page.waitForTimeout(3000);
  expect(sockets).toBe(0);
  await expect(page.locator('#retry')).toHaveCount(0);
});

test('log out to play, then back to chat with a warning', async ({ page }) => {
  await logIn(page, 'Jaina', 'secret');
  await openMenu(page);
  await page.locator('#btn-quit').click();
  await page.locator('#play').click();
  await expect(page.getByRole('heading', { name: 'Logged out to play' })).toBeVisible();
  await expect(page.getByText('log in as Jaina')).toBeVisible();
  let sockets = 0;
  page.on('websocket', () => sockets++);
  await page.waitForTimeout(2000);
  expect(sockets).toBe(0);
  await page.locator('#back-to-chat').click();
  await expect(page.getByText('logging in here will disconnect it')).toBeVisible();
  await expect(page.locator('input[name=name]')).toHaveValue('Jaina');
});

test('quit goes back to the gateway screen', async ({ page }) => {
  await logIn(page, 'Jaina', 'secret');
  await openMenu(page);
  await page.locator('#btn-quit').click();
  await page.locator('#quit-ok').click();
  await expect(page.locator('#connect')).toBeVisible();
});
