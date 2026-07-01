import { MappingService } from './mapping.service';
import { buildColumnSignature } from '../utils/mapping-stability.utils';

describe('MappingService', () => {
  let service: MappingService;
  const stableColumns = ['Date', 'Column 2', 'Column 3', 'Vch Type', 'Vch No.', 'Debit', 'Credit'];

  beforeEach(() => {
    localStorage.clear();
    service = new MappingService();
  });

  it('resolveMapping regenerates when saved mapping uses dynamic column names', () => {
    service.saveMapping('sales', {
      sheetName: 'SALE',
      headerRowIndex: 2,
      fields: {
        dealerName: 'RK AQUA FEEDS AND NEEDS, MACHILIPATNAM',
        sales: '141020.00',
        transactionType: 'Sales',
      },
    });

    const resolved = service.resolveMapping('sales', stableColumns, 'SALE', 1);
    expect(resolved.headerRowIndex).toBe(1);
    expect(resolved.fields['dealerName']).toBe('Column 2');
    expect(resolved.fields['sales']).toBe('Debit');
    expect(localStorage.getItem('aqua-column-mappings')).not.toContain('141020.00');
  });

  it('resolveMapping restores compatible stable saved mapping', () => {
    const signature = buildColumnSignature(stableColumns);
    service.saveMapping(
      'sales',
      {
        sheetName: 'SALE',
        headerRowIndex: 1,
        columnSignature: signature,
        fields: {
          date: 'Date',
          dealerName: 'Column 2',
          transactionType: 'Vch Type',
          sales: 'Credit',
        },
      },
      stableColumns
    );

    const resolved = service.resolveMapping('sales', stableColumns, 'SALE', 1);
    expect(resolved.fields['sales']).toBe('Credit');
    expect(resolved.fields['dealerName']).toBe('Column 2');
  });

  it('applies positional fallbacks for COLLECTION sheet (Column C = employee)', () => {
    const columns = ['Date', 'Particulars', 'Column 3', 'Vch Type', 'Vch No.', 'Debit', 'Credit'];
    const resolved = service.resolveMapping('collections', columns, 'COLLECTION', 1);
    expect(resolved.fields['date']).toBe('Date');
    expect(resolved.fields['dealerName']).toBe('Particulars');
    expect(resolved.fields['employeeCode']).toBe('Column 3');
    expect(resolved.fields['transactionType']).toBe('Vch Type');
    expect(resolved.fields['collections']).toBe('Credit');
  });

  it('maps TARGETS sheet to active quarter column from workbook name', () => {
    const columns = ['EMPLOYEE', 'Q1', 'Q2', 'Q3', 'Q4'];
    const resolved = service.resolveMapping('targets', columns, 'TARGESTS', 0, '2Q26.xlsx');
    expect(resolved.fields['employeeCode']).toBe('EMPLOYEE');
    expect(resolved.fields['target']).toBe('Q2');
    expect(resolved.targetQuarter).toBe(2);
  });

  it('overrides stale saved Q1 mapping when workbook is 2Q26', () => {
    const columns = ['EMPLOYEE', 'Q1', 'Q2', 'Q3', 'Q4'];
    const signature = buildColumnSignature(columns);
    service.saveMapping(
      'targets',
      {
        sheetName: 'TARGESTS',
        headerRowIndex: 0,
        columnSignature: signature,
        fields: { employeeCode: 'EMPLOYEE', employeeName: '', target: 'Q1' },
        targetQuarter: 1,
      },
      columns
    );
    const resolved = service.resolveMapping('targets', columns, 'TARGESTS', 0, '2Q26.xlsx');
    expect(resolved.fields['target']).toBe('Q2');
    expect(resolved.targetQuarter).toBe(2);
  });
});
