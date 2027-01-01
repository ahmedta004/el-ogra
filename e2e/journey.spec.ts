import { test, expect } from '@playwright/test';
import { clearNextGroup, openGame, openHandoff, paySelf, seat, startRoute, walletTotal } from './helpers';

test('complete route from selection to exact driver tally and saved reward', async ({ page }) => {
  const errors = await openGame(page);
  await startRoute(page);
  const initialWallet = await walletTotal(page);
  await paySelf(page);
  expect(await walletTotal(page)).toBe(initialWallet + 14);

  // Complete every seat, including the sleeper, using the ordinary wallet UI.
  for (let step = 0; step < 45 && (await page.locator('.seat-settled').count()) < 14; step++) {
    await clearNextGroup(page);
  }
  await expect(page.locator('.seat-settled')).toHaveCount(14);
  await expect(seat(page, 3)).toHaveClass(/seat-settled/);
  expect(await walletTotal(page)).toBe(initialWallet + 14 * 14);
  await openHandoff(page);
  await expect(page.locator('.tally-diff strong')).toHaveText('0 جنيه');
  await expect(page.locator('.verdict-box')).toContainText('الله ينور');
  await expect(page.getByRole('button', { name: /ارجع.*الميكروباص|ارجع ادفع/ })).toHaveCount(0);
  const profile = await page.evaluate(() => JSON.parse(localStorage.getItem('el_ogra_profile_v2_0')!));
  expect(profile.completedRouteIds).toContain('service-7');
  expect(profile.pocketEgp).toBeGreaterThan(45);
  await page.getByRole('button', { name: /العب الخط تاني/ }).click();
  await expect(page.locator('.seat-settled')).toHaveCount(0);
  expect(await walletTotal(page)).toBe(initialWallet);
  expect(errors).toEqual([]);
});
