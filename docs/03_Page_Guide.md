# 03 — Page Guide

Complete reference for every feature page. **Status** indicates whether the route is live.

---

## Active Pages (Routed)

### Dashboard

| Field | Value |
|-------|-------|
| **Route** | `/dashboard` (default home) |
| **Component** | `DashboardComponent` |
| **File** | `features/dashboard/dashboard.component.ts` |
| **Purpose** | Executive management review home — KPIs, charts, top employees, collection priorities, alerts |
| **Services** | `DataStoreService`, `AnalyticsService`, `ReviewContextService` |
| **Models** | `DashboardMetrics`, `AnalyticsSnapshot`, `EmployeeViewModel`, `DealerViewModel` |
| **Charts** | 8× `app-chart` (bar, line, doughnut) |
| **Tables** | Top 6 employees `mat-table` |
| **Empty state** | `app-empty-state` → `/quarterly/upload` |
| **Navigation out** | `/employees/:id`, `/dealers/:name` |
| **Business rules** | Alerts: outstanding >35% of sales, collection <80%, target avg <80% |
| **Data source** | `AnalyticsService.snapshot()` ← `DataStoreService.data()` |

---

### Quarterly Upload

| Field | Value |
|-------|-------|
| **Route** | `/quarterly/upload` (aliases: `/upload`, `/quarterly/import`) |
| **Component** | `QuarterlyUploadComponent` |
| **Purpose** | Upload quarterly workbook; validate; preview; generate dashboard |
| **Services** | `ManagementUploadService`, `WorkbookWorkflowGuardService`, `ExcelService` |
| **Models** | `WorkbookPreview`, `BusinessValidationResult`, `ReviewContext` |
| **Flow** | Select file → type guard → `validateWorkbook()` → preview → `confirmGenerate()` → `/dashboard` |
| **Wrong workbook** | Shows mismatch UI → button to `/aging/upload` |
| **No charts/tables** | Validation summary grid + issue list |

---

### Aging Upload

| Field | Value |
|-------|-------|
| **Route** | `/aging/upload` |
| **Component** | `AgingUploadComponent` |
| **Purpose** | Upload Tally aging export; immediate parse |
| **Services** | `AgingUploadService`, `WorkbookWorkflowGuardService`, `ExcelService` |
| **Flow** | Select file → type guard → `processUpload()` → `/aging/review` |
| **Wrong workbook** | Mismatch UI → `/quarterly/upload` |

---

### Aging Review

| Field | Value |
|-------|-------|
| **Route** | `/aging/review` (alias: `/aging`) |
| **Component** | `AgingReviewComponent` |
| **Purpose** | Spreadsheet-style review/edit of aging invoices |
| **Services** | `AgingReviewService` (primary), `ReviewContextService` |
| **UI** | Virtual scroll grid (12 editable columns), validation panel, bulk actions, undo/redo |
| **Persistence** | IndexedDB via `AgingStorageService` |
| **Navigation** | `/aging/analytics`, empty → `/aging/upload` |
| **Keyboard** | Ctrl+Z / Ctrl+Y undo/redo |

---

### Aging Analytics

| Field | Value |
|-------|-------|
| **Route** | `/aging/analytics` |
| **Component** | `AgingAnalysisComponent` |
| **Purpose** | Post-review aging KPIs, 8 charts, risk matrix, recovery table |
| **Services** | `AgingAnalyticsService`, `AgingReviewService`, `ReviewContextService` |
| **Charts** | 8× `app-chart` (doughnut, horizontal/vertical bar) |
| **Tables** | Dealer risk matrix, recovery priority table |
| **Navigation** | `/aging/review` |

---

### Employee Performance

| Field | Value |
|-------|-------|
| **Route** | `/employees` |
| **Component** | `EmployeePerformanceComponent` |
| **Purpose** | Sortable, filterable, paginated employee table |
| **Services** | `DataStoreService`, `AnalyticsService`, `ReviewContextService` |
| **Filters** | Search (debounced), status (achieved/on-track/below) |
| **Sort** | rank, name, sales, collections, outstanding, target % |
| **Navigation** | `/employees/:id` per row |

---

### Employee Profile

| Field | Value |
|-------|-------|
| **Route** | `/employees/:id` |
| **Component** | `EmployeeProfileComponent` |
| **Purpose** | Individual employee drill-down |
| **Services** | `AnalyticsService.employeeProfile(key)`, `ReviewContextService` |
| **Charts** | Monthly sales trend (line), top dealers (bar) |
| **Tables** | Dealer coverage (top 10) |
| **Navigation** | `/employees` (back), `/dealers/:name` |

---

### Dealer Performance

