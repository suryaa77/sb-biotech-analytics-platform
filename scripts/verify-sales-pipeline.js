/**
 * Verifies SALE sheet parsing: only Column D = "Sales" rows sum into Total Sales.
 * Run: node scripts/verify-sales-pipeline.js
 */

function normalizeKey(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function isSalesType(value) {
  const key = normalizeKey(value);
  return key === 'sales' || key === 'sale';
}

function isCreditNoteType(value) {
  const key = normalizeKey(value);
  return key.includes('creditnote') || key === 'salesreturn';
}

function sheetUsesTypes(types) {
  return types.some((t) => isSalesType(t) || isCreditNoteType(t));
}

function salesForRow(type, amount, usesTypes) {
  if (!usesTypes) return amount;
  if (isCreditNoteType(type)) return 0;
  if (isSalesType(type)) return amount;
  return 0;
}

function buildTemplateRows() {
  return [
    ['SB BIOTECH', '', '', '', '', '', ''],
    ['Date', 'Voucher No', 'Party Name', 'Voucher Type', 'Employee Code', 'Employee Name', 'Debit'],
    ['2026-04-01', 'S001', 'ABC Traders', 'Sales', 'E01', 'Ravi', 100000],
    ['2026-04-02', 'S002', 'Blue Wave', 'Sales', 'E02', 'Priya', 80000],
    ['2026-04-03', 'CN01', 'ABC Traders', 'Credit Note', 'E01', 'Ravi', 10000],
    ['2026-04-04', 'S003', 'Coastal Aqua', 'Sales', 'E01', 'Ravi', 50000],
    ['', '', 'SALE: 220000/-', '', '', '', ''],
  ];
}

function parseSaleSheet(rows) {
  const headerIdx = 1;
  const dataRows = rows.slice(headerIdx + 1);
  const types = dataRows.map((r) => String(r[3] ?? '').trim());
  const usesTypes = sheetUsesTypes(types);

  let gross = 0;
  let creditNotes = 0;
  let parsedTotal = 0;
  let parsedCount = 0;

  for (const row of dataRows) {
    const dealer = String(row[2] ?? '').trim();
    if (!dealer || /^SALE\s*:/i.test(dealer)) continue;

    const type = String(row[3] ?? '').trim();
    const amount = Math.abs(Number(row[6]) || 0);

    if (isSalesType(type)) gross += amount;
    if (isCreditNoteType(type)) creditNotes += amount;

    const sales = salesForRow(type, amount, usesTypes);
    if (sales > 0) {
      parsedTotal += sales;
      parsedCount++;
    }
  }

  return { gross, creditNotes, parsedTotal, parsedCount, usesTypes };
}

const result = parseSaleSheet(buildTemplateRows());

console.log('Workbook Gross Sales (expected 230000):', result.gross);
console.log('Workbook Credit Notes (expected 10000):', result.creditNotes);
console.log('Parsed Sales Count (expected 3):', result.parsedCount);
console.log('Parsed Sales Total (expected 230000):', result.parsedTotal);

const ok =
  result.gross === 230000 &&
  result.creditNotes === 10000 &&
  result.parsedTotal === 230000 &&
  result.parsedCount === 3;

if (!ok) {
  console.error('VERIFY FAILED');
  process.exit(1);
}
console.log('VERIFY OK');
