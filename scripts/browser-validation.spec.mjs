/**
 * Browser-level E2E validation — drives live Angular app via Playwright.
 * Run: npx playwright test scripts/browser-validation.spec.mjs --config=scripts/playwright.config.mjs
 */
import { test, expect, chromium } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';

const BASE = process.env.APP_URL || 'http://localhost:4201';
const WORKBOOK_2Q26 = 'C:/Users/ksury/Downloads/2Q26.xlsx';
const WORKBOOK_ALT =
  'C:/Users/ksury/Downloads/EXEM SALE  & COLLECTION 280326(BHEEMESH).xlsx';

const EXPECT = {
  headerRow: 1,
  salesRows: 101,
  creditNotes: 21,
  totalSales: 6353359,
  totalCollections: 3332357,
  mergedRows: 172,
};

/** Read Angular internal pipeline state via dev-mode ng API. */
async function readPipeline(page) {
  return page.evaluate(() => {
    const ng = window.ng;
    if (!ng) return { error: 'Angular ng debug API not available (use ng serve)' };

    const result = {};

    const uploadEl = document.querySelector('app-quarterly-upload');
    if (uploadEl) {
      const cmp = ng.getComponent(uploadEl);
      const mgmt = cmp.quarterlyUpload;
      const session = mgmt.session;
      const cached = mgmt.cachedAppData;
      const preview = cmp.preview?.();

      const salesSheet = session?.getActiveSheet?.('sales');
      const collSheet = session?.getActiveSheet?.('collections');
      const salesMapping = session?.getMapping?.('sales');
      const collMapping = session?.getMapping?.('collections');

      result.upload = {
        previewRows: preview?.rowsImported ?? null,
        previewReady: preview?.ready ?? null,
        headerRowIndex: salesSheet?.headerRowIndex ?? null,
        headerRowDisplay: salesSheet ? salesSheet.headerRowIndex + 1 : null,
        salesColumns: salesSheet?.columns ?? [],
        salesMapping: salesMapping?.fields ?? {},
        collectionsMapping: collMapping?.fields ?? {},
        collectionsHeaderRow: collSheet?.headerRowIndex ?? null,
        parserSalesRows: cached?.processingSummary?.salesRowsImported ?? null,
        parserCollectionRows: cached?.processingSummary?.collectionsRowsImported ?? null,
        parserTotalSales: cached?.processingSummary?.salesAmountTotal ?? null,
        parserTotalCollections: cached?.processingSummary?.collectionsAmountTotal ?? null,
        mergedRows: cached?.sales?.length ?? null,
      };

      if (salesSheet?.rawRows && salesSheet.headerRowIndex != null) {
        let sales = 0;
        let creditNotes = 0;
        for (const row of salesSheet.rawRows.slice(salesSheet.headerRowIndex + 1)) {
          const dealer = String(row[1] ?? '').trim();
          if (!dealer || /^SALE\s*:/i.test(dealer)) continue;
          const t = String(row[3] ?? '').trim().toLowerCase();
          if (t === 'sales' || t === 'sale') sales++;
          else if (t.includes('credit')) creditNotes++;
        }
        result.upload.workbookSalesRows = sales;
        result.upload.workbookCreditNotes = creditNotes;
      }
    }

    const dashEl = document.querySelector('app-dashboard');
    if (dashEl) {
      const dash = ng.getComponent(dashEl);
      const data = dash.store.data();
      const metrics = dash.metrics();
      const snap = dash.snapshot?.() ?? dash.analytics.snapshot();

      result.dashboard = {
        dataStoreSalesLength: data.sales.length,
        metricsTotalSales: metrics.totalSales,
        metricsTotalCollections: metrics.totalCollections,
        metricsOutstanding: metrics.outstandingAmount,
        snapshotTotalSales: snap?.metrics?.totalSales ?? null,
        snapshotTotalCollections: snap?.metrics?.totalCollections ?? null,
      };
    }

    result.localStorage = localStorage.getItem('aqua-column-mappings');

    return result;
  });
}

async function readKpisFromDom(page) {
  return page.evaluate(() => {
    const cards = [...document.querySelectorAll('app-metric-card')];
    const out = {};
    for (const card of cards) {
      const label = card.querySelector('.kpi-label')?.textContent?.trim();
      const value = card.querySelector('.kpi-value')?.textContent?.trim();
      if (label) out[label] = value;
    }
    return out;
  });
}

