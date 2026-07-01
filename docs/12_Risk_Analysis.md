# 12 — Risk Analysis

Audit of technical debt, dead code, and potential issues. **No code was modified** for this document.

---

## Dead / Unreachable Code

| Item | Location | Issue |
|------|----------|-------|
| `CollectionsComponent` | `features/collections/` | Route redirects to `/dealers` |
| `StockPositionComponent` | `features/stock-position/` | Route redirects to `/dashboard` |
| `ExportComponent` | `features/export/` | Route redirects to `/reports` |
| `DataGridComponent` | `features/data-grid/` | Route redirects to `/settings` |
| `ProcessingSummaryComponent` | `features/processing-summary/` | **No route registered** |
| `AiAssistantComponent` | `features/ai-assistant/` | Route redirects to `/executive-summary` |
| `features/upload/` folder | Deleted but may leave empty dir | Legacy upload removed |

**Risk:** Future developers may edit orphan components thinking they are live. Bundle may still include some if statically referenced.

---

## Duplicate Business Logic

| Logic | Locations | Risk |
|-------|-----------|------|
| Management alerts | `dashboard.component.ts`, `insights.component.ts` | Thresholds may diverge |
| Collection efficiency | Dashboard, dealer profile, employee profile, insights | Same formula, multiple implementations |
| Target status buckets | `employee-performance`, `target-achievement` | 70%/100% thresholds duplicated |
| Dealer risk classification | `build-analytics-snapshot` (₹30k/₹1L), `aging.utils` (different scale) | Inconsistent risk labels between modules |

---

## Routing Issues

| Issue | Impact |
|-------|--------|
| `/data-grid` ↔ `/settings` loop | Settings "Open Data Grid" button is broken |
| `/upload` alias persists | Users may bookmark old URL; shows quarterly upload after redirect |
| 6 orphan components | Maintenance burden, confusion |
| No route guard for "no data" | Users can navigate to dashboard pages with empty state (handled by UI, not blocked) |

---

## State & Persistence Risks

| Risk | Details |
|------|---------|
| **No quarterly data persistence** | Page refresh loses all uploaded data — users must re-upload |
| **Stale localStorage mappings** | Old column mappings may map wrong columns after template changes |
| **IndexedDB aging vs in-memory sales** | Aging review persists; quarterly data does not — inconsistent UX |
| **Single global AppData** | Aging upload merges into same store as quarterly — partial overlap |

---

## Parser & Data Integrity Risks

| Risk | Details |
|------|---------|
| Header auto-detection | May pick wrong row if metadata rows score higher than real header |
| Column alias collisions | Generic aliases (e.g. "amount") may map to wrong column |
| `FilterUiService` not applied to analytics | Filters exist in UI but don't affect calculations — misleading if wired later |
| Summary row patterns | New Excel subtotal formats may pass through undetected |
| Credit note variants | Unusual voucher type strings may not match `isCreditNoteTransactionType` |

---

## Large / Complex Components

| Component / Service | Concern |
|--------------------|---------|
| `AgingReviewComponent` + template | Very large — grid, bulk actions, mapping panels |
| `AgingReviewService` | Many responsibilities: edit, undo, validate, filter, export, persist |
| `ExcelService` | 680+ lines — parsing, aging, sales, export all in one service |
| `build-analytics-snapshot.ts` | 575 lines — single function does all quarterly analytics |

---

## Circular Dependency Risk

**Current status:** No circular dependencies detected.

Dependency flow is clean: Features → Services → Utils/Models. Analytics builders have no service imports.

---

## Potential Bugs

| Area | Description |
|------|-------------|
| Employee matching | Shared employee codes resolved by name — edge cases with typos |
| Collection merge | Collection row matched to sales by dealer+employee+date — may miss partial matches |
| Aging without quarterly data | Aging analytics uses sales for dealer context — may be empty |
| `parseAmount` always positive | Credit amounts in non-type-filtered legacy workbooks always sum positive |
| Wildcard route `**` | Unknown URLs silently redirect to dashboard — may hide 404s |
| Dev server stale bundle | Route changes require restart — users may see old `/upload` behavior |

---

## Security Considerations

| Area | Status |
|------|--------|
| No authentication | Anyone with URL can use app |
| No server | No injection surface on backend |
| XSS | `AiAssistantService` uses `DomSanitizer` for chat HTML |
| File upload | Client-side only — no server upload risk |
| IndexedDB | Local-only aging data |

---

## Test Coverage Gaps

| Tested | Not Tested |
|--------|------------|
| `sheet-detection.service.spec.ts` | `ExcelService.buildAppData()` |
| `row-filter.utils.spec.ts` | `buildAnalyticsSnapshot()` |
| `sales-transaction.utils.spec.ts` | Upload component integration |
| | End-to-end upload → dashboard flow |
| | Aging review undo/redo |

---

## Technical Debt Summary

```mermaid
pie title Debt Categories
    "Dead code (6 orphan pages)" : 25
    "Duplicate logic" : 20
    "No data persistence" : 20
    "Large monolithic services" : 15
    "Routing inconsistencies" : 10
    "Test gaps" : 10
```
