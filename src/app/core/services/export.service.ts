import { Injectable } from '@angular/core';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { AppData, EmployeePerformance } from '../models/data.models';
import { AnalyticsService } from './analytics.service';
import { ExcelService } from './excel.service';
import { employeeFileSlug, matchesEmployee } from '../utils/row-filter.utils';

@Injectable({ providedIn: 'root' })
export class ExportService {
  constructor(
    private readonly excel: ExcelService,
    private readonly analytics: AnalyticsService
  ) {}

  downloadExcel(data: AppData): void {
    const buffer = this.excel.exportWorkbook(data);
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const name = data.fileName.replace(/\.xlsx?$/i, '') || 'sb-biotech-data';
    saveAs(blob, `${name}-updated.xlsx`);
  }

  downloadCsv(data: AppData): void {
    const ws = XLSX.utils.json_to_sheet(
      data.sales.map((r) => ({
        Date: r.date,
        EmployeeCode: r.employeeCode,
        EmployeeName: r.employeeName,
        DealerName: r.dealerName,
        Area: r.area,
        Sales: r.sales,
        Collections: r.collections,
        Outstanding: r.outstanding,
      }))
    );
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    saveAs(blob, 'sb-biotech-sales-export.csv');
  }

  /** Legacy summary export — kept for backward compatibility. */
  downloadPdfSummary(data: AppData): void {
    this.downloadManagementReviewPdf(data);
  }

