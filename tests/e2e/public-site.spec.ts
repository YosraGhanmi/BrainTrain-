import { test, expect } from '@playwright/test';
import { checkRoute, expectNoHorizontalOverflow } from './helpers';

const PUBLIC_ROUTES = [
  '/en',
  '/en/courses',
  '/fr/stage',
  '/en/parent-portal/login',
  '/en/parent-portal/register',
  '/en/parent-portal/forgot-password',
  '/en/teacher/login',
  '/admin/login',
];

test.describe('Public site — loads and has no horizontal overflow', () => {
  for (const route of PUBLIC_ROUTES) {
    test(`route loads cleanly: ${route}`, async ({ page }) => {
      await checkRoute(page, route);
    });
  }
});

test.describe('Navbar', () => {
  test('desktop nav links are visible, mobile nav opens via hamburger', async ({ page }, testInfo) => {
    await page.goto('/en');
    const isMobile = testInfo.project.name === 'mobile-390' || testInfo.project.name === 'tablet-820';

    if (isMobile) {
      const toggle = page.getByRole('button', { name: /open menu/i });
      await expect(toggle).toBeVisible();
      await toggle.click();
      await expect(page.getByRole('link', { name: /courses/i }).first()).toBeVisible();
      await expectNoHorizontalOverflow(page, 'navbar mobile menu open');
    } else {
      await expect(page.getByRole('link', { name: /courses/i }).first()).toBeVisible();
    }
  });

  test('footer is present', async ({ page }) => {
    await page.goto('/en');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.locator('footer')).toBeVisible();
  });
});

test.describe('FAQ', () => {
  test('one answer shows at a time, and the enroll answer links to the form', async ({ page }) => {
    await page.goto('/en');
    const faq = page.locator('#faq');
    const first = faq.getByRole('button', { name: 'What is BrainTrain Academy?' });
    const enroll = faq.getByRole('button', { name: 'How do I enroll my child?' });
    const button = faq.getByRole('link', { name: 'Pre-register' });

    await expect(first).toHaveAttribute('aria-expanded', 'true');
    await expect(button).toBeHidden();

    await enroll.click();
    await expect(enroll).toHaveAttribute('aria-expanded', 'true');
    await expect(first).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute('href', /\/preinscription$/);
    await expectNoHorizontalOverflow(page, 'FAQ with the enroll answer open');
  });
});

test.describe('Courses navigation', () => {
  test('a selected station course stays in view when the window narrows', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/courses/10-13');
    const tabs = page.getByRole('tab');
    await tabs.first().focus();
    await page.keyboard.press('End');
    await expect(tabs.last()).toHaveAttribute('aria-selected', 'true');
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => tabs.last().evaluate((tab) => {
      const bounds = tab.getBoundingClientRect();
      return bounds.left >= 0 && bounds.right <= innerWidth + 1;
    })).toBe(true);
  });

  test('station tabs contain long names and wrap extra courses on desktop', async ({ page }) => {
    await page.goto('/courses/10-13');
    const tabs = page.getByRole('tablist').getByRole('tab');
    await expect(tabs.first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    // Exercise the layout with additional courses without changing the admin catalogue.
    const result = await tabs.evaluateAll((buttons) => {
      const list = buttons[0].parentElement!;
      for (const name of ['Artificial Intelligence', 'ComputerScience'.repeat(6)]) {
        const extra = buttons[0].cloneNode(true) as HTMLButtonElement;
        extra.setAttribute('aria-selected', 'false');
        extra.children[1].textContent = name;
        list.appendChild(extra);
      }
      const all = Array.from(list.children);
      return {
        overflow: all.filter((button) => {
          const name = button.children[1];
          return name.scrollWidth > name.clientWidth + 1 ||
            name.getBoundingClientRect().right > button.getBoundingClientRect().right;
        }).length,
        rows: new Set(all.map((button) => button.getBoundingClientRect().bottom)).size,
        desktop: window.innerWidth > 1120,
      };
    });
    expect(result.overflow).toBe(0);
    if (result.desktop) expect(result.rows).toBeGreaterThan(1);
    await expectNoHorizontalOverflow(page, 'station tabs with additional courses');
  });

  test('the 4–5 station shows technologies, session length and a shorter trial', async ({ page }) => {
    await page.goto('/en/courses/4-5');
    const tab = page.getByRole('tab', { name: /Tech Explorers/ });
    await tab.click();
    await expect(tab).not.toContainText(/sessions|1h30/i);
    const panel = page.getByRole('tabpanel');
    await expect(panel.getByRole('list', { name: 'Technologies' })).toContainText('Tiny Bot');
    await expect(panel.locator('dt')).toHaveText(['per session', 'kids per group', 'years old']);
    await expect(panel.getByText('1h30', { exact: true })).toBeVisible();
    await expect(panel.getByText('By the end of the year')).toHaveCount(0);
    await expect(panel.getByRole('link', { name: /^Enroll/ })).toBeVisible();
    await expect(page.locator('#pay-heading')).toHaveCount(0);
    const trial = page.locator('[aria-labelledby="cta-heading"]');
    await expect(trial).toContainText('an hour and a half');
    await expect(trial.getByRole('listitem')).toHaveCount(3);
    await expect(trial.getByRole('link', { name: 'Book a free trial class' })).toHaveAttribute('href', /4-5%20years/);
    await expectNoHorizontalOverflow(page, '4–5 station');
  });

  test('can open a course detail page from the courses list', async ({ page }) => {
    await page.goto('/en/courses');
    const firstCourseLink = page.locator('a[href*="/courses/"], a[href*="/course/"]').first();
    if (await firstCourseLink.count()) {
      await firstCourseLink.click();
      await page.waitForLoadState('load');
      await expectNoHorizontalOverflow(page, 'course detail page');
    }
  });
});
