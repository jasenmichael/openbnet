import { expect, type Page } from '@playwright/test';

export const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1000) < 900;

/** Gateway → Connect → (terms) → login form. */
export async function toLogin(page: Page, gateway = 'Local', game?: string) {
  await page.goto('./');
  await page.getByRole('radio', { name: gateway }).check({ force: true });
  if (game) await page.getByRole('radio', { name: game }).check({ force: true });
  await page.locator('#connect').click();
  const agree = page.locator('#agree');
  const ok = page.locator('#login-ok');
  await expect(agree.or(ok)).toBeVisible();
  if (await agree.isVisible()) await agree.click();
  await expect(ok).toBeVisible();
}

export async function logIn(page: Page, name: string, password: string, gateway = 'Local', game?: string) {
  await toLogin(page, gateway, game);
  await page.locator('input[name=name]').fill(name);
  await page.locator('input[name=password]').fill(password);
  await page.locator('input[name=password]').press('Enter');
  await expect(page.locator('#chat-input')).toBeVisible();
}

/** Someone else on the fake openbnet says something. */
export async function fakeSay(page: Page, from: string, text: string, channel = 'War2BNE-1') {
  const url = `__fake/say?from=${encodeURIComponent(from)}&text=${encodeURIComponent(text)}&channel=${encodeURIComponent(channel)}`;
  await page.request.get(url);
}

export async function openUsers(page: Page) {
  if (isPhone(page)) await page.getByRole('button', { name: 'Users' }).click();
}

export async function openMenu(page: Page) {
  if (isPhone(page)) await page.getByRole('button', { name: 'Menu' }).click();
}
