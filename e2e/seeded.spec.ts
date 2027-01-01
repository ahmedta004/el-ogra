import { test, expect, type Page } from '@playwright/test';
import {
  openGame, startRoute, paySelf, clearNextGroup, openHandoff, walletTotal, tray, seat,
} from './helpers';

// These cases deliberately use actual src/main.tsx and the default seeded
// controller. No fixture entry, injected RandomStep, or global Math.random stub.
const seedTime = new Date('2026-01-01T10:15:00.123Z');

async function visibleInitialTrip(page: Page) {
  const map = await page.locator('[data-testid^="seat-"]').evaluateAll(nodes =>
    nodes.map(node => ({
      seat: node.getAttribute('data-testid'),
      group: node.getAttribute('data-group-id'),
      state: node.getAttribute('class'),
      label: node.querySelector('.seat-tile-label')?.textContent,
    })),
  );
  return { map, quote: await tray(page).locator('.tray-quote').innerText() };
}

test('production seeded entry reproduces visible route, group identities, roles and quote for the same clock seed', async ({ page }) => {
  const errors = await openGame(page, { seeded: true });
  await page.clock.setFixedTime(seedTime);
  await startRoute(page, 'ramses-9');
  const first = await visibleInitialTrip(page);
  expect(first.map).toHaveLength(14);
  await page.reload();
  await page.clock.setFixedTime(seedTime);
  await startRoute(page, 'ramses-9');
  expect(await visibleInitialTrip(page)).toEqual(first);
  await page.reload();
  await page.clock.setFixedTime(new Date(seedTime.getTime() + 86400000));
  await startRoute(page, 'ramses-9');
  expect(await visibleInitialTrip(page)).not.toEqual(first);
  expect(errors).toEqual([]);
});

test('production seeded Service trip reconciles through ordinary controls without a random fixture', async ({ page }) => {
  const errors = await openGame(page, { seeded: true, goodwill: 75 });
  await page.clock.setFixedTime(seedTime);
  await startRoute(page, 'service-7');
  const initialWallet = await walletTotal(page);
  await paySelf(page);
  for (let step = 0; step < 50 && await page.locator('.seat-settled').count() < 14; step++) {
    await clearNextGroup(page);
  }
  await expect(page.locator('.seat-settled')).toHaveCount(14);
  expect(await walletTotal(page)).toBe(initialWallet + 14 * 14);
  await openHandoff(page);
  await expect(page.locator('.tally-diff strong')).toHaveText('0 جنيه');
  await expect(page.locator('.btn-jump-back')).toHaveCount(0);
  await page.clock.setFixedTime(new Date(seedTime.getTime() + 5000));
  await page.getByRole('button', { name: /العب الخط تاني/ }).click();
  expect(await walletTotal(page)).toBe(initialWallet);
  await expect(seat(page, 3)).toHaveClass(/seat-self-unpaid/);
  expect(errors).toEqual([]);
});
