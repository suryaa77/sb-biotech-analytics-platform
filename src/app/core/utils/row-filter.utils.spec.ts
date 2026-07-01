import { isSummaryRow, filterBusinessRows, matchesEmployee } from './row-filter.utils';

describe('row-filter.utils', () => {
  it('flags SALE: subtotal dealer rows', () => {
    expect(isSummaryRow({ dealerName: 'SALE: 6353359/-' })).toBe(true);
    expect(isSummaryRow({ dealerName: 'COLLECTION: 3332357/-' })).toBe(true);
  });

  it('flags grand total rows', () => {
    expect(isSummaryRow({ dealerName: 'Grand Total' })).toBe(true);
    expect(isSummaryRow({ employeeName: 'TOTAL' })).toBe(true);
  });

  it('keeps employee-code-only rows (TARGETS sheet)', () => {
    expect(isSummaryRow({ employeeCode: 'PSM', employeeName: '' })).toBe(false);
  });

  it('filters summary rows from arrays', () => {
    const rows = filterBusinessRows([
      { dealerName: 'ABC', employeeName: 'VAM', employeeCode: '', sales: 1, collections: 0, outstanding: 0, date: '', area: '', id: '1', target: 0 },
      { dealerName: 'SALE: 100/-', employeeName: '', employeeCode: '', sales: 100, collections: 0, outstanding: 0, date: '', area: '', id: '2', target: 0 },
    ]);
    expect(rows.length).toBe(1);
    expect(rows[0].dealerName).toBe('ABC');
  });

  it('matches employees by name when codes collide', () => {
    const row = { employeeCode: 'PSM', employeeName: 'VAM' };
    expect(matchesEmployee(row, { employeeCode: 'PSM', employeeName: 'VAM', rank: 1, totalSales: 0, totalCollections: 0, salesTarget: 0, targetAchievement: 0 })).toBe(true);
    expect(matchesEmployee(row, { employeeCode: 'PSM', employeeName: 'CHA', rank: 2, totalSales: 0, totalCollections: 0, salesTarget: 0, targetAchievement: 0 })).toBe(false);
  });
});
