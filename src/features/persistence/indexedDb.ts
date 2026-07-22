import type { StoredPhotoRecord, WorkspaceExport } from '../../types/photo';

const DB_NAME = 'photospace-ar';
const DB_VERSION = 1;
const PHOTO_STORE = 'photos';
const LAYOUT_STORE = 'layouts';
const ACTIVE_LAYOUT_ID = 'active';

let dbPromise: Promise<IDBDatabase> | undefined;

export function openPhotoSpaceDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(PHOTO_STORE)) {
          db.createObjectStore(PHOTO_STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(LAYOUT_STORE)) {
          db.createObjectStore(LAYOUT_STORE, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  return dbPromise;
}

export async function replacePhotoRecords(records: StoredPhotoRecord[]): Promise<void> {
  const db = await openPhotoSpaceDb();
  await runTransaction(db, PHOTO_STORE, 'readwrite', (store) => {
    store.clear();
    for (const record of records) {
      store.put(record);
    }
  });
}

export async function getAllPhotoRecords(): Promise<StoredPhotoRecord[]> {
  const db = await openPhotoSpaceDb();
  return requestToPromise<StoredPhotoRecord[]>(
    db.transaction(PHOTO_STORE, 'readonly').objectStore(PHOTO_STORE).getAll(),
  );
}

export async function deletePhotoRecord(id: string): Promise<void> {
  const db = await openPhotoSpaceDb();
  await runTransaction(db, PHOTO_STORE, 'readwrite', (store) => {
    store.delete(id);
  });
}

export async function clearWorkspaceData(): Promise<void> {
  const db = await openPhotoSpaceDb();
  await Promise.all([
    runTransaction(db, PHOTO_STORE, 'readwrite', (store) => store.clear()),
    runTransaction(db, LAYOUT_STORE, 'readwrite', (store) => store.clear()),
  ]);
  localStorage.removeItem('photospace:lastSavedAt');
  localStorage.removeItem('photospace:sidebarCollapsed');
}

export async function saveWorkspaceExport(workspace: WorkspaceExport): Promise<void> {
  const db = await openPhotoSpaceDb();
  await runTransaction(db, LAYOUT_STORE, 'readwrite', (store) => {
    store.put({ ...workspace, id: ACTIVE_LAYOUT_ID });
  });
  localStorage.setItem('photospace:lastSavedAt', workspace.createdAt);
}

export async function loadWorkspaceExport(): Promise<WorkspaceExport | undefined> {
  const db = await openPhotoSpaceDb();
  const result = await requestToPromise<(WorkspaceExport & { id: string }) | undefined>(
    db.transaction(LAYOUT_STORE, 'readonly').objectStore(LAYOUT_STORE).get(ACTIVE_LAYOUT_ID),
  );

  if (!result) {
    return undefined;
  }

  const { id: _id, ...workspace } = result;
  return workspace;
}

export function getStoredSidebarPreference(): boolean {
  return localStorage.getItem('photospace:sidebarCollapsed') === 'true';
}

export function setStoredSidebarPreference(collapsed: boolean): void {
  localStorage.setItem('photospace:sidebarCollapsed', String(collapsed));
}

function runTransaction(
  db: IDBDatabase,
  storeName: string,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
    run(transaction.objectStore(storeName));
  });
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
