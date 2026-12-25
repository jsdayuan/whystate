import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('the inspector follows committed state, selection consumes the click, and copy reflects the current guard', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  const panel = page.getByRole('complementary');
  const deploy = page.getByRole('button', { name: 'Deploy to production' });
  const approval = page.getByRole('switch', { name: 'Approval granted' });
  const passing = page.getByRole('switch', { name: 'Tests passing' });
  await expect(deploy).toBeDisabled();
  await expect(panel).toContainText('Blocked by !approved');
  await expect(panel.getByText('skipped', { exact: true })).toHaveCount(1);
  await expect(panel.getByText('disabled={deployBlocked}', { exact: true })).toBeVisible();
  const location = panel.getByRole('button', {
    name: 'Copy definition location for Deploy.checksFailed',
  });
  await location.click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/^src\/main.tsx:\d+:\d+$/);
  await passing.click();
  await expect(panel).toContainText('Blocked by !testsPassing');
  await expect(panel.getByText('skipped', { exact: true })).toHaveCount(2);
  await panel.getByRole('button', { name: 'Copy for AI' }).click();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  const download = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Export' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('whystate-trace.txt');
  expect(await readFile(await file.path(), 'utf8')).toBe(text);
  expect(text).toContain('!approved: skipped');
  expect(text).toContain('const deployBlocked = checksFailed || deploying');
  expect(text).toContain(`${copied} · <Deploy checksFailed={!testsPassing || !approved} />`);
  expect(text).toContain('!testsPassing: true ← decisive');
  expect(text).toMatch(/src\/Deploy.tsx:\d+:\d+/);
  await passing.click();
  await approval.click();
  await expect(deploy).toBeEnabled();
  await expect(panel).toContainText('Guard cleared');
  await page.keyboard.press('Alt+w');
  const box = await deploy.boundingBox();
  if (!box) throw new Error('Missing deploy button');
  await page.mouse.click(box.x + 10, box.y + 10);
  await expect(panel).toContainText('Guard cleared');
  await expect(deploy).toBeVisible();
  await deploy.click();
  await expect(page.getByText('Simulated deploy × 1')).toBeVisible();
  await page.getByRole('button', { name: 'Reset example' }).click();
  await expect(panel).toContainText('Blocked by !approved');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await page.getByRole('button', { name: /Inspect/ }).click();
  const disabled = await deploy.boundingBox();
  if (!disabled) throw new Error('Missing disabled button');
  await page.mouse.click(disabled.x + 10, disabled.y + 10);
  await expect(panel).toContainText('Blocked by !approved');
  expect(errors).toEqual([]);
});

test('same disabled result follows a different parent prop without moving the controls', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const panel = page.getByRole('complementary');
  const approval = page.getByRole('switch', { name: 'Approval granted' });
  const busy = page.getByRole('switch', { name: 'Deploy in progress' });
  const source = panel.getByText('Deploy.deploying', { exact: true });
  await expect(panel).toContainText('Blocked by !approved');
  await page.evaluate(() => document.fonts.ready);
  const top = (await approval.boundingBox())?.y;
  await busy.click();
  await expect(source).toHaveCount(0);
  await approval.click();
  await expect(panel).toContainText('Blocked by deploying');
  await expect(source).toBeVisible();
  await expect(page.getByRole('button', { name: 'Deploy to production' })).toBeDisabled();
  expect((await approval.boundingBox())?.y).toBe(top);
  await approval.click();
  await expect(panel).toContainText('Blocked by !approved');
  await expect(source).toHaveCount(0);
});

test('localized panel stacks at phone width', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await page.getByRole('button', { name: '中文' }).click();
  await expect(page.getByRole('complementary')).toContainText('拦截条件 !approved');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await page.getByRole('switch', { name: '审批通过' }).click();
  await expect(page.getByRole('button', { name: '部署到生产环境' })).toBeEnabled();
  await expect(page.getByRole('complementary')).toContainText('禁用条件未触发');
});

test('a disabled fieldset wins over a falsy disabled prop', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('switch', { name: 'Approval granted' }).click();
  const control = page.getByRole('button', { name: 'Deploy to production' });
  await expect(control).toBeEnabled();
  await control.evaluate((button) => {
    const group = document.createElement('fieldset');
    group.disabled = true;
    button.before(group);
    group.append(button);
  });
  await expect(control).toBeDisabled();
  const panel = page.getByRole('complementary');
  await expect(panel).toContainText('Disabled outside this guard');
  await page.locator('fieldset').evaluate((group) => group.removeAttribute('disabled'));
  await expect(panel).toContainText('Guard cleared');
});

test('state request, custom hook and memo evidence survive StrictMode and cache hits', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  const panel = page.getByRole('complementary');
  await page.getByRole('switch', { name: 'Approval granted' }).click();
  await expect(panel).toContainText(/Last request setApproved · \d+:\d+/);
  await page.getByRole('button', { name: 'Hooks' }).click();
  await expect(panel).toContainText('Blocked by canWrite = false');
  await expect(panel).toContainText('useReview.ts');
  await page.getByRole('switch', { name: 'Archived' }).click();
  await expect(panel).toContainText('useMemo · cached');
  await expect(panel).toContainText('Blocked by canWrite = false');
  await panel.getByRole('button', { name: 'Copy for AI' }).click();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('useReview returned allowed');
  expect(text).toContain('useMemo reused');
  expect(text).toContain('canWrite: false ← decisive');
  await page.getByRole('switch', { name: 'Write access' }).click();
  await expect(panel).toContainText('Blocked by archived');
  await page.getByRole('switch', { name: 'Signed in' }).click();
  await expect(panel).toContainText('Blocked by signedIn = false');
  await expect(panel.getByText('skipped', { exact: true })).toHaveCount(2);
});
