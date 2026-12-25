import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  collection,
  doc,
  getFirestore,
  onSnapshot,
  setDoc,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import seedData from '../../../data/seed-data.json';
import { adaptLegacyFirestoreDocs, adaptSeedJson } from '../domain/legacyAdapter';
import type { LegacySnapshot, V4OverlayState } from '../domain/types';
import {
  loadCachedLegacy,
  loadCachedOverlay,
  saveCachedLegacy,
  saveCachedOverlay,
} from './localCache';

/** Legacy read-only source collection (also hosts reserved fincenter_app_state doc) */
export const LEGACY_COLLECTION = 'GP_FCC_finance';

/** Reserved app-state doc inside GP_FCC_finance (allowed by existing Firestore rules) */
export const V4_OVERLAY_COLLECTION = 'GP_FCC_finance';
const V4_OVERLAY_DOC_ID = 'fincenter_app_state';

const FIREBASE_CONFIG = {
  apiKey: atob('QUl6YVN5RGRwcUFIRlJCQWliN3dYRmczZmcySUNrWFVFZTlIV184'),
  authDomain: 'physio-clinic-730a1.firebaseapp.com',
  projectId: 'physio-clinic-730a1',
  storageBucket: 'physio-clinic-730a1.firebasestorage.app',
  messagingSenderId: '62153353894',
  appId: '1:62153353894:web:c4947660badbbb23d66267',
};

let app: FirebaseApp | null = null;
let db: Firestore | null = null;

function ensureFirestore(): Firestore | null {
  try {
    if (!app) {
      app = getApps().length ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
    }
    if (!db) {
      db = getFirestore(app);
    }
    return db;
  } catch (err) {
    console.warn('[FinCenter v4] Firestore unavailable, running local-only:', err);
    return null;
  }
}

export type SyncStatus = 'connecting' | 'synced' | 'offline' | 'seed';

export function subscribeLegacyReadOnly(
  onData: (snapshot: LegacySnapshot, status: SyncStatus, lastSync: string) => void
): () => void {
  // 1. Immediately hydrate from local cache or seed snapshot so UI is instant
  const cached = loadCachedLegacy();
  if (cached && cached.rawDocCount > 0) {
    onData(cached, 'connecting', 'Local cache');
  } else {
    const seedSnap = adaptSeedJson(seedData);
    onData(seedSnap, 'seed', 'Bundled seed snapshot');
  }

  const firestore = ensureFirestore();
  if (!firestore) return () => {};

  let unsub: Unsubscribe | null = null;
  try {
    unsub = onSnapshot(
      collection(firestore, LEGACY_COLLECTION),
      (snap) => {
        if (snap.empty) {
          const seedSnap = adaptSeedJson(seedData);
          onData(seedSnap, 'seed', 'Cloud empty • using seed');
          return;
        }
        const rawDocs: Array<{ id: string; data: Record<string, unknown> }> = [];
        snap.forEach((d) => {
          rawDocs.push({ id: d.id, data: (d.data() ?? {}) as Record<string, unknown> });
        });
        const adapted = adaptLegacyFirestoreDocs(rawDocs);
        saveCachedLegacy(adapted);
        const now = new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });
        onData(
          adapted,
          snap.metadata.fromCache && !navigator.onLine ? 'offline' : 'synced',
          now
        );
      },
      (err) => {
        console.warn('[FinCenter v4] Legacy read-only listener fallback:', err);
        const fallback = loadCachedLegacy() ?? adaptSeedJson(seedData);
        onData(fallback, 'offline', 'Offline fallback');
      }
    );
  } catch (err) {
    console.warn('[FinCenter v4] Snapshot setup error:', err);
  }

  return () => {
    if (unsub) unsub();
  };
}

function mergeById<T extends { id: string }>(remote: T[] = [], local: T[] = []): T[] {
  const map = new Map<string, T>();
  for (const item of local) map.set(item.id, item);
  for (const item of remote) map.set(item.id, item);
  return Array.from(map.values());
}

