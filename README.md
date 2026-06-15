# SB BIOTECH Analytics Platform

A modern Angular web application for SB BIOTECH to analyze Sales, Collections, Stock Position, Aging Analysis, Employee Performance, and Dealer Performance using uploaded Excel files.

**100% frontend — no backend, no database.** All processing happens in the browser.

## Tech Stack

- Angular 19+ (standalone components)
- Angular Material
- SheetJS (xlsx)
- Chart.js
- jsPDF (PDF export)
- Vercel deployment

## Getting Started

```bash
cd aqua-dashboard
npm install
npm start
```

Open http://localhost:4200

## Build

```bash
npm run build
```

Output: `dist/aqua-dashboard/browser`

## Deploy to Vercel

1. Push this repo to GitHub
2. Import project in [Vercel](https://vercel.com)
3. Set **Root Directory** to `aqua-dashboard`
4. Build command: `npm run build`
5. Output directory: `dist/aqua-dashboard/browser`

Or use the Vercel CLI:

```bash
cd aqua-dashboard
npx vercel
```

## Excel File Format

You can upload **multiple separate Excel files** — one per data type. Column names do **not** need to match a fixed template.

### Supported file types

| Type | Example columns in your file |
|------|------------------------------|
| **Sales** | Party Name, Debit, Employee Code, Date |
| **Collections** | Party Name, Credit, Receipt Date |
| **Stock Position** | Product, Opening, Received, Sold |
| **Aging Analysis** | Dealer, Invoice No, Amount, Days |
| **Employee Targets** | Employee Name, Target Amount |

### Upload workflow

1. **Upload Files** — attach one or more Excel files by category
2. **Header Row** — preview the raw Excel as-is, click the real header row (or enter row #), then **Apply Header Row**
3. **Map Columns** — map your columns to business fields (e.g. Party Name → Dealer Name, Debit → Sales Amount)
4. **Preview** — verify the first 20 mapped rows after header + column mapping
5. **Process** — generate dashboards

Works with title rows, merged cells, blank rows, and metadata above the actual headers.

Column mappings are **saved in browser localStorage** and auto-applied on future uploads.

Download the sample template from the **Upload** page for reference.

## Features

- **Excel Upload** — Drag & drop or file picker
- **Dashboard** — KPI cards and charts
- **Employee Performance** — Search, filter, sort
- **Dealer Performance** — Outstanding tracking
- **Aging Analysis** — 0-30, 31-60, 61-90, 90+ day buckets
- **Stock Position** — Dead/slow/fast moving insights
- **Editable Data Grid** — Edit cells, add/delete rows
- **AI Assistant** — Natural language queries (client-side)
- **Export** — Excel, CSV, PDF

## License

MIT
