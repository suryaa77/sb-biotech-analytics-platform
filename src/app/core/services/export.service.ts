import { Injectable } from '@angular/core';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { AppData } from '../models/data.models';
import { AnalyticsService } from './analytics.service';
import { ExcelService } from './excel.service';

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

  downloadPdfSummary(data: AppData): void {
    const metrics = this.analytics.metrics();
    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text('SB BIOTECH', 14, 20);
    doc.setFontSize(12);
    doc.text('Analytics & Performance Dashboard', 14, 28);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 36);
    doc.text(`Source file: ${data.fileName || 'N/A'}`, 14, 42);

    autoTable(doc, {
      startY: 50,
      head: [['Metric', 'Value']],
      body: [
        ['Total Sales', `₹${metrics.totalSales.toLocaleString('en-IN')}`],
        ['Total Collections', `₹${metrics.totalCollections.toLocaleString('en-IN')}`],
        ['Outstanding Amount', `₹${metrics.outstandingAmount.toLocaleString('en-IN')}`],
        ['Dealers', String(metrics.dealerCount)],
        ['Employees', String(metrics.employeeCount)],
        ['Top Employee', metrics.topEmployee],
        ['Top Dealer', metrics.topDealer],
      ],
    });

    const employees = this.analytics.employeePerformance().slice(0, 10);
    if (employees.length) {
      autoTable(doc, {
        startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10,
        head: [['Rank', 'Employee', 'Sales', 'Collections', 'Target %']],
        body: employees.map((e) => [
          String(e.rank),
          e.employeeName,
          `₹${e.totalSales.toLocaleString('en-IN')}`,
          `₹${e.totalCollections.toLocaleString('en-IN')}`,
          `${e.targetAchievement.toFixed(1)}%`,
        ]),
      });
    }

    doc.save('sb-biotech-summary.pdf');
  }
}
