import {
  isCreditNoteTransactionType,
  isSalesTransactionType,
  salesAmountForRow,
  sheetUsesTransactionTypes,
} from './sales-transaction.utils';

describe('sales-transaction.utils', () => {
  it('recognises Sales voucher type', () => {
    expect(isSalesTransactionType('Sales')).toBe(true);
    expect(isSalesTransactionType('SALE')).toBe(true);
    expect(isCreditNoteTransactionType('Sales')).toBe(false);
  });

  it('recognises Credit Note voucher types', () => {
    expect(isCreditNoteTransactionType('Credit Note')).toBe(true);
    expect(isCreditNoteTransactionType('Credit Notes')).toBe(true);
    expect(isCreditNoteTransactionType('Sales Return')).toBe(true);
  });

  it('nets Credit Note rows against Sales when voucher types are used', () => {
    const usesTypes = sheetUsesTransactionTypes(['Sales', 'Credit Note', '']);
    expect(usesTypes).toBe(true);
    expect(salesAmountForRow('Sales', 1000, usesTypes)).toBe(1000);
    expect(salesAmountForRow('Credit Note', 500, usesTypes)).toBe(-500);
    expect(salesAmountForRow('Receipt', 200, usesTypes)).toBe(0);
  });

  it('keeps legacy workbooks without voucher types', () => {
    const usesTypes = sheetUsesTransactionTypes(['', '', '']);
    expect(usesTypes).toBe(false);
    expect(salesAmountForRow('', 1500, usesTypes)).toBe(1500);
  });
});
