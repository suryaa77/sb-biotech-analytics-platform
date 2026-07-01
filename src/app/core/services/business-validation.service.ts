import { Injectable } from '@angular/core';
import { AppData } from '../models/data.models';
import {
  BusinessValidationResult,
  ValidationIssue,
} from '../models/review-context.models';
import { normalizeDate } from '../utils/date-utils';

@Injectable({ providedIn: 'root' })
export class BusinessValidationService {
  validateAppData(data: AppData, sheetErrors: string[] = []): BusinessValidationResult {
    const issues: ValidationIssue[] = [];

    for (const err of sheetErrors) {
      issues.push({
        severity: 'error',
        message: err,
        fix: 'Add the required worksheet to your workbook and upload again.',
      });
    }

    if (!data.sales.length) {
      issues.push({
        severity: 'error',
        message: 'No sales transactions were found.',
        fix: 'Ensure the Sales sheet contains data with dealer and amount columns.',
      });
    }

    const ctx = data.reviewContext;
    if (ctx?.hasMixedQuarters) {
      issues.push({
        severity: 'warning',
        message: 'Transactions span multiple quarters.',
        fix: 'Upload a workbook covering a single quarter for accurate review.',
      });
    }
    if (ctx?.hasMixedYears) {
      issues.push({
        severity: 'warning',
        message: 'Transactions span multiple financial years.',
        fix: 'Separate workbooks by financial year before uploading.',
      });
    }

    const invalidDates = data.sales.filter((r) => r.date && !normalizeDate(r.date)).length;
    if (invalidDates > 0) {
      issues.push({
        severity: 'warning',
        message: `${invalidDates} row(s) have dates that could not be read.`,
        fix: 'Format dates as DD/MM/YYYY or YYYY-MM-DD in the Sales and Collections sheets.',
      });
    }

    const empNames = data.sales.map((r) => r.employeeName || r.employeeCode).filter(Boolean);
    const dupEmployees = this.findDuplicates(empNames);
    if (dupEmployees.length) {
      issues.push({
        severity: 'warning',
        message: `Possible duplicate employee names: ${dupEmployees.slice(0, 3).join(', ')}.`,
        fix: 'Use consistent employee codes and names across all sheets.',
      });
    }

    const dupDealers = this.findDuplicates(data.sales.map((r) => r.dealerName).filter(Boolean));
    if (dupDealers.length) {
      issues.push({
        severity: 'warning',
        message: `Possible duplicate dealer spellings: ${dupDealers.slice(0, 3).join(', ')}.`,
        fix: 'Standardize dealer names across Sales and Collections sheets.',
      });
    }

    const missingTargets = data.employeeTargets.filter((t) => !t.target || t.target <= 0);
    if (missingTargets.length) {
      issues.push({
        severity: 'warning',
        message: `${missingTargets.length} employee(s) have no target amount.`,
        fix: 'Complete the Targets sheet with a target value for each employee.',
      });
    }

    const employeesWithSales = new Set(
      data.sales.map((r) => r.employeeCode || r.employeeName).filter(Boolean)
    );
    const targetsWithoutSales = data.employeeTargets.filter(
      (t) => !employeesWithSales.has(t.employeeCode) && !employeesWithSales.has(t.employeeName)
    );
    if (targetsWithoutSales.length) {
      issues.push({
        severity: 'warning',
        message: `${targetsWithoutSales.length} target row(s) have no matching sales.`,
        fix: 'Align employee names between Targets and Sales sheets.',
      });
    }

    const errors = issues.filter((i) => i.severity === 'error');
    const valid = errors.length === 0 && data.sales.length > 0;

    return {
      valid,
      issues,
      statusLabel: valid
        ? issues.some((i) => i.severity === 'warning')
          ? 'Ready with warnings'
          : 'Ready to generate dashboard'
        : 'Validation failed',
    };
  }

  private findDuplicates(values: string[]): string[] {
    const seen = new Map<string, string>();
    const dupes = new Set<string>();
    for (const v of values) {
      const norm = v.trim().toLowerCase();
      const existing = seen.get(norm);
      if (existing && existing !== v) dupes.add(v);
      else seen.set(norm, v);
    }
    return [...dupes];
  }
}
