import { SheetDetectionService } from './sheet-detection.service';

describe('SheetDetectionService', () => {
  let service: SheetDetectionService;

  beforeEach(() => {
    service = new SheetDetectionService();
  });

  it('normalizes sheet names ignoring case, spaces, underscores, hyphens', () => {
    expect(service.normalizeSheetName('Sales Report')).toBe('salesreport');
    expect(service.normalizeSheetName('sales_report')).toBe('salesreport');
    expect(service.normalizeSheetName('SALES-REPORT')).toBe('salesreport');
    expect(service.normalizeSheetName('  SALE  ')).toBe('sale');
  });

  it('maps common sales sheet aliases', () => {
    expect(service.matchSheetToCategory('SALE')).toBe('sales');
    expect(service.matchSheetToCategory('Sales Register')).toBe('sales');
    expect(service.matchSheetToCategory('sales report')).toBe('sales');
  });

  it('maps collections aliases including receipt variants', () => {
    expect(service.matchSheetToCategory('COLLECTION')).toBe('collections');
    expect(service.matchSheetToCategory('Receipts')).toBe('collections');
    expect(service.matchSheetToCategory('Recovery')).toBe('collections');
  });

  it('maps targets including TARGESTS typo alias', () => {
    expect(service.matchSheetToCategory('TARGETS')).toBe('targets');
    expect(service.matchSheetToCategory('TARGESTS')).toBe('targets');
    expect(service.matchSheetToCategory('Employee Targets')).toBe('targets');
  });

  it('maps optional stock and aging sheets', () => {
    expect(service.matchSheetToCategory('STOCK')).toBe('stock');
    expect(service.matchSheetToCategory('Inventory')).toBe('stock');
    expect(service.matchSheetToCategory('Aging Analysis')).toBe('aging');
    expect(service.matchSheetToCategory('Receivables')).toBe('aging');
  });

  it('returns null for unrelated sheet names', () => {
    expect(service.matchSheetToCategory('Summary')).toBeNull();
    expect(service.matchSheetToCategory('Notes')).toBeNull();
  });
});
