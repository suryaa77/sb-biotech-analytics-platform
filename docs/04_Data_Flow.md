# 04 — Data Flow

## Quarterly Workbook: End-to-End Pipeline

```mermaid
sequenceDiagram
    participant User
    participant QU as QuarterlyUploadComponent
    participant Guard as WorkbookWorkflowGuardService
    participant MU as ManagementUploadService
    participant WU as WorkbookUploadService
    participant Excel as ExcelService
    participant Detect as SheetDetectionService
    participant Map as MappingService
    participant Session as UploadSessionService
    participant Val as WorkbookValidationService
    participant BV as BusinessValidationService
    participant Store as DataStoreService
    participant Analytics as AnalyticsService
    participant Build as buildAnalyticsSnapshot
    participant Dash as DashboardComponent

    User->>QU: Select .xlsx file
    QU->>Guard: inspectFile(file)
    Guard->>Excel: parseRawFile (sheet scan only)
    Guard-->>QU: isWrongForQuarterlyUpload?
    QU->>MU: validateWorkbook(file)
    MU->>WU: ingestWorkbook(file)
    WU->>Excel: parseRawFile
    WU->>Detect: detectSheets
    WU->>Excel: applyHeaderToSheet (per category)
    WU->>Map: suggestMapping
    WU->>Session: setFile, setMapping
    WU->>Val: buildSheetRowStats
    WU-->>MU: WorkbookIngestResult
    MU->>WU: applyDuplicateStrategy
    MU->>Excel: buildAppData(files, mappings)
    Note over Excel: parseCategoryRows, mergeSalesAndCollections, filterBusinessRows
    MU->>BV: validateAppData
    MU-->>QU: WorkbookPreview
    User->>QU: Generate Dashboard
    QU->>MU: confirmGenerate
    MU->>Store: setData(AppData)
    MU->>Analytics: snapshot() pre-warm
    Analytics->>Build: buildAnalyticsSnapshot(data)
    Build-->>Analytics: AnalyticsSnapshot
  User->>Dash: Navigate /dashboard
    Dash->>Analytics: metrics(), charts()
```

## Class Involvement by Stage

| Stage | Classes / Files |
|-------|-----------------|
| **File selection** | `QuarterlyUploadComponent`, `ExcelService.validateFile()` |
| **Workflow guard** | `WorkbookWorkflowGuardService.inspectFile()` |
| **Workbook ingest** | `WorkbookUploadService.ingestWorkbook()` |
| **Raw parse** | `ExcelService.parseRawFile()`, `sheetToRawRows()` |
| **Sheet detection** | `SheetDetectionService.detectSheets()`, `sheet-detection.config.ts` |
| **Header application** | `ExcelService.applyHeaderToSheet()`, `buildFromHeader()` |
| **Column mapping** | `MappingService.suggestMapping()`, `file-category.config.ts` |
| **Session state** | `UploadSessionService` |
| **Row validation** | `WorkbookValidationService.buildSheetRowStats()`, `filterDuplicates()` |
| **Row transformation** | `ExcelService.parseCategoryRows()`, `mergeSalesAndCollections()` |
| **Transaction filtering** | `sales-transaction.utils.ts` (`salesAmountForRow`) |
| **Summary row filter** | `row-filter.utils.ts` (`filterBusinessRows`, `isSummaryRow`) |
| **AppData assembly** | `ExcelService.buildAppData()` |
| **Business validation** | `BusinessValidationService.validateAppData()` |
| **Preview** | `ManagementUploadService` → `WorkbookPreview` model |
| **Persist** | `DataStoreService.setData()` |
| **Analytics build** | `build-analytics-snapshot.ts` → `AnalyticsService.snapshot` computed |
| **Display** | Feature components read `AnalyticsService` signals |

## Aging Workbook: Separate Pipeline

```mermaid
flowchart LR
    AU[AgingUploadComponent] --> Guard[WorkbookWorkflowGuardService]
    Guard --> AUS[AgingUploadService.processUpload]
    AUS --> Excel[ExcelService.findAgingParseTarget]
    AUS --> Parse[ExcelService.parseAgingFromRawSheet]
    AUS --> Store[DataStoreService.setData aging only]
    AUS --> Review[AgingReviewService.initializeFromImport]
    Review --> IDB[AgingStorageService IndexedDB]
    Review --> AR[AgingReviewComponent]
    AR --> AA[AgingAnalyticsService]
    AA --> Build[build-aging-analytics.ts]
```

**Important:** Aging upload does **not** call `WorkbookUploadService`, `ManagementUploadService`, or quarterly validation.

## AppData Structure After Quarterly Upload

```typescript
AppData {
  sales: SalesRow[]        // Merged sales + collections + targets
  stock: StockRow[]        // From stock sheet (if present)
  aging: AgingRow[]        // From aging sheet (optional)
  employeeTargets: EmployeeTargetRow[]
  sourceFiles: Record<string, string>
  fileName: string
  uploadedAt: Date
  processingSummary: ProcessingSummary
  reviewContext: ReviewContext  // Quarter, period, FY derived from dates
}
```

## Sales Row Merge Logic

`ExcelService.mergeSalesAndCollections()`:

1. Parse sales sheet rows → `salesRows`
2. Parse collections sheet rows → `collectionRows`
3. Parse targets sheet → `employeeTargets`
4. Apply targets to each sales row by employee code/name
5. If collection rows exist, merge collections into matching sales rows (by dealer + employee + date) or append as collection-only rows
6. Compute `outstanding = max(0, sales - collections)` per row
7. `filterBusinessRows()` removes summary/subtotal rows

## Analytics Refresh

| Trigger | What Rebuilds |
|---------|---------------|
| `DataStoreService.setData()` | `AnalyticsService.snapshot` computed auto-rebuilds |
| `DataStoreService.updateSales/Stock/Aging()` | Same (data-grid edits — if reachable) |
| `AgingReviewService` row edits | `AgingAnalyticsService.snapshot` rebuilds |
| Page navigation | No rebuild — reads cached computed signals |

## Storage Boundaries

| Data | Storage | Lifetime |
|------|---------|----------|
| `AppData` (quarterly) | In-memory signal | Until page refresh or `clear()` |
| Column mappings | `localStorage` | Persistent across sessions |
| Theme / sidebar | `localStorage` | Persistent |
| Aging review state | IndexedDB `aqua-aging-db` | Persistent across sessions |
| Uploaded Excel files | Never stored | Discarded after parse |

## Reports / Export Data Flow

```
DataStoreService.data()
  → AnalyticsService.snapshot()
    → ExportService.downloadManagementReviewPdf()
    → ExportService.downloadEmployeePdf()
```

PDF content is generated from the analytics snapshot at export time, not from raw Excel.
