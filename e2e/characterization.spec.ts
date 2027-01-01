import { test, expect, type Page } from '@playwright/test';
import {
  clearNextGroup, expectedChange, openGame, openHandoff, paySelf, patience, pause, resume,
  seat, settleButton, settleSelected, startRoute, tray, walletTotal,
} from './helpers';

const goodwill = async (page: Page) => Number(await page.locator('.hud-goodwill-pill b').innerText());
const profile = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('el_ogra_profile_v2_0')!));
const quantity = async (page: Page, denom: number) =>
  Number((await page.getByTestId('wallet-denom-' + denom).locator('.denom-qty').innerText()).replace('×', ''));
const staged = async (page: Page) =>
  Number((await page.locator('.staged-total-pill').innerText()).replace('ج', '').trim()) * 2;
const kioskCard = (page: Page, name: string) => page.locator('.kiosk-card').filter({ has: page.getByRole('heading', { name }) });

// Exercise the baseline application through its visible UI, with no test-only
// endpoints or direct controller mutations. Fix random inputs in the browser.
const routes = [
  ['service-7', 14, 208, 1],
  ['balad-12-5', 25, 212, 1],
  ['ramses-9', 18, 208, 1],
  ['aqaleem-15-5', 31, 212, 2],
  ['vip-22-5', 45, 212, 2],
] as const;

for (const [id, fare, initial, sleepers] of routes) {
  test(`${id}: initial cab, fare, self-payment, incomplete handoff and replay`, async ({ page }) => {
    const errors = await openGame(page);
    await startRoute(page, id);
    await expect(page.locator('[data-testid^="seat-"]')).toHaveCount(14);
    await expect(page.locator('.seat-sleeping')).toHaveCount(sleepers);
    expect(await walletTotal(page)).toBe(initial);
    await paySelf(page);
    expect(await walletTotal(page)).toBe(initial + fare);
    await openHandoff(page);
    await expect(page.locator('.tally-diff strong')).toHaveText(`-${13 * fare / 2} جنيه`);
    await expect(page.locator('.btn-jump-back')).toBeVisible();
    expect((await profile(page)).pocketEgp).toBe(53); // +8 current partial-trip reward
    await page.getByRole('button', { name: /العب الخط تاني/ }).click();
    expect(await walletTotal(page)).toBe(initial);
    await expect(page.locator('.seat-settled')).toHaveCount(0);
    await expect(page.locator('.seat-sleeping')).toHaveCount(sleepers);
    expect(errors).toEqual([]);
  });
}

test('sleeper needs two taps and clears staged change only when awake', async ({ page }) => {
  const errors = await openGame(page);
  await startRoute(page);
  const sleeper = page.locator('.seat-sleeping').first();
  const id = (await sleeper.getAttribute('data-testid'))!;
  const initial = await walletTotal(page);
  await page.getByTestId('wallet-denom-2').click();
  expect(await staged(page)).toBe(2);
  await sleeper.click();
  await expect(page.getByTestId(id)).toHaveClass(/seat-sleeping/);
  await expect(page.locator('.toast-pill').filter({ hasText: /صحّيه تاني|هزّه تاني/ })).toBeVisible();
  expect(await staged(page)).toBe(2);
  await page.getByTestId(id).click();
  await expect(page.getByTestId(id)).toHaveClass(/seat-passing/);
  await expect(page.getByTestId(id)).toHaveClass(/seat-selected/);
  expect(await staged(page)).toBe(0);
  expect(await walletTotal(page)).toBe(initial);
  expect(await goodwill(page)).toBe(25);
  await settleSelected(page);
  expect(errors).toEqual([]);
});

