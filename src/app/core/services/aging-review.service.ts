import { Injectable, computed, inject, signal } from '@angular/core';
import { saveAs } from 'file-saver';
import * as XLSX from 'xlsx';
import { AgingRow } from '../models/data.models';
import { debouncedSignal } from '../utils/signal.utils';
import {
  AGING_BUCKET_DEFS,
  AgingValidationIssue,
  ReviewAgingRow,
  ReviewProgress,
  buildDealerContext,
  buildReviewProgress,
  daysForBucketLabel,
  daysSinceInvoice,
  enrichAgingRows,
  mergeDealerMappings,
  rowHasError,
  validateAgingRows,
} from '../utils/aging.utils';
import { generateId } from '../utils/column-mapper';
import { AgingStorageService, DealerMappingRecord } from './aging-storage.service';
import { DataStoreService } from './data-store.service';
import { ReviewContextService } from './review-context.service';

const MAX_UNDO = 50;

@Injectable({ providedIn: 'root' })
export class AgingReviewService {
  private readonly store = inject(DataStoreService);
  private readonly storage = inject(AgingStorageService);
  private readonly reviewContext = inject(ReviewContextService);

  private readonly undoStack: AgingRow[][] = [];
  private readonly redoStack: AgingRow[][] = [];
  private deletedRows = signal<AgingRow[]>([]);
  private readonly editedCells = signal<Set<string>>(new Set());
  private readonly autoCorrectedCells = signal<Set<string>>(new Set());
  private readonly dealerMappings = signal<Record<string, DealerMappingRecord>>({});
  private readonly selectedIds = signal<Set<string>>(new Set());
  private persistTimer?: ReturnType<typeof setTimeout>;

  readonly search = signal('');
  private readonly searchDebounced = debouncedSignal(this.search, 200);
  readonly dealerFilter = signal('all');
  readonly employeeFilter = signal('all');
  readonly regionFilter = signal('all');
  readonly bucketFilter = signal('all');
  readonly priorityFilter = signal('all');
  readonly onlyErrors = signal(false);
  readonly onlyEdited = signal(false);
  readonly highRiskOnly = signal(false);
  readonly validationPanelOpen = signal(true);

  readonly canUndo = signal(false);
  readonly canRedo = signal(false);
  readonly workbookName = signal('');

  readonly hasAgingData = computed(() => this.store.data().aging.length > 0);
  readonly salesDealerContext = computed(() => buildDealerContext(this.store.data().sales));
  readonly mergedMappings = computed(() =>
    mergeDealerMappings(this.salesDealerContext(), this.dealerMappings())
  );
  readonly rows = computed(() => enrichAgingRows(this.store.data().aging, this.mergedMappings()));
  readonly deletedRowsList = this.deletedRows.asReadonly();
  readonly selectedCount = computed(() => this.selectedIds().size);

  readonly dealerOptions = computed(() =>
    [...new Set(this.rows().map((r) => r.dealerName).filter(Boolean))].sort((a, b) => a.localeCompare(b))
  );
  readonly employeeOptions = computed(() => {
    const names = new Set<string>();
    for (const m of this.mergedMappings().values()) if (m.employeeName) names.add(m.employeeName);
    return [...names].sort((a, b) => a.localeCompare(b));
  });
  readonly regionOptions = computed(() => {
    const names = new Set<string>();
    for (const m of this.mergedMappings().values()) if (m.region) names.add(m.region);
    return [...names].sort((a, b) => a.localeCompare(b));
  });

  readonly validationIssues = computed((): AgingValidationIssue[] =>
    validateAgingRows(this.store.data().aging, this.salesDealerContext(), this.dealerMappings())
  );
  readonly validationSummary = computed(() => {
    const issues = this.validationIssues();
    return {
      errors: issues.filter((i) => i.severity === 'error').length,
      warnings: issues.filter((i) => i.severity === 'warn').length,
      valid: !issues.some((i) => i.severity === 'error'),
    };
  });
  readonly progress = computed((): ReviewProgress =>
    buildReviewProgress(this.store.data().aging, this.validationIssues())
  );