export function subscribeV4Overlay(
  onData: (overlay: V4OverlayState) => void
): () => void {
  const initialLocal = loadCachedOverlay();
  onData(initialLocal);
  const firestore = ensureFirestore();
  if (!firestore) return () => {};

  let didMigrateLocal = false;

  const unsub = onSnapshot(
    doc(firestore, V4_OVERLAY_COLLECTION, V4_OVERLAY_DOC_ID),
    (snap) => {
      const localNow = loadCachedOverlay();
      if (!snap.exists()) {
        // First time syncing: push any local-only phone edits up to cloud automatically
        if (
          !didMigrateLocal &&
          (localNow.transactions.length > 0 ||
            localNow.obligations.length > 0 ||
            localNow.fuelLogs.length > 0 ||
            (localNow.salaryRecords?.length ?? 0) > 0)
        ) {
          didMigrateLocal = true;
          void saveV4Overlay(localNow);
        }
        return;
      }

      const remote = snap.data() as Partial<V4OverlayState>;
      const localUpdated = localNow.updatedAt ?? '';
      const remoteUpdated = remote.updatedAt ?? '';

      // If local device has records not yet present in cloud (from earlier permission-denied period), merge them safely
      const hasLocalOnlyObl = localNow.obligations.some(
        (lo) => !(remote.obligations ?? []).some((ro) => ro.id === lo.id)
      );
      const hasLocalOnlyTx = localNow.transactions.some(
        (lt) => !(remote.transactions ?? []).some((rt) => rt.id === lt.id)
      );
      const hasLocalOnlyFuel = localNow.fuelLogs.some(
        (lf) => !(remote.fuelLogs ?? []).some((rf) => rf.id === lf.id)
      );
      const hasLocalOnlySal = (localNow.salaryRecords ?? []).some(
        (ls) => !(remote.salaryRecords ?? []).some((rs) => rs.id === ls.id)
      );
      const needsPushBack =
        !didMigrateLocal &&
        localUpdated > remoteUpdated &&
        (hasLocalOnlyObl || hasLocalOnlyTx || hasLocalOnlyFuel || hasLocalOnlySal);

      const merged: V4OverlayState = needsPushBack
        ? {
            ...localNow,
            ...remote,
            transactions: mergeById(remote.transactions, localNow.transactions),
            obligations: mergeById(remote.obligations, localNow.obligations),
            fuelLogs: mergeById(remote.fuelLogs, localNow.fuelLogs),
            salaryRecords: mergeById(remote.salaryRecords, localNow.salaryRecords),
            deletedSalaryIds: Array.from(
              new Set([...(remote.deletedSalaryIds ?? []), ...(localNow.deletedSalaryIds ?? [])])
            ),
            deletedFuelIds: Array.from(
              new Set([...(remote.deletedFuelIds ?? []), ...(localNow.deletedFuelIds ?? [])])
            ),
            reconciliationDecisions: {
              ...(localNow.reconciliationDecisions ?? {}),
              ...(remote.reconciliationDecisions ?? {}),
            },
            legacySettlementOverrides: {
              ...(localNow.legacySettlementOverrides ?? {}),
              ...(remote.legacySettlementOverrides ?? {}),
            },
            hideLegacyObligations: remote.hideLegacyObligations ?? true,
          }
        : {
            ...localNow,
            ...remote,
            transactions: remote.transactions ?? [],
            obligations: remote.obligations ?? [],
            fuelLogs: remote.fuelLogs ?? [],
            salaryRecords: remote.salaryRecords ?? [],
            deletedSalaryIds: remote.deletedSalaryIds ?? [],
            deletedFuelIds: remote.deletedFuelIds ?? [],
            reconciliationDecisions: remote.reconciliationDecisions ?? {},
            legacySettlementOverrides: remote.legacySettlementOverrides ?? {},
            hideLegacyObligations: remote.hideLegacyObligations ?? true,
          };

      saveCachedOverlay(merged);
      onData(merged);

      if (needsPushBack) {
        didMigrateLocal = true;
        void saveV4Overlay(merged);
      }
    },
    (err) => {
      console.warn('[FinCenter] Cloud state listener error:', err);
    }
  );
  return () => unsub();
}

/** Recursively removes undefined values so Firestore never throws serialization errors */
export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

/** Writes ONLY to reserved fincenter_app_state doc inside GP_FCC_finance. Returns true if cloud write succeeded. */
export async function saveV4Overlay(next: V4OverlayState): Promise<boolean> {
  const stamped = stripUndefined({
    ...next,
    entityType: 'AppState',
    docId: V4_OVERLAY_DOC_ID,
    updatedAt: new Date().toISOString(),
  });
  saveCachedOverlay(stamped);
  const firestore = ensureFirestore();
  if (!firestore) return false;
  try {
    await setDoc(doc(firestore, V4_OVERLAY_COLLECTION, V4_OVERLAY_DOC_ID), stamped, {
      merge: true,
    });
    return true;
  } catch (err) {
    console.warn('[FinCenter] Cloud save queued/failed:', err);
    return false;
  }
}
