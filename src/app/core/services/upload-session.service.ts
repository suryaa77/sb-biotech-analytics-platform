import { Injectable, computed, signal } from '@angular/core';
import {
  ColumnMappingConfig,
  FileCategory,
  RawSheet,
  UploadedFileInfo,
} from '../models/mapping.models';

@Injectable({ providedIn: 'root' })
export class UploadSessionService {
  private readonly filesSignal = signal<Partial<Record<FileCategory, UploadedFileInfo>>>({});
  private readonly mappingsSignal = signal<Partial<Record<FileCategory, ColumnMappingConfig>>>({});

  readonly files = this.filesSignal.asReadonly();
  readonly mappings = this.mappingsSignal.asReadonly();

  readonly uploadedCategories = computed(() =>
    Object.keys(this.filesSignal()) as FileCategory[]
  );

  readonly hasAnyFile = computed(() => Object.keys(this.filesSignal()).length > 0);

  readonly allHeadersApplied = computed(() => {
    const files = this.filesSignal();
    return Object.values(files).every((file) => {
      if (!file) return true;
      const sheet = file.sheets.find((s) => s.name === file.selectedSheet);
      return sheet?.headerApplied ?? false;
    });
  });

  setFile(info: UploadedFileInfo): void {
    this.filesSignal.update((f) => ({ ...f, [info.category]: info }));
  }

  removeFile(category: FileCategory): void {
    this.filesSignal.update((f) => {
      const next = { ...f };
      delete next[category];
      return next;
    });
    this.mappingsSignal.update((m) => {
      const next = { ...m };
      delete next[category];
      return next;
    });
  }

  setSelectedSheet(category: FileCategory, sheetName: string): void {
    this.filesSignal.update((f) => {
      const file = f[category];
      if (!file) return f;
      return { ...f, [category]: { ...file, selectedSheet: sheetName } };
    });
    this.mappingsSignal.update((m) => {
      const next = { ...m };
      delete next[category];
      return next;
    });
  }

  setHeaderRowIndex(category: FileCategory, rowIndex: number): void {
    this.filesSignal.update((f) => {
      const file = f[category];
      if (!file) return f;

      const sheets = file.sheets.map((s) => {
        if (s.name !== file.selectedSheet) return s;
        return {
          ...s,
          headerRowIndex: rowIndex,
          headerApplied: false,
          columns: [],
          rows: [],
        };
      });

      return { ...f, [category]: { ...file, sheets } };
    });
    this.mappingsSignal.update((m) => {
      const next = { ...m };
      delete next[category];
      return next;
    });
  }

  updateSheet(category: FileCategory, updatedSheet: RawSheet): void {
    this.filesSignal.update((f) => {
      const file = f[category];
      if (!file) return f;

      const sheets = file.sheets.map((s) =>
        s.name === updatedSheet.name ? updatedSheet : s
      );

      return { ...f, [category]: { ...file, sheets } };
    });
  }

  setMapping(category: FileCategory, mapping: ColumnMappingConfig): void {
    this.mappingsSignal.update((m) => ({ ...m, [category]: mapping }));
  }

  clearMapping(category: FileCategory): void {
    this.mappingsSignal.update((m) => {
      const next = { ...m };
      delete next[category];
      return next;
    });
  }

  setAllMappings(mappings: Partial<Record<FileCategory, ColumnMappingConfig>>): void {
    this.mappingsSignal.set(mappings);
  }

  getFile(category: FileCategory): UploadedFileInfo | undefined {
    return this.filesSignal()[category];
  }

  getMapping(category: FileCategory): ColumnMappingConfig | undefined {
    return this.mappingsSignal()[category];
  }

  getActiveSheet(category: FileCategory): RawSheet | undefined {
    const file = this.getFile(category);
    if (!file) return undefined;
    return file.sheets.find((s) => s.name === file.selectedSheet);
  }

  clear(): void {
    this.filesSignal.set({});
    this.mappingsSignal.set({});
  }
}
