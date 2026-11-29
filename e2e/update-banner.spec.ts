import { test, expect } from '@playwright/test';

// A tab left open across a release must be told to refresh.
// The app's service worker would carry the check request past page.route, so it is off here.
test.use({ serviceWorkers: 'block' });

test('a tab offers a refresh when the site has a newer build, and not before', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByTestId('login-submit')).toBeVisible();
  await expect(page.getByTestId('update-banner')).toHaveCount(0);

  // The server now serves a different build.
  await page.route((url) => url.pathname.endsWith('/index.html') && url.searchParams.has('check'), (route) => route.fulfill({
    contentType: 'text/html',
    body: '<script type="module" crossorigin src="/assets/index-NEWBUILD1.js"></script>',
  }));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByTestId('update-banner')).toContainText('A new version of Naad is ready');
  await expect(page.getByTestId('update-refresh')).toBeVisible();
});
