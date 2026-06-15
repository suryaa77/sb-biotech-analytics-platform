import { Routes } from '@angular/router';
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';

export const routes: Routes = [
  {
    path: '',
    component: MainLayoutComponent,
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'employees',
        loadComponent: () =>
          import('./features/employee-performance/employee-performance.component').then(
            (m) => m.EmployeePerformanceComponent
          ),
      },
      {
        path: 'employees/:id',
        loadComponent: () =>
          import('./features/employee-profile/employee-profile.component').then(
            (m) => m.EmployeeProfileComponent
          ),
      },
      {
        path: 'dealers',
        loadComponent: () =>
          import('./features/dealer-performance/dealer-performance.component').then(
            (m) => m.DealerPerformanceComponent
          ),
      },
      {
        path: 'dealers/:name',
        loadComponent: () =>
          import('./features/dealer-profile/dealer-profile.component').then(
            (m) => m.DealerProfileComponent
          ),
      },
      {
        path: 'collections',
        loadComponent: () =>
          import('./features/collections/collections.component').then((m) => m.CollectionsComponent),
      },
      {
        path: 'aging',
        loadComponent: () =>
          import('./features/aging-analysis/aging-analysis.component').then(
            (m) => m.AgingAnalysisComponent
          ),
      },
      {
        path: 'stock',
        loadComponent: () =>
          import('./features/stock-position/stock-position.component').then(
            (m) => m.StockPositionComponent
          ),
      },
      {
        path: 'insights',
        loadComponent: () =>
          import('./features/insights/insights.component').then((m) => m.InsightsComponent),
      },
      {
        path: 'reports',
        loadComponent: () =>
          import('./features/reports/reports.component').then((m) => m.ReportsComponent),
      },
      {
        path: 'export',
        loadComponent: () =>
          import('./features/export/export.component').then((m) => m.ExportComponent),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/settings/settings.component').then((m) => m.SettingsComponent),
      },
      {
        path: 'upload',
        loadComponent: () =>
          import('./features/upload/upload.component').then((m) => m.UploadComponent),
      },
      {
        path: 'summary',
        loadComponent: () =>
          import('./features/processing-summary/processing-summary.component').then(
            (m) => m.ProcessingSummaryComponent
          ),
      },
      {
        path: 'data-grid',
        loadComponent: () =>
          import('./features/data-grid/data-grid.component').then((m) => m.DataGridComponent),
      },
      { path: 'ai', redirectTo: 'insights', pathMatch: 'full' },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
