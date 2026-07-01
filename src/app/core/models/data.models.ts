export interface SalesRow {
  id: string;
  date: string;
  employeeCode: string;
  employeeName: string;
  dealerName: string;
  area: string;
  sales: number;
  collections: number;
  outstanding: number;
  target?: number;
  [key: string]: string | number | undefined;
}

export interface StockRow {
  id: string;
  product: string;
  openingStock: number;
  receivedStock: number;
  soldStock: number;
  closingStock: number;
  [key: string]: string | number | undefined;
}

export interface AgingRow {
  id: string;
  dealerName: string;
  invoiceNo: string;
  voucherNo?: string;
  invoiceDate: string;
  dueDate?: string;
  amount: number;
  daysOutstanding: number;
  employeeName?: string;
  region?: string;
  bucket?: string;
  priority?: string;
  remarks?: string;
  reviewStatus?: 'pending' | 'reviewed' | 'recovered';
  needsMapping?: boolean;
  autoCorrectedFields?: string[];
  [key: string]: string | number | boolean | string[] | undefined;
}

export interface EmployeePerformance {
  employeeCode: string;
  employeeName: string;
  totalSales: number;
  totalCollections: number;
  salesTarget: number;
  targetAchievement: number;
  rank: number;
}

export interface DealerPerformance {
  dealerName: string;
  totalSales: number;
  totalCollections: number;
  outstandingAmount: number;
}

export interface AgingBucket {
  label: string;
  minDays: number;
  maxDays: number | null;
  amount: number;
  count: number;
}

export interface DashboardMetrics {
  totalSales: number;
  totalCollections: number;
  outstandingAmount: number;
  dealerCount: number;
  employeeCount: number;
  topEmployee: string;
  topDealer: string;
  salesByEmployee: { label: string; value: number }[];
  salesByDealer: { label: string; value: number }[];
  collectionsByEmployee: { label: string; value: number }[];
  outstandingByDealer: { label: string; value: number }[];
  employeeContribution: { label: string; value: number }[];
  targetDistribution: { label: string; value: number }[];
  dailySalesTrend: { label: string; value: number }[];
  collectionsTrend: { label: string; value: number }[];
}

export interface AppliedFieldMapping {
  businessField: string;
  businessLabel: string;
  sourceColumn: string;
}

export interface CategoryMappingSummary {
  category: string;
  label: string;
  fileName: string;
  sheetName: string;
  headerRowIndex: number;
  fields: AppliedFieldMapping[];
}

export interface ProcessingSummary {
  salesRowsImported: number;
  salesAmountTotal: number;
  collectionsRowsImported: number;
  collectionsAmountTotal: number;
  uniqueDealers: number;
  uniqueEmployees: number;
  mergedRowsTotal: number;
  mappingSummaries: CategoryMappingSummary[];
  warnings: string[];
}

export interface AppData {
  sales: SalesRow[];
  stock: StockRow[];
  aging: AgingRow[];
  employeeTargets: EmployeeTargetRow[];
  sourceFiles: Record<string, string>;
  fileName: string;
  uploadedAt: Date | null;
  processingSummary: ProcessingSummary | null;
  reviewContext?: import('./review-context.models').ReviewContext;
}

export interface EmployeeTargetRow {
  employeeCode: string;
  employeeName: string;
  target: number;
}

export const EMPTY_APP_DATA: AppData = {
  sales: [],
  stock: [],
  aging: [],
  employeeTargets: [],
  sourceFiles: {},
  fileName: '',
  uploadedAt: null,
  processingSummary: null,
};
