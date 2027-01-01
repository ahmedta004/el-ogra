import { expect, type Page } from '@playwright/test';
import type { PlayerProfile } from '../src/types/game';

export const denominations = [400, 200, 100, 40, 20, 10, 2, 1] as const;

export async function openGame(page: Page, options: { random?: number, seeded?: boolean, goodwill?: number, muted?: boolean, profile?: Partial<PlayerProfile> } = {}) {
  // Preserve the exact Phase 2.0 roll fixtures through ordinary dependency injection.
  // The route replaces only the dev entry module; all gameplay components are real.
  // Seeded smoke cases leave production main.tsx untouched.
  if (!options.seeded) {
    await page.route('**/src/main.tsx*', route => route.fulfill({
      contentType: 'application/javascript',
      body: `import { mountFixture } from '/e2e/fixture-entry.tsx'; mountFixture(${JSON.stringify(options.random ?? 0.5)});`,
    }));
  }
  await page.addInitScript(({ profile }) => {
    // A reload must test persisted player state, not overwrite it with the fixture.
    if (localStorage.getItem('el_ogra_profile_v2_0') === null) {
      localStorage.setItem('el_ogra_profile_v2_0', JSON.stringify(profile));
    }
  }, { profile: {
    goodwill: options.goodwill ?? 25, muted: options.muted ?? true, ...options.profile,
  } });
  await page.clock.install({ time: new Date('2026-01-01T10:00:00Z') });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  return errors;
}

export async function startRoute(page: Page, id = 'service-7') {
  await page.getByTestId('route-' + id).click();
  await expect(page.locator('.play-shell')).toBeVisible();
}

export const seat = (page: Page, number: number) => page.getByTestId('seat-' + number);
export const tray = (page: Page) => page.locator('.tray-card');
export const settleButton = (page: Page) => tray(page).getByRole('button', { name: /سلّم الباقي|استلم — أجرة مظبوطة/ });
export const patience = async (page: Page) =>
  Number((await page.locator('.hud-patience-top b').innerText()).replace('%', ''));
export const walletTotal = async (page: Page) =>
  Math.round(Number((await page.locator('.drawer-total-hint b').innerText()).replace('ج', '').trim()) * 2);
export const pause = (page: Page) => page.getByRole('button', { name: 'إيقاف مؤقت' }).click();
export const resume = (page: Page) => page.getByRole('button', { name: /كمّل المشوار/ }).last().click();
export const openHandoff = async (page: Page) => {
  await page.locator('.hud-handoff-btn').click();
  await expect(page.locator('.handoff-box')).toBeVisible();
};

export async function expectedChange(page: Page): Promise<number> {
  const paid = Number((await tray(page).locator('.tray-math-box .text-amber b').innerText()).replace('ج', '').trim()) * 2;
  const fare = Number((await tray(page).locator('.tray-summary-nums strong').first().innerText()).replace('ج', '').trim()) * 2;
  return Math.round(paid - fare);
}

// Independent bounded subset-sum over the denominations actually shown in the drawer.
async function exactChange(page: Page, target: number): Promise<number[] | null> {
  const possible = new Map<number, number[]>([[0, []]]);
  for (const denom of denominations) {
    const quantity = Number((await page.getByTestId('wallet-denom-' + denom).locator('.denom-qty').innerText()).replace('×', ''));
    for (let i = 0; i < quantity; i++) {
      for (const [sum, bills] of [...possible]) {
        if (sum + denom <= target && !possible.has(sum + denom)) possible.set(sum + denom, [...bills, denom]);
      }
    }
  }
  return possible.get(target) ?? null;
}

export async function settleSelected(page: Page) {
  const torn = tray(page).getByRole('button', { name: /رجّع الورقة المقطوعة/ });
  if (await torn.isVisible()) await torn.click();
  const selected = page.locator('.seat-selected').first();
  const selectedSeat = await selected.getAttribute('data-testid');
  const target = await expectedChange(page);
  let bills = await exactChange(page, target);
  if (!bills) {
    const hold = tray(page).getByRole('button', { name: /ثانية هدّيك الباقي/ });
    if (await hold.isVisible()) {
      await hold.click();
      await page.getByTestId(selectedSeat!).click();
      bills = await exactChange(page, target);
    }
  }
  for (let i = 0; bills === null && i < 12; i++) {
    const peer = page.locator('.btn-peer-break');
    if (await peer.isEnabled()) {
      const before = await walletTotal(page);
      await peer.click();
      expect(await walletTotal(page)).toBe(before);
    } else {
      const driver = page.locator('.btn-driver-break');
      expect(await driver.isEnabled(), 'a denomination must be breakable').toBe(true);
      const before = await walletTotal(page);
      await driver.click();
      expect(await walletTotal(page)).toBe(before);
    }
    bills = await exactChange(page, target);
  }
  expect(bills, 'exact change must be possible').not.toBeNull();
  for (const denom of bills!) await page.getByTestId('wallet-denom-' + denom).click();
  await settleButton(page).click();
  await expect(page.getByTestId(selectedSeat!)).toHaveClass(/seat-settled/);
}

export async function paySelf(page: Page) {
  await seat(page, 3).click();
  await tray(page).getByRole('button', { name: /ادفع أجرة نفسك/ }).click();
  await expect(seat(page, 3)).toHaveClass(/seat-settled/);
}

export async function clearNextGroup(page: Page) {
  const ready = page.locator('.seat-passing, .seat-waiting, .seat-elderly, .seat-food, .seat-sleeping').first();
  if (!(await ready.count())) {
    await page.clock.runFor(5000);
    return;
  }
  const id = await ready.getAttribute('data-testid');
  if ((await ready.getAttribute('class'))?.includes('seat-sleeping')) {
    await ready.click();
    await page.getByTestId(id!).click();
  } else await ready.click();
  const food = tray(page).getByRole('button', { name: /بالهنا يا طنط/ });
  if (await food.isVisible()) await food.click();
  const elderly = tray(page).getByRole('button', { name: /رجّع الفلوس للحاج/ });
  if (await elderly.isVisible()) { await elderly.click(); return; }
  if (await page.locator('.dispute-pulse').isVisible()) await page.locator('.dispute-pulse').click();
  await settleSelected(page);
}
