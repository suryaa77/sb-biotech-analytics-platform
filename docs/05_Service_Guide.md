# 05 — Service Guide

All services are `@Injectable({ providedIn: 'root' })` — singletons for the app lifetime.

---

## State & Data

### DataStoreService
**File:** `core/services/data-store.service.ts`

| | |
|---|---|
| **Purpose** | Single source of truth for loaded workbook data |
| **Public API** | `data`, `hasData`, `fileName`, `uploadedAt` (signals); `setData()`, `updateSales/Stock/Aging()`, `clear()` |
| **Returns** | `AppData` via readonly signal |
| **Called by** | Upload services, all feature pages, analytics services |
| **Side effects** | Replaces in-memory state; triggers analytics recomputation |

### UploadSessionService
**File:** `core/services/upload-session.service.ts`

| | |
|---|---|
| **Purpose** | Transient state during workbook ingest (before confirm) |
| **Public API** | `files`, `mappings`, `setFile()`, `updateSheet()`, `setMapping()`, `getActiveSheet()`, `clear()` |
| **Called by** | `WorkbookUploadService`, `ManagementUploadService` |
| **Lifetime** | Cleared on `clearWorkbook()` or successful/cancelled upload |

### ReviewContextService
**File:** `core/services/review-context.service.ts`

| | |
|---|---|
| **Purpose** | Display quarter/period labels from `AppData.reviewContext` |
| **Public API** | `context`, `quarterDisplay()`, `periodDisplay()`, `uploadDateDisplay()` |
| **Dependencies** | `DataStoreService` |

### AgingStorageService
**File:** `core/services/aging-storage.service.ts`

| | |
|---|---|
| **Purpose** | IndexedDB persistence for aging review workflow |
| **Public API** | `save()`, `load()`, `clear()` |
| **DB** | `aqua-aging-db`, store `aging-review` |
| **Called by** | `AgingReviewService` |

---

## Upload & Ingest

### WorkbookUploadService
**File:** `core/services/workbook-upload.service.ts`

| | |
|---|---|
| **Purpose** | Low-level quarterly workbook ingest engine |
| **Key methods** | `ingestWorkbook()`, `applyDuplicateStrategy()`, `clearWorkbook()`, `refreshRowStats()` |
| **Dependencies** | `ExcelService`, `SheetDetectionService`, `WorkbookValidationService`, `MappingService`, `UploadSessionService` |
| **Returns** | `WorkbookIngestResult` (errors, warnings, row stats, flags) |
| **Business logic** | V1 required sheets: sales, collections, targets; optional: aging |

### ManagementUploadService
**File:** `core/services/management-upload.service.ts`

| | |
|---|---|
| **Purpose** | Quarterly upload orchestration: validate → preview → confirm |
| **Key methods** | `validateWorkbook()`, `confirmGenerate()`, `clearPreview()` |
| **Dependencies** | `WorkbookUploadService`, `UploadSessionService`, `ExcelService`, `MappingService`, `DataStoreService`, `BusinessValidationService`, `AnalyticsService` |
| **Caches** | `cachedAppData` between validate and confirm |
| **Side effects** | `setData()` on confirm; pre-warms analytics snapshot |

### AgingUploadService
**File:** `core/services/aging-upload.service.ts`

| | |
|---|---|
| **Purpose** | Standalone aging Excel upload (isolated from quarterly) |
| **Key methods** | `processUpload()` |
| **Dependencies** | `ExcelService`, `DataStoreService`, `AgingReviewService` |
| **Side effects** | Updates `AppData.aging`; calls `initializeFromImport()` |

### WorkbookWorkflowGuardService
**File:** `core/services/workbook-workflow-guard.service.ts`

| | |
|---|---|
| **Purpose** | Pre-upload workbook type classification (NOT an Angular route guard) |
| **Key methods** | `inspectFile()`, `isWrongForQuarterlyUpload()`, `isWrongForAgingUpload()` |
| **Dependencies** | `ExcelService`, `SheetDetectionService` |
| **Note** | Blocks wrong workbook before validation runs |

---

## Excel & Mapping

### ExcelService
**File:** `core/services/excel.service.ts`

| | |
|---|---|
| **Purpose** | All XLSX I/O, parsing, transformation |
| **Key public methods** | `validateFile()`, `parseRawFile()`, `applyHeaderToSheet()`, `buildAppData()`, `exportWorkbook()`, `findAgingParseTarget()`, `parseAgingFromRawSheet()`, `validateAgingColumns()` |
| **Key private methods** | `parseCategoryRows()`, `mergeSalesAndCollections()`, `resolveTransactionType()`, `resolveSalesAmount()`, `parseAgingRows()`, `sheetToRawRows()`, `getSheetCellBounds()` |
| **Dependencies** | Utils, config — no other services |
| **Business logic** | Voucher type filtering (Sales vs Credit Note), column D/G fallbacks, summary row exclusion |

### MappingService
**File:** `core/services/mapping.service.ts`

