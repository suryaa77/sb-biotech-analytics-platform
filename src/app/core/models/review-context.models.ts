export interface ReviewContext {
  quarter: string;
  financialYear: number;
  quarterLabel: string;
  startDate: string;
  endDate: string;
  reviewPeriodLabel: string;
  workbookName: string;
  uploadedAt: string;
  months: string[];
  years: number[];
  hasMixedQuarters: boolean;
  hasMixedYears: boolean;
  /** Q1–Q4 column used for employee targets (from workbook name or dates). */
  activeTargetQuarter?: number;
}

export const EMPTY_REVIEW_CONTEXT: ReviewContext = {
  quarter: '—',
  financialYear: 0,
  quarterLabel: '—',
  startDate: '',
  endDate: '',
  reviewPeriodLabel: '—',
  workbookName: '',
  uploadedAt: '',
  months: [],
  years: [],
  hasMixedQuarters: false,
  hasMixedYears: false,
};

export interface ValidationIssue {
  severity: 'error' | 'warning';
  message: string;
  fix: string;
}

export interface BusinessValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
  statusLabel: string;
}

export interface WorkbookPreview {
  workbookName: string;
  fileSizeLabel: string;
  reviewContext: ReviewContext;
  validation: BusinessValidationResult;
  rowsImported: number;
  employeeCount: number;
  dealerCount: number;
  ready: boolean;
}
