# 01 — Project Overview

## What This Application Is

**SB BIOTECH Management Review Dashboard** is a client-side Angular 19 single-page application (SPA) for quarterly management review meetings. Users upload Excel workbooks, the browser parses them locally, and dashboards, reports, and analytics are generated without any backend server or database (except IndexedDB for aging review persistence).

| Attribute | Value |
|-----------|-------|
| **Product name** | SB BIOTECH Management Review Dashboard |
| **Codebase** | `aqua-dashboard/` |
| **Framework** | Angular 19 (standalone components) |
| **UI** | Angular Material |
| **Charts** | Chart.js via `ChartComponent` |
| **Excel** | SheetJS (`xlsx`) |
| **Export** | Excel (xlsx), CSV, PDF (jsPDF) |
| **Deployment** | Static SPA (Vercel) — `vercel.json` rewrites all routes to `index.html` |
| **Authentication** | None |
| **API** | None — all processing in-browser |

## Two Parallel Workflows

```mermaid
flowchart TB
    subgraph Quarterly["Quarterly Management Review"]
        QU[Quarterly Upload] --> ParseQ[Workbook Parser]
        ParseQ --> Store[DataStoreService]
        Store --> Analytics[AnalyticsService]
        Analytics --> Dash[Dashboard / Employees / Dealers / Reports]
    end

    subgraph Aging["Aging Module"]
        AU[Aging Upload] --> ParseA[Aging Parser]
        ParseA --> Review[Aging Review + IndexedDB]
        Review --> AA[Aging Analytics]
    end
```

## Primary Users

Non-technical managers who upload quarterly Excel workbooks containing:

- **SALE** sheet — sales transactions (with voucher types)
- **COLLECTION** sheet — collection/receipt transactions
- **TARGETS** sheet — employee sales targets
- Optional **AGING** sheet — outstanding receivables

Separately, Tally aging exports can be uploaded for invoice-level review and analytics.

## Key Assumptions

1. **No server** — data lives in memory (`DataStoreService`) for the session; refreshing the page loses quarterly data unless re-uploaded.
2. **Column mapping is flexible** — Excel column names do not need to match a fixed template; mappings are suggested and persisted in `localStorage`.
3. **Quarterly workbook structure** — Required sheets: Sales, Collections, Targets (detected by sheet name aliases).
4. **SALE sheet business rule** — Only rows where voucher type (Column D) = `"Sales"` contribute to Total Sales; Credit Notes are excluded.
5. **Summary rows** — Excel subtotal rows (e.g. `SALE: 6353359/-`) are filtered out before aggregation.
6. **Outstanding** — Computed as `max(0, sales - collections)` per merged row unless explicitly mapped.
7. **Review period** — Derived from transaction dates in the workbook, not user input.

## Technology Dependencies

| Package | Purpose |
|---------|---------|
| `@angular/*` | SPA framework, routing, signals |
| `@angular/material` | UI components |
| `chart.js` | Dashboard charts |
| `xlsx` | Excel read/write |
| `jspdf` + `jspdf-autotable` | PDF reports |
| `file-saver` | Browser file downloads |
| `rxjs` | Minimal use (Angular internals) |

## Documentation Map

| Doc | Contents |
|-----|----------|
| [02_Architecture.md](./02_Architecture.md) | System architecture and layers |
| [03_Page_Guide.md](./03_Page_Guide.md) | Every page documented |
| [04_Data_Flow.md](./04_Data_Flow.md) | Upload → dashboard pipeline |
| [05_Service_Guide.md](./05_Service_Guide.md) | All services |
| [06_Business_Logic.md](./06_Business_Logic.md) | Formulas and calculations |
| [07_Upload_System.md](./07_Upload_System.md) | Upload module deep-dive |
| [08_Dashboard_Logic.md](./08_Dashboard_Logic.md) | Dashboard widgets |
| [09_Report_Logic.md](./09_Report_Logic.md) | Reports and export |
| [10_Routing.md](./10_Routing.md) | Routes and navigation |
| [11_Project_Structure.md](./11_Project_Structure.md) | Folder structure |
| [12_Risk_Analysis.md](./12_Risk_Analysis.md) | Technical debt and risks |
| [13_Improvement_Opportunities.md](./13_Improvement_Opportunities.md) | Future improvements |
