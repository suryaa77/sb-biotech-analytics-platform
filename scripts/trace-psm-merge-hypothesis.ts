import * as fs from 'node:fs';
import { ExcelService } from '../src/app/core/services/excel.service.ts';
import { MappingService } from '../src/app/core/services/mapping.service.ts';
import { normalizeDate } from '../src/app/core/utils/date-utils.ts';

async function main() {
const buffer = fs.readFileSync('C:/Users/ksury/Downloads/2Q26.xlsx');
const file = new File([buffer], '2Q26.xlsx', {
  type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
});
const excel = new ExcelService();
const mappingSvc = new MappingService();
const sheets = await excel.parseRawFile(file);

const saleApplied = excel.applyHeaderToSheet(sheets.find((s) => s.name === 'SALE')!);
const colApplied = excel.applyHeaderToSheet(sheets.find((s) => s.name === 'COLLECTION')!);
const saleMapping = mappingSvc.resolveMapping('sales', saleApplied.columns, 'SALE', saleApplied.headerRowIndex);

const excelAny = excel as unknown as {
  parseCategoryRows: (f: unknown, m: unknown, mode: string) => {
    dealerName: string;
    employeeCode: string;
    date: string;
    sales: number;
    collections: number;
  }[];
};

const salesRows = excelAny.parseCategoryRows(
  {
    category: 'sales',
    fileName: 'x',
    uploadedAt: '',
    sheets: [saleApplied],
    selectedSheet: 'SALE',
  },
  saleMapping,
  'sales'
);

const hypCollectionRows = colApplied.rows
  .map((row) => {
    const emp = String(row['Column 3'] ?? '').trim();
    const dealer = String(row['Particulars'] ?? '').trim();
    const date = normalizeDate(row['Date']);
    const amt = parseFloat(String(row['Credit'] ?? '0').replace(/,/g, '')) || 0;
    if (!dealer || !amt) return null;
    return { dealer, emp, date, amt };
  })
  .filter((r): r is NonNullable<typeof r> => r !== null);

const psmCols = hypCollectionRows.filter((r) => r.emp === 'PSM');
console.log(
  'Collection rows with Column 3 = PSM:',
  psmCols.length,
  'sum',
  psmCols.reduce((s, r) => s + r.amt, 0)
);

let dateMatches = 0;
let dealerEmpNoDate = 0;
for (const c of psmCols) {
  const dateHit = salesRows.find(
    (s) => s.employeeCode === 'PSM' && s.dealerName === c.dealer && s.date === c.date
  );
  const dealerHit = salesRows.find((s) => s.employeeCode === 'PSM' && s.dealerName === c.dealer);
  if (dateHit) dateMatches++;
  else if (dealerHit) dealerEmpNoDate++;
}

console.log('PSM collections that would MERGE (same dealer+emp+date):', dateMatches);
console.log('PSM collections same dealer+emp but DATE mismatch:', dealerEmpNoDate);

console.log('\nPSM collection rows (from Column 3):');
for (const r of psmCols) {
  const saleDates = salesRows
    .filter((s) => s.employeeCode === 'PSM' && s.dealerName === r.dealer)
    .map((s) => s.date);
  console.log(
    `${r.dealer.slice(0, 45)} | ₹${r.amt} | coll ${r.date} | sale dates: ${saleDates.join(', ') || 'none'}`
  );
}
}

main();
