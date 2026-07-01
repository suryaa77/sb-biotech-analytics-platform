import {
  findQuarterTargetColumn,
  hasQuarterlyTargetColumns,
  parseQuarterFromReviewLabel,
  parseQuarterFromWorkbookName,
  resolveActiveTargetQuarter,
} from './quarter.utils';

describe('quarter.utils', () => {
  const targetColumns = ['EMPLOYEE', 'Q1', 'Q2', 'Q3', 'Q4'];

  it('detects quarterly target columns', () => {
    expect(hasQuarterlyTargetColumns(targetColumns)).toBe(true);
    expect(hasQuarterlyTargetColumns(['Employee', 'Target'])).toBe(false);
  });

  it('parses quarter from workbook filename', () => {
    expect(parseQuarterFromWorkbookName('2Q26.xlsx')).toBe(2);
    expect(parseQuarterFromWorkbookName('1Q2026.xlsx')).toBe(1);
    expect(parseQuarterFromWorkbookName('SB_3Q26_review.xlsx')).toBe(3);
    expect(parseQuarterFromWorkbookName('Q4_FY26.xlsx')).toBe(4);
    expect(parseQuarterFromWorkbookName('annual.xlsx')).toBeNull();
  });

  it('resolves Q2 column for 2Q26 workbook', () => {
    const quarter = resolveActiveTargetQuarter({ workbookName: '2Q26.xlsx' });
    expect(quarter).toBe(2);
    expect(findQuarterTargetColumn(targetColumns, quarter!)).toBe('Q2');
  });

  it('falls back to review quarter label', () => {
    expect(parseQuarterFromReviewLabel('Q2')).toBe(2);
  });
});
