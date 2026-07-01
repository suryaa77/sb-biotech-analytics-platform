import {
  buildColumnSignature,
  isSavedMappingCompatible,
  isStableColumnName,
} from './mapping-stability.utils';
import { ColumnMappingConfig } from '../models/mapping.models';

describe('mapping-stability.utils', () => {
  const stableColumns = ['Date', 'Column 2', 'Column 3', 'Vch Type', 'Vch No.', 'Debit', 'Credit'];

  it('treats template headers as stable', () => {
    expect(isStableColumnName('Date')).toBe(true);
    expect(isStableColumnName('Vch Type')).toBe(true);
    expect(isStableColumnName('Credit')).toBe(true);
    expect(isStableColumnName('Column 2')).toBe(true);
  });

  it('rejects dynamic data values used as column names', () => {
    expect(isStableColumnName('141020.00')).toBe(false);
    expect(isStableColumnName('RK AQUA FEEDS AND NEEDS, MACHILIPATNAM')).toBe(false);
    expect(isStableColumnName('02-Apr-26')).toBe(false);
    expect(isStableColumnName('SBB2/26-27')).toBe(false);
  });

  it('invalidates saved mapping when header row changes', () => {
    const saved: ColumnMappingConfig = {
      sheetName: 'SALE',
      headerRowIndex: 2,
      fields: { sales: '141020.00' },
    };
    expect(isSavedMappingCompatible(saved, stableColumns, 'SALE', 1)).toBe(false);
  });

  it('invalidates saved mapping with dynamic column names', () => {
    const saved: ColumnMappingConfig = {
      sheetName: 'SALE',
      headerRowIndex: 1,
      fields: {
        dealerName: 'RK AQUA FEEDS AND NEEDS, MACHILIPATNAM',
        sales: 'Credit',
      },
    };
    expect(isSavedMappingCompatible(saved, stableColumns, 'SALE', 1)).toBe(false);
  });

  it('accepts compatible stable saved mapping', () => {
    const saved: ColumnMappingConfig = {
      sheetName: 'SALE',
      headerRowIndex: 1,
      columnSignature: buildColumnSignature(stableColumns),
      fields: {
        date: 'Date',
        dealerName: 'Column 2',
        transactionType: 'Vch Type',
        sales: 'Credit',
      },
    };
    expect(isSavedMappingCompatible(saved, stableColumns, 'SALE', 1)).toBe(true);
  });

  it('invalidates when column signature changes', () => {
    const saved: ColumnMappingConfig = {
      sheetName: 'SALE',
      headerRowIndex: 1,
      columnSignature: buildColumnSignature(['Date', 'Debit']),
      fields: { sales: 'Debit' },
    };
    expect(isSavedMappingCompatible(saved, stableColumns, 'SALE', 1)).toBe(false);
  });
});
