import type { LegacySnapshot, V4OverlayState } from '../domain/types';

const LEGACY_CACHE_KEY = 'fincenter_v4_legacy_cache';
const OVERLAY_CACHE_KEY = 'fincenter_v4_overlay_state';

export const DEFAULT_OVERLAY_STATE: V4OverlayState = {
  transactions: [],
  obligations: [],
  fuelLogs: [],
  salaryRecords: [],
  deletedSalaryIds: [],
  deletedFuelIds: [],
  reconciliationDecisions: {},
  legacySettlementOverrides: {},
  hideLegacyObligations: true,
  plannedMonthlyVariableBudget: 25000,
};

export function loadCachedLegacy(): LegacySnapshot | null {
  try {
    const raw = localStorage.getItem(LEGACY_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LegacySnapshot;
  } catch {
    return null;
  }
}

export function saveCachedLegacy(snapshot: LegacySnapshot): void {
  try {
    localStorage.setItem(LEGACY_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadCachedOverlay(): V4OverlayState {
  try {
    const raw = localStorage.getItem(OVERLAY_CACHE_KEY);
    if (!raw) return { ...DEFAULT_OVERLAY_STATE };
    const parsed = JSON.parse(raw) as Partial<V4OverlayState>;
    return {
      ...DEFAULT_OVERLAY_STATE,
      ...parsed,
      transactions: parsed.transactions ?? [],
      obligations: parsed.obligations ?? [],
      fuelLogs: parsed.fuelLogs ?? [],
      salaryRecords: parsed.salaryRecords ?? [],
      deletedSalaryIds: parsed.deletedSalaryIds ?? [],
      deletedFuelIds: parsed.deletedFuelIds ?? [],
      reconciliationDecisions: parsed.reconciliationDecisions ?? {},
      legacySettlementOverrides: parsed.legacySettlementOverrides ?? {},
      hideLegacyObligations: parsed.hideLegacyObligations ?? true,
    };
  } catch {
    return { ...DEFAULT_OVERLAY_STATE };
  }
}

export function saveCachedOverlay(state: V4OverlayState): void {
  try {
    localStorage.setItem(
      OVERLAY_CACHE_KEY,
      JSON.stringify({ ...state, updatedAt: new Date().toISOString() })
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}
