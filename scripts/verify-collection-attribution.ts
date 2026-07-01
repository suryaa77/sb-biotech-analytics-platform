/**
 * Verify collection attribution after COLLECTION sheet mapping + append merge.
 * Run: npx tsx scripts/verify-collection-attribution.ts
 */
import * as fs from 'node:fs';
import { ExcelService } from '../src/app/core/services/excel.service.ts';
import { MappingService } from '../src/app/core/services/mapping.service.ts';
import { SheetDetectionService } from '../src/app/core/services/sheet-detection.service.ts';
import { buildAnalyticsSnapshot, buildEmployeeProfileView } from '../src/app/core/analytics/build-analytics-snapshot.ts';
import type { FileCategory, UploadedFileInfo } from '../src/app/core/models/mapping.models.ts';

const WORKBOOK = process.argv[2] || 'C:/Users/ksury/Downloads/2Q26.xlsx';

function fmt(n: number): string {
  return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

async function main(): Promise<void> {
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
  const mappings: Partial<Record<FileCategory, import('../src/app/core/models/mapping.models.ts').ColumnMappingConfig>> =
    {};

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

  console.log('COLLECTION employeeCode mapping:', mappings.collections?.fields['employeeCode']);

  const data = excel.buildAppData(files, mappings);
  const snap = buildAnalyticsSnapshot(data);
  const psm = snap.employees.find((e) => e.employeeCode === 'PSM')!;
  const psmProfile = buildEmployeeProfileView(snap, 'PSM', data.sales)!;

  const rkDealer = snap.dealers.find((d) => d.dealerName.includes('RK AQUA FEEDS AND NEEDS'))!;

  const checks = [
    ['Dashboard Collections', snap.metrics.totalCollections, 3332357],
    ['PSM Collections', psm.totalCollections, 737547],
    ['PSM Largest Collection', psmProfile.largestCollection, 300000],
    ['PSM Collection %', Math.round(psmProfile.collectionEfficiency * 100) / 100, 51.13],
    ['PSM Outstanding', psm.outstanding, 705059],
    ['Dashboard Outstanding', snap.metrics.outstandingAmount, 3021002],
    ['Collection rows with employee', data.sales.filter((r) => r.collections > 0 && r.employeeCode).length, 50],
  ] as const;

  console.log('\n=== VERIFICATION ===\n');
  let ok = true;
  for (const [label, actual, expected] of checks) {
    const pass = actual === expected;
    console.log(`${pass ? 'OK' : 'FAIL'} ${label}: ${typeof actual === 'number' && label.includes('%') ? actual : fmt(actual as number)} (expected ${typeof expected === 'number' && label.includes('%') ? expected : fmt(expected)})`);
    if (!pass) ok = false;
  }

  console.log(`\nRK AQUA dealer collections: ${fmt(rkDealer.totalCollections)}`);
  console.log(`RK AQUA dealer outstanding: ${fmt(rkDealer.outstandingAmount)}`);

  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
