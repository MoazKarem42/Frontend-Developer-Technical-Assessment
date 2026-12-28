import { expect, test } from '@playwright/test';

test.describe('Read-only Viewer RBAC and Live Operations resynchronization', () => {
  test('enforces read-only access in UI and API, renders 6 live providers, and handles disconnect/reconnect resync', async ({
    page,
  }) => {
    // 1. Sign in as Read-only Viewer
    await page.goto('/login');
    await page.getByLabel(/Email address/i).fill('viewer@serviceops.local');
    await page.getByLabel(/^Password/i).fill('ViewerOps!2026');
    await page.getByRole('button', { name: /^Sign in$/i }).click();

    await expect(page).toHaveURL(/\/$/);

    const kpiSection = page.getByLabel('Request summary counts');
    await expect(kpiSection).toBeVisible();
    const table = page.getByRole('table', { name: 'Service requests' });
    await expect(table).toBeVisible();

    // 2. Locate a Pending request and open its detail sheet
    await kpiSection.getByRole('button', { name: /Pending/i }).click();
    const firstPendingRow = table.locator('tbody tr').first();
    await expect(firstPendingRow).toBeVisible();

    const pendingRequestId = (await firstPendingRow.locator('td').first().innerText()).trim();
    expect(pendingRequestId).toMatch(/^REQ-\d+$/);

    await firstPendingRow.click();

    const detailDialog = page.getByRole('dialog');
    await expect(detailDialog).toBeVisible();
    await expect(detailDialog.getByText(/Read-only access\./i)).toBeVisible();
    await expect(detailDialog.getByRole('button', { name: /Cancel request/i })).toHaveCount(0);

    // 3. Confirm server API enforces RBAC with HTTP 403
    const cancelApiResponse = await page.request.post(`/api/requests/${pendingRequestId}/cancel`, {
      data: { reason: 'Viewer direct API check' },
    });
    expect(cancelApiResponse.status()).toBe(403);
    const errorPayload = await cancelApiResponse.json();
    expect(errorPayload.error.code).toBe('FORBIDDEN');

    // Close detail sheet
    await page.keyboard.press('Escape');
    await expect(detailDialog).toBeHidden();

    // 4. Verify Live Operations panel renders 6 providers on coordinate map + roster
    const liveOpsSection = page.getByRole('region', { name: 'Live operations' });
    await expect(liveOpsSection).toBeVisible();

    const mapRegion = liveOpsSection.getByRole('region', {
      name: 'Live provider coordinate map',
    });
    await expect(mapRegion).toBeVisible();

    // Verify all 6 seeded providers appear in the roster and on the map
    for (const providerId of ['PRV-01', 'PRV-02', 'PRV-03', 'PRV-04', 'PRV-05', 'PRV-06']) {
      await expect(liveOpsSection.getByText(providerId).first()).toBeVisible();
    }
    const rosterCountBadge = liveOpsSection.getByText('6', { exact: true });
    await expect(rosterCountBadge).toBeVisible();

    // 5. Verify live connection status transitions cleanly across Disconnect -> Reconnect
    await expect(liveOpsSection.getByText('Live Connected', { exact: true })).toBeVisible({
      timeout: 15_000,
    });

    await liveOpsSection.getByRole('button', { name: /^Disconnect$/i }).click();
    await expect(liveOpsSection.getByText('Disconnected', { exact: true })).toBeVisible();
    await expect(
      mapRegion.getByText(/Disconnected — displaying last known provider positions\./i),
    ).toBeVisible();

    const reconnectButton = liveOpsSection.getByRole('button', { name: /^Reconnect$/i });
    await expect(reconnectButton).toBeVisible();
    await reconnectButton.click();

    await expect(liveOpsSection.getByText('Live Connected', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(
      mapRegion.getByText(/Disconnected — displaying last known provider positions\./i),
    ).toBeHidden();
  });
});