  readonly filteredRows = computed(() => {
    let list = this.rows();
    const issues = this.validationIssues();
    const edited = this.editedCells();
    const q = this.searchDebounced().toLowerCase().trim();
    if (q) {
      list = list.filter(
        (r) =>
          r.dealerName.toLowerCase().includes(q) ||
          r.invoiceNo.toLowerCase().includes(q) ||
          (r.voucherNo ?? '').toLowerCase().includes(q) ||
          r.employeeName.toLowerCase().includes(q) ||
          r.region.toLowerCase().includes(q)
      );
    }
    if (this.dealerFilter() !== 'all') list = list.filter((r) => r.dealerName === this.dealerFilter());
    if (this.employeeFilter() !== 'all') list = list.filter((r) => r.employeeName === this.employeeFilter());
    if (this.regionFilter() !== 'all') list = list.filter((r) => r.region === this.regionFilter());
    if (this.bucketFilter() !== 'all') list = list.filter((r) => r.bucketLabel === this.bucketFilter());
    if (this.priorityFilter() !== 'all') list = list.filter((r) => r.priority === this.priorityFilter());
    if (this.onlyErrors()) list = list.filter((r) => rowHasError(r.id, issues));
    if (this.onlyEdited()) list = list.filter((r) => [...edited].some((k) => k.startsWith(`${r.id}:`)));
    if (this.highRiskOnly()) list = list.filter((r) => r.priority === 'Critical' || r.priority === 'High');
    return list;
  });

  readonly bucketOptions = AGING_BUCKET_DEFS.map((b) => b.label);
  readonly priorityOptions: ReviewAgingRow['priority'][] = ['Critical', 'High', 'Medium', 'Low'];

  dealerMappingsForAnalytics(): Record<string, DealerMappingRecord> {
    return this.dealerMappings();
  }

  constructor() {
    void this.hydrateFromStorage();
  }

  async hydrateFromStorage(): Promise<void> {
    const saved = await this.storage.load();
    if (!saved?.aging.length) return;
    this.store.updateAging(saved.aging);
    this.deletedRows.set(saved.deletedRows ?? []);
    this.dealerMappings.set(saved.dealerMappings ?? {});
    this.editedCells.set(new Set(saved.editedCells ?? []));
    this.autoCorrectedCells.set(new Set(saved.autoCorrectedCells ?? []));
    this.workbookName.set(saved.workbookName ?? '');
    this.search.set(saved.filters?.search ?? '');
    this.dealerFilter.set(saved.filters?.dealer ?? 'all');
    this.employeeFilter.set(saved.filters?.employee ?? 'all');
    this.regionFilter.set(saved.filters?.region ?? 'all');
    this.bucketFilter.set(saved.filters?.bucket ?? 'all');
    this.priorityFilter.set(saved.filters?.priority ?? 'all');
    this.onlyErrors.set(saved.filters?.onlyErrors ?? false);
    this.onlyEdited.set(saved.filters?.onlyEdited ?? false);
    this.highRiskOnly.set(saved.filters?.highRiskOnly ?? false);
    this.markAutoCorrectedFromRows(saved.aging);
  }

  async initializeFromImport(rows: AgingRow[], fileName: string): Promise<void> {
    this.deletedRows.set([]);
    this.editedCells.set(new Set());
    this.autoCorrectedCells.set(new Set());
    this.undoStack.length = 0;
    this.redoStack.length = 0;
    this.syncUndoRedoFlags();
    this.workbookName.set(fileName);
    this.markAutoCorrectedFromRows(rows);
    await this.persist();
  }

