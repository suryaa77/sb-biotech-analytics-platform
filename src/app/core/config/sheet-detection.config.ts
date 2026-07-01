import { FileCategory } from '../models/mapping.models';

/** Normalized sheet-name aliases → business module. */
export const SHEET_CATEGORY_ALIASES: Record<FileCategory, string[]> = {
  sales: [
    'sale',
    'sales',
    'salesregister',
    'salesreport',
    'salesregisterreport',
  ],
  collections: [
    'collection',
    'collections',
    'receipt',
    'receipts',
    'recovery',
    'collectionregister',
  ],
  targets: [
    'targets',
    'targests',
    'employeetargets',
    'salestargets',
    'target',
    'employeetarget',
  ],
  stock: ['stock', 'stockposition', 'inventory', 'stockreport'],
  aging: ['aging', 'aginganalysis', 'outstanding', 'receivables', 'ageing'],
};

export const REQUIRED_WORKBOOK_CATEGORIES: FileCategory[] = [
  'sales',
  'collections',
  'targets',
];

export const OPTIONAL_WORKBOOK_CATEGORIES: FileCategory[] = ['aging'];

export const ALL_WORKBOOK_CATEGORIES: FileCategory[] = [
  ...REQUIRED_WORKBOOK_CATEGORIES,
  ...OPTIONAL_WORKBOOK_CATEGORIES,
];
