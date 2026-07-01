import { Component, inject, signal } from '@angular/core';

import { Router } from '@angular/router';

import { MatButtonModule } from '@angular/material/button';

import { MatCardModule } from '@angular/material/card';

import { MatIconModule } from '@angular/material/icon';

import { MatProgressBarModule } from '@angular/material/progress-bar';

import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { AgingUploadService } from '../../core/services/aging-upload.service';

import { ExcelService } from '../../core/services/excel.service';

import { WorkbookWorkflowGuardService } from '../../core/services/workbook-workflow-guard.service';



@Component({

  selector: 'app-aging-upload',

  standalone: true,

  imports: [

    MatCardModule,

    MatButtonModule,

    MatIconModule,

    MatProgressBarModule,

    MatSnackBarModule,

  ],

  templateUrl: './aging-upload.component.html',

  styleUrl: './aging-upload.component.scss',

})

export class AgingUploadComponent {

  private readonly agingUpload = inject(AgingUploadService);

  private readonly workflowGuard = inject(WorkbookWorkflowGuardService);

  private readonly excel = inject(ExcelService);

  private readonly router = inject(Router);

  private readonly snack = inject(MatSnackBar);



  readonly loading = this.agingUpload.loading;

  readonly scanning = signal(false);

  readonly isDragging = signal(false);

  readonly errorMessage = signal<string | null>(null);

  readonly workflowMismatch = signal(false);



  async onFileSelected(event: Event): Promise<void> {

    const input = event.target as HTMLInputElement;

    const file = input.files?.[0];

    input.value = '';

    if (file) await this.selectFile(file);

  }



  async onDrop(event: DragEvent): Promise<void> {

    event.preventDefault();

    this.isDragging.set(false);

    const file = event.dataTransfer?.files[0];

    if (file) await this.selectFile(file);

  }



  onDragOver(event: DragEvent): void {

    event.preventDefault();

    this.isDragging.set(true);

  }



  onDragLeave(): void {

    this.isDragging.set(false);

  }



  async selectFile(file: File): Promise<void> {

    const fileCheck = this.excel.validateFile(file);

    if (!fileCheck.valid) {

      this.snack.open(fileCheck.message, 'Close', { duration: 6000 });

      return;

    }



    this.errorMessage.set(null);

    this.workflowMismatch.set(false);

    this.scanning.set(true);



    try {

      const inspection = await this.workflowGuard.inspectFile(file);

      if (this.workflowGuard.isWrongForAgingUpload(inspection)) {

        this.workflowMismatch.set(true);

        return;

      }



      const result = await this.agingUpload.processUpload(file);

      if (!result.success) {

        this.errorMessage.set(result.message);

        this.snack.open(result.message, 'Close', { duration: 8000 });

        return;

      }



      this.snack.open(result.message, 'Close', { duration: 3000 });

      await this.router.navigate(['/aging/review']);

    } finally {

      this.scanning.set(false);

    }

  }



  clearError(): void {

    this.errorMessage.set(null);

    this.workflowMismatch.set(false);

  }



  goToQuarterlyUpload(): void {

    void this.router.navigate(['/quarterly/upload']);

  }

}


