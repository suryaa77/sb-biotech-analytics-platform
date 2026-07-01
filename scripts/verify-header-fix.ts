/**
 * Acceptance verification for SB BIOTECH 2Q26 workbook.
 * Run: npx tsx scripts/verify-header-fix.ts
 */
import * as fs from 'node:fs';
import { createRequire } from 'node:module';
createRequire(import.meta.url + '/../../package.json');
import { ExcelService } from '../src/app/core/services/excel.service.ts';
import { MappingService } from '../src/app/core/services/mapping.service.ts';
import { SheetDetectionService } from '../src/app/core/services/sheet-detection.service.ts';
import { buildAnalyticsSnapshot } from '../src/app/core/analytics/build-analytics-snapshot.ts';
import {
  creditNoteAmountForRow,
  grossSalesAmountForRow,
  isCreditNoteTransactionType,
  isSalesTransactionType,
} from '../src/app/core/utils/sales-transaction.utils.ts';
import type { FileCategory, UploadedFileInfo } from '../src/app/core/models/mapping.models.ts';

const WORKBOOK = process.argv[2] || 'C:/Users/ksury/Downloads/2Q26.xlsx';

async function main(): Promise<void> {
  if (!fs.existsSync(WORKBOOK)) {
    console.error('Workbook not found:', WORKBOOK);
    process.exit(1);
  }

  const buffer = fs.readFileSync(WORKBOOK);
  const file = new File([buffer], '2Q26.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const excel = new ExcelService();
  const mappingSvc = new MappingService();
  const detection = new SheetDetectionService();
  const sheets = await excel.parseRawFile(file);
  const { matches } = detection.detectSheets(sheets);

  const files: Partial<Record<FileCategory, UploadedFileInfo>> = {};
  const mappings: Partial<Record<FileCategory, import('../src/app/core/models/mapping.models.ts').ColumnMappingConfig>> = {};

  for (const match of matches.filter((m) => ['sales', 'collections', 'targets'].includes(m.category))) {
    const sheet = sheets.find((s) => s.name === match.sheetName)!;
    const applied = excel.applyHeaderToSheet(sheet);
    mappings[match.category] = mappingSvc.resolveMapping(
      match.category,
      applied.columns,
      match.sheetName,
      applied.headerRowIndex,
      '2Q26.xlsx'
    );
    files[match.category] = {
      category: match.category,
      fileName: '2Q26.xlsx',
      uploadedAt: new Date().toISOString(),
      sheets: sheets.map((s) => (s.name === match.sheetName ? applied : s)),
      selectedSheet: match.sheetName,
    };
  }

  const saleRaw = sheets.find((s) => s.name === 'SALE')!.rawRows;
  const headerRow = excel.suggestHeaderRow(saleRaw);

  let salesRows = 0;
  let cnRows = 0;
  let grossSales = 0;
  let creditNotes = 0;
  const usesTypes = true;
  for (const row of saleRaw.slice(headerRow + 1)) {
    const dealer = String(row[1] ?? '').trim();
    if (!dealer || /^SALE\s*:/i.test(dealer)) continue;
    const t = String(row[3] ?? '').trim();
    const creditCol = Number(row[6] ?? 0) || 0;
    const debitCol = Number(row[5] ?? 0) || 0;
    if (isSalesTransactionType(t)) {
      salesRows++;
      grossSales += grossSalesAmountForRow(t, creditCol, usesTypes);
    }
    if (isCreditNoteTransactionType(t)) {
      cnRows++;
      creditNotes += creditNoteAmountForRow(t, debitCol, usesTypes);
    }
  }
  const netSales = grossSales - creditNotes;

  const data = excel.buildAppData(files, mappings);
  const snap = buildAnalyticsSnapshot(data);

  console.log('\n--- Intermediate calculations ---');
  console.log(`Gross Sales (SUM Column G, Vch Type = Sales): ₹${grossSales.toLocaleString('en-IN')}`);
  console.log(`Credit Notes (SUM Column F, Vch Type = Credit Note): ₹${creditNotes.toLocaleString('en-IN')}`);
  console.log(`Net Sales (Gross − Credit Notes): ₹${netSales.toLocaleString('en-IN')}`);
  console.log(`Dashboard Total Sales (metrics.totalSales): ₹${snap.metrics.totalSales.toLocaleString('en-IN')}`);
  console.log(`Collections: ₹${snap.metrics.totalCollections.toLocaleString('en-IN')}`);
  console.log(`Collection %: ${snap.metrics.totalSales > 0 ? ((snap.metrics.totalCollections / snap.metrics.totalSales) * 100).toFixed(2) : 0}%`);

  const checks = [
    ['Header row', headerRow, 1],
    ['Sales rows', salesRows, 101],
    ['Credit Note rows', cnRows, 21],
    ['Gross Sales', grossSales, 6939044],
    ['Credit Notes', Math.round(creditNotes * 100) / 100, 585684.6],
    ['Net Sales', Math.round(netSales), 6353359],
    ['Total Sales (dashboard)', snap.metrics.totalSales, 6353359],
    ['Collections', snap.metrics.totalCollections, 3332357],
    ['Merged rows', data.sales.length, 172],
  ] as const;

  let ok = true;
  for (const [label, actual, expected] of checks) {
    const pass = actual === expected;
    console.log(`${pass ? 'OK' : 'FAIL'} ${label}: ${actual} (expected ${expected})`);
    if (!pass) ok = false;
  }

  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
