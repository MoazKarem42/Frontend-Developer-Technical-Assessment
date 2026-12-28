import { expect, test } from '@playwright/test';

test.describe('Authentication and Admin cancellation workflow', () => {
  test('redirects unauthenticated users, signs in as Admin, cancels a pending request, persists across reload, and signs out', async ({
    page,
  }) => {
    // 1. Unauthenticated access to / redirects to /login
    await page.goto('/');
    await expect(page).toHaveURL(/\/login/);

    // 2. Sign in as Operations Admin
    await page.getByLabel(/Email address/i).fill('admin@serviceops.local');
    await page.getByLabel(/^Password/i).fill('AdminOps!2026');
    await page.getByRole('button', { name: /^Sign in$/i }).click();

    await expect(page).toHaveURL(/\/$/);

    // 3. Verify dashboard KPIs and table render
    const kpiSection = page.getByLabel('Request summary counts');
    await expect(kpiSection).toBeVisible();
    const pendingKpi = kpiSection.getByRole('button', { name: /Pending/i });
    const cancelledKpi = kpiSection.getByRole('button', { name: /Cancelled/i });
    await expect(pendingKpi).toBeVisible();
    await expect(cancelledKpi).toBeVisible();

    const table = page.getByRole('table', { name: 'Service requests' });
    await expect(table).toBeVisible();

    const readKpiNumber = async (locator: ReturnType<typeof kpiSection.getByRole>) => {
      const text = await locator.innerText();
      const match = text.match(/\b(\d+)\b/);
      return match ? Number(match[1]) : 0;
    };

    const initialCancelledCount = await readKpiNumber(cancelledKpi);

    // 4. Filter to Pending requests and open the first Pending request
    await pendingKpi.click();
    const firstRow = table.locator('tbody tr').first();
    await expect(firstRow).toBeVisible();

    const targetRequestId = (await firstRow.locator('td').first().innerText()).trim();
    expect(targetRequestId).toMatch(/^REQ-\d+$/);

    await firstRow.click();

    // 5. Verify Request Details sheet content
    const detailDialog = page.getByRole('dialog');
    await expect(detailDialog).toBeVisible();
    await expect(detailDialog.getByText(targetRequestId, { exact: true })).toBeVisible();
    await expect(detailDialog.getByText('Pickup & Destination Coordinates')).toBeVisible();
    await expect(detailDialog.getByText('Created at')).toBeVisible();
    await expect(detailDialog.getByText('Last updated')).toBeVisible();
    await expect(detailDialog.getByText('Pending', { exact: true }).first()).toBeVisible();

    // 6. Cancel via confirmation dialog with an optional reason
    await detailDialog.getByRole('button', { name: /Cancel request/i }).click();

    const confirmDialog = page.getByRole('alertdialog');
    await expect(confirmDialog).toBeVisible();
    await expect(confirmDialog.getByText(`Cancel request ${targetRequestId}?`)).toBeVisible();

    await confirmDialog
      .getByLabel(/Cancellation reason/i)
      .fill('E2E cancellation verification note');
    await confirmDialog.getByRole('button', { name: /Confirm cancellation/i }).click();

    await expect(confirmDialog).toBeHidden();

    // 7. Verify status updated to Cancelled and reason shown in detail sheet
    await expect(detailDialog.getByText('Cancelled', { exact: true }).first()).toBeVisible();
    await expect(detailDialog.getByText('E2E cancellation verification note')).toBeVisible();

    // Close detail sheet
    await detailDialog.getByRole('button', { name: 'Close panel' }).click();
    await expect(detailDialog).toBeHidden();

    // 8. Verify summary KPI count updated
    await expect
      .poll(async () => readKpiNumber(cancelledKpi), { timeout: 10_000 })
      .toBeGreaterThanOrEqual(initialCancelledCount + 1);

    // 9. Verify status persists across full page reload
    await page.reload();
    await expect(page.getByRole('table', { name: 'Service requests' })).toBeVisible();

    await page.getByLabel('Search requests').fill(targetRequestId);
    const matchingRow = page
      .getByRole('table', { name: 'Service requests' })
      .locator('tbody tr')
      .filter({ hasText: targetRequestId });
    await expect(matchingRow).toHaveCount(1);
    await expect(matchingRow.getByText('Cancelled')).toBeVisible();

    // 10. Sign out and verify redirect to /login
    await page.getByRole('button', { name: /Account menu for Elena Rostova/i }).click();
    await page.getByRole('menuitem', { name: /Sign out/i }).click();
    await expect(page).toHaveURL(/\/login/);
  });
});
