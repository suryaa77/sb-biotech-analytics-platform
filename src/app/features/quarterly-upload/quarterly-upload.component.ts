import { DecimalPipe } from '@angular/common';

import { Component, inject, signal } from '@angular/core';

import { Router } from '@angular/router';

import { MatButtonModule } from '@angular/material/button';

import { MatCardModule } from '@angular/material/card';

import { MatIconModule } from '@angular/material/icon';

import { MatProgressBarModule } from '@angular/material/progress-bar';

import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { ManagementUploadService } from '../../core/services/management-upload.service';

import { WorkbookWorkflowGuardService } from '../../core/services/workbook-workflow-guard.service';

import { ExcelService } from '../../core/services/excel.service';



@Component({

  selector: 'app-quarterly-upload',

  standalone: true,

  imports: [

    MatCardModule,

    MatButtonModule,

    MatIconModule,

    MatProgressBarModule,

    MatSnackBarModule,

    DecimalPipe,

  ],

  templateUrl: './quarterly-upload.component.html',

  styleUrl: './quarterly-upload.component.scss',

})

export class QuarterlyUploadComponent {

  private readonly quarterlyUpload = inject(ManagementUploadService);

  private readonly workflowGuard = inject(WorkbookWorkflowGuardService);

  private readonly excel = inject(ExcelService);

  private readonly router = inject(Router);

  private readonly snack = inject(MatSnackBar);



  readonly preview = this.quarterlyUpload.preview;

  readonly loading = this.quarterlyUpload.loading;

  readonly scanning = signal(false);

  readonly isDragging = signal(false);

  readonly selectedFile = signal<File | null>(null);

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



    this.selectedFile.set(file);

    this.workflowMismatch.set(false);

    this.quarterlyUpload.clearPreview();

    this.scanning.set(true);



    try {

      const inspection = await this.workflowGuard.inspectFile(file);

      if (this.workflowGuard.isWrongForQuarterlyUpload(inspection)) {

        this.workflowMismatch.set(true);

        return;

      }



      await this.quarterlyUpload.validateWorkbook(file);

    } finally {

      this.scanning.set(false);

    }

  }



  clearFile(): void {

    this.selectedFile.set(null);

    this.workflowMismatch.set(false);

    this.quarterlyUpload.clearPreview();

  }



  async generateDashboard(): Promise<void> {

    if (!this.preview()?.ready) {

      this.snack.open('Please fix validation issues before continuing.', 'Close', { duration: 5000 });

      return;

    }

    const result = await this.quarterlyUpload.confirmGenerate();

    if (!result.success) {

      this.snack.open(result.message, 'Close', { duration: 6000 });

      return;

    }

    this.snack.open(result.message, 'Close', { duration: 4000 });

    await this.router.navigate(['/dashboard']);

  }



  goToAgingUpload(): void {

    void this.router.navigate(['/aging/upload']);

  }

}


