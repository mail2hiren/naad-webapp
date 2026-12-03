import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// The public e-brochure (public/brochure/index.html): loads, tells the
// one-consultation story, and passes WCAG 2.1 AA, with and without motion.
for (const motion of ['no-preference', 'reduce'] as const) {
  test(`brochure loads and is accessible (motion: ${motion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await page.goto('/brochure/index.html');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Talk to your patient.');
    await expect(page.locator('#acts .act')).toHaveCount(5);
    await expect(page.locator('#never')).toContainText('Nobody mentioned a fever');
    if (motion === 'reduce') await expect(page.locator('#sign')).toHaveText('Signed ✓');
    // With motion, text that is mid-way through its scroll-in fade is measured at partial
    // opacity; colour contrast is checked in the reduced-motion run, where all text is at rest.
    const axe = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']);
    const scan = await (motion === 'reduce' ? axe : axe.disableRules(['color-contrast'])).analyze();
    expect(scan.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
  });
}