  isCellEdited(rowId: string, field: string): boolean {
    return this.editedCells().has(`${rowId}:${field}`);
  }
  isCellAutoCorrected(rowId: string, field: string): boolean {
    return this.autoCorrectedCells().has(`${rowId}:${field}`);
  }
  isSelected(rowId: string): boolean {
    return this.selectedIds().has(rowId);
  }
  toggleSelect(rowId: string): void {
    const next = new Set(this.selectedIds());
    next.has(rowId) ? next.delete(rowId) : next.add(rowId);
    this.selectedIds.set(next);
  }
  clearSelection(): void {
    this.selectedIds.set(new Set());
  }

  updateCell(rowId: string, field: string, value: string): void {
    const next = this.store.data().aging.map((r) => {
      if (r.id !== rowId) return r;
      const updated: AgingRow = { ...r };
      if (['amount', 'daysOutstanding'].includes(field)) updated[field] = parseFloat(value) || 0;
      else (updated as Record<string, unknown>)[field] = value;
      if ((field === 'invoiceDate' || field === 'dueDate') && value) {
        updated.daysOutstanding = daysSinceInvoice(value);
      }
      return updated;
    });
    this.markEdited(rowId, field);
    this.commit(next);
  }

  assignDealerMapping(dealerName: string, employeeName: string, region: string): void {
    const dealer = dealerName.trim();
    if (!dealer) return;
    this.dealerMappings.set({ ...this.dealerMappings(), [dealer]: { employeeName, region } });
    const next = this.store.data().aging.map((r) =>
      r.dealerName?.trim() === dealer ? { ...r, employeeName, region, needsMapping: false } : r
    );
    this.commit(next, false);
    void this.persist();
  }

  correctBucket(rowId: string, bucketLabel: string): void {
    const days = daysForBucketLabel(bucketLabel);
    const next = this.store.data().aging.map((r) =>
      r.id === rowId ? { ...r, daysOutstanding: days, bucket: bucketLabel } : r
    );
    this.markEdited(rowId, 'bucket');
    this.commit(next);
  }

  addInvoice(): void {
    this.commit([
      ...this.store.data().aging,
      { id: generateId(), dealerName: '', invoiceNo: '', invoiceDate: '', amount: 0, daysOutstanding: 0, reviewStatus: 'pending' },
    ]);
  }

  duplicateRow(rowId: string): void {
    const source = this.store.data().aging.find((r) => r.id === rowId);
    if (!source) return;
    this.commit([...this.store.data().aging, { ...source, id: generateId(), reviewStatus: 'pending' }]);
  }

  deleteInvoice(rowId: string): void {
    const row = this.store.data().aging.find((r) => r.id === rowId);
    if (row) this.deletedRows.update((d) => [row, ...d].slice(0, 100));
    this.commit(this.store.data().aging.filter((r) => r.id !== rowId));
  }

  restoreDeleted(rowId: string): void {
    const row = this.deletedRows().find((r) => r.id === rowId);
    if (!row) return;
    this.deletedRows.update((d) => d.filter((r) => r.id !== rowId));
    this.commit([...this.store.data().aging, row]);
  }

  markReviewed(ids: string[]): void {
    const set = new Set(ids);
    this.commit(this.store.data().aging.map((r) => (set.has(r.id) ? { ...r, reviewStatus: 'reviewed' as const } : r)));
  }

  bulkAssignEmployee(employeeName: string, region: string): void {
    const ids = this.selectedIds();
    const dealers = new Set(this.store.data().aging.filter((r) => ids.has(r.id)).map((r) => r.dealerName?.trim()).filter(Boolean));
    const mappings = { ...this.dealerMappings() };
    for (const d of dealers) if (d) mappings[d] = { employeeName, region };
    this.dealerMappings.set(mappings);
    this.commit(
      this.store.data().aging.map((r) => {
        const dealer = r.dealerName?.trim();
        if ((dealer && dealers.has(dealer)) || ids.has(r.id)) {
          return { ...r, employeeName, region, needsMapping: false };
        }
        return r;
      })
    );
  }

