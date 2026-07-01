import { ExcelService } from '../services/excel.service';
import { MappingService } from '../services/mapping.service';
import { SheetDetectionService } from '../services/sheet-detection.service';
import { buildAnalyticsSnapshot } from '../analytics/build-analytics-snapshot';
import type { FileCategory, UploadedFileInfo } from '../models/mapping.models';

function sum(rows: { sales?: number; collections?: number }[], key: 'sales' | 'collections'): number {
  return rows.reduce((s, r) => s + (r[key] ?? 0), 0);
}

async function ingestWorkbook(file: File, mappingSvc: MappingService) {
  const excel = new ExcelService();
  const detection = new SheetDetectionService();
  const sheets = await excel.parseRawFile(file);
  const { matches } = detection.detectSheets(sheets);
  const v1 = matches.filter((m) => ['sales', 'collections', 'targets'].includes(m.category));

  const files: Partial<Record<FileCategory, UploadedFileInfo>> = {};
  const mappings: Partial<Record<FileCategory, import('../models/mapping.models').ColumnMappingConfig>> = {};

  for (const match of v1) {
    const sheet = sheets.find((s) => s.name === match.sheetName)!;
    const applied = excel.applyHeaderToSheet(sheet);
    const mapping = mappingSvc.resolveMapping(
      match.category,
      applied.columns,
      match.sheetName,
      applied.headerRowIndex
    );
    files[match.category] = {
      category: match.category,
      fileName: file.name,
      uploadedAt: new Date().toISOString(),
      sheets: sheets.map((s) => (s.name === match.sheetName ? applied : s)),
      selectedSheet: match.sheetName,
    };
    mappings[match.category] = mapping;
  }

  return { excel, files, mappings, sheets };
}

describe('quarterly workbook pipeline', () => {
  it('parses embedded SB BIOTECH SALE fixture without localStorage', async () => {
    const rawRows = [
      ['1-Apr-26 to 30-Jun-26', '', '', '', '', '', ''],
      ['Date', '', '', 'Vch Type', 'Vch No.', 'Debit', 'Credit'],
      ['2026-04-01', 'Dealer A', 'PSM', 'Sales', 'S1', '', '1000'],
      ['2026-04-02', 'Dealer B', 'PSM', 'Credit Note', 'CN1', '200', ''],
      ['2026-04-03', 'Dealer C', 'VEN', 'Sales', 'S2', '', '500'],
    ];

    const excel = new ExcelService();
    const mappingSvc = new MappingService();

    const applied = excel.applyHeaderToSheet({
      name: 'SALE',
      rawRows,
      headerRowIndex: excel.suggestHeaderRow(rawRows),
      columns: [],
      rows: [],
      headerApplied: false,
    });

    const mapping = mappingSvc.resolveMapping('sales', applied.columns, 'SALE', applied.headerRowIndex);
    const fileInfo: UploadedFileInfo = {
      category: 'sales',
      fileName: 'test.xlsx',
      uploadedAt: new Date().toISOString(),
      sheets: [applied],
      selectedSheet: 'SALE',
    };

    const data = excel.buildAppData({ sales: fileInfo }, { sales: mapping });
    expect(data.sales.length).toBe(3);
    expect(sum(data.sales, 'sales')).toBe(1300);
  });
});
