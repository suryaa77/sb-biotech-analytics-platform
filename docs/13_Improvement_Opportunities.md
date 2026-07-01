# 13 — Improvement Opportunities

Recommendations for future work. **Not implemented** — documentation only.

---

## High Priority

### 1. Remove or Wire Orphan Pages
Either register routes for `processing-summary`, `data-grid`, `export`, `collections`, `stock-position`, `ai-assistant` — or delete the dead code.

**Impact:** Reduces confusion, smaller mental model for new engineers.

### 2. Persist Quarterly Data
Use `IndexedDB` or `sessionStorage` to survive page refresh, matching aging module behavior.

**Impact:** Critical for management meetings — users won't lose data on accidental refresh.

### 3. Fix Settings ↔ Data Grid Loop
Either restore `/data-grid` route or remove the broken link from Settings.

### 4. Consolidate Alert Logic
Extract `managementAlerts` and `insightCards` generation into a shared `InsightBuilder` util used by dashboard and executive summary.

**Impact:** Single source of truth for alert thresholds.

---

## Medium Priority

### 5. Split ExcelService
Separate into:
- `WorkbookReaderService` (raw I/O)
- `SalesParserService` (quarterly rows)
- `AgingParserService` (aging rows)
- `WorkbookExporterService` (export)

**Impact:** Easier testing and maintenance of parser logic.

### 6. Apply FilterUiService to Analytics
Either wire filters into `buildAnalyticsSnapshot` or remove unused filter UI from orphan pages.

### 7. Route Guards for Empty State
Optional `CanActivate` that redirects to appropriate upload page when `!hasData()` for quarterly routes.

### 8. Remove `/upload` Alias
After communicating to users, remove legacy redirect to force canonical URLs.

### 9. Processing Summary Route
Register `/processing-summary` or embed import diagnostics in quarterly upload preview — data already exists in `AppData.processingSummary`.

---

## Lower Priority

### 10. Unit Tests for Analytics Builders
Add tests for `buildAnalyticsSnapshot` with fixture `AppData` — catch regressions in Total Sales, rankings, trends.

### 11. E2E Upload Tests
Playwright/Cypress: upload template workbook → verify dashboard KPIs.

### 12. Unify Risk Classification
Align dealer risk thresholds between quarterly dashboard (₹30k/₹1L) and aging module (`classifyDealerRisk`).

### 13. Environment Configuration
Add `environment.ts` for feature flags (e.g. enable AI assistant, enable stock module) even without backend.

### 14. Chunk Preloading
Preload dashboard chunk after successful upload for faster navigation.

### 15. Mapping Versioning
Version `localStorage` mappings — invalidate when template structure changes.

---

## Architecture Evolution Options

```mermaid
flowchart LR
    subgraph Current
        Excel[Excel Upload] --> Memory[In-Memory Store]
        Memory --> Analytics[Client Analytics]
    end

    subgraph FutureA["Option A: Persist"]
        Excel --> IDB[IndexedDB]
        IDB --> Analytics
    end

    subgraph FutureB["Option B: Backend"]
        Excel --> API[REST API]
        API --> DB[(Database)]
        DB --> Analytics
    end
```

| Option | Pros | Cons |
|--------|------|------|
| **A: Client persist** | No backend; survives refresh | Large workbooks in browser storage |
| **B: Backend API** | Multi-user, audit trail, scheduled imports | Infrastructure cost, auth needed |
| **Current** | Simple deploy (Vercel static) | Data loss on refresh |

---

## Code Quality Improvements

| Area | Suggestion |
|------|------------|
| `AgingReviewService` | Split into state, validation, persistence facades |
| Component size | Break `aging-review.component.html` into sub-components |
| Type safety | Add `transactionType` to `SalesRow` interface formally |
| Error boundaries | Global error handler for parse failures |
| Accessibility | Audit virtual scroll grid keyboard navigation |

---

## Documentation Maintenance

This `/docs` folder should be updated when:
- Routes change
- New upload categories added
- Business rules change (e.g. voucher type logic)
- Orphan pages are removed or wired

Consider linking docs from `README.md` for onboarding.

---

## Quick Wins (< 1 day each)

1. Add `/processing-summary` route
2. Remove broken data-grid link from Settings
3. Document localStorage mapping reset in Settings UI
4. Add `transactionType` field to `SalesRow` TypeScript interface
5. Delete confirmed-dead feature folders after team approval