test('torn replacement and fare dispute keep money uncollected and apply their respective rewards', async ({ page }) => {
  const errors = await openGame(page, { goodwill: 30 });
  await startRoute(page, 'balad-12-5');
  const initial = await walletTotal(page);
  // A driver break creates space below the patience ceiling for the reward.
  await page.locator('.btn-driver-break').click();
  expect(await walletTotal(page)).toBe(initial);
  expect(await patience(page)).toBe(92);
  let tornId: string | null = null;
  for (const candidate of await page.locator('.seat-passing').all()) {
    await candidate.click();
    if (await tray(page).getByRole('button', { name: /رجّع الورقة المقطوعة/ }).isVisible()) {
      tornId = await candidate.getAttribute('data-testid'); break;
    }
  }
  expect(tornId).not.toBeNull();
  await page.getByTestId('wallet-denom-2').click();
  await tray(page).getByRole('button', { name: /رجّع الورقة المقطوعة/ }).click();
  expect(await staged(page)).toBe(0);
  expect(await walletTotal(page)).toBe(initial);
  expect(await goodwill(page)).toBe(34);
  expect(await patience(page)).toBe(98);
  await expect(tray(page).getByRole('button', { name: /رجّع الورقة المقطوعة/ })).toHaveCount(0);
  await expect(page.locator('.drawer-torn-badge')).toHaveCount(0);
  await expect(page.locator('.dispute-pulse')).toBeVisible();
  await page.getByTestId('wallet-denom-2').click();
  await page.locator('.dispute-pulse').click();
  expect(await staged(page)).toBe(0);
  expect(await patience(page)).toBe(100);
  expect(await goodwill(page)).toBe(34);
  expect(await walletTotal(page)).toBe(initial);
  await expect(page.locator('.dispute-pulse')).toHaveCount(0);
  await expect(tray(page).locator('.tray-tag-red').filter({ hasText: /مجادل/ })).toHaveCount(0);
  await page.locator('.fare-sticker-btn').click();
  expect(await goodwill(page)).toBe(34);
  expect(errors).toEqual([]);
});

test('food gag and free elderly ride produce their own rewards without adding cash', async ({ page }) => {
  const errors = await openGame(page, { goodwill: 10 });
  await startRoute(page, 'ramses-9');
  // Let normal arrivals flow. Clear only regular groups while looking for
  // each special passenger; neither special action is performed by the helper.
  let foundFood = false;
  let foundElderly = false;
  for (let step = 0; step < 30 && (!foundFood || !foundElderly); step++) {
    const food = page.locator('.seat-food').first();
    const elder = page.locator('.seat-elderly').first();
    if (!foundFood && await food.count()) {
      const id = (await food.getAttribute('data-testid'))!;
      await food.click();
      const cash = await walletTotal(page);
      const reputation = await goodwill(page);
      await tray(page).getByRole('button', { name: /بالهنا يا طنط/ }).click();
      await expect(page.getByTestId(id)).toHaveClass(/seat-passing/);
      await expect(tray(page).locator('.tray-quote')).toContainText('الفطير ليك');
      await expect(tray(page).getByRole('button', { name: /بالهنا يا طنط/ })).toHaveCount(0);
      expect(await walletTotal(page)).toBe(cash);
      expect(await goodwill(page)).toBe(Math.min(100, reputation + 5));
      foundFood = true;
      await settleSelected(page);
    } else if (!foundElderly && await elder.count()) {
      const id = (await elder.getAttribute('data-testid'))!;
      await elder.click();
      const cash = await walletTotal(page);
      const reputation = await goodwill(page);
      await tray(page).getByRole('button', { name: /رجّع الفلوس للحاج/ }).click();
      expect(await walletTotal(page)).toBe(cash);
      expect(await goodwill(page)).toBe(Math.min(100, reputation + 15));
      await expect(page.getByTestId(id)).toHaveClass(/seat-settled/);
      foundElderly = true;
    } else await clearNextGroup(page);
  }
  expect(foundFood).toBe(true);
  expect(foundElderly).toBe(true);
  await openHandoff(page);
  await expect(page.locator('.tally-receipt .mini-emerald strong')).toHaveText('1 راكب');
  expect(errors).toEqual([]);
});

for (const [label, random, reputation, success, cooldown] of [
  ['inclusive lower threshold', 0.55, 0, true, 18],
  ['just above lower threshold', 0.551, 0, false, 10],
  ['below guaranteed goodwill', 0.95, 39, false, 10],
  ['guaranteed at goodwill 40', 0.99, 40, true, 18],
] as const) {
  test(`peer change: ${label}`, async ({ page }) => {
    const errors = await openGame(page, { random, goodwill: reputation });
    await startRoute(page);
    const initial = await walletTotal(page);
    const largest = await quantity(page, 40);
    const button = page.locator('.btn-peer-break');
    await button.click();
    await expect(button).toBeDisabled();
    await expect(button).toContainText(`(${cooldown}ث)`);
    expect(await quantity(page, 40)).toBe(largest - (success ? 1 : 0));
    expect(await walletTotal(page)).toBe(initial);
    expect(await goodwill(page)).toBe(reputation);
    expect(await patience(page)).toBe(100);
    await page.clock.runFor(cooldown * 1000 + 500);
    await expect(button).toBeEnabled();
    expect(errors).toEqual([]);
  });
}