  downloadManagementReviewPdf(data: AppData): void {
    const metrics = this.analytics.metrics();
    const employees = this.analytics.employeePerformance();
    const dealers = this.analytics.dealerPerformance();
    const ctx = data.reviewContext;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });

    const addFooter = () => {
      const pageCount = doc.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(120, 120, 120);
        doc.text('SB BIOTECH — Confidential Management Review', 14, 287);
        doc.text(`Page ${i} of ${pageCount}`, 196, 287, { align: 'right' });
      }
    };

    doc.setFontSize(20);
    doc.setTextColor(15, 76, 129);
    doc.text('SB BIOTECH', 14, 18);
    doc.setFontSize(14);
    doc.setTextColor(0, 0, 0);
    doc.text('Management Review Report', 14, 28);
    doc.setFontSize(10);
    doc.setTextColor(80, 80, 80);
    doc.text(`Quarter Under Review: ${ctx?.quarterLabel ?? 'N/A'}`, 14, 38);
    doc.text(`Review Period: ${ctx?.reviewPeriodLabel ?? 'N/A'}`, 14, 44);
    doc.text(`Workbook: ${ctx?.workbookName || data.fileName || 'N/A'}`, 14, 50);
    doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, 14, 56);

    const collRate =
      metrics.totalSales > 0
        ? ((metrics.totalCollections / metrics.totalSales) * 100).toFixed(1)
        : '0';

    autoTable(doc, {
      startY: 50,
      head: [['Key Metric', 'Value']],
      body: [
        ['Total Sales', this.inr(metrics.totalSales)],
        ['Total Collections', this.inr(metrics.totalCollections)],
        ['Outstanding', this.inr(metrics.outstandingAmount)],
        ['Collection Rate', `${collRate}%`],
        ['Employees', String(metrics.employeeCount)],
        ['Dealers', String(metrics.dealerCount)],
        ['Top Employee', metrics.topEmployee],
        ['Top Dealer', metrics.topDealer],
      ],
      theme: 'grid',
      headStyles: { fillColor: [15, 76, 129] },
    });

    const avgTarget =
      employees.length > 0
        ? employees.reduce((s, e) => s + e.targetAchievement, 0) / employees.length
        : 0;

    autoTable(doc, {
      startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12,
      head: [['Target Achievement Summary', '']],
      body: [
        ['Average Achievement', `${avgTarget.toFixed(1)}%`],
        ['Employees at Target', String(employees.filter((e) => e.targetAchievement >= 100).length)],
        ['Employees Below 70%', String(employees.filter((e) => e.targetAchievement < 70).length)],
      ],
      theme: 'plain',
    });

    if (employees.length) {
      autoTable(doc, {
        startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10,
        head: [['Rank', 'Employee', 'Sales', 'Collections', 'Target %', 'Status']],
        body: employees.slice(0, 15).map((e) => [
          String(e.rank),
          e.employeeName || e.employeeCode,
          this.inr(e.totalSales),
          this.inr(e.totalCollections),
          `${e.targetAchievement.toFixed(1)}%`,
          this.targetStatus(e.targetAchievement),
        ]),
        headStyles: { fillColor: [15, 76, 129] },
      });
    }

    if (dealers.length) {
      autoTable(doc, {
        startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10,
        head: [['Rank', 'Dealer', 'Sales', 'Collections', 'Outstanding']],
        body: dealers.slice(0, 10).map((d, i) => [
          String(i + 1),
          d.dealerName,
          this.inr(d.totalSales),
          this.inr(d.totalCollections),
          this.inr(d.outstandingAmount),
        ]),
        headStyles: { fillColor: [15, 76, 129] },
      });
    }

    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);

    addFooter();
    const safeName = (ctx?.workbookName || data.fileName || 'review').replace(/\.xlsx?$/i, '').replace(/[^\w\-]+/g, '-');
    doc.save(`SB-BIOTECH-Management-Review-${safeName}.pdf`);
  }

  downloadEmployeePdf(data: AppData, employee: EmployeePerformance): void {
    const metrics = this.analytics.metrics();
    const emp = { ...employee };
    const name = emp.employeeName || emp.employeeCode;
    const ctx = data.reviewContext;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });

    doc.setFontSize(18);
    doc.setTextColor(15, 76, 129);
    doc.text('SB BIOTECH', 14, 18);
    doc.setFontSize(13);
    doc.setTextColor(0, 0, 0);
    doc.text('Employee Performance Report', 14, 28);
    doc.setFontSize(11);
    doc.text(name, 14, 38);
    if (emp.employeeCode) {
      doc.setFontSize(9);
      doc.setTextColor(100, 100, 100);
      doc.text(`Code: ${emp.employeeCode}`, 14, 44);
    }
    doc.setFontSize(9);
    doc.text(`Quarter: ${ctx?.quarterLabel ?? 'N/A'}`, 14, 50);
    doc.text(`Review Period: ${ctx?.reviewPeriodLabel ?? 'N/A'}`, 14, 56);
    doc.text(`Generated: ${new Date().toLocaleDateString('en-IN')}`, 14, 62);

    const targetAmount = emp.salesTarget > 0 ? emp.salesTarget : 0;

    autoTable(doc, {
      startY: 64,
      head: [['Performance Metric', 'Value']],
      body: [
        ['Rank', `#${emp.rank} of ${metrics.employeeCount}`],
        ['Total Sales', this.inr(emp.totalSales)],
        ['Total Collections', this.inr(emp.totalCollections)],
        ['Sales Target', targetAmount > 0 ? this.inr(targetAmount) : 'N/A'],
        ['Target Achievement', `${emp.targetAchievement.toFixed(1)}%`],
        ['Status', this.targetStatus(emp.targetAchievement)],
      ],
      headStyles: { fillColor: [15, 76, 129] },
    });

    const empSales = data.sales.filter((r) => matchesEmployee(r, emp));
    const dealerTotals = new Map<string, { sales: number; collections: number }>();
    for (const row of empSales) {
      const existing = dealerTotals.get(row.dealerName) ?? { sales: 0, collections: 0 };
      existing.sales += row.sales;
      existing.collections += row.collections;
      dealerTotals.set(row.dealerName, existing);
    }

    const topDealers = [...dealerTotals.entries()]
      .sort((a, b) => b[1].sales - a[1].sales)
      .slice(0, 8);

    if (topDealers.length) {
      autoTable(doc, {
        startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12,
        head: [['Dealer', 'Sales', 'Collections']],
        body: topDealers.map(([dealer, vals]) => [
          dealer,
          this.inr(vals.sales),
          this.inr(vals.collections),
        ]),
        headStyles: { fillColor: [31, 122, 224] },
      });
    } else {
      doc.setFontSize(9);
      doc.text('No dealer-level breakdown available for this employee.', 14, 120);
    }

    const remarks = this.buildEmployeeRemarks(emp, empSales);
    if (remarks.length) {
      autoTable(doc, {
        startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12,
        head: [['Management Remarks', '']],
        body: remarks.map((r) => [r]),
        theme: 'plain',
        styles: { fontSize: 9 },
      });
    }

    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(120, 120, 120);
      doc.text('SB BIOTECH — Employee Performance Report', 14, 287);
      doc.text(`Page ${i} of ${pageCount}`, 196, 287, { align: 'right' });
    }

    const safeName = employeeFileSlug(emp);
    doc.save(`SB-BIOTECH-Employee-${safeName}.pdf`);
  }

  downloadAllEmployeePdfs(data: AppData): void {
    const employees = [...this.analytics.employeePerformance()];
    employees.forEach((emp, index) => {
      setTimeout(() => this.downloadEmployeePdf(data, { ...emp }), index * 400);
    });
  }

  private buildEmployeeRemarks(emp: EmployeePerformance, rows: AppData['sales']): string[] {
    const lines: string[] = [];
    if (emp.targetAchievement >= 100) lines.push('Target achieved for the review period.');
    else if (emp.targetAchievement >= 70) lines.push('On track — monitor month-end closing.');
    else lines.push('Below target — requires management follow-up.');

    if (emp.totalSales > 0) {
      const eff = (emp.totalCollections / emp.totalSales) * 100;
      lines.push(`Collection efficiency: ${eff.toFixed(0)}% of sales.`);
    }

    const dealers = new Set(rows.map((r) => r.dealerName).filter(Boolean));
    if (dealers.size) {
      lines.push(`Active across ${dealers.size} dealer account${dealers.size > 1 ? 's' : ''}.`);
    }
    return lines;
  }

  private inr(amount: number): string {
    return `Rs ${amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
  }

  private targetStatus(pct: number): string {
    if (pct >= 100) return 'Target Achieved';
    if (pct >= 70) return 'On Track';
    return 'Below Target';
  }
}
