import { FileCategoryConfig } from '../models/mapping.models';

export const FILE_CATEGORIES: FileCategoryConfig[] = [
  {
    category: 'sales',
    label: 'Sales',
    description: 'Sales transactions (e.g. Debit, Party Name)',
    icon: 'trending_up',
    fields: [
      { key: 'date', label: 'Date', required: false, type: 'date' },
      { key: 'employeeCode', label: 'Employee Code', required: false, type: 'string' },
      { key: 'employeeName', label: 'Employee Name', required: false, type: 'string' },
      { key: 'dealerName', label: 'Dealer Name', required: true, type: 'string' },
      { key: 'area', label: 'Area / Region', required: false, type: 'string' },
      { key: 'transactionType', label: 'Transaction Type (e.g. Voucher Type)', required: false, type: 'string' },
      { key: 'sales', label: 'Sales Amount (e.g. Debit)', required: true, type: 'number' },
      { key: 'collections', label: 'Collection Amount (e.g. Credit)', required: false, type: 'number' },
    ],
  },
  {
    category: 'collections',
    label: 'Collections',
    description: 'Collection / receipt transactions (e.g. Credit)',
    icon: 'payments',
    fields: [
      { key: 'date', label: 'Date', required: false, type: 'date' },
      { key: 'employeeCode', label: 'Employee Code', required: false, type: 'string' },
      { key: 'employeeName', label: 'Employee Name', required: false, type: 'string' },
      { key: 'dealerName', label: 'Dealer Name', required: true, type: 'string' },
      { key: 'area', label: 'Area / Region', required: false, type: 'string' },
      { key: 'collections', label: 'Collection Amount', required: true, type: 'number' },
    ],
  },
  {
    category: 'stock',
    label: 'Stock Position',
    description: 'Inventory opening, received, sold, closing',
    icon: 'inventory_2',
    fields: [
      { key: 'product', label: 'Product', required: true, type: 'string' },
      { key: 'openingStock', label: 'Opening Stock', required: false, type: 'number' },
      { key: 'receivedStock', label: 'Received Stock', required: false, type: 'number' },
      { key: 'soldStock', label: 'Sold Stock', required: false, type: 'number' },
      { key: 'closingStock', label: 'Closing Stock', required: false, type: 'number' },
    ],
  },
  {
    category: 'aging',
    label: 'Aging Analysis',
    description: 'Outstanding invoices and aging days',
    icon: 'schedule',
    fields: [
      { key: 'dealerName', label: 'Dealer Name', required: true, type: 'string' },
      { key: 'invoiceNo', label: 'Invoice No', required: false, type: 'string' },
      { key: 'invoiceDate', label: 'Invoice Date', required: false, type: 'date' },
      { key: 'amount', label: 'Amount', required: true, type: 'number' },
      { key: 'daysOutstanding', label: 'Days Outstanding', required: false, type: 'number' },
    ],
  },
  {
    category: 'targets',
    label: 'Employee Targets',
    description: 'Monthly / period sales targets per employee',
    icon: 'flag',
    fields: [
      { key: 'employeeCode', label: 'Employee Code', required: false, type: 'string' },
      { key: 'employeeName', label: 'Employee Name', required: true, type: 'string' },
      { key: 'target', label: 'Target Amount', required: true, type: 'number' },
    ],
  },
];

export function getCategoryConfig(category: string) {
  return FILE_CATEGORIES.find((c) => c.category === category);
}
