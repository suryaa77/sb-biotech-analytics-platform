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
import { buildReviewContext, normalizeDate } from '../utils/date-utils';
import { resolveActiveTargetQuarter, findQuarterTargetColumn, hasQuarterlyTargetColumns, type CalendarQuarter } from '../utils/quarter.utils';
import { filterBusinessRows, isSummaryRow } from '../utils/row-filter.utils';
import { suggestHeaderRow as detectHeaderRow } from '../utils/header-detection.utils';
import {
  SALE_SHEET_AMOUNT_COLUMN_INDEX,
  SALE_SHEET_DEBIT_COLUMN_INDEX,
  SALE_SHEET_TYPE_COLUMN_INDEX,
  cellValueAtIndex,
  isCreditNoteTransactionType,
  isSalesTransactionType,
  salesAmountForRow,
  sheetUsesTransactionTypes,
} from '../utils/sales-transaction.utils';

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
    const bounds = this.getSheetCellBounds(sheet);
    if (!bounds) return [];

    const data = XLSX.utils.sheet_to_json<(string | number | boolean)[]>(sheet, {
      header: 1,
      defval: '',
      raw: false,
      range: {
        s: { r: bounds.minRow, c: bounds.minCol },
        e: { r: bounds.maxRow, c: bounds.maxCol },
      },
    });

    const rows = data.map((row) => row.map((cell) => (cell == null ? '' : String(cell))));

    while (rows.length > 0 && rows[rows.length - 1].every((c) => !c.trim())) {
      rows.pop();
    }

    return rows;
  }

  /** Scan all populated cells so rows after sparse blanks are not dropped. */
  private getSheetCellBounds(
    sheet: XLSX.WorkSheet
  ): { minRow: number; minCol: number; maxRow: number; maxCol: number } | null {
    let minRow = Number.POSITIVE_INFINITY;
    let minCol = Number.POSITIVE_INFINITY;
    let maxRow = 0;
    let maxCol = 0;
    let found = false;

    for (const key of Object.keys(sheet)) {
      if (key[0] === '!') continue;
      const addr = XLSX.utils.decode_cell(key);
      found = true;
      minRow = Math.min(minRow, addr.r);
      minCol = Math.min(minCol, addr.c);
      maxRow = Math.max(maxRow, addr.r);
      maxCol = Math.max(maxCol, addr.c);
    }

    if (!found) return null;
    return { minRow, minCol, maxRow, maxCol };
  }

  suggestHeaderRow(rawRows: string[][]): number {
    return detectHeaderRow(rawRows);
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

    const workbookName =
      files.sales?.fileName ||
      files.collections?.fileName ||
      files.targets?.fileName ||
      '';

    const activeTargetQuarter = resolveActiveTargetQuarter({
      workbookName,
      salesRows: [...salesRows, ...collectionRows],
    });

    const targets = this.parseTargets(files.targets, mappings.targets, activeTargetQuarter);

    const sales = filterBusinessRows(this.mergeSalesAndCollections(salesRows, collectionRows, targets));

    const sourceFiles: Record<string, string> = {};
    for (const [cat, file] of Object.entries(files)) {
      if (file) sourceFiles[cat] = file.fileName;
    }

    const uploadedAt = new Date();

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
      fileName: workbookName || Object.values(sourceFiles).join(', ') || '',
      uploadedAt,
      processingSummary,
      reviewContext: {
        ...buildReviewContext(sales, workbookName, uploadedAt),
        activeTargetQuarter: activeTargetQuarter ?? undefined,
      },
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
      salesAmountTotal: Math.round(salesAmountTotal),
      collectionsRowsImported:
        collectionRows.length > 0
          ? collectionRows.length
          : salesRows.filter((r) => r.collections > 0).length,
      collectionsAmountTotal: Math.round(collectionsAmountTotal),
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

    const columns = sheet.columns;
    const usesTransactionTypes =
      mode === 'sales' ? this.detectTransactionTypes(sheet.rows, mapping, columns) : false;

    return filterBusinessRows(
      sheet.rows
        .map((row) => {
          const mapped = this.mapRowToBusiness(row, mapping);
          const transactionType = this.resolveTransactionType(row, mapping, columns);
          const salesVal = this.resolveSalesAmount(row, mapping, columns, mapped);
          const collectionVal = parseAmount(mapped['collections']);

          const sales =
            mode === 'sales'
              ? salesAmountForRow(transactionType, salesVal, usesTransactionTypes)
              : 0;
          const collections = mode === 'collections' ? collectionVal : 0;

          return {
            id: generateId(),
            date: normalizeDate(mapped['date']),
            employeeCode: String(mapped['employeeCode'] ?? '').trim(),
            employeeName: String(mapped['employeeName'] ?? '').trim(),
            dealerName: String(mapped['dealerName'] ?? '').trim(),
            area: String(mapped['area'] ?? '').trim(),
            sales,
            collections,
            outstanding: 0,
            target: 0,
            transactionType,
          };
        })
        .filter(
          (row) =>
            mode !== 'sales' ||
            !usesTransactionTypes ||
            row.sales !== 0 ||
            row.collections > 0
        )
    );
  }

  private detectTransactionTypes(
    rows: Record<string, unknown>[],
    mapping: ColumnMappingConfig,
    columns: string[]
  ): boolean {
    const types = rows.map((row) =>
      String(this.resolveTransactionType(row, mapping, columns) ?? '').trim()
    );
    return sheetUsesTransactionTypes(types);
  }

  private resolveTransactionType(
    row: Record<string, unknown>,
    mapping: ColumnMappingConfig,
    columns: string[]
  ): string {
    const mappedCol = mapping.fields['transactionType'];
    if (mappedCol) {
      const value = this.resolveCell(row, mappedCol);
      if (String(value ?? '').trim()) return String(value).trim();
    }
    const fallback = cellValueAtIndex(row, columns, SALE_SHEET_TYPE_COLUMN_INDEX);
    return String(fallback ?? '').trim();
  }

  private resolveSalesAmount(
    row: Record<string, unknown>,
    mapping: ColumnMappingConfig,
    columns: string[],
    mapped: Record<string, unknown>
  ): number {
    const transactionType = String(
      mapped['transactionType'] ??
        cellValueAtIndex(row, columns, SALE_SHEET_TYPE_COLUMN_INDEX) ??
        ''
    ).trim();

    const usesTypes =
      isSalesTransactionType(transactionType) || isCreditNoteTransactionType(transactionType);

    if (usesTypes && isCreditNoteTransactionType(transactionType)) {
      const mappedDebit = mapping.fields['sales'];
      if (mappedDebit) {
        const debitVal = parseAmount(this.resolveCell(row, mappedDebit));
        if (debitVal > 0) return debitVal;
      }
      return parseAmount(cellValueAtIndex(row, columns, SALE_SHEET_DEBIT_COLUMN_INDEX));
    }

    const mappedCol = mapping.fields['sales'];
    if (mappedCol) {
      const value = parseAmount(this.resolveCell(row, mappedCol));
      if (value > 0) return value;
    }
    return parseAmount(cellValueAtIndex(row, columns, SALE_SHEET_AMOUNT_COLUMN_INDEX));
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
    return this.parseAgingRows(sheet.rows, mapping);
  }

  /** Parse a raw sheet using structure-based column mapping (Tally aging exports). */
  parseAgingFromRawSheet(sheet: RawSheet, headerRowIndex?: number): AgingRow[] {
    const sheetWithHeader =
      headerRowIndex != null ? { ...sheet, headerRowIndex } : sheet;
    const applied = this.applyHeaderToSheet(sheetWithHeader);
    if (!applied.headerApplied || !applied.rows.length) return [];
    const mapping = this.buildAutoAgingMapping(applied.columns);
    return this.parseAgingRows(applied.rows, mapping);
  }

  /** Find the sheet and header row that contain aging invoice columns. */
  findAgingParseTarget(sheets: RawSheet[]): { sheet: RawSheet; headerRowIndex: number } | null {
    let best: { sheet: RawSheet; headerRowIndex: number; score: number } | null = null;

    for (const sheet of sheets) {
      if (!sheet.rawRows.length) continue;
      const scanLimit = Math.min(sheet.rawRows.length, 45);
      for (let i = 0; i < scanLimit; i++) {
        const score = this.scoreAgingHeaderRow(sheet.rawRows[i] ?? []);
        if (!best || score > best.score) {
          best = { sheet, headerRowIndex: i, score };
        }
      }
    }

    if (!best || best.score < 4) return null;
    return { sheet: best.sheet, headerRowIndex: best.headerRowIndex };
  }

  validateAgingColumns(columns: string[]): string[] {
    const mapping = this.buildAutoAgingMapping(columns);
    const fields = mapping.fields;
    const errors: string[] = [];
    if (!fields['dealerName']) errors.push('Missing dealer or party name column.');
    if (!fields['invoiceNo'] && !fields['voucherNo']) errors.push('Missing invoice or voucher number column.');
    if (!fields['amount']) errors.push('Missing outstanding or balance amount column.');
    return errors;
  }

  private scoreAgingHeaderRow(headerRow: string[]): number {
    const normalized = headerRow.map((c) =>
      String(c).toLowerCase().replace(/[^a-z0-9]/g, '')
    );
    const has = (tokens: string[]) =>
      tokens.some((t) => normalized.some((h) => h.includes(t) || t.includes(h)));

    let score = 0;
    if (has(['dealer', 'party', 'customer', 'ledger', 'particulars'])) score += 2;
    if (has(['invoice', 'voucher', 'billno', 'refno'])) score += 2;
    if (has(['outstanding', 'balance', 'pending', 'closingbalance', 'dueamount'])) score += 2;
    if (has(['days', 'aging', 'bucket', 'overdue'])) score += 2;
    if (has(['invoicedate', 'billdate', 'billeddate'])) score += 1;
    if (has(['duedate', 'due'])) score += 1;
    return score;
  }

  buildAutoAgingMapping(columns: string[]): ColumnMappingConfig {
    const fields: Record<string, string> = {};
    for (const col of columns) {
      const norm = col.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!fields['dealerName'] && /party|dealer|customer|ledger|account|particulars/.test(norm)) {
        fields['dealerName'] = col;
      } else if (!fields['invoiceNo'] && /invoice|voucher|billno|refno|billnumber/.test(norm)) {
        fields['invoiceNo'] = col;
      } else if (!fields['voucherNo'] && /voucher/.test(norm)) {
        fields['voucherNo'] = col;
      } else if (!fields['invoiceDate'] && /invoicedate|billdate/.test(norm)) {
        fields['invoiceDate'] = col;
      } else if (!fields['dueDate'] && /duedate/.test(norm)) {
        fields['dueDate'] = col;
      } else if (!fields['amount'] && /outstanding|balance|pending|closing|dueamount/.test(norm)) {
        fields['amount'] = col;
      } else if (!fields['daysOutstanding'] && /days|aging|overdue|age/.test(norm)) {
        fields['daysOutstanding'] = col;
      } else if (!fields['bucket'] && /bucket|slab/.test(norm)) {
        fields['bucket'] = col;
      }
    }
    return {
      sheetName: '',
      headerRowIndex: 0,
      fields,
    };
  }

  private parseAgingRows(
    rows: Record<string, unknown>[],
    mapping: ColumnMappingConfig
  ): AgingRow[] {
    const parsed: AgingRow[] = [];
    for (const row of rows) {
      const mapped = this.mapRowToBusiness(row, mapping);
      const dealerName =
        String(mapped['dealerName'] ?? mapped['partyName'] ?? '').trim();
      if (!dealerName || isSummaryRow({ dealerName })) continue;

      let days = parseNumber(mapped['daysOutstanding']);
      const invoiceDate = normalizeDate(String(mapped['invoiceDate'] ?? ''));
      const dueDate = normalizeDate(String(mapped['dueDate'] ?? ''));
      const bucket = String(mapped['bucket'] ?? mapped['agingBucket'] ?? '').trim();
      const corrections: string[] = [];

      if (!days && dueDate) {
        days = this.daysSince(dueDate);
        corrections.push('daysOutstanding');
      }
      if (!days && invoiceDate) {
        days = this.daysSince(invoiceDate);
        corrections.push('daysOutstanding');
      }

      const amount = parseAmount(mapped['amount'] ?? mapped['outstanding'] ?? mapped['balance']);
      const voucherNo = String(mapped['voucherNo'] ?? '').trim();

      parsed.push({
        id: generateId(),
        dealerName,
        invoiceNo: String(mapped['invoiceNo'] ?? '').trim(),
        voucherNo: voucherNo || undefined,
        invoiceDate,
        dueDate: dueDate || undefined,
        amount,
        daysOutstanding: days,
        bucket: bucket || undefined,
        reviewStatus: 'pending',
        autoCorrectedFields: corrections.length ? corrections : undefined,
      });
    }
    return parsed;
  }

  private parseTargets(
    file: UploadedFileInfo | undefined,
    mapping: ColumnMappingConfig | undefined,
    activeQuarter: CalendarQuarter | null = null
  ): EmployeeTargetRow[] {
    if (!file || !mapping) return [];
    const sheet = this.getActiveSheet(file);
    if (!sheet?.headerApplied) return [];

    const columns = sheet.columns;
    const quarterCol =
      activeQuarter && hasQuarterlyTargetColumns(columns)
        ? findQuarterTargetColumn(columns, activeQuarter)
        : mapping.fields['target'] ?? null;

    return sheet.rows
      .map((row) => {
        const mapped = this.mapRowToBusiness(row, mapping);
        const targetValue =
          quarterCol && quarterCol !== mapping.fields['target']
            ? this.resolveCell(row, quarterCol)
            : mapped['target'];
        return {
          employeeCode: String(mapped['employeeCode'] ?? '').trim(),
          employeeName: String(mapped['employeeName'] ?? '').trim(),
          target: parseNumber(targetValue),
        };
      })
      .filter((t) => !isSummaryRow(t) && (t.employeeCode || t.employeeName));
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

    const merged = salesRows.map(applyTarget);

    // Receipts are separate Tally vouchers (different dates from sales invoices).
    // Attribute collections by dealer + employee on standalone rows; outstanding
    // is derived at aggregate level in buildAnalyticsSnapshot().
    for (const colRow of collectionRows) {
      if (colRow.collections <= 0) continue;
      merged.push(applyTarget({ ...colRow, sales: 0, outstanding: 0 }));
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
