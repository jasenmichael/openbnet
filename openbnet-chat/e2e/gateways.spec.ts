import { expect, test } from '@playwright/test';

test('add a gateway; bad addresses are refused; it is remembered', async ({ page }) => {
  await page.goto('./');
  await page.locator('#edit-gateways').click();
  await page.locator('#add-gateway').click();
  await page.locator('#gw-name').fill('My PvPGN');
  await page.locator('#gw-kind').selectOption('pvpgn-bot');
  await page.locator('#gw-url').fill('ftp://nope');
  await page.locator('#gw-save').click();
  await expect(page.getByRole('alert')).toContainText('WebSocket URL');
  await page.locator('#gw-url').fill('/bridge/test');
  await page.locator('#gw-channel').fill('Lobby');
  await page.locator('#gw-save').click();
  await expect(page.locator('.gateway-edit-list')).toContainText('My PvPGN');
  await page.locator('#gateways-done').click();
  await page.getByRole('radio', { name: 'My PvPGN' }).check({ force: true });
  await page.reload();
  await expect(page.getByRole('radio', { name: 'My PvPGN' })).toBeChecked();
});

test('an unencrypted ws:// gateway warns before saving', async ({ page }) => {
  await page.goto('./');
  await page.locator('#edit-gateways').click();
  await page.locator('#add-gateway').click();
  await page.locator('#gw-name').fill('Plain');
  await page.locator('#gw-url').fill('ws://bnet.example/ws');
  await page.locator('#gw-save').click();
  await expect(page.getByRole('status').filter({ hasText: 'Unencrypted' })).toBeVisible();
  await expect(page.locator('.gateway-edit-list')).not.toContainText('Plain');
  await page.locator('#gw-save').click();
  await expect(page.locator('.gateway-edit-list')).toContainText('Plain');
});
