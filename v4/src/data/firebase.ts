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

/** Read-only source collection (NEVER written to by v4) */
export const LEGACY_COLLECTION = 'GP_FCC_finance';

/** Isolated shadow collection for all v4 writes */
export const V4_OVERLAY_COLLECTION = 'GP_FCC_v4_overlay';
const V4_OVERLAY_DOC_ID = 'main_state';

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

export function subscribeV4Overlay(
  onData: (overlay: V4OverlayState) => void
): () => void {
  onData(loadCachedOverlay());
  const firestore = ensureFirestore();
  if (!firestore) return () => {};

  const unsub = onSnapshot(
    doc(firestore, V4_OVERLAY_COLLECTION, V4_OVERLAY_DOC_ID),
    (snap) => {
      if (!snap.exists()) return;
      const remote = snap.data() as Partial<V4OverlayState>;
      const merged: V4OverlayState = {
        ...loadCachedOverlay(),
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
    },
    () => {
      // Keep local overlay silently if shadow collection rules deny or offline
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

/** Writes ONLY to GP_FCC_v4_overlay — NEVER touches GP_FCC_finance. Returns true if cloud write succeeded. */
export async function saveV4Overlay(next: V4OverlayState): Promise<boolean> {
  const stamped: V4OverlayState = stripUndefined({
    ...next,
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
