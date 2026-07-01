import { Injectable } from '@angular/core';
import { AgingRow } from '../models/data.models';

export interface DealerMappingRecord {
  employeeName: string;
  region: string;
}

export interface AgingPersistedState {
  aging: AgingRow[];
  deletedRows: AgingRow[];
  dealerMappings: Record<string, DealerMappingRecord>;
  editedCells: string[];
  autoCorrectedCells: string[];
  workbookName: string;
  uploadedAt: string;
  filters: {
    search: string;
    dealer: string;
    employee: string;
    region: string;
    bucket: string;
    priority: string;
    onlyErrors: boolean;
    onlyEdited: boolean;
    highRiskOnly: boolean;
  };
}

const DB_NAME = 'aqua-aging-db';
const STORE_NAME = 'aging-state';
const STATE_KEY = 'current';

@Injectable({ providedIn: 'root' })
export class AgingStorageService {
  private dbPromise: Promise<IDBDatabase> | null = null;

  async save(state: AgingPersistedState): Promise<void> {
    const db = await this.openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(state, STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async load(): Promise<AgingPersistedState | null> {
    try {
      const db = await this.openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
        req.onsuccess = () => resolve((req.result as AgingPersistedState) ?? null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return null;
    }
  }

  async clear(): Promise<void> {
    const db = await this.openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  private openDb(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return this.dbPromise;
  }
}