| Field | Value |
|-------|-------|
| **Route** | `/dealers` (alias: `/collections` redirects here) |
| **Component** | `DealerPerformanceComponent` |
| **Purpose** | Dealer list with highlights + paginated table |
| **Services** | `AnalyticsService.dealerPerformance()` |
| **Navigation** | `/dealers/:name` |

---

### Dealer Profile

| Field | Value |
|-------|-------|
| **Route** | `/dealers/:name` |
| **Component** | `DealerProfileComponent` |
| **Purpose** | Individual dealer drill-down, risk banner, timeline |
| **Services** | `AnalyticsService.dealerProfile(name)` |
| **Charts** | Transaction timeline bar chart |
| **Navigation** | `/dealers` (back) |

---

### Target Achievement

| Field | Value |
|-------|-------|
| **Route** | `/targets` |
| **Component** | `TargetAchievementComponent` |
| **Purpose** | Team target summary — KPIs, bar chart, full table |
| **Services** | `AnalyticsService.employeePerformance()` |
| **Charts** | Horizontal bar (target achievement %) |
| **Navigation** | `/employees/:id` |

---

### Executive Summary

| Field | Value |
|-------|-------|
| **Route** | `/executive-summary` (aliases: `/insights`, `/ai`) |
| **Component** | `InsightsComponent` |
| **Purpose** | Narrative briefing — alerts, highlights, meeting notes (no charts) |
| **Services** | `AnalyticsService.snapshot()` |
| **Logic** | Component generates all narrative text from snapshot |

---

### Reports

| Field | Value |
|-------|-------|
| **Route** | `/reports` (alias: `/export` redirects here) |
| **Component** | `ReportsComponent` |
| **Purpose** | PDF export hub — management review + per-employee PDFs |
| **Services** | `ExportService`, `AnalyticsService` |
| **Actions** | Download management PDF, per-employee PDF, all employee PDFs |

---

### Settings

| Field | Value |
|-------|-------|
| **Route** | `/settings` (alias: `/data-grid` redirects here) |
| **Component** | `SettingsComponent` |
| **Purpose** | Theme toggle, workspace links, about |
| **Services** | `ThemeService` |
| **Links** | `/data-grid` (broken loop), `/reports` |

---

## Orphan Pages (Code Exists, Not Routable)

| Folder | Component | Intended Route | Current Status |
|--------|-----------|----------------|----------------|
| `collections` | `CollectionsComponent` | `/collections` | Redirects to `/dealers` — component unreachable |
| `stock-position` | `StockPositionComponent` | `/stock` | Redirects to `/dashboard` |
| `export` | `ExportComponent` | `/export` | Redirects to `/reports` |
| `data-grid` | `DataGridComponent` | `/data-grid` | Redirects to `/settings` |
| `processing-summary` | `ProcessingSummaryComponent` | *(none)* | No route registered |
| `ai-assistant` | `AiAssistantComponent` | `/ai` | Redirects to `/executive-summary` |

---

## Page Connection Map

```mermaid
flowchart LR
    QU[Quarterly Upload] -->|confirm| DASH[Dashboard]
    DASH --> EMP[Employees]
    DASH --> DEAL[Dealers]
    EMP --> EMPP[Employee Profile]
    DEAL --> DEALP[Dealer Profile]
    DASH --> TGT[Targets]
    DASH --> ES[Executive Summary]
    DASH --> RPT[Reports]

    AU[Aging Upload] --> AR[Aging Review]
    AR --> AA[Aging Analytics]

    Header[Header Menu] --> QU
    Header --> AU
```

---

## Shared Components Used Across Pages

| Component | Used By |
|-----------|---------|
| `EmptyStateComponent` | Most pages when `!store.hasData()` |
| `ReviewContextBannerComponent` | Most quarterly pages |
| `MetricCardComponent` | Dashboard, profiles, targets |
| `ChartComponent` | Dashboard, profiles, targets, aging, collections |
| `PageHeaderComponent` | Profiles, settings, export, processing-summary |
| `GlobalHeaderComponent` | All pages via `MainLayoutComponent` |

---

## Sidebar Navigation (from `main-layout.component.ts`)

Only these routes appear in the sidebar:

1. Dashboard → `/dashboard`
2. Employee Performance → `/employees`
3. Dealer Performance → `/dealers`
4. Target Achievement → `/targets`
5. Executive Summary → `/executive-summary`
6. Reports → `/reports`
7. Upload Quarterly Workbook → `/quarterly/upload`
8. Review & Edit Aging → `/aging/review`
9. Aging Analytics → `/aging/analytics`
10. Upload Aging Workbook → `/aging/upload`

Settings is **not** in the sidebar (reachable via header user menu).
