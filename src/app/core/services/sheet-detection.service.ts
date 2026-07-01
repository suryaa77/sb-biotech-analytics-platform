import { Injectable } from '@angular/core';
import { getCategoryConfig } from '../config/file-category.config';
import {
  ALL_WORKBOOK_CATEGORIES,
  SHEET_CATEGORY_ALIASES,
} from '../config/sheet-detection.config';
import { FileCategory, RawSheet } from '../models/mapping.models';
import { DetectedSheetInfo } from '../models/workbook.models';

export interface SheetCategoryMatch {
  sheetName: string;
  category: FileCategory;
  confidence: 'exact' | 'alias' | 'partial';
}

@Injectable({ providedIn: 'root' })
export class SheetDetectionService {
  /** Case-insensitive; ignores spaces, underscores, hyphens. */
  normalizeSheetName(name: string): string {
    return name.toLowerCase().replace(/[\s_\-]/g, '').trim();
  }

  matchSheetToCategory(sheetName: string): FileCategory | null {
    const normalized = this.normalizeSheetName(sheetName);
    if (!normalized) return null;

    for (const category of ALL_WORKBOOK_CATEGORIES) {
      const aliases = SHEET_CATEGORY_ALIASES[category];
      if (aliases.some((alias) => normalized === alias)) {
        return category;
      }
    }

    for (const category of ALL_WORKBOOK_CATEGORIES) {
      const aliases = SHEET_CATEGORY_ALIASES[category];
      if (aliases.some((alias) => normalized.includes(alias) || alias.includes(normalized))) {
        return category;
      }
    }

    return null;
  }

  detectSheets(sheets: RawSheet[]): {
    matches: SheetCategoryMatch[];
    unmatched: string[];
    blankSheets: string[];
    duplicateAssignments: string[];
  } {
    const matches: SheetCategoryMatch[] = [];
    const unmatched: string[] = [];
    const blankSheets: string[] = [];
    const usedCategories = new Set<FileCategory>();
    const duplicateAssignments: string[] = [];

    for (const sheet of sheets) {
      const isBlank = !sheet.rawRows.length || sheet.rawRows.every((row) => row.every((c) => !c.trim()));
      if (isBlank) {
        blankSheets.push(sheet.name);
        continue;
      }

      const category = this.matchSheetToCategory(sheet.name);
      if (!category) {
        unmatched.push(sheet.name);
        continue;
      }

      if (usedCategories.has(category)) {
        duplicateAssignments.push(
          `Multiple sheets match "${getCategoryConfig(category)?.label ?? category}" — using first match`
        );
        continue;
      }

      usedCategories.add(category);
      const normalized = this.normalizeSheetName(sheet.name);
      const aliases = SHEET_CATEGORY_ALIASES[category];
      const confidence = aliases.includes(normalized) ? 'exact' : 'alias';

      matches.push({ sheetName: sheet.name, category, confidence });
    }

    return { matches, unmatched, blankSheets, duplicateAssignments };
  }

  buildDetectedSheetInfos(sheets: RawSheet[]): DetectedSheetInfo[] {
    const { matches, unmatched, blankSheets } = this.detectSheets(sheets);
    const matchMap = new Map(matches.map((m) => [m.sheetName, m]));
    const infos: DetectedSheetInfo[] = [];

    for (const sheet of sheets) {
      const isBlank = blankSheets.includes(sheet.name);
      const match = matchMap.get(sheet.name);

      if (match) {
        infos.push({
          sheetName: sheet.name,
          category: match.category,
          categoryLabel: getCategoryConfig(match.category)?.label ?? match.category,
          status: 'detected',
          rawRowCount: sheet.rawRows.length,
          isBlank,
        });
      } else if (isBlank) {
        infos.push({
          sheetName: sheet.name,
          category: null,
          categoryLabel: null,
          status: 'blank',
          rawRowCount: 0,
          isBlank: true,
        });
      } else {
        infos.push({
          sheetName: sheet.name,
          category: null,
          categoryLabel: null,
          status: 'unmatched',
          rawRowCount: sheet.rawRows.length,
          isBlank: false,
        });
      }
    }

    return infos;
  }
}
