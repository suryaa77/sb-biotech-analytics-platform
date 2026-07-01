# 06 — Business Logic

All calculations run client-side. Primary builder: `core/analytics/build-analytics-snapshot.ts`.

---

## Total Sales

| | |
|---|---|
| **Formula** | `Σ row.sales` for all `SalesRow` where `!isSummaryRow(row)` |
| **Source** | Parsed from SALE sheet; amount from mapped column or Column G fallback |
| **Filter** | Only rows where voucher type (Column D) = `"Sales"` when transaction types are present |
| **Excludes** | Credit Notes, summary rows (`SALE: xxxxx/-`), blank dealer/employee rows |
| **File** | `excel.service.ts` → `parseCategoryRows()` + `sales-transaction.utils.ts` |
| **Aggregation** | `buildAnalyticsSnapshot()` line 132: `totalSales += row.sales` |
| **Dashboard** | `metrics().totalSales` |

---

## Total Collections

| | |
|---|---|
| **Formula** | `Σ row.collections` (same row filter as sales) |
| **Source** | COLLECTION sheet and/or Credit column on SALE sheet |
| **Aggregation** | `buildAnalyticsSnapshot()` line 133 |
| **Edge case** | Collection-only rows (no matching sales row) appended with `sales: 0` |

---

## Outstanding

| | |
|---|---|
| **Per-row formula** | `max(0, sales - collections)` after merge |
| **Total** | `Σ row.outstanding` |
| **File** | `excel.service.ts` → `mergeSalesAndCollections()` |
| **Assumption** | Outstanding is derived, not read from a dedicated column (unless mapped) |

---

## Target Achievement %

| | |
|---|---|
| **Per employee** | `(totalSales / target) × 100` if target > 0, else 0 |
| **Target source** | TARGETS sheet merged by employee code/name; `Math.max` if multiple targets |
| **Team average (dashboard)** | `Σ targetAchievement / employeeCount` |
| **Status buckets** | ≥100% Achieved; 70–99% On Track; <70% Below |
| **File** | `build-analytics-snapshot.ts` lines 208, 248–255 |

---

## Collection %

| | |
|---|---|
| **Dashboard KPI** | `(totalCollections / totalSales) × 100` if totalSales > 0 |
| **Per dealer** | `(totalCollections / totalSales) × 100` |
| **Per employee profile** | Same formula on employee totals |
| **Alert threshold** | Dashboard warns if < 80% |

---

## Employee Ranking

| | |
|---|---|
| **Sort key** | `totalSales` descending |
| **Rank** | 1-based index after sort |
| **Medals** | 🥇🥈🥉 for ranks 1–3 (dashboard UI only) |
| **File** | `build-analytics-snapshot.ts` lines 201–213 |

---

## Dealer Ranking

| | |
|---|---|
| **Sort key** | `totalSales` descending (dealers list) |
| **Collection priorities** | Sorted by `outstandingAmount` descending, top 6 |
| **Assigned employee** | Employee with most transactions for that dealer |
| **Risk status** | High: outstanding > ₹1,00,000; Medium: > ₹30,000; else Low |

---

## Monthly / Sales Trend

| | |
|---|---|
| **Grouping** | `row.date.slice(0, 7)` → `YYYY-MM` |
| **Sales trend** | Sum of `row.sales` per month |
| **Collections trend** | Sum of `row.collections` per month |
| **Chart limit** | Top 30 months by date order |
| **Trend meta** | Compares first half vs second half of trend points for ↑/↓ % |
| **Empty message** | Shown when < 2 data points |

---

## Target Distribution (Doughnut)

| | |
|---|---|
| **Buckets** | Target Achieved (≥100%), On Track (70–99%), Below Target (<70%) |
| **Values** | Count of employees in each bucket |

---

## Employee Contribution %

| | |
|---|---|
| **Formula** | `(employee.totalSales / totalSales) × 100` |
| **Limit** | Top 6 employees |

---

## Aging Buckets (Dashboard)

| | |
|---|---|
| **Buckets** | 0–30, 31–60, 61–90, 90+ days |
| **Source** | `AppData.aging` if present; else synthetic from sales outstanding (45 days default) |
| **Formula** | Sum `amount` per bucket by `daysOutstanding` |

---

## High-Risk Dealers (Dashboard)

| | |
|---|---|
| **Criteria** | Aging rows with `daysOutstanding > 90` |
| **Aggregation** | Sum amount per dealer, top 10 |

---

## Stock Insights

| | |
|---|---|
| **Dead stock** | `soldStock === 0 && closingStock > 0` |
| **Fast moving** | Top 5 by turnover ratio: `soldStock / (openingStock + receivedStock)` |
| **Slow moving** | `soldStock > 0 && turnover < 0.2`, bottom 5 |

---

## Aging Analytics (Separate Module)

**Builder:** `core/analytics/build-aging-analytics.ts`

| Metric | Formula |
|--------|---------|
| Total outstanding | `Σ agingRow.amount` |
| Avg aging days | `Σ daysOutstanding / rowCount` |
| Overdue 90+ | Rows where `daysOutstanding > 90` |
| Collection efficiency | `(totalCollections / totalSales) × 100` from sales context |
| Dealer risk | `classifyDealerRisk()` — outstanding, max days, overdue count, dealer sales |
| Recovery priority | `priorityForDays()` — Critical/High/Medium/Low by day thresholds |
| Executive summary | Narrative bullets from bucket %, top 3 employees, top region, top 10 dealers |

---

## Summary Row Detection

**File:** `core/utils/row-filter.utils.ts`

Rows excluded when dealer or employee label matches:
- `SALE:`, `COLLECTION:`, `OUTSTANDING:` prefixes
- `TOTAL`, `GRAND TOTAL`, `SUBTOTAL`
- Numeric-only labels (e.g. `6353359/-`)
- Empty dealer AND empty employee

---

## Voucher Type Logic (SALE Sheet)

**File:** `core/utils/sales-transaction.utils.ts`

| Type | Contributes to sales? |
|------|----------------------|
| `Sales` | Yes — full amount from Column G |
| `Credit Note` | No — amount set to 0, row excluded if no collections |
| Other types | No (when voucher types detected in sheet) |
| No types in sheet | Legacy mode — all amounts count (backward compatible) |

---

## Review Context Derivation

**File:** `core/utils/date-utils.ts` → `buildReviewContext()`

- Scans all sales row dates
- Determines quarter (e.g. Q2 FY2026), start/end dates, review period label
- Flags mixed quarters/years if dates span boundaries

---

## Edge Cases

| Scenario | Behavior |
|----------|----------|
| No sales data | Empty states on all pages; `hasData()` false |
| Single month of data | Trend charts show empty-state message |
| Duplicate employee codes | Matched by name when codes collide (`matchesEmployee`) |
| Missing targets | `targetAchievement = 0` |
| Credit notes in SALE sheet | Excluded from Total Sales (when types present) |
| Blank rows in Excel | Skipped during `buildFromHeader`; does not stop parsing |
| Page refresh | All quarterly data lost (in-memory only) |
