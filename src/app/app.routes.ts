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

        path: 'targets',

        loadComponent: () =>

          import('./features/target-achievement/target-achievement.component').then(

            (m) => m.TargetAchievementComponent

          ),

      },

      {

        path: 'executive-summary',

        loadComponent: () =>

          import('./features/insights/insights.component').then((m) => m.InsightsComponent),

      },

      {

        path: 'reports',

        loadComponent: () =>

          import('./features/reports/reports.component').then((m) => m.ReportsComponent),

      },

      {

        path: 'quarterly/upload',

        loadComponent: () =>

          import('./features/quarterly-upload/quarterly-upload.component').then(

            (m) => m.QuarterlyUploadComponent

          ),

      },

      {

        path: 'aging/upload',

        loadComponent: () =>

          import('./features/aging-upload/aging-upload.component').then((m) => m.AgingUploadComponent),

      },

      {

        path: 'aging/review',

        loadComponent: () =>

          import('./features/aging-review/aging-review.component').then((m) => m.AgingReviewComponent),

      },

      {

        path: 'aging/analytics',

        loadComponent: () =>

          import('./features/aging-analysis/aging-analysis.component').then(

            (m) => m.AgingAnalysisComponent

          ),

      },

      { path: 'aging', redirectTo: 'aging/review', pathMatch: 'full' },

      { path: 'upload', redirectTo: 'quarterly/upload', pathMatch: 'full' },

      { path: 'quarterly/import', redirectTo: 'quarterly/upload', pathMatch: 'full' },

      {

        path: 'settings',

        loadComponent: () =>

          import('./features/settings/settings.component').then((m) => m.SettingsComponent),

      },

      { path: 'collections', redirectTo: 'dealers', pathMatch: 'full' },

      { path: 'stock', redirectTo: 'dashboard', pathMatch: 'full' },

      { path: 'insights', redirectTo: 'executive-summary', pathMatch: 'full' },

      { path: 'ai', redirectTo: 'executive-summary', pathMatch: 'full' },

      { path: 'summary', redirectTo: 'dashboard', pathMatch: 'full' },

      { path: 'export', redirectTo: 'reports', pathMatch: 'full' },

      { path: 'data-grid', redirectTo: 'settings', pathMatch: 'full' },

    ],

  },

  { path: '**', redirectTo: 'dashboard' },

];


