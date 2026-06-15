import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';
import { FILE_CATEGORIES } from '../config/file-category.config';
import {
  ColumnMappingConfig,
  FileCategory,
  RawSheet,
  UploadedFileInfo,
} from '../models/mapping.models';
import {
  AgingRow,
  AppData,
  CategoryMappingSummary,
  EmployeeTargetRow,
  ProcessingSummary,
  SalesRow,
  StockRow,
} from '../models/data.models';
import { generateId, parseAmount, parseNumber } from '../utils/column-mapper';

const RAW_PREVIEW_LIMIT = 60;

@Injectable({ providedIn: 'root' })
export class ExcelService {
  validateFile(file: File): { valid: boolean; message: string } {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'xlsx' && ext !== 'xls') {
      return { valid: false, message: 'Please upload a valid .xlsx or .xls file.' };
    }
    if (file.size > 10 * 1024 * 1024) {
      return { valid: false, message: 'File size must be under 10 MB.' };
    }
    return { valid: true, message: 'File is valid.' };
  }

  async parseRawFile(file: File): Promise<RawSheet[]> {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });

    return workbook.SheetNames.map((name) => {
      const rawRows = this.sheetToRawRows(workbook.Sheets[name]);
      return {
        name,
        rawRows,
        headerRowIndex: this.suggestHeaderRow(rawRows),
        columns: [],
        rows: [],
        headerApplied: false,
      };
    });
  }

  sheetToRawRows(sheet: XLSX.WorkSheet): string[][] {
    if (!sheet['!ref']) return [];

    const data = XLSX.utils.sheet_to_json<(string | number | boolean)[]>(sheet, {
      header: 1,
      defval: '',
      raw: false,
    });

    const rows = data.map((row) => row.map((cell) => (cell == null ? '' : String(cell))));

    while (rows.length > 0 && rows[rows.length - 1].every((c) => !c.trim())) {
      rows.pop();
    }

    return rows;
  }

  suggestHeaderRow(rawRows: string[][]): number {
    if (!rawRows.length) return 0;

    let bestIdx = 0;
    let bestScore = 0;
    const scanLimit = Math.min(rawRows.length, 40);

    for (let i = 0; i < scanLimit; i++) {
      const row = rawRows[i];
      const cells = row.map((c) => String(c).trim()).filter(Boolean);
      if (cells.length < 2) continue;

      const textLike = cells.filter((c) => !this.looksNumeric(c)).length;
      const score = cells.length * 2 + textLike * 3 - i * 0.1;

      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    return bestIdx;
  }

  applyHeaderToSheet(sheet: RawSheet): RawSheet {
    const { columns, rows } = this.buildFromHeader(sheet.rawRows, sheet.headerRowIndex);
    return {
      ...sheet,
      columns,
      rows,
      headerApplied: columns.length > 0,
    };
  }

  buildFromHeader(
    rawRows: string[][],
    headerRowIndex: number
  ): { columns: string[]; rows: Record<string, unknown>[] } {
    if (!rawRows.length || headerRowIndex < 0 || headerRowIndex >= rawRows.length) {
      return { columns: [], rows: [] };
    }

    const headerCells = rawRows[headerRowIndex];
    const maxCols = Math.max(
      headerCells.length,
      ...rawRows.slice(headerRowIndex + 1).map((r) => r.length)
    );

    const columns = this.normalizeHeaders(headerCells, maxCols);
    const rows: Record<string, unknown>[] = [];

    for (let i = headerRowIndex + 1; i < rawRows.length; i++) {
      const row = rawRows[i];
      if (!row.some((cell) => String(cell).trim())) continue;

      const obj: Record<string, unknown> = {};
      let hasValue = false;

      for (let j = 0; j < columns.length; j++) {
        const col = columns[j];
        const val = row[j] ?? '';
        obj[col] = val;
        if (String(val).trim()) hasValue = true;
      }

      if (hasValue) rows.push(obj);
    }

    return { columns, rows };
  }

  getRawPreviewRows(sheet: RawSheet, limit = RAW_PREVIEW_LIMIT): string[][] {
    return sheet.rawRows.slice(0, limit);
  }

  getRawColumnCount(sheet: RawSheet): number {
    return sheet.rawRows.reduce((max, row) => Math.max(max, row.length), 0);
  }

  getPreviewRows(
    file: UploadedFileInfo,
    mapping: ColumnMappingConfig,
    limit = 20
  ): Record<string, unknown>[] {
    const sheet = this.getActiveSheet(file);
    if (!sheet?.headerApplied) return [];

    return sheet.rows.slice(0, limit).map((row) => this.mapRowToBusiness(row, mapping));
  }

  buildAppData(
    files: Partial<Record<FileCategory, UploadedFileInfo>>,
    mappings: Partial<Record<FileCategory, ColumnMappingConfig>>
  ): AppData {
    const salesRows = this.parseCategoryRows(files.sales, mappings.sales, 'sales');
    const collectionRows = this.parseCategoryRows(
      files.collections,
      mappings.collections,
      'collections'
    );
    const stock = this.parseStock(files.stock, mappings.stock);
    const aging = this.parseAging(files.aging, mappings.aging);
    const targets = this.parseTargets(files.targets, mappings.targets);

    const sales = this.mergeSalesAndCollections(salesRows, collectionRows, targets);

    const sourceFiles: Record<string, string> = {};
    for (const [cat, file] of Object.entries(files)) {
      if (file) sourceFiles[cat] = file.fileName;
    }

    const processingSummary = this.buildProcessingSummary(
      salesRows,
      collectionRows,
      sales,
      files,
      mappings
    );

    return {
      sales,
      stock,
      aging,
      employeeTargets: targets,
      sourceFiles,
      fileName: Object.values(sourceFiles).join(', ') || '',
      uploadedAt: new Date(),
      processingSummary,
    };
  }

  private buildProcessingSummary(
    salesRows: SalesRow[],
    collectionRows: SalesRow[],
    mergedSales: SalesRow[],
    files: Partial<Record<FileCategory, UploadedFileInfo>>,
    mappings: Partial<Record<FileCategory, ColumnMappingConfig>>
  ): ProcessingSummary {
    const salesAmountTotal = salesRows.reduce((s, r) => s + r.sales, 0);
    const collectionsFromSalesFile = salesRows.reduce((s, r) => s + r.collections, 0);
    const collectionsFromFile = collectionRows.reduce((s, r) => s + r.collections, 0);
    const collectionsAmountTotal = collectionsFromSalesFile + collectionsFromFile;

    const dealers = new Set(mergedSales.map((r) => r.dealerName).filter(Boolean));
    const employees = new Set(
      mergedSales
        .map((r) => r.employeeCode || r.employeeName)
        .filter(Boolean)
    );

    const warnings: string[] = [];
    if (salesRows.length > 0 && salesAmountTotal === 0) {
      const salesMapping = mappings.sales;
      const mappedCol = salesMapping?.fields['sales'] ?? '(not mapped)';
      warnings.push(
        `Sales file has ${salesRows.length} rows but total sales is ₹0. ` +
          `Verify "Sales Amount" is mapped to your Debit column (currently: "${mappedCol}").`
      );
    }
    if (collectionRows.length > 0 && collectionsFromFile === 0) {
      const colMapping = mappings.collections;
      const mappedCol = colMapping?.fields['collections'] ?? '(not mapped)';
      warnings.push(
        `Collections file has ${collectionRows.length} rows but total collections is ₹0. ` +
          `Verify mapping to Credit column (currently: "${mappedCol}").`
      );
    }

    const mappingSummaries: CategoryMappingSummary[] = [];
    for (const catConfig of FILE_CATEGORIES) {
      const file = files[catConfig.category];
      const mapping = mappings[catConfig.category];
      if (!file || !mapping) continue;

      mappingSummaries.push({
        category: catConfig.category,
        label: catConfig.label,
        fileName: file.fileName,
        sheetName: file.selectedSheet,
        headerRowIndex: mapping.headerRowIndex,
        fields: catConfig.fields
          .filter((f) => mapping.fields[f.key])
          .map((f) => ({
            businessField: f.key,
            businessLabel: f.label,
            sourceColumn: mapping.fields[f.key],
          })),
      });
    }

    return {
      salesRowsImported: salesRows.length,
      salesAmountTotal,
      collectionsRowsImported:
        collectionRows.length > 0
          ? collectionRows.length
          : salesRows.filter((r) => r.collections > 0).length,
      collectionsAmountTotal,
      uniqueDealers: dealers.size,
      uniqueEmployees: employees.size,
      mergedRowsTotal: mergedSales.length,
      mappingSummaries,
      warnings,
    };
  }

  exportWorkbook(data: AppData): ArrayBuffer {
    const wb = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        data.sales.map((r) => ({
          Date: r.date,
          EmployeeCode: r.employeeCode,
          EmployeeName: r.employeeName,
          DealerName: r.dealerName,
          Area: r.area,
          Sales: r.sales,
          Collections: r.collections,
          Outstanding: r.outstanding,
          Target: r.target ?? 0,
        }))
      ),
      'Sales'
    );

    if (data.stock.length) {
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          data.stock.map((r) => ({
            Product: r.product,
            OpeningStock: r.openingStock,
            ReceivedStock: r.receivedStock,
            SoldStock: r.soldStock,
            ClosingStock: r.closingStock,
          }))
        ),
        'Stock'
      );
    }

    if (data.aging.length) {
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          data.aging.map((r) => ({
            DealerName: r.dealerName,
            InvoiceNo: r.invoiceNo,
            InvoiceDate: r.invoiceDate,
            Amount: r.amount,
            DaysOutstanding: r.daysOutstanding,
          }))
        ),
        'Aging'
      );
    }

    return XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  }

  isHeaderApplied(file: UploadedFileInfo): boolean {
    const sheet = this.getActiveSheet(file);
    return !!sheet?.headerApplied;
  }

  private getActiveSheet(file: UploadedFileInfo): RawSheet | undefined {
    return file.sheets.find((s) => s.name === file.selectedSheet);
  }

  private normalizeHeaders(headerCells: string[], maxCols: number): string[] {
    const seen = new Map<string, number>();
    const columns: string[] = [];

    for (let j = 0; j < maxCols; j++) {
      let name = String(headerCells[j] ?? '').trim();
      if (!name) name = `Column ${j + 1}`;

      const count = seen.get(name) ?? 0;
      seen.set(name, count + 1);
      if (count > 0) name = `${name} (${count + 1})`;

      columns.push(name);
    }

    return columns;
  }

  private looksNumeric(value: string): boolean {
    const cleaned = value.replace(/[,₹$\s]/g, '');
    return cleaned !== '' && !isNaN(Number(cleaned));
  }

  private parseCategoryRows(
    file: UploadedFileInfo | undefined,
    mapping: ColumnMappingConfig | undefined,
    mode: 'sales' | 'collections'
  ): SalesRow[] {
    if (!file || !mapping) return [];

    const sheet = this.getActiveSheet(file);
    if (!sheet?.headerApplied) return [];

    return sheet.rows.map((row) => {
      const mapped = this.mapRowToBusiness(row, mapping);
      const salesVal = parseAmount(mapped['sales']);
      const collectionVal = parseAmount(mapped['collections']);

      const sales = mode === 'sales' ? salesVal : 0;
      const collections =
        mode === 'collections' ? collectionVal : mode === 'sales' ? collectionVal : 0;

      return {
        id: generateId(),
        date: String(mapped['date'] ?? '').trim(),
        employeeCode: String(mapped['employeeCode'] ?? '').trim(),
        employeeName: String(mapped['employeeName'] ?? '').trim(),
        dealerName: String(mapped['dealerName'] ?? '').trim(),
        area: String(mapped['area'] ?? '').trim(),
        sales,
        collections,
        outstanding: 0,
        target: 0,
      };
    });
  }

  private parseStock(
    file: UploadedFileInfo | undefined,
    mapping: ColumnMappingConfig | undefined
  ): StockRow[] {
    if (!file || !mapping) return [];
    const sheet = this.getActiveSheet(file);
    if (!sheet?.headerApplied) return [];

    return sheet.rows.map((row) => {
      const mapped = this.mapRowToBusiness(row, mapping);
      const closing =
        parseNumber(mapped['closingStock']) ||
        parseNumber(mapped['openingStock']) +
          parseNumber(mapped['receivedStock']) -
          parseNumber(mapped['soldStock']);

      return {
        id: generateId(),
        product: String(mapped['product'] ?? ''),
        openingStock: parseNumber(mapped['openingStock']),
        receivedStock: parseNumber(mapped['receivedStock']),
        soldStock: parseNumber(mapped['soldStock']),
        closingStock: closing,
      };
    });
  }

  private parseAging(
    file: UploadedFileInfo | undefined,
    mapping: ColumnMappingConfig | undefined
  ): AgingRow[] {
    if (!file || !mapping) return [];
    const sheet = this.getActiveSheet(file);
    if (!sheet?.headerApplied) return [];

    return sheet.rows.map((row) => {
      const mapped = this.mapRowToBusiness(row, mapping);
      let days = parseNumber(mapped['daysOutstanding']);
      const invoiceDate = String(mapped['invoiceDate'] ?? '');
      if (!days && invoiceDate) {
        days = this.daysSince(invoiceDate);
      }

      return {
        id: generateId(),
        dealerName: String(mapped['dealerName'] ?? ''),
        invoiceNo: String(mapped['invoiceNo'] ?? ''),
        invoiceDate,
        amount: parseNumber(mapped['amount']),
        daysOutstanding: days,
      };
    });
  }

  private parseTargets(
    file: UploadedFileInfo | undefined,
    mapping: ColumnMappingConfig | undefined
  ): EmployeeTargetRow[] {
    if (!file || !mapping) return [];
    const sheet = this.getActiveSheet(file);
    if (!sheet?.headerApplied) return [];

    return sheet.rows.map((row) => {
      const mapped = this.mapRowToBusiness(row, mapping);
      return {
        employeeCode: String(mapped['employeeCode'] ?? ''),
        employeeName: String(mapped['employeeName'] ?? ''),
        target: parseNumber(mapped['target']),
      };
    });
  }

  private mergeSalesAndCollections(
    salesRows: SalesRow[],
    collectionRows: SalesRow[],
    targets: EmployeeTargetRow[]
  ): SalesRow[] {
    const targetByCode = new Map(
      targets.filter((t) => t.employeeCode).map((t) => [t.employeeCode, t.target])
    );
    const targetByName = new Map(
      targets.filter((t) => t.employeeName).map((t) => [t.employeeName.toLowerCase(), t.target])
    );

    const applyTarget = (row: SalesRow): SalesRow => {
      const target =
        targetByCode.get(row.employeeCode) ??
        targetByName.get(row.employeeName.toLowerCase()) ??
        0;
      return { ...row, target };
    };

    if (!collectionRows.length) {
      return salesRows.map((r) => {
        const outstanding = r.outstanding || Math.max(0, r.sales - r.collections);
        return applyTarget({ ...r, outstanding });
      });
    }

    const merged = [...salesRows.map(applyTarget)];

    for (const colRow of collectionRows) {
      const matchIdx = merged.findIndex(
        (s) =>
          s.dealerName === colRow.dealerName &&
          s.employeeCode === colRow.employeeCode &&
          s.date === colRow.date
      );

      if (matchIdx >= 0) {
        merged[matchIdx] = {
          ...merged[matchIdx],
          collections: merged[matchIdx].collections + colRow.collections,
          employeeName: merged[matchIdx].employeeName || colRow.employeeName,
          area: merged[matchIdx].area || colRow.area,
        };
      } else {
        merged.push(applyTarget({ ...colRow, sales: 0 }));
      }
    }

    return merged.map((r) => ({
      ...r,
      outstanding: Math.max(0, r.sales - r.collections),
    }));
  }

  private mapRowToBusiness(
    row: Record<string, unknown>,
    mapping: ColumnMappingConfig
  ): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const [field, sourceCol] of Object.entries(mapping.fields)) {
      if (sourceCol) {
        result[field] = this.resolveCell(row, sourceCol);
      }
    }
    return result;
  }

  private resolveCell(row: Record<string, unknown>, sourceCol: string): unknown {
    if (row[sourceCol] !== undefined && row[sourceCol] !== '') {
      return row[sourceCol];
    }
    const norm = sourceCol.trim().toLowerCase();
    for (const [key, value] of Object.entries(row)) {
      if (key.trim().toLowerCase() === norm) {
        return value;
      }
    }
    return '';
  }

  private daysSince(dateStr: string): number {
    const parsed = new Date(dateStr);
    if (isNaN(parsed.getTime())) return 0;
    return Math.max(0, Math.floor((Date.now() - parsed.getTime()) / (1000 * 60 * 60 * 24)));
  }
}
