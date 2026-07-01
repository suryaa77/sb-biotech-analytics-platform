/**
 * Verify dynamic target quarter selection for 2Q26.xlsx.
 * Run: npx tsx scripts/verify-target-quarter.ts
 */
import * as fs from 'node:fs';
import { ExcelService } from '../src/app/core/services/excel.service.ts';
import { MappingService } from '../src/app/core/services/mapping.service.ts';
import { SheetDetectionService } from '../src/app/core/services/sheet-detection.service.ts';
import { buildAnalyticsSnapshot, buildEmployeeProfileView } from '../src/app/core/analytics/build-analytics-snapshot.ts';
import type { FileCategory, UploadedFileInfo } from '../src/app/core/models/mapping.models.ts';

const WORKBOOK = process.argv[2] || 'C:/Users/ksury/Downloads/2Q26.xlsx';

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

  console.log('Targets mapping:', mappings.targets?.fields);
  console.log('Active target quarter:', mappings.targets?.targetQuarter);

  const data = excel.buildAppData(files, mappings);
  const snap = buildAnalyticsSnapshot(data);
  const psm = snap.employees.find((e) => e.employeeCode === 'PSM')!;
  const psmProfile = buildEmployeeProfileView(snap, 'PSM', data.sales)!;
  const psmTargetRow = data.employeeTargets.find((t) => t.employeeCode === 'PSM')!;

  const avgTarget =
    snap.employees.length > 0
      ? snap.employees.reduce((s, e) => s + e.targetAchievement, 0) / snap.employees.length
      : 0;

  console.log('\n=== PSM ===');
  console.log('Target amount (Q2):', psmTargetRow.target);
  console.log('Sales:', psm.totalSales);
  console.log('Target %:', psm.targetAchievement.toFixed(2));
  console.log('Profile target amount:', psmProfile.targetAmount);
  console.log('Review activeTargetQuarter:', data.reviewContext?.activeTargetQuarter);
  console.log('Dashboard avg target %:', avgTarget.toFixed(2));

  const checks = [
    ['Target column', mappings.targets?.fields['target'], 'Q2'],
    ['Active quarter', mappings.targets?.targetQuarter, 2],
    ['PSM target', psmTargetRow.target, 790000],
    ['PSM target %', Math.round(psm.targetAchievement * 100) / 100, 182.61],
    ['Profile sales target', psmProfile.targetAmount, 790000],
    ['Employee salesTarget', psm.salesTarget, 790000],
    ['Review context quarter', data.reviewContext?.activeTargetQuarter, 2],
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
