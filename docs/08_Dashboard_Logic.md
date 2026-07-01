# 08 — Dashboard Logic

**Component:** `features/dashboard/dashboard.component.ts`  
**Data source:** `AnalyticsService` → `buildAnalyticsSnapshot(DataStoreService.data())`

Dashboard renders only when `store.hasData()` is true; otherwise shows `EmptyStateComponent`.

---

## Page Sections

```mermaid
flowchart TB
    subgraph Hero
        Title[Management Review]
        Banner[ReviewContextBanner]
    end

    subgraph KPIs["KPI Grid (5 cards)"]
        TS[Total Sales]
        COL[Collections]
        OUT[Outstanding]
        TGT[Target Avg]
        CE[Collection %]
    end

    subgraph Charts1["Triple Chart Grid"]
        C1[Sales by Employee]
        C2[Collections by Employee]
        C3[Top 10 Dealers]
    end

    subgraph Charts2["Dual Chart Grid"]
        C4[Monthly Sales Trend]
        C5[Collections Trend]
    end

    subgraph Charts3["Donut Grid"]
        C6[Outstanding by Dealer]
        C7[Target Distribution]
        C8[Employee Contribution]
    end

    subgraph Sidebar
        Alerts[Management Alerts]
        TopEmp[Top Employees Table]
        CollPri[Collection Priorities]
    end
```

---

## Widget Reference

### Total Sales
| | |
|---|---|
| **Binding** | `metrics().totalSales` |
| **Calculation** | `Σ row.sales` (Sales voucher type only) |
| **Builder** | `buildAnalyticsSnapshot()` |
| **Trend** | `salesTrendMeta()?.text` on card |
| **Format** | Currency INR via `MetricCardComponent` |

### Collections
| | |
|---|---|
| **Binding** | `metrics().totalCollections` |
| **Calculation** | `Σ row.collections` |

### Outstanding
| | |
|---|---|
| **Binding** | `metrics().outstandingAmount` |
| **Calculation** | `Σ row.outstanding` |

### Target Avg
| | |
|---|---|
| **Binding** | `avgTargetAchievement()` (component computed) |
| **Formula** | `Σ employee.targetAchievement / employeeCount` |
| **Format** | Percent |

### Collection %
| | |
|---|---|
| **Binding** | `collectionEfficiency()` (component computed) |
| **Formula** | `(totalCollections / totalSales) × 100` |

---

## Charts

All use `ChartComponent` (Chart.js wrapper). Data from `charts()` signal.

| Chart | Type | Source Series | Limit | Empty Handling |
|-------|------|---------------|-------|----------------|
| Sales by Employee | Horizontal bar | `charts().salesByEmployee` | Top 10 | `chartEmptyMsg` |
| Collections by Employee | Horizontal bar | `charts().collectionsByEmployee` | Top 10 | `chartEmptyMsg` |
| Top 10 Dealers | Horizontal bar | `charts().salesByDealer` | Top 10 | `chartEmptyMsg` |
| Monthly Sales Trend | Line (filled) | `charts().salesTrend` | 30 months | `trendEmptyMsg` if <2 points |
| Collections Trend | Line (filled) | `charts().collectionsTrend` | 30 months | `trendEmptyMsg` |
| Outstanding by Dealer | Doughnut | `charts().outstandingByDealer` | Top 8 | Custom empty message |
| Target Distribution | Doughnut | `charts().targetDistribution` | 3 buckets | Custom empty message |
| Employee Contribution | Doughnut | `charts().employeeContribution` | Top 6 | Custom empty message |

**Chart refresh:** Automatic when `DataStoreService.data()` changes (computed signal chain).

**Render delay:** Staggered `renderDelay` input (0–200ms) to avoid layout thrash.

---

## Management Alerts (Sidebar)

**Computed in component:** `managementAlerts()`

| Condition | Message | Type |
|-----------|---------|------|
| `outstanding / totalSales > 0.35` | Outstanding exceeds 35% of sales | warn |
| `collections / totalSales < 0.8` | Collection rate below 80% | danger |
| else if sales > 0 | Collection rate healthy | success |
| `avgTargetAchievement < 80` | Team below 80% target | warn |

---

## Top Employees Table

| Column | Source |
|--------|--------|
| Rank | `employee.rank` + medal emoji |
| Employee | Link to `/employees/:id` |
| Sales | `employee.totalSales` |
| Target | `employee.targetAchievement` % + progress bar |

**Data:** `topEmployeesTable()` — first 6 from `snapshot().employees`

---

## Collection Priorities

**Data:** `collectionPriorities()` — top 6 dealers by outstanding, with links to `/dealers/:name`

---

## Dependencies

```
DashboardComponent
  ├── DataStoreService.hasData()
  ├── AnalyticsService.snapshot / metrics / charts / salesTrendMeta / collectionPriorities
  ├── ReviewContextService (banner)
  ├── MetricCardComponent
  ├── ChartComponent
  ├── EmptyStateComponent
  ├── ReviewContextBannerComponent
  └── DealerLabelPipe
```

---

## Refresh Logic

1. User uploads workbook → `confirmGenerate()` → `setData()`
2. `AnalyticsService.snapshot` computed re-runs `buildAnalyticsSnapshot()`
3. Dashboard reads updated signals — no manual refresh needed
4. `ChangeDetectionStrategy.OnPush` — relies on signal updates
