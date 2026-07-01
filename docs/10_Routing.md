# 10 — Routing

**File:** `src/app/app.routes.ts`  
**Bootstrap:** `app.config.ts` → `provideRouter(routes)`  
**Shell:** `MainLayoutComponent` wraps all child routes

---

## Route Table

| Path | Type | Target | Lazy Component |
|------|------|--------|----------------|
| `/` | redirect | `/dashboard` | — |
| `/dashboard` | route | Dashboard | `DashboardComponent` |
| `/employees` | route | Employee list | `EmployeePerformanceComponent` |
| `/employees/:id` | route | Employee profile | `EmployeeProfileComponent` |
| `/dealers` | route | Dealer list | `DealerPerformanceComponent` |
| `/dealers/:name` | route | Dealer profile | `DealerProfileComponent` |
| `/targets` | route | Target achievement | `TargetAchievementComponent` |
| `/executive-summary` | route | Executive briefing | `InsightsComponent` |
| `/reports` | route | PDF exports | `ReportsComponent` |
| `/quarterly/upload` | route | Quarterly upload | `QuarterlyUploadComponent` |
| `/aging/upload` | route | Aging upload | `AgingUploadComponent` |
| `/aging/review` | route | Aging review grid | `AgingReviewComponent` |
| `/aging/analytics` | route | Aging analytics | `AgingAnalysisComponent` |
| `/settings` | route | Settings | `SettingsComponent` |
| `/upload` | redirect | `/quarterly/upload` | — |
| `/quarterly/import` | redirect | `/quarterly/upload` | — |
| `/aging` | redirect | `/aging/review` | — |
| `/collections` | redirect | `/dealers` | — |
| `/stock` | redirect | `/dashboard` | — |
| `/insights` | redirect | `/executive-summary` | — |
| `/ai` | redirect | `/executive-summary` | — |
| `/summary` | redirect | `/dashboard` | — |
| `/export` | redirect | `/reports` | — |
| `/data-grid` | redirect | `/settings` | — |
| `/**` | wildcard | `/dashboard` | — |

---

## Lazy Loading

All feature components use Angular `loadComponent()`:

```typescript
{
  path: 'dashboard',
  loadComponent: () =>
    import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
}
```

Each route loads its own JS chunk (visible in build output as `*-component.js` lazy chunks).

---

## Guards & Resolvers

| Type | Status |
|------|--------|
| `CanActivate` guards | **None** |
| `CanDeactivate` guards | **None** |
| `ResolveFn` resolvers | **None** |
| `HttpInterceptor` | **None** (no HttpClient) |

**Note:** `WorkbookWorkflowGuardService` is a **service**, not an Angular route guard. It runs inside upload components before parsing.

---

## Layout Structure

```mermaid
flowchart TB
    App[AppComponent router-outlet]
    App --> Layout[MainLayoutComponent]
    Layout --> Sidebar[Sidebar Nav]
    Layout --> Header[GlobalHeaderComponent]
    Layout --> Outlet[router-outlet Feature Page]
```

- **Presentation mode:** Sidebar and header hidden; minimal banner shown
- **Escape key:** Exits presentation mode

---

## Navigation Sources

| Source | Links To |
|--------|----------|
| Sidebar (`main-layout`) | 10 nav items (see Page Guide) |
| Global header menu | `/quarterly/upload`, `/aging/upload` |
| User menu | `/settings`, theme toggle |
| Empty states | Workflow-specific upload routes |
| In-page links | Profile drill-downs, aging review ↔ analytics |
| Legacy redirects | Old URLs → new paths |

---

## Parameter Routes

| Route | Param | Resolution |
|-------|-------|------------|
| `/employees/:id` | `id` | Matched against `employeeCode` OR `employeeName` |
| `/dealers/:name` | `name` | URL-encoded dealer name exact match |

---

## Deployment Routing

**File:** `vercel.json`

```json
{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
```

All paths serve `index.html`; Angular client router handles navigation.

**Base href:** `/` in `index.html`

---

## Navigation Flow Diagram

```mermaid
flowchart TD
    Start[App Load] --> Dash[/dashboard]
    Dash --> Emp[/employees]
    Dash --> Deal[/dealers]
    Dash --> Tgt[/targets]
    Dash --> ES[/executive-summary]
    Dash --> Rpt[/reports]
    Emp --> EProf[/employees/:id]
    Deal --> DProf[/dealers/:name]

    Header[Header Upload Menu] --> QU[/quarterly/upload]
    Header --> AU[/aging/upload]
    QU -->|success| Dash
    AU --> AR[/aging/review]
    AR --> AA[/aging/analytics]

    NoData[Empty State] --> QU
    NoData --> AU
```

---

## Known Routing Issues

| Issue | Details |
|-------|---------|
| `/data-grid` loop | Settings links to `/data-grid` which redirects back to `/settings` |
| Orphan components | 6 feature folders have no live route |
| `/upload` alias | Still exists as redirect; may confuse users/bookmarks |
| No settings in sidebar | Settings only via header user menu |
