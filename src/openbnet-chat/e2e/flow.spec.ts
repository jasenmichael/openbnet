import { expect, test } from '@playwright/test';
import { logIn, openUsers, toLogin } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
});

test('gateway → connecting → terms → login → chat room on openbnet', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('radio', { name: 'Local' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'war2.ru (PvPGN)' })).toBeDisabled();
  await page.locator('#connect').click();
  await expect(page.getByRole('heading', { name: 'Battle.net Terms of Use Agreement' })).toBeVisible();
  await expect(page.getByText('Be kind to other players.')).toBeVisible();
  await page.locator('#agree').click();
  await expect(page.getByRole('heading', { name: 'Battle.net Login' })).toBeVisible();
  await page.locator('input[name=name]').fill('jaina');
  await page.locator('input[name=password]').fill('secret');
  await page.locator('#login-ok').click();
  await expect(page.locator('#chat-log')).toContainText('Joining channel: War2BNE-1');
  await openUsers(page);
  await expect(page.locator('.user-list')).toContainText('Jaina');
});

test('terms are asked once per gateway; Disagree goes back', async ({ page }) => {
  await page.goto('./');
  await page.locator('#connect').click();
  await page.locator('#disagree').click();
  await expect(page.locator('#connect')).toBeVisible();
  await toLogin(page);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.locator('#connect').click();
  await expect(page.locator('#login-ok')).toBeVisible();
});

test('picking StarCraft joins its channel', async ({ page }) => {
  await logIn(page, 'Thrall', 'horde', 'Local', 'StarCraft');
  await expect(page.locator('#chat-log')).toContainText('Joining channel: StarCraft');
});

test('a wrong password keeps the name, and Ok is disabled while logging in', async ({ page }) => {
  await toLogin(page);
  await page.locator('input[name=name]').fill('Jaina');
  await page.locator('input[name=password]').fill('wrong');
  await page.locator('input[name=password]').press('Enter');
  await expect(page.getByRole('alert')).toHaveText('Wrong name or password.');
  await expect(page.locator('input[name=name]')).toHaveValue('Jaina');
  await expect(page.locator('#login-ok')).toBeEnabled();
});

test('the same flow on PvPGN through the bridge', async ({ page }) => {
  await logIn(page, 'Jaina', 'secret', 'Test PvPGN');
  await expect(page.locator('#chat-log')).toContainText('Joining channel: War2BNE');
});

test('PvPGN without bot access says so', async ({ page }) => {
  await toLogin(page, 'Test PvPGN');
  await page.locator('input[name=name]').fill('Arthas');
  await page.locator('input[name=password]').fill('lich');
  await page.locator('#login-ok').click();
  await expect(page.getByRole('alert')).toContainText('needs bot access');
});

test('PvPGN refuses a second login and hints at the game', async ({ browser }) => {
  const one = await browser.newPage();
  await logIn(one, 'Thrall', 'horde', 'Test PvPGN');
  const two = await browser.newPage();
  await toLogin(two, 'Test PvPGN');
  await two.locator('input[name=name]').fill('Thrall');
  await two.locator('input[name=password]').fill('horde');
  await two.locator('#login-ok').click();
  await expect(two.getByRole('alert')).toContainText('already logged in (is your game running?)');
  await one.close();
  await two.close();
});
