import { expect, type Page } from '@playwright/test';

export async function selectLanguage(page: Page, locale: string) {
  await page.locator('.language-picker').click();
  const trigger = (await page.locator('.language-picker').boundingBox())!;
  const menu = (await page.getByRole('listbox').boundingBox())!;
  expect(menu.y).toBeGreaterThanOrEqual(trigger.y + trigger.height);
  expect(menu.x + menu.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page
    .locator(`.language-menu__options [data-locale="${locale}"]`)
    .click();
}
