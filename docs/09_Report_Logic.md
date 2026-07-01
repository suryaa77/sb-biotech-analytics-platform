# 09 — Report Logic

## Active Reports Surface

**Route:** `/reports`  
**Component:** `ReportsComponent`  
**Service:** `ExportService`

The `/export` route redirects here. A separate `ExportComponent` (Excel/CSV export) exists but is **unreachable**.

---

## Available Exports

### Management Review PDF
| | |
|---|---|
| **Trigger** | "Download Management Review PDF" button |
| **Method** | `ExportService.downloadManagementReviewPdf()` |
| **Data source** | `AnalyticsService.snapshot()` at export time |
| **Contents** | KPIs, employee table, dealer table, review context |
| **Library** | jsPDF + jspdf-autotable |

### Per-Employee PDF
| | |
|---|---|
| **Trigger** | Button per employee in list |
| **Method** | `ExportService.downloadEmployeePdf(employee)` |
| **Data source** | `AnalyticsService.employeeProfile(key)` |
| **Contents** | Employee KPIs, dealer coverage, target progress, remarks |

### All Employee PDFs
| | |
|---|---|
| **Trigger** | "Download All" button |
| **Method** | `ExportService.downloadAllEmployeePdfs()` |
| **Behavior** | Sequential download of each employee PDF |

---

## Orphan Export Component

**File:** `features/export/export.component.ts` (unreachable)

| Export | Method | Format |
|--------|--------|--------|
| Updated Excel | `exportExcel()` | `.xlsx` via `ExcelService.exportWorkbook()` |
| CSV | `exportCsv()` | Sales data CSV |
| PDF Summary | `exportPdf()` | Simpler PDF than reports page |

---

## Aging Review Export

**File:** `AgingReviewService.exportReviewedAging()`

| | |
|---|---|
| **Trigger** | Export button on Aging Review page |
| **Format** | Excel `.xlsx` of reviewed/edited aging rows |
| **Library** | SheetJS + file-saver |
| **Data** | Current review state including edits, not raw upload |

---

## Data Flow for PDF Reports

```mermaid
flowchart LR
    Store[DataStoreService] --> Analytics[AnalyticsService.snapshot]
    Analytics --> Export[ExportService]
    Export --> PDF[jsPDF generation]
    PDF --> Download[Browser file download]
```

**Important:** Reports reflect **parsed and aggregated** data, not raw Excel. If parsing logic changes, reports change accordingly.

---

## Export Content Details (Management PDF)

Sourced from `export.service.ts`:

| Section | Data |
|---------|------|
| Header | SB BIOTECH, review period, upload date |
| KPIs | Total Sales, Collections, Outstanding, Collection % |
| Employees | Rank, name, sales, collections, target % |
| Dealers | Name, sales, collections, outstanding |
| Formatting | INR currency via `toLocaleString('en-IN')` |

---

## Filters / Sorting in Reports

- **No user filters** on reports page
- Employee list sorted by `analytics.employeePerformance()` (by sales rank)
- Export uses full dataset — `FilterUiService` filters are **not applied**

---

## Executive Summary (Narrative, Not Export)

**Route:** `/executive-summary`  
**Component:** `InsightsComponent`

Generates narrative insights in-component (not PDF):
- Top employee contribution %
- Collection rate narrative
- Outstanding exposure
- Dealer concentration
- Management alerts (similar thresholds to dashboard)
- Trend growth/decline text

No export button on this page — use Reports for PDF.

---

## Processing Summary (Unreachable)

`ProcessingSummaryComponent` would show:
- Import statistics
- Column mapping review tables
- Validation warnings

Data exists in `AppData.processingSummary` but no route to view it.
