/**
 * Trace collection attribution for employee PSM (2Q26.xlsx).
 * Run: npx tsx scripts/trace-psm-collections.ts [workbook-path]
 */
import * as fs from 'node:fs';
import { ExcelService } from '../src/app/core/services/excel.service.ts';
import { MappingService } from '../src/app/core/services/mapping.service.ts';
import { SheetDetectionService } from '../src/app/core/services/sheet-detection.service.ts';
import { buildAnalyticsSnapshot } from '../src/app/core/analytics/build-analytics-snapshot.ts';
import type { FileCategory, UploadedFileInfo } from '../src/app/core/models/mapping.models.ts';
import type { SalesRow } from '../src/app/core/models/data.models.ts';

const WORKBOOK = process.argv[2] || 'C:/Users/ksury/Downloads/2Q26.xlsx';
const EMPLOYEE = process.argv[3] || 'PSM';

function fmt(n: number): string {
  return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function isPsm(row: { employeeCode?: string; employeeName?: string }): boolean {
  const code = String(row.employeeCode ?? '').trim().toUpperCase();
  const name = String(row.employeeName ?? '').trim().toUpperCase();
  return code === EMPLOYEE.toUpperCase() || name === EMPLOYEE.toUpperCase();
}

/** Replicate mergeSalesAndCollections merge key logic for diagnostics. */
function findMergeMatch(merged: SalesRow[], colRow: SalesRow): { idx: number; reasons: string[] } {
  const reasons: string[] = [];
  let bestIdx = -1;

  for (let i = 0; i < merged.length; i++) {
    const s = merged[i];
    const dealerOk = s.dealerName === colRow.dealerName;
    const empOk = s.employeeCode === colRow.employeeCode;
    const dateOk = s.date === colRow.date;

    if (dealerOk && empOk && dateOk) {
      return { idx: i, reasons: [] };
    }

    const parts: string[] = [];
    if (!dealerOk) parts.push(`dealer "${s.dealerName}" ≠ "${colRow.dealerName}"`);
    if (!empOk) parts.push(`employeeCode "${s.employeeCode}" ≠ "${colRow.employeeCode}"`);
    if (!dateOk) parts.push(`date "${s.date}" ≠ "${colRow.date}"`);
    reasons.push(`row[${i}]: ${parts.join('; ')}`);
  }

  return { idx: bestIdx, reasons };
}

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
  const mappings: Partial<Record<FileCategory, import('../src/app/core/models/mapping.models.ts').ColumnMappingConfig>> =
    {};

  for (const match of matches.filter((m) => ['sales', 'collections', 'targets'].includes(m.category))) {
    const sheet = sheets.find((s) => s.name === match.sheetName)!;
    const applied = excel.applyHeaderToSheet(sheet);
    mappings[match.category] = mappingSvc.resolveMapping(
      match.category,
      applied.columns,
      match.sheetName,
      applied.headerRowIndex
    );
    files[match.category] = {
      category: match.category,
      fileName: '2Q26.xlsx',
      uploadedAt: new Date().toISOString(),
      sheets: sheets.map((s) => (s.name === match.sheetName ? applied : s)),
      selectedSheet: match.sheetName,
    };
  }

  console.log('\n=== COLUMN MAPPINGS ===\n');
  for (const cat of ['sales', 'collections'] as const) {
    console.log(`${cat.toUpperCase()} mapping:`, JSON.stringify(mappings[cat]?.fields, null, 2));
    const sheet = files[cat]?.sheets?.find((s) => s.name === files[cat]?.selectedSheet);
    console.log(`${cat} columns:`, sheet?.columns);
    console.log(`${cat} headerRowIndex:`, mappings[cat]?.headerRowIndex);
    console.log('');
  }

  const data = excel.buildAppData(files, mappings);
  const snap = buildAnalyticsSnapshot(data);

  // Access private parse paths via re-parse: use buildAppData internals
  // We need raw salesRows and collectionRows before merge — replicate buildAppData
  const salesRows = (excel as unknown as { parseCategoryRows: typeof ExcelService.prototype['parseCategoryRows'] }).parseCategoryRows?.(
    files.sales,
    mappings.sales,
    'sales'
  );
  // parseCategoryRows is private — call via any
  const excelAny = excel as unknown as {
    parseCategoryRows: (
      f: UploadedFileInfo | undefined,
      m: import('../src/app/core/models/mapping.models.ts').ColumnMappingConfig | undefined,
      mode: 'sales' | 'collections'
    ) => SalesRow[];
    mergeSalesAndCollections: (
      sales: SalesRow[],
      collections: SalesRow[],
      targets: import('../src/app/core/models/data.models.ts').EmployeeTargetRow[]
    ) => SalesRow[];
    parseTargets: (
      f: UploadedFileInfo | undefined,
      m: import('../src/app/core/models/mapping.models.ts').ColumnMappingConfig | undefined
    ) => import('../src/app/core/models/data.models.ts').EmployeeTargetRow[];
  };

  const rawSalesRows = excelAny.parseCategoryRows(files.sales, mappings.sales, 'sales');
  const rawCollectionRows = excelAny.parseCategoryRows(files.collections, mappings.collections, 'collections');
  const targets = excelAny.parseTargets(files.targets, mappings.targets);
  const mergedRows = excelAny.mergeSalesAndCollections(rawSalesRows, rawCollectionRows, targets);

  const psmSales = rawSalesRows.filter(isPsm);
  const psmCollections = rawCollectionRows.filter(isPsm);
  const allCollections = rawCollectionRows;

  console.log('=== GLOBAL TOTALS ===');
  console.log(`Dashboard totalCollections: ${fmt(snap.metrics.totalCollections)}`);
  console.log(`Raw collection rows: ${rawCollectionRows.length}, sum ${fmt(rawCollectionRows.reduce((s, r) => s + r.collections, 0))}`);
  console.log(`Merged rows with collections>0: ${mergedRows.filter((r) => r.collections > 0).length}`);
  console.log(`Collection rows with employeeCode set: ${rawCollectionRows.filter((r) => r.employeeCode).length}`);
  console.log(`Collection rows with employeeName set: ${rawCollectionRows.filter((r) => r.employeeName).length}`);
  console.log(`Collection rows with NEITHER employee field: ${rawCollectionRows.filter((r) => !r.employeeCode && !r.employeeName).length}`);

  console.log(`\n=== EMPLOYEE ${EMPLOYEE}: ALL SALE ROWS (${psmSales.length}) ===\n`);
  console.log('Dealer | Employee | Sales | Date | Invoice/VchType');
  console.log('-'.repeat(80));
  for (const r of psmSales) {
    console.log(
      `${r.dealerName} | ${r.employeeCode || r.employeeName || '(empty)'} | ${fmt(r.sales)} | ${r.date} | ${r.transactionType || '-'}`
    );
  }
  console.log(`\nPSM SALE sum: ${fmt(psmSales.reduce((s, r) => s + r.sales, 0))}`);

  console.log(`\n=== ALL COLLECTION ROWS (${allCollections.length} total, ${psmCollections.length} tagged PSM) ===\n`);
  console.log('Dealer | EmployeeCode | EmployeeName | Receipt/Amt | Amount | Date');
  console.log('-'.repeat(90));
  for (const r of allCollections.slice(0, 5)) {
    console.log(
      `${r.dealerName} | "${r.employeeCode}" | "${r.employeeName}" | - | ${fmt(r.collections)} | ${r.date}`
    );
  }
  if (allCollections.length > 5) console.log(`... (${allCollections.length - 5} more rows)`);

  console.log('\n--- Sample collection rows (first 10) raw mapped fields ---');
  const colSheet = files.collections?.sheets?.find((s) => s.name === files.collections?.selectedSheet);
  if (colSheet?.rows?.length) {
    for (const r of colSheet.rows.slice(0, 10)) {
      console.log(JSON.stringify(r));
    }
  }

  console.log(`\n=== MERGE ANALYSIS (every collection row) ===\n`);

  const mergedCopy = [...rawSalesRows];
  let matched = 0;
  let unmatched = 0;
  const unmatchedReasons = new Map<string, number>();

  for (const colRow of rawCollectionRows) {
    const { idx, reasons } = findMergeMatch(mergedCopy, colRow);
    const psmTag = isPsm(colRow) ? ' [PSM]' : '';

    if (idx >= 0) {
      matched++;
      if (isPsm(colRow) || isPsm(mergedCopy[idx])) {
        console.log(
          `MATCHED${psmTag}: ${fmt(colRow.collections)} | dealer=${colRow.dealerName} | emp=${colRow.employeeCode} | date=${colRow.date} → sale row sales=${fmt(mergedCopy[idx].sales)}`
        );
      }
      mergedCopy[idx] = {
        ...mergedCopy[idx],
        collections: mergedCopy[idx].collections + colRow.collections,
      };
    } else {
      unmatched++;
      let reason = 'No sale row with same dealer+employeeCode+date';
      if (!colRow.dealerName) reason = 'Dealer empty on collection row';
      else if (!colRow.employeeCode) reason = 'Employee code empty on collection row';
      else if (!colRow.date) reason = 'Date empty on collection row';
      else if (reasons.length === 1) {
        const r = reasons[0];
        if (r.includes('date')) reason = 'Date mismatch (no sale on same date for dealer+employee)';
        else if (r.includes('dealer')) reason = 'Dealer mismatch';
        else if (r.includes('employeeCode')) reason = 'Employee code mismatch';
      }
      unmatchedReasons.set(reason, (unmatchedReasons.get(reason) ?? 0) + 1);

      if (isPsm(colRow)) {
        console.log(
          `NOT MATCHED${psmTag}: ${fmt(colRow.collections)} | dealer="${colRow.dealerName}" | emp="${colRow.employeeCode}" | date="${colRow.date}"`
        );
        console.log(`  Reason: ${reason}`);
        if (reasons.length <= 3) reasons.forEach((x) => console.log(`  Detail: ${x}`));
      }
    }
  }

  console.log(`\nMerge summary: ${matched} matched, ${unmatched} unmatched`);
  console.log('Unmatched reason counts:');
  for (const [k, v] of unmatchedReasons) console.log(`  ${k}: ${v}`);

  // Post-merge PSM rows
  const psmMerged = mergedRows.filter(isPsm);
  const psmMergedCollections = psmMerged.reduce((s, r) => s + r.collections, 0);

  console.log(`\n=== POST-MERGE: PSM merged rows (${psmMerged.length}) ===`);
  console.log(`PSM collections on merged rows: ${fmt(psmMergedCollections)}`);
  console.log(`Rows with collections>0: ${psmMerged.filter((r) => r.collections > 0).length}`);

  // buildAnalyticsSnapshot emp aggregation
  const psmEmployee =
    snap.employees.find(
      (e) => e.employeeCode.toUpperCase() === EMPLOYEE.toUpperCase() || e.employeeName.toUpperCase() === EMPLOYEE.toUpperCase()
    ) ?? null;

  console.log('\n=== EMPLOYEE SUMMARY (buildAnalyticsSnapshot → employees[]) ===\n');
  if (psmEmployee) {
    const collPct = psmEmployee.totalSales > 0 ? (psmEmployee.totalCollections / psmEmployee.totalSales) * 100 : 0;
    const largestCol = psmMerged.reduce((m, r) => Math.max(m, r.collections), 0);
    console.log(`EmployeeCode: ${psmEmployee.employeeCode}`);
    console.log(`EmployeeName: ${psmEmployee.employeeName}`);
    console.log(`Sales: ${fmt(psmEmployee.totalSales)}`);
    console.log(`Collections: ${fmt(psmEmployee.totalCollections)}`);
    console.log(`Outstanding: ${fmt(psmEmployee.outstanding)}`);
    console.log(`Target %: ${psmEmployee.targetAchievement.toFixed(2)}%`);
    console.log(`Collection %: ${collPct.toFixed(2)}%`);
    console.log(`Largest Collection (from merged rows): ${fmt(largestCol)}`);
  } else {
    console.log(`Employee ${EMPLOYEE} NOT FOUND in employees[]`);
    console.log('Available employee keys:', snap.employees.map((e) => `${e.employeeCode}|${e.employeeName}`).join(', '));
  }

  // Collection-only rows (unmerged) with collections
  const collectionOnly = mergedRows.filter((r) => r.sales === 0 && r.collections > 0);
  console.log(`\n=== COLLECTION-ONLY ROWS (unmerged, sales=0) ===`);
  console.log(`Count: ${collectionOnly.length}, total: ${fmt(collectionOnly.reduce((s, r) => s + r.collections, 0))}`);
  console.log(`With employeeCode: ${collectionOnly.filter((r) => r.employeeCode).length}`);
  console.log(`PSM tagged: ${collectionOnly.filter(isPsm).length}, sum ${fmt(collectionOnly.filter(isPsm).reduce((s, r) => s + r.collections, 0))}`);

  // First zero point
  console.log('\n=== FIRST POINT WHERE PSM COLLECTIONS BECOME ZERO ===\n');
  const steps = [
    { name: 'rawCollectionRows (PSM filter)', value: psmCollections.reduce((s, r) => s + r.collections, 0) },
    { name: 'rawCollectionRows (all, for dashboard)', value: rawCollectionRows.reduce((s, r) => s + r.collections, 0) },
    { name: 'mergedRows PSM filter', value: psmMergedCollections },
    { name: 'empMap via buildAnalyticsSnapshot', value: psmEmployee?.totalCollections ?? 0 },
  ];
  for (const step of steps) {
    console.log(`${step.name}: ${fmt(step.value)}`);
  }
  const firstZero = steps.findIndex((s, i) => i > 0 && s.value === 0 && steps[i - 1].value > 0);
  if (firstZero >= 0) {
    console.log(`\n>>> FIRST DROP TO ZERO: between "${steps[firstZero - 1].name}" and "${steps[firstZero].name}"`);
  } else if (psmCollections.reduce((s, r) => s + r.collections, 0) === 0) {
    console.log('\n>>> FIRST DROP TO ZERO: at parseCategoryRows — collection rows never tagged as PSM');
  }

  // Employee key fragmentation check
  console.log('\n=== EMPLOYEE KEY FRAGMENTATION (empMap keys) ===');
  const keysFromRows = new Map<string, number>();
  for (const row of mergedRows) {
    if (row.collections <= 0) continue;
    const key = row.employeeCode || row.employeeName || '(empty)';
    keysFromRows.set(key, (keysFromRows.get(key) ?? 0) + row.collections);
  }
  for (const [k, v] of [...keysFromRows.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15)) {
    console.log(`  "${k}": ${fmt(v)}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