  bulkMoveBucket(bucketLabel: string): void {
    const days = daysForBucketLabel(bucketLabel);
    const ids = this.selectedIds();
    this.commit(this.store.data().aging.map((r) => (ids.has(r.id) ? { ...r, daysOutstanding: days, bucket: bucketLabel } : r)));
  }

  undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push(structuredClone(this.store.data().aging));
    this.store.updateAging(prev);
    this.syncUndoRedoFlags();
    this.schedulePersist();
  }

  redo(): void {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push(structuredClone(this.store.data().aging));
    this.store.updateAging(next);
    this.syncUndoRedoFlags();
    this.schedulePersist();
  }

  exportReviewedAging(): void {
    const rows = this.rows();
    const ctx = this.reviewContext.context();
    const quarter = (ctx.quarterLabel || 'Review').replace(/\s+/g, '_');
    const fy = ctx.financialYear ? `_FY${ctx.financialYear}` : '';
    const timestamp = new Date().toISOString();
    const ws = XLSX.utils.json_to_sheet(
      rows.map((r) => ({
        DealerName: r.dealerName,
        Employee: r.employeeName,
        Region: r.region,
        InvoiceNo: r.invoiceNo,
        VoucherNo: r.voucherNo ?? '',
        InvoiceDate: r.invoiceDate,
        DueDate: r.dueDate ?? '',
        Outstanding: r.amount,
        DaysOutstanding: r.daysOutstanding,
        Bucket: r.bucketLabel,
        Priority: r.priority,
        Remarks: r.remarks ?? '',
        ReviewStatus: r.reviewStatus ?? 'pending',
        ManagerReviewStatus: r.reviewStatus === 'reviewed' ? 'Reviewed' : 'Pending',
        ReviewTimestamp: timestamp,
      }))
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Reviewed Aging');
    saveAs(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })]), `Reviewed_Aging_${quarter}${fy}.xlsx`);
  }

  private commit(next: AgingRow[], pushUndo = true): void {
    if (pushUndo) {
      this.undoStack.push(structuredClone(this.store.data().aging));
      if (this.undoStack.length > MAX_UNDO) this.undoStack.shift();
      this.redoStack.length = 0;
    }
    this.store.updateAging(next);
    this.syncUndoRedoFlags();
    this.schedulePersist();
  }

  private markEdited(rowId: string, field: string): void {
    const next = new Set(this.editedCells());
    next.add(`${rowId}:${field}`);
    this.editedCells.set(next);
  }

  private markAutoCorrectedFromRows(rows: AgingRow[]): void {
    const auto = new Set<string>();
    for (const r of rows) for (const f of r.autoCorrectedFields ?? []) auto.add(`${r.id}:${f}`);
    this.autoCorrectedCells.set(auto);
  }

  private syncUndoRedoFlags(): void {
    this.canUndo.set(this.undoStack.length > 0);
    this.canRedo.set(this.redoStack.length > 0);
  }

  private schedulePersist(): void {
    if (this.persistTimer) clearTimeout(this.persistTimer);
    this.persistTimer = setTimeout(() => void this.persist(), 400);
  }

  private async persist(): Promise<void> {
    await this.storage.save({
      aging: this.store.data().aging,
      deletedRows: this.deletedRows(),
      dealerMappings: this.dealerMappings(),
      editedCells: [...this.editedCells()],
      autoCorrectedCells: [...this.autoCorrectedCells()],
      workbookName: this.workbookName(),
      uploadedAt: new Date().toISOString(),
      filters: {
        search: this.search(),
        dealer: this.dealerFilter(),
        employee: this.employeeFilter(),
        region: this.regionFilter(),
        bucket: this.bucketFilter(),
        priority: this.priorityFilter(),
        onlyErrors: this.onlyErrors(),
        onlyEdited: this.onlyEdited(),
        highRiskOnly: this.highRiskOnly(),
      },
    });
  }
}

export type { ReviewAgingRow };
