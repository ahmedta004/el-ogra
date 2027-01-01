import { test, expect } from '@playwright/test';
import {
  clearNextGroup, openGame, openHandoff, pause, paySelf, patience, resume,
  seat, startRoute, tray, walletTotal, settleButton, settleSelected,
} from './helpers';

test('arrival is not starved by waiting-change ticks; grace, cooldown and waiting freeze while paused', async ({ page }) => {
  const errors = await openGame(page, { goodwill: 50 });
  await startRoute(page, 'balad-12-5');
  await page.clock.runFor(2000);
  expect(await patience(page)).toBe(100);
  const passing = page.locator('.seat-passing').first();
  const heldId = (await passing.getAttribute('data-testid'))!;
  await passing.click();
  const hold = tray(page).getByRole('button', { name: /ثانية هدّيك الباقي/ });
  await expect(hold).toBeVisible();
  await hold.click();
  const waiting = page.getByTestId(heldId).locator('.seat-timer-badge');
  await expect(waiting).toBeVisible();
  const idleBefore = await page.locator('.seat-idle').count();
  await page.locator('.btn-peer-break').click();
  await expect(page.locator('.btn-peer-break')).toBeDisabled();
  await pause(page);
  const waitBefore = await waiting.innerText();
  const patienceBefore = await patience(page);
  const cooldownBefore = await page.locator('.btn-peer-break').innerText();
  await page.clock.runFor(19000);
  expect(await waiting.innerText()).toBe(waitBefore);
  expect(await patience(page)).toBe(patienceBefore);
  expect(await page.locator('.btn-peer-break').innerText()).toBe(cooldownBefore);
  expect(await page.locator('.seat-idle').count()).toBe(idleBefore);
  await resume(page);
  await page.clock.runFor(6500);
  expect(await page.locator('.seat-idle').count()).toBeLessThan(idleBefore);
  expect(parseInt(await waiting.innerText())).toBeLessThan(parseInt(waitBefore));
  await page.clock.runFor(18000);
  await expect(page.locator('.btn-peer-break')).toBeEnabled();
  expect(await patience(page)).toBeLessThan(patienceBefore);
  await page.clock.runFor(3500); // half-wait warning
  expect(parseInt(await waiting.innerText())).toBeLessThan(30);
  await page.clock.runFor(30000); // timeout resets the waiting clock
  expect(parseInt(await waiting.innerText())).toBeGreaterThan(20);
  await openHandoff(page);
  const receipt = await page.locator('.tally-receipt').innerText();
  await page.clock.runFor(65000);
  expect(await page.locator('.tally-receipt').innerText()).toBe(receipt);
  await page.getByRole('button', { name: /ارجع ادفع|ارجع للميكروباص|ارجع هات/ }).click();
  await expect(page.getByTestId(heldId)).toHaveClass(/seat-waiting/);
  expect(errors).toEqual([]);
});

test('bump animation and cash recovery are scoped to the trip and replay has fresh timers', async ({ page }) => {
  const errors = await openGame(page, { random: 0.5 });
  await startRoute(page, 'balad-12-5');
  const initial = await walletTotal(page);
  await page.clock.runFor(27100);
  await expect(page.locator('.play-shell')).toHaveClass(/anim-speed-bump/);
  await expect(page.locator('.dropped-cash-bar')).toBeVisible();
  expect(await walletTotal(page)).toBe(initial - 10);
  await page.getByRole('button', { name: /فلاش الموبايل وهاتها/ }).click();
  expect(await walletTotal(page)).toBe(initial);
  await expect(page.locator('.dropped-cash-bar')).toHaveCount(0);
  await pause(page);
  await expect(page.locator('.play-shell')).not.toHaveClass(/anim-speed-bump/);
  await page.clock.runFor(100000);
  await resume(page);
  await expect(page.locator('.dropped-cash-bar')).toHaveCount(0);
  await page.clock.runFor(28000);
  await expect(page.locator('.dropped-cash-bar')).toBeVisible();
  await expect(page.locator('.play-shell')).not.toHaveClass(/anim-speed-bump/, { timeout: 3000 });
  await openHandoff(page);
  await page.getByRole('button', { name: /العب الخط تاني/ }).click();
  await page.clock.runFor(5000);
  await expect(page.locator('.dropped-cash-bar')).toHaveCount(0);
  expect(await walletTotal(page)).toBe(initial);
  expect(errors).toEqual([]);
});

test('cancels nested cassette deadline on pause, applies blast once, stops on handoff', async ({ page }) => {
  const errors = await openGame(page, { random: 0.5 });
  await startRoute(page, 'balad-12-5');
  // First bump at ~27s, outer cassette deadline at 36s and nested at ~39s.
  await page.clock.runFor(36200);
  await expect(page.locator('.hud-cassette-btn')).not.toHaveClass(/blasting/);
  await pause(page);
  await page.clock.runFor(10000);
  await expect(page.locator('.hud-cassette-btn')).not.toHaveClass(/blasting/);
  await resume(page);
  await page.clock.runFor(40000);
  await expect(page.locator('.hud-cassette-btn')).toHaveClass(/blasting/);
  await page.locator('.hud-cassette-btn').click();
  await expect(page.locator('.hud-cassette-btn')).not.toHaveClass(/blasting/);
  await page.clock.runFor(50000);
  await expect(page.locator('.hud-cassette-btn')).not.toHaveClass(/blasting/);
  await openHandoff(page);
  await page.getByRole('button', { name: /العب الخط تاني/ }).click();
  await page.clock.runFor(5000);
  await expect(page.locator('.hud-cassette-btn')).not.toHaveClass(/blasting|playing/);
  expect(errors).toEqual([]);
});