async function uploadWorkbook(page, filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Workbook not found: ${filePath}`);
  }
  await page.goto(`${BASE}/quarterly/upload`, { waitUntil: 'networkidle' });
  const input = page.locator('input[type=file]').first();
  await input.setInputFiles(filePath);
  await page.waitForSelector('.review-summary', { timeout: 60000 });
  await page.waitForTimeout(1500);
}

async function generateDashboard(page) {
  await page.getByRole('button', { name: /Generate Dashboard/i }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 30000 });
  await page.waitForSelector('app-metric-card', { timeout: 30000 });
  await page.waitForTimeout(1000);
}

test.describe('Browser-level quarterly upload validation', () => {
  test('2Q26 full pipeline + refresh + re-upload + alternate workbook', async () => {
    test.skip(!fs.existsSync(WORKBOOK_2Q26), '2Q26.xlsx not on disk');

    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    const report = { scenarios: [] };

    try {
      // --- Scenario 1: Fresh upload (clear localStorage) ---
      await page.goto(BASE);
      await page.evaluate(() => localStorage.removeItem('aqua-column-mappings'));
      await uploadWorkbook(page, WORKBOOK_2Q26);

      const afterValidate = await readPipeline(page);
      report.scenarios.push({ name: '1-after-validate', ...afterValidate });

      await generateDashboard(page);

      const afterDashboard = await readPipeline(page);
      const domKpis = await readKpisFromDom(page);
      report.scenarios.push({ name: '2-after-dashboard', pipeline: afterDashboard, domKpis });

      // Assertions — Scenario 1
      expect(afterValidate.upload?.headerRowDisplay).toBe(EXPECT.headerRow);
      expect(afterValidate.upload?.workbookSalesRows).toBe(EXPECT.salesRows);
      expect(afterValidate.upload?.workbookCreditNotes).toBe(EXPECT.creditNotes);
      expect(afterValidate.upload?.parserSalesRows).toBe(EXPECT.salesRows);
      expect(afterValidate.upload?.parserTotalSales).toBe(EXPECT.totalSales);
      expect(afterDashboard.dashboard?.dataStoreSalesLength).toBe(EXPECT.mergedRows);
      expect(afterDashboard.dashboard?.metricsTotalSales).toBe(EXPECT.totalSales);
      expect(afterDashboard.dashboard?.metricsTotalCollections).toBe(EXPECT.totalCollections);
      expect(domKpis['Total Sales']).toBe('₹63.53 L');
      expect(domKpis['Collections']).toMatch(/33\.32\s*L|₹33,32,357/);

      const mapping1 = JSON.parse(afterValidate.localStorage || '{}');
      expect(mapping1.sales?.fields?.sales).not.toBe('141020.00');
      expect(mapping1.sales?.fields?.dealerName).not.toMatch(/AQUA FEEDS/i);

      // --- Scenario 2: Page refresh (data lost — expected SPA behavior) ---
      await page.reload({ waitUntil: 'networkidle' });
      const afterRefresh = await readPipeline(page);
      const refreshOnDashboard = page.url().includes('/dashboard');
      report.scenarios.push({
        name: '3-after-refresh',
        url: page.url(),
        hasDashboardData: !!afterRefresh.dashboard?.dataStoreSalesLength,
      });

      // --- Scenario 3: Re-upload same workbook ---
      await page.goto(`${BASE}/quarterly/upload`);
      await uploadWorkbook(page, WORKBOOK_2Q26);
      const reuploadValidate = await readPipeline(page);
      await generateDashboard(page);
      const reuploadDash = await readPipeline(page);
      const reuploadKpis = await readKpisFromDom(page);
      report.scenarios.push({
        name: '4-re-upload-2Q26',
        validate: reuploadValidate.upload,
        dashboard: reuploadDash.dashboard,
        domKpis: reuploadKpis,
      });

      expect(reuploadValidate.upload?.headerRowDisplay).toBe(EXPECT.headerRow);
      expect(reuploadValidate.upload?.parserTotalSales).toBe(EXPECT.totalSales);
      expect(reuploadDash.dashboard?.metricsTotalSales).toBe(EXPECT.totalSales);
      expect(reuploadDash.dashboard?.metricsTotalCollections).toBe(EXPECT.totalCollections);
      expect(reuploadKpis['Total Sales']).toBe('₹63.53 L');

      // --- Scenario 4: Different workbook ---
      if (fs.existsSync(WORKBOOK_ALT)) {
        await page.goto(`${BASE}/quarterly/upload`);
        await uploadWorkbook(page, WORKBOOK_ALT);
        const altValidate = await readPipeline(page);
        report.scenarios.push({ name: '5-alt-workbook-validate', upload: altValidate.upload });

        const altSales = altValidate.upload?.parserTotalSales ?? 0;
        expect(altSales).not.toBe(EXPECT.totalSales);
        expect(altSales).toBeGreaterThan(0);

        if (altValidate.upload?.previewReady) {
          await generateDashboard(page);
          const altDash = await readPipeline(page);
          expect(altDash.dashboard?.metricsTotalSales).toBe(altValidate.upload?.parserTotalSales);
          expect(altDash.dashboard?.metricsTotalSales).not.toBe(EXPECT.totalSales);
        }
      }

      // --- Scenario 5: Upload 2Q26 again after alt — stale mapping check ---
      await page.goto(`${BASE}/quarterly/upload`);
      await uploadWorkbook(page, WORKBOOK_2Q26);
      const finalValidate = await readPipeline(page);
      await generateDashboard(page);
      const finalDash = await readPipeline(page);
      report.scenarios.push({
        name: '6-final-2Q26-after-alt',
        dashboard: finalDash.dashboard,
      });

      expect(finalValidate.upload?.parserTotalSales).toBe(EXPECT.totalSales);
      expect(finalDash.dashboard?.metricsTotalSales).toBe(EXPECT.totalSales);
      expect(finalDash.dashboard?.metricsTotalCollections).toBe(EXPECT.totalCollections);

      console.log('\n========== BROWSER VALIDATION REPORT ==========\n');
      console.log(JSON.stringify(report, null, 2));
    } finally {
      await browser.close();
    }
  });
});
