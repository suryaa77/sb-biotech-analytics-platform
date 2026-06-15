const XLSX = require('xlsx');
const path = require('path');

const sales = [
  { Date: '2026-06-01', EmployeeCode: 'E001', EmployeeName: 'Ravi Kumar', DealerName: 'Aqua Traders', Area: 'North', Sales: 125000, Collections: 100000, Outstanding: 25000, Target: 150000 },
  { Date: '2026-06-02', EmployeeCode: 'E002', EmployeeName: 'Priya Sharma', DealerName: 'Blue Wave Distributors', Area: 'South', Sales: 98000, Collections: 98000, Outstanding: 0, Target: 120000 },
  { Date: '2026-06-03', EmployeeCode: 'E001', EmployeeName: 'Ravi Kumar', DealerName: 'Coastal Aqua', Area: 'East', Sales: 156000, Collections: 120000, Outstanding: 36000, Target: 150000 },
  { Date: '2026-06-04', EmployeeCode: 'E003', EmployeeName: 'Amit Patel', DealerName: 'Fresh Fish Mart', Area: 'West', Sales: 87000, Collections: 60000, Outstanding: 27000, Target: 100000 },
  { Date: '2026-06-05', EmployeeCode: 'E002', EmployeeName: 'Priya Sharma', DealerName: 'Ocean Supplies', Area: 'South', Sales: 112000, Collections: 90000, Outstanding: 22000, Target: 120000 },
  { Date: '2026-06-06', EmployeeCode: 'E004', EmployeeName: 'Sneha Reddy', DealerName: 'Aqua Traders', Area: 'North', Sales: 65000, Collections: 45000, Outstanding: 20000, Target: 80000 },
  { Date: '2026-06-07', EmployeeCode: 'E003', EmployeeName: 'Amit Patel', DealerName: 'Bay Area Dealers', Area: 'West', Sales: 143000, Collections: 100000, Outstanding: 43000, Target: 100000 },
  { Date: '2026-06-08', EmployeeCode: 'E001', EmployeeName: 'Ravi Kumar', DealerName: 'Blue Wave Distributors', Area: 'South', Sales: 178000, Collections: 150000, Outstanding: 28000, Target: 150000 },
  { Date: '2026-06-09', EmployeeCode: 'E004', EmployeeName: 'Sneha Reddy', DealerName: 'Harbor Aqua', Area: 'East', Sales: 54000, Collections: 30000, Outstanding: 24000, Target: 80000 },
  { Date: '2026-06-10', EmployeeCode: 'E002', EmployeeName: 'Priya Sharma', DealerName: 'Coastal Aqua', Area: 'East', Sales: 134000, Collections: 110000, Outstanding: 24000, Target: 120000 },
];

const stock = [
  { Product: 'Tilapia Feed 25kg', OpeningStock: 500, ReceivedStock: 200, SoldStock: 350, ClosingStock: 350 },
  { Product: 'Shrimp Pellets 20kg', OpeningStock: 300, ReceivedStock: 150, SoldStock: 280, ClosingStock: 170 },
  { Product: 'Pond Probiotic 5L', OpeningStock: 120, ReceivedStock: 80, SoldStock: 0, ClosingStock: 200 },
  { Product: 'Aqua Mineral Mix 10kg', OpeningStock: 200, ReceivedStock: 100, SoldStock: 45, ClosingStock: 255 },
  { Product: 'Fish Net Large', OpeningStock: 50, ReceivedStock: 20, SoldStock: 48, ClosingStock: 22 },
  { Product: 'Water Test Kit', OpeningStock: 80, ReceivedStock: 40, SoldStock: 75, ClosingStock: 45 },
];

const aging = [
  { DealerName: 'Aqua Traders', InvoiceNo: 'INV-1001', InvoiceDate: '2026-03-15', Amount: 25000, DaysOutstanding: 92 },
  { DealerName: 'Coastal Aqua', InvoiceNo: 'INV-1002', InvoiceDate: '2026-04-20', Amount: 36000, DaysOutstanding: 56 },
  { DealerName: 'Fresh Fish Mart', InvoiceNo: 'INV-1003', InvoiceDate: '2026-05-10', Amount: 27000, DaysOutstanding: 36 },
  { DealerName: 'Bay Area Dealers', InvoiceNo: 'INV-1004', InvoiceDate: '2026-02-01', Amount: 43000, DaysOutstanding: 134 },
  { DealerName: 'Harbor Aqua', InvoiceNo: 'INV-1005', InvoiceDate: '2026-05-25', Amount: 24000, DaysOutstanding: 21 },
  { DealerName: 'Ocean Supplies', InvoiceNo: 'INV-1006', InvoiceDate: '2026-04-05', Amount: 22000, DaysOutstanding: 71 },
];

const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sales), 'Sales');
XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(stock), 'Stock');
XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(aging), 'Aging');

const outPath = path.join(__dirname, '..', 'public', 'sample-aqua-data.xlsx');
XLSX.writeFile(wb, outPath);
console.log('Created', outPath);
