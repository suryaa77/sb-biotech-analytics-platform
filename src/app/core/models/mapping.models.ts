export type FileCategory =
  | 'sales'
  | 'collections'
  | 'stock'
  | 'aging'
  | 'targets';

export interface BusinessFieldDef {
  key: string;
  label: string;
  required: boolean;
  type: 'string' | 'number' | 'date';
}

export interface FileCategoryConfig {
  category: FileCategory;
  label: string;
  description: string;
  icon: string;
  fields: BusinessFieldDef[];
}

export interface ColumnMappingConfig {
  sheetName: string;
  headerRowIndex: number;
  fields: Record<string, string>;
  /** Normalized column-name fingerprint when mapping was saved. */
  columnSignature?: string;
  /** Active Q1–Q4 column used for targets mapping. */
  targetQuarter?: number;
}

export interface SavedMappings {
  [category: string]: ColumnMappingConfig;
}

/** Sheet data as read from Excel before header selection. */
export interface RawSheet {
  name: string;
  rawRows: string[][];
  headerRowIndex: number;
  columns: string[];
  rows: Record<string, unknown>[];
  headerApplied: boolean;
}

export interface UploadedFileInfo {
  category: FileCategory;
  fileName: string;
  uploadedAt: string;
  sheets: RawSheet[];
  selectedSheet: string;
}
