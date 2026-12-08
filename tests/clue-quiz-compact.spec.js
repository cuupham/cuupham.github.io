const { test, expect } = require('@playwright/test');

const quizSlugs = ['doan-quoc-gia', 'doan-mon-an', 'doan-con-vat'];
const profiles = [
  { name: '320px touch', view: { width: 320, height: 700 }, touch: true, color: 'dark' },
  { name: '390px touch', view: { width: 390, height: 844 }, touch: true, color: 'light' },
  { name: '1560px desktop', view: { width: 1560, height: 918 }, touch: false, color: 'light' },
];

for (const profile of profiles) {
  test.describe(profile.name, () => {
    test.use({ viewport: profile.view, hasTouch: profile.touch, isMobile: profile.touch });

    for (const slug of quizSlugs) {
      test(`${slug}: the clock and all four answers are in view when play begins`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: profile.color, reducedMotion: 'reduce' });
        await page.clock.install({ time: 0 });
        await page.clock.pauseAt(1000);
        await page.addInitScript(() => { Math.random = () => 0; });
        await page.goto(`/games/${slug}.html`);

        const start = page.getByRole('button', { name: 'Bắt đầu', exact: true });
        await expect(start).toBeInViewport({ ratio: 1 });
        await start.click();
        await expect(page.locator('#time')).toHaveText('15 giây');
        const choices = page.getByRole('group', { name: 'Đáp án', exact: true }).getByRole('button');
        await expect(choices).toHaveCount(4);
        await expect(choices.first()).toBeFocused();

        const visible = await choices.evaluateAll(buttons => {
          const headerBottom = document.querySelector('.site-header').getBoundingClientRect().bottom;
          const timer = document.querySelector('#time').getBoundingClientRect();
          return {
            headerBottom,
            timerTop: timer.top,
            viewportWidth: innerWidth,
            contentWidth: document.documentElement.scrollWidth,
            viewportHeight: innerHeight,
            buttons: buttons.map(button => {
              const { x, width, top, bottom, height } = button.getBoundingClientRect();
              return {
                x, width, top, bottom, height,
                reachable: document.elementFromPoint(x + width / 2, top + height / 2)?.closest('button') === button,
              };
            }),
          };
        });
        expect(visible.timerTop).toBeGreaterThanOrEqual(visible.headerBottom);
        expect(visible.contentWidth).toBe(visible.viewportWidth);
        const [a, b, c, d] = visible.buttons;
        expect([a.x, b.x, c.x, d.x]).toEqual([a.x, b.x, a.x, b.x]);
        expect([a.top, b.top, c.top, d.top]).toEqual([a.top, a.top, c.top, c.top]);
        expect(c.top).toBeGreaterThanOrEqual(a.bottom);
        expect(b.x).toBeGreaterThanOrEqual(a.x + a.width);
        expect(visible.buttons.every(box =>
          box.reachable && box.width >= 48 && box.height >= 48 &&
          box.width === a.width && box.height === a.height &&
          box.bottom <= visible.viewportHeight && box.top >= visible.headerBottom,
        )).toBe(true);
      });
    }
  });
}

test('timer strip warns on the last five seconds, then resets for the next question', async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto('/games/doan-quoc-gia.html');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  const timer = page.locator('#time');
  const chip = page.locator('.quiz-stat-time');
  await expect(timer).toHaveText('15 giây');
  await expect(chip).not.toHaveAttribute('data-quiz-urgent');

  await page.clock.fastForward(10_100);
  await expect(timer).toHaveText('5 giây');
  await expect(chip).toHaveAttribute('data-quiz-urgent', '');

  await page.clock.fastForward(5_000);
  await expect(timer).toHaveText('0 giây');
  await expect(page.locator('#game-status')).toContainText('Hết giờ');

  await page.clock.fastForward(1_450);
  await expect(page.locator('#round')).toHaveText('2/10');
  await expect(timer).toHaveText('15 giây');
  await expect(chip).not.toHaveAttribute('data-quiz-urgent');
});
