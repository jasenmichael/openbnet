import { expect, test } from '@playwright/test';
import { toLogin } from './helpers.ts';

test('new account on the real server, then log in', async ({ page }, info) => {
  const name = `New${info.project.name.slice(0, 3)}${Date.now() % 100000}`;
  await toLogin(page);
  await page.locator('#new-account').click();
  await expect(page.getByRole('heading', { name: 'New Account' })).toBeVisible();
  const ok = page.locator('#new-account-ok');
  await page.getByLabel('Name:').fill(name);
  await page.getByLabel('Password:', { exact: true }).fill('pw1');
  await page.getByLabel('Repeat Password:').fill('pw2');
  await expect(ok).toBeDisabled();
  await expect(page.getByRole('alert')).toHaveText("The passwords don't match.");
  await page.getByLabel('Repeat Password:').fill('pw1');
  await ok.click();
  await expect(page.getByRole('heading', { name: 'Battle.net Login' })).toBeVisible();
  await expect(page.locator('input[name=name]')).toHaveValue(name);
  await page.locator('input[name=password]').fill('pw1');
  await page.locator('#login-ok').click();
  await expect(page.locator('#chat-input')).toBeVisible();
});

test('a taken name gets its own message', async ({ page }) => {
  await toLogin(page);
  await page.locator('#new-account').click();
  await page.getByLabel('Name:').fill('Thrall');
  await page.getByLabel('Password:', { exact: true }).fill('x');
  await page.getByLabel('Repeat Password:').fill('x');
  await page.locator('#new-account-ok').click();
  await expect(page.getByRole('alert')).toHaveText('That name is already taken.');
});

test('PvPGN: New Account explains that accounts are made in the game', async ({ page }) => {
  await toLogin(page, 'Test PvPGN');
  await page.locator('#new-account').click();
  await expect(page.getByText('Accounts there are made in the game')).toBeVisible();
});

test('saved password is opt-in, per browser', async ({ page }) => {
  await toLogin(page);
  await page.locator('input[name=name]').fill('Arthas');
  await page.locator('input[name=password]').fill('lich');
  await expect(page.locator('#save-password')).not.toBeChecked();
  await page.locator('#save-password').check();
  await page.locator('#login-ok').click();
  await expect(page.locator('#chat-input')).toBeVisible();
  const stored = await page.evaluate(() => localStorage.getItem('openbnet-chat:password:local:arthas'));
  expect(JSON.parse(stored ?? 'null')).toMatchObject({ password: 'lich', url: expect.stringMatching(/^ws:\/\/127\.0\.0\.1:\d+\/ws$/) });
  await page.reload();
  await page.locator('#connect').click();
  await expect(page.locator('input[name=password]')).toHaveValue('lich');
  await expect(page.locator('#save-password')).toBeChecked();
  await page.locator('#save-password').uncheck();
  await page.locator('#login-ok').click();
  await expect(page.locator('#chat-input')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('openbnet-chat:password:local:arthas'))).toBeNull();
});
