# 11 — Project Structure

## Repository Layout

```
aqua-dashboard/
├── docs/                    # Architecture documentation (this folder)
├── public/                  # Static assets (favicon.svg)
├── scripts/                 # Node utilities (generate-sample, verify-sales-pipeline)
├── src/
│   ├── app/                 # Application source
│   ├── index.html           # SPA shell
│   ├── main.ts              # Bootstrap
│   └── styles.scss          # Global styles + Material theme
├── angular.json             # Build configuration
├── package.json             # Dependencies
├── tsconfig*.json           # TypeScript config
└── vercel.json              # SPA deploy rewrites
```

---

## `src/app/` — Application Root

| Item | Purpose |
|------|---------|
| `app.component.ts` | Root component — `<router-outlet />` only |
| `app.config.ts` | Providers: router, animations, zone coalescing |
| `app.routes.ts` | All route definitions |

**Depends on:** `layout/`, lazy-loaded `features/`

---

## `core/` — Domain Logic (Framework-Agnostic Where Possible)

Why it exists: Centralize business logic, parsing, state, and analytics away from UI components.

### `core/services/`
**22 singleton services** — see [05_Service_Guide.md](./05_Service_Guide.md)

| Dependency direction | Rule |
|---------------------|------|
| Services → utils, models, config | Allowed |
| Services → other services | Common (orchestration) |
| Services → features | **Never** |
| Features → services | Always |

### `core/models/`
TypeScript interfaces — no runtime logic.

| File | Contains |
|------|----------|
| `data.models.ts` | `SalesRow`, `AppData`, `DashboardMetrics`, `ProcessingSummary`, etc. |
| `mapping.models.ts` | `FileCategory`, `ColumnMappingConfig`, `RawSheet`, `UploadedFileInfo` |
| `workbook.models.ts` | `WorkbookIngestResult`, `SheetRowStats`, `DuplicateStrategy` |
| `review-context.models.ts` | `ReviewContext`, `WorkbookPreview`, `BusinessValidationResult` |

### `core/config/`
Static configuration — no Angular dependencies.

| File | Purpose |
|------|---------|
| `file-category.config.ts` | Field schemas per upload category |
| `sheet-detection.config.ts` | Sheet name aliases, required categories |

### `core/utils/`
Pure functions — highly testable.

| File | Purpose |
|------|---------|
| `column-mapper.ts` | Number parsing, header normalization, ID generation |
| `date-utils.ts` | Date normalization, review context builder |
| `row-filter.utils.ts` | Summary row detection, business row filter |
| `sales-transaction.utils.ts` | Voucher type logic (Sales vs Credit Note) |
| `aging.utils.ts` | Aging buckets, enrichment, risk classification |
| `signal.utils.ts` | Debounced signal helper |

### `core/analytics/`
Pure snapshot builders — no `@Injectable`.

| File | Purpose |
|------|---------|
| `build-analytics-snapshot.ts` | Management dashboard analytics |
| `build-aging-analytics.ts` | Aging module analytics |

**Depends on:** models, utils  
**Depended on by:** `AnalyticsService`, `AgingAnalyticsService`

---

## `features/` — Page Components

Why it exists: One folder per user-facing screen; lazy-loaded.

| Pattern | Convention |
|---------|-------------|
| File naming | `feature-name.component.ts/html/scss` |
| State | Read from services via `inject()` |
| Logic | Thin — delegate to services/analytics builders |
| Routing | Registered in `app.routes.ts` |

**19 folders** — 13 routed, 6 orphan. See [03_Page_Guide.md](./03_Page_Guide.md).

---

## `shared/` — Reusable UI

Why it exists: DRY for components used across multiple features.

### `shared/components/`
| Component | Purpose |
|-----------|---------|
| `chart/` | Chart.js wrapper |
| `metric-card/` | KPI display card |
| `empty-state/` | No-data CTA (quarterly vs aging workflow) |
| `global-header/` | Top navigation bar |
| `review-context-banner/` | Quarter/period display |
| `page-header/` | Titled page header with actions slot |
| `analysis-filters/` | Filter dropdowns (orphan pages) |
| `filter-bar/` | Compact filter bar |

### `shared/pipes/`
| Pipe | Purpose |
|------|---------|
| `dealer-label.pipe.ts` | Truncate long dealer names |

**Depends on:** Material, occasionally services (filters)  
**Depended on by:** All feature pages

---

## `layout/` — App Shell

| File | Purpose |
|------|---------|
| `main-layout.component.*` | Sidebar + header + content outlet |

**Depends on:** `GlobalHeaderComponent`, `SidebarService`, `DataStoreService`  
**Depended on by:** All routed pages (parent route)

---

## Charts Architecture

**Library:** Chart.js 4.x  
**Wrapper:** `shared/components/chart/chart.component.ts`

| Input | Purpose |
|-------|---------|
| `type` | `bar`, `line`, `doughnut` |
| `labels`, `data` | Chart series |
| `horizontal`, `filled`, `compact` | Layout options |
| `minPoints` | Minimum points before rendering (else empty state) |
| `emptyMessage`, `emptyIcon` | Shown when insufficient data |
| `renderDelay` | Staggered mount for performance |

**Transformation:** Done in `buildAnalyticsSnapshot()` / `buildAgingAnalytics()` — charts receive pre-aggregated `{ labels[], values[] }`.

**Refresh:** Automatic via Angular computed signals when `AppData` changes.

### Chart Inventory

| Page | Charts |
|------|--------|
| Dashboard | 8 (bar, line, doughnut) |
| Employee Profile | 2 (line, bar) |
| Dealer Profile | 1 (bar timeline) |
| Target Achievement | 1 (horizontal bar) |
| Aging Analytics | 8 (doughnut, bar) |
| Collections (orphan) | 1 (line) |

---

## Dependency Graph

```mermaid
flowchart BT
    subgraph Pages
        Dashboard
        Employees
        Upload
        AgingReview
    end

    subgraph Shared
        Chart
        MetricCard
        EmptyState
    end

    subgraph Services
        AnalyticsService
        DataStoreService
        ExcelService
        ManagementUploadService
    end

    subgraph Utils
        buildAnalyticsSnapshot
        row-filter
        sales-transaction
    end

    subgraph Models
        AppData
        SalesRow
    end

    Dashboard --> Chart
    Dashboard --> MetricCard
    Dashboard --> AnalyticsService
    Employees --> AnalyticsService
    Upload --> ManagementUploadService
    ManagementUploadService --> ExcelService
    AnalyticsService --> buildAnalyticsSnapshot
    AnalyticsService --> DataStoreService
    buildAnalyticsSnapshot --> AppData
    ExcelService --> SalesRow
    buildAnalyticsSnapshot --> row-filter
    ExcelService --> sales-transaction
```

---

## What Does NOT Exist

| Expected in enterprise apps | Status |
|----------------------------|--------|
| `pages/` folder | Uses `features/` instead |
| `environments/` | No environment files |
| `guards/` | No route guards |
| `interceptors/` | No HTTP layer |
| `repositories/` | `DataStoreService` is the store |
| `entities/` | Models in `core/models/` |
| Backend API | Fully client-side |
