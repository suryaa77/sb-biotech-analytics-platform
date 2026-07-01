# 07 — Upload System

## Overview

Two **independent** upload workflows with workflow guards to prevent cross-contamination:

| Workflow | Route | Service Chain |
|----------|-------|---------------|
| Quarterly | `/quarterly/upload` | `QuarterlyUploadComponent` → `ManagementUploadService` → `WorkbookUploadService` |
| Aging | `/aging/upload` | `AgingUploadComponent` → `AgingUploadService` |

---

## Workflow Guard (Pre-Validation)

**File:** `core/services/workbook-workflow-guard.service.ts`

Runs **before** any workflow-specific validation:

```mermaid
flowchart TD
    File[User selects file] --> Inspect[inspectFile: parseRawFile]
    Inspect --> Q{On Quarterly page?}
    Q -->|Yes| WrongQ{isWrongForQuarterlyUpload?}
    WrongQ -->|Yes| MismatchQ[Show: use Aging Upload]
    WrongQ -->|No| ValidateQ[validateWorkbook]
    Inspect --> A{On Aging page?}
    A -->|Yes| WrongA{isWrongForAgingUpload?}
    WrongA -->|Yes| MismatchA[Show: use Quarterly Upload]
    WrongA -->|No| ProcessA[processUpload]
```

**Classification rules:**
- **Quarterly:** All of Sales + Collections + Targets sheets detected
- **Aging:** `findAgingParseTarget()` match, aging sheet alias, or filename hint (`aging`, `receivable`, etc.)
- Quarterly takes precedence if both match

---

## Quarterly Upload Pipeline

### Step 1: File Validation
- Extension `.xlsx` or `.xls`
- Max size 10 MB
- **File:** `ExcelService.validateFile()`

### Step 2: Raw Parse
- All sheets → `RawSheet[]` with `rawRows: string[][]`
- Scans all populated cells (not just `!ref`) for complete row coverage
- **File:** `ExcelService.parseRawFile()`, `getSheetCellBounds()`

### Step 3: Sheet Detection
- Normalizes sheet names (lowercase, strip spaces/hyphens/underscores)
- Matches against `SHEET_CATEGORY_ALIASES`
- Required: `sales`, `collections`, `targets`
- Optional: `aging`
- **Files:** `SheetDetectionService`, `sheet-detection.config.ts`

| Category | Sheet Name Aliases (examples) |
|----------|------------------------------|
| sales | `sale`, `sales`, `salesregister` |
| collections | `collection`, `receipt`, `recovery` |
| targets | `targets`, `targests`, `employeetargets` |
| aging | `aging`, `outstanding`, `receivables` |

### Step 4: Header Detection
- Scores first 40 rows for header-likeness (text cells, column count)
- User can override via `headerRowIndex` (stored in mapping)
- **File:** `ExcelService.suggestHeaderRow()`, `applyHeaderToSheet()`

### Step 5: Column Mapping
- Auto-suggest via alias matching (`MappingService.SUGGEST_ALIASES`)
- SALE sheet position fallbacks: Column D → transaction type, Column G → sales amount
- Saved mappings restored from `localStorage` if sheet name matches
- **Files:** `MappingService`, `file-category.config.ts`

### Step 6: Row Parsing (Sales)
- Maps each row to business fields
- **Transaction type filter:** Only `Sales` rows get `row.sales > 0`
- **Credit Notes:** Excluded from sales totals
- Summary rows filtered via `isSummaryRow()`
- **Files:** `ExcelService.parseCategoryRows()`, `sales-transaction.utils.ts`, `row-filter.utils.ts`

### Step 7: Merge
- Sales + collections sheets merged by dealer/employee/date
- Targets applied per employee
- Outstanding computed per row
- **File:** `ExcelService.mergeSalesAndCollections()`

### Step 8: Duplicate Handling
- Default strategy: `keep-first`
- Duplicate key: category + date + dealer + employee + amount
- **File:** `WorkbookValidationService.filterDuplicates()`

### Step 9: Business Validation
- Checks: sales rows exist, dealers present, valid date range
- Returns `BusinessValidationResult` with issues array
- **File:** `BusinessValidationService`

### Step 10: Preview & Confirm
- `WorkbookPreview` shown with row counts, validation issues
- User clicks "Generate Dashboard"
- `DataStoreService.setData(AppData)` — analytics pre-warmed
- Navigate to `/dashboard`

---

## Aging Upload Pipeline

### Step 1–2: Same file validation + raw parse

### Step 3: Structure Detection
- Scans all sheets for aging header patterns (party, invoice, outstanding, days)
- **File:** `ExcelService.findAgingParseTarget()`

### Step 4: Auto Column Mapping
- Structure-based mapping for Tally exports
- **File:** `ExcelService.buildAutoAgingMapping()`

### Step 5: Parse & Store
- `parseAgingFromRawSheet()` → `AgingRow[]`
- Merges into `DataStoreService` (preserves existing sales data if any)
- **File:** `AgingUploadService.processUpload()`

### Step 6: Review Initialization
- `AgingReviewService.initializeFromImport()` — resets edits, saves to IndexedDB
- Navigate to `/aging/review`

---

## Error Handling

| Error | Source | User Message |
|-------|--------|--------------|
| Wrong file type | `validateFile()` | Invalid extension / size |
| Missing required sheets | `WorkbookUploadService` | "Required worksheets missing: Sales, Collections, and Targets" |
| Password protected | Parse error handler | Remove protection message |
| Corrupt file | Parse error handler | Re-save as .xlsx |
| Wrong workbook on page | `WorkbookWorkflowGuardService` | Friendly mismatch + navigation button |
| Mapping incomplete | `WorkbookValidationService` | Warning in ingest result |
| No sales after parse | `confirmGenerate()` | Check Sales sheet message |

---

## Storage After Upload

| Data | Where | Persisted? |
|------|-------|------------|
| Parsed `AppData` | `DataStoreService` signal | No (session only) |
| Column mappings | `localStorage` | Yes |
| Upload session | `UploadSessionService` | No (cleared on confirm/cancel) |
| Aging review edits | IndexedDB | Yes |
| Original Excel file | Not stored | — |

---

## Analytics Refresh

On `confirmGenerate()`:
1. `DataStoreService.setData(data)`
2. `AnalyticsService.snapshot()` called to pre-build (avoids dashboard lag)
3. All `computed()` signals downstream auto-update

No explicit "refresh" button — re-upload replaces all data.

---

## Processing Summary (Built but Unreachable)

`ProcessingSummary` is populated during `buildAppData()` with:
- `salesRowsImported`, `salesAmountTotal`
- `collectionsRowsImported`, `collectionsAmountTotal`
- `uniqueDealers`, `uniqueEmployees`
- `mappingSummaries` (exact columns used)
- `warnings`

`ProcessingSummaryComponent` would display this but has **no route**.
