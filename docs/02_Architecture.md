# 02 — Architecture

## High-Level Architecture

```mermaid
flowchart TB
    subgraph Presentation["Presentation Layer"]
        Layout[MainLayoutComponent]
        Header[GlobalHeaderComponent]
        Features[Feature Components]
        Shared[Shared Components]
    end

    subgraph Application["Application Layer"]
        MgmtUpload[ManagementUploadService]
        AgingUpload[AgingUploadService]
        Analytics[AnalyticsService]
        AgingAnalytics[AgingAnalyticsService]
        Export[ExportService]
    end

    subgraph Domain["Domain / Parsing Layer"]
        WorkbookUpload[WorkbookUploadService]
        Excel[ExcelService]
        Mapping[MappingService]
        Validation[WorkbookValidationService]
        BusinessVal[BusinessValidationService]
    end

    subgraph AnalyticsBuild["Analytics Builders (Pure Functions)"]
        BuildSnap[build-analytics-snapshot.ts]
        BuildAging[build-aging-analytics.ts]
    end

    subgraph State["State Layer"]
        DataStore[DataStoreService]
        UploadSession[UploadSessionService]
        AgingReview[AgingReviewService]
        AgingStorage[AgingStorageService IndexedDB]
    end

    Features --> Application
    Application --> Domain
    Application --> AnalyticsBuild
    Domain --> State
    AnalyticsBuild --> State
    AgingReview --> AgingStorage
```

## Architectural Patterns

| Pattern | Implementation |
|---------|----------------|
| **Standalone components** | No NgModules; each component imports its own dependencies |
| **Lazy loading** | All feature routes use `loadComponent()` |
| **Signal-based state** | `signal()` + `computed()` in services |
| **Single source of truth** | `DataStoreService` holds `AppData` |
| **Pure analytics** | `buildAnalyticsSnapshot()` / `buildAgingAnalytics()` are side-effect-free |
| **Session isolation** | `UploadSessionService` for transient ingest; cleared after confirm |
| **Workflow separation** | Quarterly and aging uploads are independent code paths |

## Layer Responsibilities

### Presentation (`features/`, `shared/`, `layout/`)

- Render UI, handle user input, navigation
- Read computed signals from services
- Minimal business logic (some alert thresholds duplicated in dashboard/insights)

### Application Services (`core/services/`)

- Orchestrate workflows (upload → validate → store → analytics)
- Cache analytics snapshots
- UI state (theme, sidebar, presentation mode, filters)

### Domain / Parsing (`ExcelService`, mapping, validation)

- Excel I/O, column mapping, row transformation
- Workbook/sheet detection, business validation rules

### Analytics Builders (`core/analytics/`)

- Single-pass aggregation from `AppData`
- No Angular dependencies — testable pure functions

### State (`DataStoreService`, `UploadSessionService`, IndexedDB)

- In-memory app data
- Transient upload session
- Persistent aging review edits

## No Backend Implications

| Concern | How Handled |
|---------|-------------|
| Data persistence | In-memory only (quarterly); IndexedDB (aging review) |
| Authentication | Not implemented |
| Multi-user | Not supported |
| File storage | Files never uploaded to server |
| API versioning | N/A |

## Bootstrap Flow

```
main.ts
  → bootstrapApplication(AppComponent, appConfig)
    → provideRouter(routes)
    → provideAnimationsAsync()
    → AppComponent template: <router-outlet />
      → MainLayoutComponent (shell)
        → Sidebar + GlobalHeader + <router-outlet> (feature page)
```

## Configuration Sources

| Source | Location | Purpose |
|--------|----------|---------|
| Route table | `app.routes.ts` | All URLs |
| File categories | `core/config/file-category.config.ts` | Mapping field schemas |
| Sheet aliases | `core/config/sheet-detection.config.ts` | Sheet name → category |
| Column mappings | `localStorage` key `aqua-column-mappings` | User mapping overrides |
| Theme | `localStorage` key `aqua-theme` | Light/dark |
| Sidebar | `localStorage` key `aqua-sidebar-expanded` | Collapsed state |

There are **no** `environment.ts` files — no API URLs to configure.

## Dual Analytics Engines

| Engine | Input | Output | Consumer |
|--------|-------|--------|----------|
| `buildAnalyticsSnapshot` | `AppData` (sales, stock, aging, targets) | `AnalyticsSnapshot` | Dashboard, employees, dealers, targets, insights, reports |
| `buildAgingAnalytics` | `AgingRow[]` + sales context + dealer mappings | `AgingAnalyticsSnapshot` | Aging review analytics page |
