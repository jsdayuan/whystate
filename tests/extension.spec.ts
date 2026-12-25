import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const path = resolve('extension/picker.js');
test('the packaged picker reports native state, consumes the click and exits', async ({ page }) => {
  await page.setContent('<fieldset disabled><button>Save</button></fieldset>');
  const target = page.getByRole('button', { name: 'Save' });
  const box = await target.boundingBox();
  if (!box) throw Error('Missing control');
  await page.addScriptTag({ path });
  await page.mouse.click(box.x + 10, box.y + 8);
  await expect(page.locator('whystate-picker')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('whystate-picker')).toHaveCount(0);
  await page.locator('fieldset').evaluate((el) => el.removeAttribute('disabled'));
  await target.evaluate((el) => el.addEventListener('click', () => el.remove()));
  await page.addScriptTag({ path });
  await page.mouse.click(box.x + 10, box.y + 8);
  await expect(target).toHaveCount(1);
  await page.keyboard.press('Escape');
  await target.click();
  await expect(target).toHaveCount(0);
});
test('the same extension picker selects a traced control in a Vite app', async ({ page }) => {
  await page.goto('/');
  const inspector = page.getByRole('complementary');
  await expect(inspector).toBeVisible();
  await page.keyboard.press('Escape');
  const button = page.getByRole('button', { name: 'Deploy to production' });
  const box = await button.boundingBox();
  if (!box) throw Error('Missing button');
  await page.addScriptTag({ path });
  await page.mouse.click(box.x + 10, box.y + 10);
  await expect(inspector).toContainText('Blocked by !approved');
  await expect(page.locator('whystate-picker')).toHaveCount(0);
});
