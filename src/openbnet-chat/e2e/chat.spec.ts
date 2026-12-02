import { expect, test } from '@playwright/test';
import { fakeSay, isPhone, logIn, openMenu, openUsers } from './helpers.ts';

test('talk, emotes and hostile text show as text', async ({ page }) => {
  let dialogs = 0;
  page.on('dialog', (d) => {
    dialogs++;
    void d.dismiss();
  });
  await logIn(page, 'Jaina', 'secret');
  await page.locator('#chat-input').fill('<img src=x onerror=alert(1)> %3Cscript%3E');
  await page.locator('#chat-input').press('Enter');
  await fakeSay(page, 'Thrall', '<b>bold?</b>');
  await fakeSay(page, 'Thrall', '/me waves');
  const log = page.locator('#chat-log');
  await expect(log.locator('.msg-self')).toHaveText('<Jaina> <img src=x onerror=alert(1)> %3Cscript%3E');
  await expect(log.locator('.msg-talk')).toHaveText('<Thrall> <b>bold?</b>');
  await expect(log.locator('.msg-emote')).toHaveText('<Thrall waves>');
  await expect(log.locator('img, b, script')).toHaveCount(0);
  expect(dialogs).toBe(0);
});

test('the log keeps at most 1000 lines', async ({ page }) => {
  await logIn(page, 'Jaina', 'secret');
  await page.locator('#chat-input').fill('/flood-test 1500');
  await page.locator('#chat-input').press('Enter');
  await expect(page.locator('#chat-log .msg').last()).toHaveText('line 1499');
  await expect(page.locator('#chat-log .msg')).toHaveCount(1000);
});

test('whispers: incoming, /r, and the Whisper button', async ({ page }) => {
  await logIn(page, 'Jaina', 'secret');
  await page.locator('#chat-input').fill('/r nobody yet');
  await page.locator('#chat-input').press('Enter');
  await expect(page.locator('#chat-log .msg-error').last()).toHaveText('Nobody has whispered to you yet.');
  await fakeSay(page, 'Thrall', '/w Jaina psst');
  await expect(page.locator('#chat-log .msg-whisper-in')).toHaveText('<From: Thrall> psst');
  await page.locator('#chat-input').fill('/r hello back');
  await page.locator('#chat-input').press('Enter');
  await expect(page.locator('#chat-log .msg-whisper-out')).toHaveText('<To: Thrall> hello back');
  await openUsers(page);
  await page.locator('.user', { hasText: 'Thrall' }).click();
  await page.locator('#chat-input').fill('via button');
  await page.locator('#whisper').click();
  await expect(page.locator('#chat-log .msg-whisper-out').last()).toHaveText('<To: Thrall> via button');
});

test('users join and leave the list; joining a channel updates it', async ({ page }) => {
  await logIn(page, 'Jaina', 'secret');
  await fakeSay(page, 'Grunt', 'zug zug');
  await openUsers(page);
  await expect(page.locator('.user-list')).toContainText('Grunt');
  await expect(page.locator('#channel-title')).toContainText('War2BNE-1 (');
  if (isPhone(page)) await page.keyboard.press('Escape');
  await openMenu(page);
  await page.locator('#btn-join').click();
  await page.locator('#channel-name').fill('Elsewhere');
  await page.locator('#channel-name').press('Enter');
  await expect(page.locator('#chat-log')).toContainText('Joining channel: Elsewhere');
  await openUsers(page);
  await expect(page.locator('#channel-title')).toHaveText('Elsewhere (1)');
  await expect(page.locator('.user-list')).not.toContainText('Grunt');
});

test('the Channel button lists the server’s channels', async ({ page }) => {
  await logIn(page, 'Jaina', 'secret');
  await openMenu(page);
  await page.locator('#btn-channel').click();
  const pick = page.locator('.channel-pick', { hasText: 'War2BNE-1 (' });
  await expect(pick).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
});