test('kiosk prices, owned tools, reload persistence, change-pack consumption and passive tool behavior', async ({ page }) => {
  const errors = await openGame(page, { goodwill: 25, profile: { pocketEgp: 105 } });
  await page.getByRole('button', { name: /كشك عم صابر/ }).click();
  const tools = [
    ['آلة حاسبة Casio fx-991EX', 30, 'casio_calculator'],
    ['دفتر التبّاع الصغير', 25, 'conductor_notebook'],
    ['حافظة الفلوس (سوستة)', 35, 'money_pouch'],
    ['كيس فكة من كشك عم صابر', 15, 'kiosk_change_pack'],
  ] as const;
  let balance = 105;
  for (const [name, price] of tools) {
    const card = kioskCard(page, name);
    const buy = card.getByRole('button');
    await expect(buy).toContainText(`اشترِ بـ ${price} جنيه`);
    await buy.click();
    balance -= price;
    await expect(page.locator('.kiosk-wallet strong')).toHaveText(`${balance} جنيه`);
    await expect(buy).toBeDisabled();
    await expect(card).toHaveClass(/owned/);
  }
  const purchased = await profile(page);
  expect(purchased.pocketEgp).toBe(0);
  expect(purchased.ownedTools).toEqual(tools.slice(0, 3).map(t => t[2]));
  expect(purchased.hasNextRideChangePack).toBe(true);
  await page.reload();
  expect(await profile(page)).toEqual(purchased);
  await startRoute(page, 'balad-12-5');
  expect(await walletTotal(page)).toBe(264);
  expect((await profile(page)).hasNextRideChangePack).toBe(false);
  await expect(tray(page).locator('.tray-casio-lcd')).toBeVisible();
  await expect(tray(page).locator('.tray-casio-lcd')).toContainText(`${(await expectedChange(page)) / 2} ج`);
  const torn = tray(page).getByRole('button', { name: /رجّع الورقة المقطوعة/ });
  if (await torn.isVisible()) await torn.click();
  const suggest = tray(page).getByRole('button', { name: /جهّز الفكة/ });
  await expect(suggest).toBeEnabled();
  const cash = await walletTotal(page);
  await suggest.click();
  expect(await staged(page)).toBe(await expectedChange(page));
  expect(await walletTotal(page)).toBe(cash);
  await settleButton(page).click();
  const afterFare = await walletTotal(page);
  await page.clock.runFor(27100);
  await expect(page.locator('.toast-pill').filter({ hasText: /حافظة الفلوس مسكت/ })).toBeVisible();
  await expect(page.locator('.dropped-cash-bar')).toHaveCount(0);
  expect(await walletTotal(page)).toBe(afterFare);
  await openHandoff(page);
  await page.getByRole('button', { name: /العب الخط تاني/ }).click();
  expect(await walletTotal(page)).toBe(212);
  await expect(tray(page).locator('.tray-casio-lcd')).toBeVisible();
  expect(errors).toEqual([]);
});

test('kiosk disables purchases with insufficient pocket money', async ({ page }) => {
  const errors = await openGame(page, { profile: { pocketEgp: 14 } });
  await page.getByRole('button', { name: /كشك عم صابر/ }).click();
  await expect(page.locator('.btn-kiosk-buy:disabled')).toHaveCount(4);
  await expect(page.locator('.kiosk-wallet strong')).toHaveText('14 جنيه');
  expect((await profile(page)).ownedTools).toEqual([]);
  expect((await profile(page)).hasNextRideChangePack).toBe(false);
  expect(errors).toEqual([]);
});

test('fast mode holds for 36 seconds, pause freezes it and the timeout resets to 25 seconds', async ({ page }) => {
  const errors = await openGame(page, { profile: { paceMode: 'fast' } });
  await startRoute(page);
  const passing = page.locator('.seat-passing').first();
  const id = (await passing.getAttribute('data-testid'))!;
  await passing.click();
  await tray(page).getByRole('button', { name: /ثانية هدّيك الباقي/ }).click();
  const timer = page.getByTestId(id).locator('.seat-timer-badge');
  await expect(timer).toHaveText(/3[56]/);
  await pause(page);
  const frozen = await timer.innerText();
  await page.clock.runFor(45000);
  expect(await timer.innerText()).toBe(frozen);
  await resume(page);
  await page.clock.runFor(18500);
  expect(parseInt(await timer.innerText())).toBeLessThanOrEqual(18);
  await expect(page.locator('.toast-pill').filter({ hasText: /فين الـ|بقالي ساعة/ })).toBeVisible();
  await page.clock.runFor(18000);
  expect(parseInt(await timer.innerText())).toBeGreaterThanOrEqual(23);
  expect(parseInt(await timer.innerText())).toBeLessThanOrEqual(25);
  expect(await patience(page)).toBeLessThan(90);
  expect(errors).toEqual([]);
});

