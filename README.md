# SB BIOTECH Analytics Platform

A business analytics dashboard built with Angular for tracking:

- Sales
- Collections
- Employee Performance
- Dealer Performance
- Aging Analysis
- Stock Position

The application allows users to upload Excel files, map columns, process data, and view analytics through dashboards and reports.

---

## Tech Stack

- Angular
- TypeScript
- Angular Material
- SCSS
- Chart.js
- XLSX

---

## Run Locally

Install dependencies:

```bash
npm install
```

Start development server:

```bash
npm start
```

Application URL:

```text
http://localhost:4200
```

---

## Project Structure

```text
src/app

core/
├── services/      # Business logic
├── models/        # Interfaces & types
├── utils/         # Helper functions

features/
├── dashboard/
├── upload/
├── processing-summary/
├── employee-performance/
├── dealer-performance/
├── collections/
├── aging-analysis/
├── stock-position/
├── reports/
├── insights/
└── settings/

shared/
├── components/
└── pipes/

layout/
└── main-layout/
```

---

## Important Files

### Analytics Logic

```text
src/app/core/services/analytics.service.ts
```

Handles:

- KPI calculations
- Dashboard metrics
- Employee rankings
- Dealer rankings
- Aging calculations

### Excel Processing

```text
src/app/core/services/excel.service.ts
```

Handles:

- Reading Excel files
- Header detection
- Worksheet parsing

### Column Mapping

```text
src/app/core/services/mapping.service.ts
```

Handles:

- Dynamic column mapping
- Mapping validation
- Mapping persistence

---

## Branch Strategy

### develop

Main development branch.

All new work should be done here.

### main

Stable release branch.

Changes should come through Pull Requests.

Workflow:

```text
feature branch
      ↓
   develop
      ↓
     main
```

---

## Before Pushing Changes

Make sure:

```bash
npm run build
```

runs successfully.

Test:

- Dashboard
- Upload Flow
- Processing Summary
- Reports

---

## Notes for Developers

- Do not change KPI formulas without approval.
- Do not change Excel parsing logic unless required.
- UI changes should follow existing Angular Material patterns.
- Keep business logic inside services, not components.

---

## Maintainer

SB BIOTECH Analytics Platform

Repository Owner:
Surya Saketh Varma