test('extra seat threshold survives other settlements and cannot fire twice or leak into replay', async ({ page }) => {
  const errors = await openGame(page, { goodwill: 70 });
  await startRoute(page, 'ramses-9');
  await paySelf(page);
  for (let step = 0; step < 12 && (await page.locator('.seat-settled').count()) < 5; step++) {
    await clearNextGroup(page);
  }
  expect(await page.locator('.seat-settled').count()).toBeGreaterThanOrEqual(5);
  await pause(page);
  await page.clock.runFor(8000);
  await expect(seat(page, 15)).toHaveCount(0);
  await resume(page);
  await page.clock.runFor(2500);
  await clearNextGroup(page);
  await page.clock.runFor(2700);
  await expect(seat(page, 15)).toHaveCount(1);
  await page.clock.runFor(10000);
  await expect(seat(page, 15)).toHaveCount(1);
  await openHandoff(page);
  await page.getByRole('button', { name: /العب الخط تاني/ }).click();
  await page.clock.runFor(6000);
  await expect(seat(page, 15)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('toast duration pauses on hover and pause; old toasts do not survive a new trip', async ({ page }) => {
  const errors = await openGame(page);
  await startRoute(page);
  const toast = page.locator('.toast-pill').filter({ hasText: 'طلعنا' });
  await expect(toast).toBeVisible();
  await toast.hover();
  await page.clock.runFor(6000);
  await expect(toast).toBeVisible();
  await page.locator('.bus-map-header').hover();
  await pause(page);
  await page.clock.runFor(6000);
  await expect(toast).toBeVisible();
  await resume(page);
  await page.clock.runFor(5200);
  await expect(toast).toHaveCount(0);
  await pause(page);
  await page.locator('.pause-modal').getByRole('button', { name: 'رجوع للخطوط' }).click();
  await startRoute(page, 'balad-12-5');
  await expect(page.locator('.toast-pill').filter({ hasText: 'سرفيس الجامعة' })).toHaveCount(0);
  await expect(page.locator('.toast-pill').filter({ hasText: 'طلعنا' })).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('zero patience opens one forced handoff and replay cannot receive a stale game-over', async ({ page }) => {
  const errors = await openGame(page);
  await startRoute(page);
  const target = page.locator('.seat-passing').first();
  await target.click();
  await expect(tray(page).getByRole('button', { name: /ثانية هدّيك الباقي/ })).toBeVisible();
  // Pause wall-clock progress during the repeated invalid clicks. This prevents
  // a slow/parallel runner from racing a locator click against terminal handoff.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  for (let i = 0; i < 36 && await page.locator('.play-shell').count(); i++) {
    await settleButton(page).click({ force: true, timeout: 3000 });
    await page.clock.runFor(250);
  }
  await page.clock.runFor(200);
  await expect(page.locator('.handoff-box')).toBeVisible();
  await expect(page.locator('.verdict-box')).toContainText('نزّلك على الدائري');
  await expect(page.locator('.btn-jump-back')).toHaveCount(0);
  const before = await page.locator('.handoff-stats').innerText();
  await page.clock.runFor(5000);
  expect(await page.locator('.handoff-stats').innerText()).toBe(before);
  await page.clock.resume();
  await page.getByRole('button', { name: /العب الخط تاني/ }).click();
  await page.clock.runFor(1000);
  await expect(page.locator('.play-shell')).toBeVisible();
  expect(await patience(page)).toBe(100);
  expect(errors).toEqual([]);
});

test('handoff copy reset is cancelled on navigation and repeated copies restart its lifetime', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const errors = await openGame(page);
  await startRoute(page);
  await openHandoff(page);
  await page.getByRole('button', { name: 'نسخ النتيجة' }).click();
  await expect(page.getByRole('button', { name: 'اتنسخت!' })).toBeVisible();
  await page.clock.runFor(1200);
  await page.getByRole('button', { name: 'اتنسخت!' }).click();
  await page.clock.runFor(1200);
  await expect(page.getByRole('button', { name: 'اتنسخت!' })).toBeVisible();
  await page.clock.runFor(1200);
  await expect(page.getByRole('button', { name: 'نسخ النتيجة' })).toBeVisible();
  await page.getByRole('button', { name: 'نسخ النتيجة' }).click();
  await page.getByRole('button', { name: /العب الخط تاني/ }).click();
  await page.clock.runFor(3000);
  await openHandoff(page);
  await expect(page.getByRole('button', { name: 'نسخ النتيجة' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('holding a torn bill counts the penalty once and hides replacement on the waiting tray', async ({ page }) => {
  const errors = await openGame(page, { goodwill: 70 });
  await startRoute(page, 'balad-12-5');
  const candidates = await page.locator('.seat-passing').all();
  let tornSeat: string | null = null;
  for (const candidate of candidates) {
    await candidate.click();
    if (await tray(page).getByRole('button', { name: /رجّع الورقة المقطوعة/ }).isVisible()) {
      tornSeat = await candidate.getAttribute('data-testid');
      break;
    }
  }
  expect(tornSeat, 'the route guarantees a torn bill').not.toBeNull();
  await tray(page).getByRole('button', { name: /ثانية هدّيك الباقي/ }).click();
  await expect(page.locator('.drawer-torn-badge')).toContainText('1');
  await page.getByTestId(tornSeat!).click();
  await expect(tray(page).getByRole('button', { name: /رجّع الورقة المقطوعة/ })).toHaveCount(0);
  await settleSelected(page);
  await expect(page.locator('.drawer-torn-badge')).toContainText('1');
  await openHandoff(page);
  await expect(page.locator('.handoff-box')).toBeVisible();
  // The handoff may prioritize the forgotten self-fare verdict. The accounting
  // itself must still record the original mistake in the drawer before handoff.
  expect(errors).toEqual([]);
});