test('cassette muffles a passenger quote even when muted, and stopping costs four patience', async ({ page }) => {
  const errors = await openGame(page);
  await startRoute(page, 'balad-12-5');
  await page.clock.runFor(40000);
  await expect(page.locator('.hud-cassette-btn')).toHaveClass(/blasting/);
  await expect(tray(page).locator('.tray-quote')).toHaveClass(/muffled/);
  const before = await patience(page);
  expect(before).toBeGreaterThan(9);
  await page.locator('.hud-cassette-btn').click();
  await expect(tray(page).locator('.tray-quote')).not.toHaveClass(/muffled/);
  expect(await patience(page)).toBe(before - 4);
  expect(errors).toEqual([]);
});


test('cash drop invalidates staged change, recovery restores five pounds and adds ten goodwill', async ({ page }) => {
  const errors = await openGame(page, { goodwill: 25 });
  await startRoute(page, 'balad-12-5');
  await paySelf(page);
  const before = await walletTotal(page);
  await page.getByTestId('wallet-denom-2').click();
  expect(await staged(page)).toBe(2);
  await page.clock.runFor(27100);
  await expect(page.locator('.dropped-cash-bar')).toBeVisible();
  expect(await staged(page)).toBe(0);
  expect(await walletTotal(page)).toBe(before - 10);
  expect(await goodwill(page)).toBe(25);
  await page.getByRole('button', { name: /فلاش الموبايل وهاتها/ }).click();
  expect(await walletTotal(page)).toBe(before);
  expect(await goodwill(page)).toBe(35);
  await expect(page.locator('.dropped-cash-bar')).toHaveCount(0);
  await page.clock.runFor(28000);
  await expect(page.locator('.dropped-cash-bar')).toBeVisible();
  expect(await walletTotal(page)).toBe(before - 10);
  await openHandoff(page);
  await expect(page.locator('.tally-diff strong')).toHaveText('-167.5 جنيه'); // 13 unpaid fares + 5 lost
  expect(errors).toEqual([]);
});

test('Ramses complete trip: food, elderly exemption and extra seat are reconciled at handoff', async ({ page }) => {
  const errors = await openGame(page, { goodwill: 70 });
  await startRoute(page, 'ramses-9');
  const initial = await walletTotal(page);
  await paySelf(page);
  // The extra seat can arrive after the original fourteen have been settled.
  for (let step = 0; step < 45 && (await page.locator('.seat-settled').count()) < 15; step++) {
    if (await page.locator('.dropped-cash-bar').isVisible()) {
      await page.getByRole('button', { name: /فلاش الموبايل وهاتها/ }).click();
    }
    if ((await page.locator('.seat-settled').count()) === 14 && !(await seat(page, 15).count())) {
      await page.clock.runFor(5500);
    } else await clearNextGroup(page);
  }
  await expect(page.locator('.seat-settled')).toHaveCount(15);
  if (await page.locator('.dropped-cash-bar').isVisible()) {
    await page.getByRole('button', { name: /فلاش الموبايل وهاتها/ }).click();
  }
  expect(await walletTotal(page)).toBe(initial + 14 * 18);
  await openHandoff(page);
  await expect(page.locator('.tally-receipt .mini-emerald strong')).toHaveText('1 راكب');
  await expect(page.locator('.tally-receipt .mini-note strong')).toHaveText('15 راكب');
  await expect(page.locator('.tally-diff strong')).toHaveText('0 جنيه');
  expect((await profile(page)).completedRouteIds).toContain('ramses-9');
  expect(errors).toEqual([]);
});


test('owned notebook reminds Sami after three other settled groups, and clears reminder on self-payment', async ({ page }) => {
  const errors = await openGame(page, { profile: { ownedTools: ['conductor_notebook'] } });
  await startRoute(page);
  await expect(seat(page, 3)).not.toHaveClass(/seat-pulse-self/);
  for (let i = 0; i < 3; i++) await clearNextGroup(page);
  await expect(seat(page, 3)).toHaveClass(/seat-pulse-self/);
  await paySelf(page);
  await expect(seat(page, 3)).not.toHaveClass(/seat-pulse-self/);
  expect(errors).toEqual([]);
});
