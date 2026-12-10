const { test, expect } = require('@playwright/test');

const games = [
  ['doan-mon-an', { width:1067, height:815 }],
  ['doan-con-vat', { width:390, height:844 }],
  ['doan-quoc-gia', { width:640, height:360 }],
];

for (const [slug,viewport] of games) for (const shift of [false,true]) {
  test(`${slug}: holding ${shift ? 'Shift+Enter' : 'Enter'} cannot answer another question or restart`, async ({ browser,baseURL }) => {
    const touch = viewport.width < 1000;
    const context = await browser.newContext({baseURL,viewport,isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.clock.install({time:0});
      await page.clock.pauseAt(1003);
      const storageKey = `tobirift:${slug}:best`;
      await page.addInitScript(key => {
        Math.random = () => 0; // In the real shuffle the correct option consistently lands in slot four.
        localStorage.setItem(key,'40');
      }, storageKey);
      await page.goto(`/games/${slug}.html`);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const phase = page.locator('#play-area');
      const round = page.locator('#round');
      const score = page.locator('#score');
      const clock = page.locator('#time');
      const status = page.locator('#game-status');
      const start = page.locator('#start');
      const first = page.locator('#answers button').first();
      const correct = page.locator('#answers button').last();
      const toolbarReplay = page.locator('[data-game-restart="start"]');
      const flag = page.locator('.quiz-feedback-image');
      const isCountry = slug === 'doan-quoc-gia';
      const hold = async () => {
        if (shift) await page.keyboard.down('Shift');
        await page.keyboard.down('Enter');
      };
      const release = async () => {
        // Releasing Shift first must not turn the still-held Enter into another action.
        if (shift) {
          await page.keyboard.up('Shift');
          await page.keyboard.down('Enter');
        }
        await page.keyboard.up('Enter');
      };
      const repeat = async () => {
        for(let i=0;i<4;i++) await page.keyboard.down('Enter');
      };
      const unanswered = async () => {
        await expect(status).not.toHaveAttribute('data-result');
        await expect(first).not.toHaveAttribute('aria-disabled');
        if (isCountry) await expect(flag).toHaveCount(0);
      };

      await start.focus();
      await hold();
      await expect(first).toBeFocused();
      await repeat();
      await expect(phase).toHaveAttribute('data-phase','playing');
      await unanswered();
      await release();
      await unanswered();

      await correct.focus();
      await hold();
      await expect(score).toHaveText('10');
      await expect(status).toHaveAttribute('data-result','right');
      if (isCountry) await expect(flag).toHaveCount(1);
      await page.clock.runFor(1299);
      await expect(round).toHaveText('1/10');
      await repeat();
      await expect(score).toHaveText('10');
      await page.clock.runFor(1);
      await expect(round).toHaveText('2/10');
      await expect(clock).toHaveText('15 giây');
      await repeat();
      await unanswered();
      await release();
      await unanswered();

      // The timer, not the held key, can still settle a question and reopen the next.
      await page.clock.runFor(15020); // Allow the native RAF to cross the exact 15 s deadline.
      await expect(status).toHaveText(/Hết giờ/);
      await expect(clock).toHaveText('0 giây');
      if(isCountry) await expect(flag).toHaveCount(1);
      await page.clock.runFor(1300);
      await expect(round).toHaveText('3/10');
      await unanswered();
      for(let i=3;i<10;i++){
        await expect(round).toHaveText(`${i}/10`);
        const activation = i===3 ? 'Space' : '4';
        if (i===3) await correct.focus();
        await page.keyboard.press(activation);
        await expect(score).toHaveText(String((i-1)*10));
        await page.clock.runFor(1300);
      }

      await correct.focus();
      await hold();
      await expect(score).toHaveText('90');
      await page.clock.runFor(1300);
      await expect(start).toBeFocused();
      await repeat();
      await expect(phase).toHaveAttribute('data-phase','finished');
      await expect(page.locator('#game-summary')).toContainText('90 điểm');
      await toolbarReplay.focus();
      await repeat();
      await expect(phase).toHaveAttribute('data-phase','finished');
      await release();
      await expect(phase).toHaveAttribute('data-phase','finished');
      await page.keyboard.press('Enter');
      await expect(first).toBeFocused();
      await expect(round).toHaveText('1/10');
      await expect(clock).toHaveText('15 giây');
      await expect(score).toHaveText('0');
      await expect(page.locator('#best')).toHaveText('90');
      expect(await page.evaluate(key => localStorage.getItem(key),storageKey)).toBe('90');
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}
