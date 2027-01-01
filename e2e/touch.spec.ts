import { test, expect } from '@playwright/test';
import { openGame, seat, walletTotal } from './helpers';

test('touch controls remain usable while a toast is visible', async ({ page }) => {
  const errors = await openGame(page);
  await page.getByTestId('route-service-7').tap();
  await expect(page.locator('.toast-pill')).toBeVisible();
  const initial = await walletTotal(page);
  await seat(page, 3).tap();
  await page.getByRole('button', { name: /ادفع أجرة نفسك/ }).tap();
  await expect(seat(page, 3)).toHaveClass(/seat-settled/);
  expect(await walletTotal(page)).toBe(initial + 14);
  await page.getByTestId('wallet-denom-2').tap();
  await expect(page.locator('.staged-total-pill')).toContainText('1 ج');
  expect(errors).toEqual([]);
});
