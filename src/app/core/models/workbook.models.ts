import { FileCategory } from './mapping.models';

export type DuplicateStrategy = 'keep-first' | 'skip-duplicate' | 'import-all';

export type SheetDetectionStatus = 'detected' | 'missing' | 'unmatched' | 'blank';

export interface DetectedSheetInfo {
  sheetName: string;
  category: FileCategory | null;
  categoryLabel: string | null;
  status: SheetDetectionStatus;
  rawRowCount: number;
  isBlank: boolean;
}

export interface SheetRowStats {
  category: FileCategory;
  sheetName: string;
  label: string;
  rowsDetected: number;
  rowsImported: number;
  rowsSkipped: number;
  duplicateRows: number;
  invalidRows: number;
  emptyRows: number;
  mappingComplete: boolean;
}

export interface WorkbookIngestResult {
  fileName: string;
  fileSize: number;
  fileSizeLabel: string;
  uploadedAt: string;
  sheetCount: number;
  detectedSheets: DetectedSheetInfo[];
  missingRequired: FileCategory[];
  missingOptional: FileCategory[];
  unmatchedSheets: string[];
  rowStats: SheetRowStats[];
  errors: string[];
  warnings: string[];
  canProcess: boolean;
  needsManualMapping: boolean;
  readyToProcess: boolean;
}
