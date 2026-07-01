import { chromium } from '@playwright/test';
import fs from 'node:fs';

const BASE = process.env.APP_URL || 'http://localhost:4201';
const WORKBOOK_2Q26 = 'C:/Users/ksury/Downloads/2Q26.xlsx';
const WORKBOOK_ALT = 'C:/Users/ksury/Downloads/EXEM SALE  & COLLECTION 280326(BHEEMESH).xlsx';

const EXPECT = {
  headerRow: 1, // 0-based index (row after period banner)
  salesRows: 101,
  creditNotes: 21,
  totalSales: 6353359,
  totalCollections: 3332357,
  mergedRows: 172,
};

async function readPipeline(page) {
  return page.evaluate(() => {
    const ng = window.ng;
    if (!ng) return { error: 'Angular ng debug API not available' };

    const result = {};
    const uploadEl = document.querySelector('app-quarterly-upload');
    if (uploadEl) {
      const cmp = ng.getComponent(uploadEl);
      const mgmt = cmp.quarterlyUpload;
      const session = mgmt.session;
      const cached = mgmt.cachedAppData;
      const preview = cmp.preview?.();
      const salesSheet = session?.getActiveSheet?.('sales');
      const salesMapping = session?.getMapping?.('sales');
      const collMapping = session?.getMapping?.('collections');

      result.upload = {
        previewRows: preview?.rowsImported ?? null,
        previewReady: preview?.ready ?? null,
        headerRowIndex: salesSheet?.headerRowIndex ?? null,
        headerRowDisplay: salesSheet != null ? salesSheet.headerRowIndex + 1 : null,
        salesColumns: salesSheet?.columns ?? [],
        salesMapping: salesMapping?.fields ?? {},
        collectionsMapping: collMapping?.fields ?? {},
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
      result.dashboard = {
        dataStoreSalesLength: data.sales.length,
        metricsTotalSales: metrics.totalSales,
        metricsTotalCollections: metrics.totalCollections,
      };
    }

    result.localStorage = localStorage.getItem('aqua-column-mappings');
    return result;
  });
}

async function readKpis(page) {
  return page.evaluate(() => {
    const out = {};
    for (const card of document.querySelectorAll('app-metric-card')) {
      const label = card.querySelector('.kpi-label')?.textContent?.trim();
      const value = card.querySelector('.kpi-value')?.textContent?.trim();
      if (label) out[label] = value;
    }
    return out;
  });
}

async function upload(page, filePath) {
  await page.goto(`${BASE}/quarterly/upload`, { waitUntil: 'networkidle', timeout: 60000 });
  await page.locator('input[type=file]').first().setInputFiles(filePath);
  try {
    await page.waitForSelector('.review-summary', { timeout: 90000 });
  } catch {
    const mismatch = await page.locator('.mismatch-state').count();
    const issues = await page.locator('.validation-item').allTextContents();
    throw new Error(
      `Upload did not reach review summary. mismatch=${mismatch > 0} issues=${issues.join(' | ')}`
    );
  }
  await page.waitForTimeout(2000);
}

async function generate(page) {
  await page.getByRole('button', { name: /Generate Dashboard/i }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 60000 });
  await page.waitForSelector('app-metric-card', { timeout: 60000 });
  await page.waitForTimeout(1500);
}

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT FAIL: ${msg}`);
}

async function main() {
  if (!fs.existsSync(WORKBOOK_2Q26)) {
    console.error('Missing', WORKBOOK_2Q26);
    process.exit(1);
  }

  const browser = await chromium.launch({
    headless: true,
    channel: 'msedge',
  }).catch(() => chromium.launch({ headless: true }));

  const page = await (await browser.newContext()).newPage();
  const log = [];

  try {
    await page.goto(BASE);
    await page.evaluate(() => localStorage.removeItem('aqua-column-mappings'));

    // === Upload 1 ===
    await upload(page, WORKBOOK_2Q26);
    const v1 = await readPipeline(page);
    log.push({ step: '1-upload-validate', data: v1 });

    await generate(page);
    const d1 = await readPipeline(page);
    const k1 = await readKpis(page);
    log.push({ step: '2-dashboard', data: d1, kpis: k1 });

    assert(v1.upload?.headerRowIndex === EXPECT.headerRow, `header row index ${v1.upload?.headerRowIndex}`);
    assert(v1.upload?.workbookSalesRows === EXPECT.salesRows, `sales rows ${v1.upload?.workbookSalesRows}`);
    assert(v1.upload?.workbookCreditNotes === EXPECT.creditNotes, `CN rows ${v1.upload?.workbookCreditNotes}`);
    assert(v1.upload?.parserSalesRows === EXPECT.salesRows, `parser sales ${v1.upload?.parserSalesRows}`);
    assert(v1.upload?.parserTotalSales === EXPECT.totalSales, `parser total ${v1.upload?.parserTotalSales}`);
    assert(d1.dashboard?.dataStoreSalesLength === EXPECT.mergedRows, `store len ${d1.dashboard?.dataStoreSalesLength}`);
    assert(d1.dashboard?.metricsTotalSales === EXPECT.totalSales, `metrics sales ${d1.dashboard?.metricsTotalSales}`);
    assert(d1.dashboard?.metricsTotalCollections === EXPECT.totalCollections, `metrics coll ${d1.dashboard?.metricsTotalCollections}`);
    assert(k1['Total Sales'] === '₹63.53 L', `DOM sales ${k1['Total Sales']}`);
    assert(k1['Collections'] === '₹33.32 L', `DOM coll ${k1['Collections']}`);

    const map1 = JSON.parse(v1.localStorage || '{}');
    assert(!map1.sales?.fields?.sales?.includes('141020'), 'stale amount mapping');
    assert(!/AQUA FEEDS/i.test(map1.sales?.fields?.dealerName || ''), 'stale dealer mapping');

    // === Refresh ===
    await page.reload({ waitUntil: 'networkidle' });
    const afterRefresh = await readPipeline(page);
    log.push({ step: '3-after-refresh', url: page.url(), data: afterRefresh });

    // === Re-upload ===
    await upload(page, WORKBOOK_2Q26);
    const v2 = await readPipeline(page);
    await generate(page);
    const d2 = await readPipeline(page);
    const k2 = await readKpis(page);
    log.push({ step: '4-reupload', validate: v2.upload, dashboard: d2.dashboard, kpis: k2 });

    assert(v2.upload?.parserTotalSales === EXPECT.totalSales, 'reupload sales');
    assert(d2.dashboard?.metricsTotalSales === EXPECT.totalSales, 'reupload metrics sales');
    assert(d2.dashboard?.metricsTotalCollections === EXPECT.totalCollections, 'reupload metrics coll');

    // === Alt workbook (optional — must differ from 2Q26) ===
    let altTested = false;
    for (const altPath of [WORKBOOK_ALT, 'C:/Users/ksury/Downloads/sample-aqua-data.xlsx']) {
      if (!fs.existsSync(altPath)) continue;
      try {
        await upload(page, altPath);
        const va = await readPipeline(page);
        log.push({ step: '5-alt-validate', file: altPath, upload: va.upload });
        if (va.upload?.parserTotalSales && va.upload.parserTotalSales !== EXPECT.totalSales) {
          altTested = true;
          if (va.upload?.previewReady) {
            await generate(page);
            const da = await readPipeline(page);
            assert(da.dashboard?.metricsTotalSales === va.upload?.parserTotalSales, 'alt metrics match parser');
            assert(da.dashboard?.metricsTotalSales !== EXPECT.totalSales, 'alt not 2Q26 sales');
            log.push({ step: '5-alt-dashboard', dashboard: da.dashboard });
          }
          break;
        }
      } catch (e) {
        log.push({ step: '5-alt-skipped', file: altPath, reason: e.message });
      }
    }
    if (!altTested) {
      log.push({ step: '5-alt-skipped', reason: 'No alternate quarterly workbook available' });
    }

    // === 2Q26 again after alt ===
    await upload(page, WORKBOOK_2Q26);
    const v3 = await readPipeline(page);
    await generate(page);
    const d3 = await readPipeline(page);
    log.push({ step: '6-2Q26-after-alt', validate: v3.upload, dashboard: d3.dashboard });

    assert(v3.upload?.parserTotalSales === EXPECT.totalSales, 'final 2Q26 sales');
    assert(d3.dashboard?.metricsTotalSales === EXPECT.totalSales, 'final metrics sales');
    assert(d3.dashboard?.metricsTotalCollections === EXPECT.totalCollections, 'final metrics coll');

    console.log('\n========== BROWSER VALIDATION PASSED ==========\n');
    console.log(JSON.stringify(log, null, 2));
    process.exit(0);
  } catch (e) {
    console.error('\n========== BROWSER VALIDATION FAILED ==========\n');
    console.error(e.message);
    console.log(JSON.stringify(log, null, 2));
    process.exit(1);
  } finally {
    await browser.close();
  }
}

main();