| | |
|---|---|
| **Purpose** | Column mapping suggestions + localStorage persistence |
| **Key methods** | `suggestMapping()`, `saveMapping()`, `getMapping()`, `loadSaved()` |
| **Storage** | `localStorage` key `aqua-column-mappings` |
| **Business logic** | Alias matching; SALE sheet position fallbacks (col D = type, col G = amount) |

### SheetDetectionService
**File:** `core/services/sheet-detection.service.ts`

| | |
|---|---|
| **Purpose** | Match Excel sheet names to business categories |
| **Key methods** | `normalizeSheetName()`, `matchSheetToCategory()`, `detectSheets()` |
| **Config** | `SHEET_CATEGORY_ALIASES` in `sheet-detection.config.ts` |

### WorkbookValidationService
**File:** `core/services/workbook-validation.service.ts`

| | |
|---|---|
| **Purpose** | Mapping completeness, row stats, duplicate filtering |
| **Key methods** | `isMappingComplete()`, `buildSheetRowStats()`, `filterDuplicates()`, `getMissingCategories()` |
| **Duplicate strategies** | `keep-first`, `skip-duplicate`, `import-all` |

### BusinessValidationService
**File:** `core/services/business-validation.service.ts`

| | |
|---|---|
| **Purpose** | Post-parse business rules on `AppData` |
| **Key methods** | `validateAppData()` |
| **Checks** | Sales rows exist, dealers present, date range valid, etc. |

---

## Analytics

### AnalyticsService
**File:** `core/services/analytics.service.ts`

| | |
|---|---|
| **Purpose** | Cached management analytics for all quarterly views |
| **Computed signals** | `snapshot`, `metrics`, `employeePerformance`, `dealerPerformance`, `charts`, `agingBuckets`, `collectionPriorities`, `salesTrendMeta`, `stockInsights` |
| **Profile methods** | `employeeProfile(key)`, `dealerProfile(name)` — with per-key cache |
| **Dependencies** | `DataStoreService` |
| **Builder** | `buildAnalyticsSnapshot()` in `core/analytics/build-analytics-snapshot.ts` |

### AgingAnalyticsService
**File:** `core/services/aging-analytics.service.ts`

| | |
|---|---|
| **Purpose** | Cached aging-specific analytics |
| **Computed signals** | `snapshot`, `buckets`, `charts`, `kpis`, `executiveSummary`, `recoveryTable`, `recommendations`, `highRiskDealers` |
| **Dependencies** | `DataStoreService`, `AgingReviewService` |
| **Builder** | `buildAgingAnalytics()` in `core/analytics/build-aging-analytics.ts` |

### AgingReviewService
**File:** `core/services/aging-review.service.ts`

| | |
|---|---|
| **Purpose** | Interactive aging review state — largest service |
| **Key areas** | Row signals, filters, inline edits, undo/redo stack, validation, dealer mapping, export |
| **Dependencies** | `DataStoreService`, `AgingStorageService`, `ReviewContextService` |
| **Side effects** | IndexedDB save on changes; updates `DataStoreService.aging` |

---

## Export & UI

### ExportService
**File:** `core/services/export.service.ts`

| | |
|---|---|
| **Purpose** | Excel, CSV, PDF exports |
| **Methods** | `downloadExcel()`, `downloadCsv()`, `downloadManagementReviewPdf()`, `downloadEmployeePdf()`, `downloadAllEmployeePdfs()` |
| **Dependencies** | `ExcelService`, `AnalyticsService` |

### FilterUiService
**File:** `core/services/filter-ui.service.ts`

| | |
|---|---|
| **Purpose** | Presentation filters (month, quarter, employee, dealer, area, product, aging bucket) |
| **Note** | UI-only; **not wired into analytics rebuild** — filters exist but analytics uses full dataset |

### PresentationModeService
**File:** `core/services/presentation-mode.service.ts`

| | |
|---|---|
| **Purpose** | Fullscreen meeting mode (hides sidebar/header) |
| **Toggle** | Header button or Alt+P |

### SidebarService / ThemeService
**Files:** `sidebar.service.ts`, `theme.service.ts`

| | |
|---|---|
| **Purpose** | UI preferences persisted to `localStorage` |

### AiAssistantService
**File:** `core/services/ai-assistant.service.ts`

| | |
|---|---|
| **Purpose** | Rule-based Q&A over analytics (no external LLM) |
| **Status** | Component exists but route redirects to executive-summary — **unreachable** |

---

## Service Dependency Graph

```mermaid
flowchart TD
    subgraph Upload
        MU[ManagementUploadService] --> WU[WorkbookUploadService]
        MU --> BV[BusinessValidationService]
        AU[AgingUploadService] --> AR[AgingReviewService]
    end

    WU --> Excel[ExcelService]
    WU --> Detect[SheetDetectionService]
    WU --> Val[WorkbookValidationService]
    WU --> Map[MappingService]
    WU --> Session[UploadSessionService]

    MU --> Store[DataStoreService]
    AU --> Store
    AR --> Store
    AR --> IDB[AgingStorageService]

  Analytics[AnalyticsService] --> Store
    AA[AgingAnalyticsService] --> Store
    AA --> AR

    Export[ExportService] --> Analytics
    Export --> Excel

    Features[Feature Components] --> Analytics
    Features --> AA
    Features --> Store
```
