import type {
  FuelLog,
  IsoDate,
  IsoMonth,
  LegacyItem,
  LegacySnapshot,
  SalaryRecord,
} from './types';

const MONTH_MAP: Record<string, number> = {
  JAN: 1, JANUARY: 1,
  FEB: 2, FEBRUARY: 2,
  MAR: 3, MARCH: 3,
  APR: 4, APRIL: 4,
  MAY: 5,
  JUN: 6, JUNE: 6,
  JUL: 7, JULY: 7,
  AUG: 8, AUGUST: 8,
  SEP: 9, SEPTEMBER: 9,
  OCT: 10, OCTOBER: 10,
  NOV: 11, NOVEMBER: 11,
  DEC: 12, DECEMBER: 12,
};

export const SHORT_MONTHS = [
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
] as const;

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function parseMonthYear(raw: unknown): { y: number; m: number } | null {
  if (!raw) return null;
  const s = String(raw).trim().toUpperCase().replace(/['"]/g, '');

  // Match "2026-09", "2026-9", "2026_9", "exp_2026_9"
  const numMatch = s.match(/(\d{4})[-_](\d{1,2})/);
  if (numMatch) {
    const y = parseInt(numMatch[1], 10);
    const m = parseInt(numMatch[2], 10);
    if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12) return { y, m };
  }

  // Match "OCT 2024", "Oct-24", "OCTOBER 2025"
  let m = 0;
  let y = 0;
  const parts = s.split(/[-/\s]+/);
  for (const p of parts) {
    if (MONTH_MAP[p]) m = MONTH_MAP[p];
    else if (/^\d{4}$/.test(p)) y = parseInt(p, 10);
    else if (/^\d{2}$/.test(p) && parseInt(p, 10) > 12) y = 2000 + parseInt(p, 10);
  }
  if (m === 0) {
    for (const [key, val] of Object.entries(MONTH_MAP)) {
      if (s.includes(key)) {
        m = val;
        break;
      }
    }
  }
  if (y === 0) {
    const ym = s.match(/\d{2,4}/g);
    if (ym) {
      const last = ym[ym.length - 1];
      y = last.length === 2 ? 2000 + parseInt(last, 10) : parseInt(last, 10);
    }
  }
  return m >= 1 && m <= 12 && y >= 1990 ? { y, m } : null;
}

export function toIsoMonth(y: number, m: number): IsoMonth {
  return `${y}-${pad2(m)}`;
}

export function parseLegacyDate(
  dateRaw: unknown,
  fallbackIsoMonth?: IsoMonth
): { isoDate?: IsoDate; missingYear: boolean } {
  const s = String(dateRaw ?? '').trim().toUpperCase();
  if (!s || s === 'DONE' || s === 'N/A') {
    return {
      isoDate: fallbackIsoMonth ? `${fallbackIsoMonth}-01` : undefined,
      missingYear: true,
    };
  }

  // Already ISO YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return { isoDate: s, missingYear: false };
  }

  // DD-MMM-YYYY (e.g., 23-OCT-2026)
  const full = s.match(/^(\d{1,2})[-/\s]([A-Z]{3,9})[-/\s](\d{4})$/);
  if (full) {
    const d = parseInt(full[1], 10);
    const m = MONTH_MAP[full[2]];
    const y = parseInt(full[3], 10);
    if (m && d >= 1 && d <= 31) {
      return { isoDate: `${y}-${pad2(m)}-${pad2(d)}`, missingYear: false };
    }
  }

  // DD-MMM (no year, e.g., 30-Sep)
  const short = s.match(/^(\d{1,2})[-/\s]([A-Z]{3,9})$/);
  if (short) {
    const d = parseInt(short[1], 10);
    const m = MONTH_MAP[short[2]];
    const fallbackYear = fallbackIsoMonth ? parseInt(fallbackIsoMonth.slice(0, 4), 10) : new Date().getFullYear();
    if (m && d >= 1 && d <= 31) {
      return { isoDate: `${fallbackYear}-${pad2(m)}-${pad2(d)}`, missingYear: true };
    }
  }

  return {
    isoDate: fallbackIsoMonth ? `${fallbackIsoMonth}-01` : undefined,
    missingYear: true,
  };
}

/** Strips "Repaid:", "Settled:", trailing EMI markers, and collapses spaces */
export function normalizeCounterpartyName(desc: string): {
  cleanName: string;
  normalizedName: string;
  isRepaymentReceipt: boolean;
} {
  const raw = String(desc ?? '').trim();
  const repaidMatch = raw.match(/^(?:repaid|settled|received|paid)\s*[:\-]\s*(.+)$/i);
  const isRepaymentReceipt = Boolean(repaidMatch);
  const cleanName = (repaidMatch ? repaidMatch[1] : raw).trim().replace(/\s{2,}/g, ' ');
  const normalizedName = cleanName.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
  return { cleanName, normalizedName, isRepaymentReceipt };
}

/** Extracts safe EMI tenure metadata ONLY when explicit format is present (avoids "iPhone 16 EMI" bug) */
export function parseEmiTenure(desc: string): {
  hasTenure: boolean;
  cleanBase: string;
  remaining?: number;
  currentInstallment?: number;
  totalInstallments?: number;
} {
  const str = String(desc ?? '').trim();
  if (!str) return { hasTenure: false, cleanBase: '' };

  // 1. Explicit fraction: (3/12) or [3/12]
  const frac = str.match(/[\(\[]\s*(\d{1,3})\s*\/\s*(\d{1,3})\s*[\)\]]/);
  if (frac) {
    const cur = parseInt(frac[1], 10);
    const total = parseInt(frac[2], 10);
    if (total > 0 && cur <= total) {
      return {
        hasTenure: true,
        cleanBase: str.replace(frac[0], '').trim().replace(/\s{2,}/g, ' '),
        currentInstallment: cur,
        totalInstallments: total,
        remaining: Math.max(0, total - cur),
      };
    }
  }

  // 2. Explicit bracketed months: (9m), [6 mos], (12 months)
  const bracket = str.match(/[\(\[]\s*(\d{1,3})\s*(?:m|mo|mos|months?|mth|mths)\s*[\)\]]/i);
  if (bracket) {
    const rem = parseInt(bracket[1], 10);
    return {
      hasTenure: true,
      cleanBase: str.replace(bracket[0], '').trim().replace(/\s{2,}/g, ' '),
      remaining: rem,
    };
  }

  // 3. Trailing explicit unit: "Moneyview Rutika 9m"
  const trail = str.match(/^(.+?)\s+(\d{1,3})\s*(?:m|mo|mos|months?|mth|mths)$/i);
  if (trail) {
    return {
      hasTenure: true,
      cleanBase: trail[1].trim(),
      remaining: parseInt(trail[2], 10),
    };
  }

  // 4. Leading explicit unit: "9m Moneyview Rutika"
  const lead = str.match(/^(\d{1,3})\s*(?:m|mo|mos|months?|mth|mths)\s+(.+)$/i);
  if (lead) {
    return {
      hasTenure: true,
      cleanBase: lead[2].trim(),
      remaining: parseInt(lead[1], 10),
    };
  }

  return { hasTenure: false, cleanBase: str };
}

function toNumber(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Dual-read adapter: accepts raw Firestore documents from GP_FCC_finance
 * supporting BOTH legacy flat documents (exp_*, obl_*) AND grouped ledger arrays (exp_ledger_*, obl_ledger_*).
 */
export function adaptLegacyFirestoreDocs(
  docs: Array<{ id: string; data: Record<string, unknown> }>
): LegacySnapshot {
  const salary: SalaryRecord[] = [];
  const expenses: LegacyItem[] = [];
  const obligations: LegacyItem[] = [];
  const fuel: FuelLog[] = [];

  let sawFlat = false;
  let sawLedger = false;

  for (const { id, data } of docs) {
    const entityType = String(data.entityType ?? '');

    // Reserved cloud sync doc for FinCenter app state (never treat as legacy financial record)
    if (id === 'fincenter_app_state' || entityType === 'AppState') {
      continue;
    }

    // Salary
    if (entityType === 'Salary' || id.startsWith('salary_') || data.totalEarnings !== undefined) {
      const parsed = parseMonthYear(data.isoMonth ?? data.monthYear ?? id);
      const isoMonth = parsed ? toIsoMonth(parsed.y, parsed.m) : '1970-01';
      const sortKey = parsed ? parsed.y * 100 + parsed.m : toNumber(data.sortKey);
      salary.push({
        id,
        monthYear: String(data.monthYear ?? isoMonth),
        isoMonth,
        sortKey,
        empNumber: data.empNumber ? String(data.empNumber) : undefined,
        uan: data.uan ? String(data.uan) : undefined,
        bankName: data.bankName ? String(data.bankName) : undefined,
        bankAccount: data.bankAccount ? String(data.bankAccount) : undefined,
        grade: data.grade ? String(data.grade) : undefined,
        taxRegime: data.taxRegime ? String(data.taxRegime) : undefined,
        totalEarnings: toNumber(data.totalEarnings),
        totalDeductions: toNumber(data.totalDeductions),
        employeePF: toNumber(data.employeePF),
        taxDeduction: toNumber(data.taxDeduction),
        gratuity: toNumber(data.gratuity),
        createdAt: data.createdAt ? String(data.createdAt) : undefined,
      });
      continue;
    }

    // Fuel
    if (entityType === 'Fuel' || id.startsWith('fuel_') || data.odo !== undefined) {
      const dateRaw = String(data.date ?? '');
      const parsedMonth = parseMonthYear(data.isoMonth ?? data.monthYear ?? dateRaw);
      const isoMonth = parsedMonth ? toIsoMonth(parsedMonth.y, parsedMonth.m) : '1970-01';
      const { isoDate } = parseLegacyDate(dateRaw, isoMonth);
      const odo = toNumber(data.odo);
      const fTrip = toNumber(data.fTrip);
      const amount = toNumber(data.amount);
      const rate = toNumber(data.rate);
      const liters = toNumber(data.liters) || (rate > 0 ? Number((amount / rate).toFixed(2)) : 0);
      fuel.push({
        id,
        isoMonth,
        dateRaw,
        isoDate,
        odo,
        fTrip,
        trueReserveOdo: toNumber(data.trueReserveOdo) || odo - fTrip,
        amount,
        rate,
        liters,
        createdAt: data.createdAt ? String(data.createdAt) : undefined,
      });
      continue;
    }

    // Grouped Ledger Arrays (live index.html format)
    if (
      (id.startsWith('exp_ledger_') || entityType === 'Expenses') &&
      Array.isArray(data.items)
    ) {
      sawLedger = true;
      const y = toNumber(data.year);
      const m = toNumber(data.month);
      const fallback = y && m ? toIsoMonth(y, m) : (() => {
        const pm = parseMonthYear(data.isoMonth ?? data.monthYear ?? id);
        return pm ? toIsoMonth(pm.y, pm.m) : '1970-01';
      })();

      (data.items as Array<Record<string, unknown>>).forEach((item, idx) => {
        const desc = String(item.desc ?? '').trim();
        const amt = toNumber(item.amt);
        if (!desc && amt <= 0) return;
        const dateRaw = String(item.date ?? '');
        const { isoDate, missingYear } = parseLegacyDate(dateRaw, fallback);
        const { normalizedName, isRepaymentReceipt } = normalizeCounterpartyName(desc);
        expenses.push({
          id: `${id}#${idx}`,
          source: 'legacy_ledger',
          entityType: 'Expenses',
          category: String(item.category ?? 'Misc'),
          desc,
          amt,
          dateRaw,
          isoDate,
          isoMonth: fallback,
          isDone: Boolean(item.isDone),
          isRepaymentReceipt,
          normalizedName,
          missingYear,
        });
      });
      continue;
    }

    if (
      (id.startsWith('obl_ledger_') || entityType === 'Obligations') &&
      Array.isArray(data.items)
    ) {
      sawLedger = true;
      const y = toNumber(data.year);
      const m = toNumber(data.month);
      const fallback = y && m ? toIsoMonth(y, m) : (() => {
        const pm = parseMonthYear(data.isoMonth ?? data.monthYear ?? id);
        return pm ? toIsoMonth(pm.y, pm.m) : '1970-01';
      })();

      (data.items as Array<Record<string, unknown>>).forEach((item, idx) => {
        const desc = String(item.desc ?? '').trim();
        const amt = toNumber(item.amt);
        if (!desc && amt <= 0) return;
        const dateRaw = String(item.date ?? '');
        const { isoDate, missingYear } = parseLegacyDate(dateRaw, fallback);
        const { normalizedName, isRepaymentReceipt } = normalizeCounterpartyName(desc);
        obligations.push({
          id: `${id}#${idx}`,
          source: 'legacy_ledger',
          entityType: 'Obligations',
          category: String(item.category ?? 'Borrowed'),
          desc,
          amt,
          dateRaw,
          isoDate,
          isoMonth: fallback,
          originIsoMonth: fallback,
          isDone: Boolean(item.isDone),
          isRepaymentReceipt,
          normalizedName,
          missingYear,
        });
      });
      continue;
    }

    // Flat per-record Expense (seed-data.json format)
    if (entityType === 'Expenses' || id.startsWith('exp_')) {
      sawFlat = true;
      const pm = parseMonthYear(data.isoMonth ?? data.monthYear ?? id);
      const isoMonth = pm ? toIsoMonth(pm.y, pm.m) : '1970-01';
      const dateRaw = String(data.date ?? '');
      const { isoDate, missingYear } = parseLegacyDate(dateRaw, isoMonth);
      const desc = String(data.desc ?? '').trim();
      const { normalizedName, isRepaymentReceipt } = normalizeCounterpartyName(desc);
      expenses.push({
        id,
        source: 'legacy_flat',
        entityType: 'Expenses',
        category: String(data.category ?? 'Misc'),
        desc,
        amt: toNumber(data.amt),
        dateRaw,
        isoDate,
        isoMonth,
        isDone: Boolean(data.isDone),
        isRepaymentReceipt,
        normalizedName,
        missingYear,
      });
      continue;
    }

    // Flat per-record Obligation (seed-data.json format)
    if (entityType === 'Obligations' || id.startsWith('obl_')) {
      sawFlat = true;
      const pm = parseMonthYear(data.isoMonth ?? data.monthYear ?? id);
      const isoMonth = pm ? toIsoMonth(pm.y, pm.m) : '1970-01';
      const om = parseMonthYear(data.originMonthYear ?? data.isoMonth ?? data.monthYear ?? id);
      const originIsoMonth = om ? toIsoMonth(om.y, om.m) : isoMonth;
      const dateRaw = String(data.date ?? '');
      const { isoDate, missingYear } = parseLegacyDate(dateRaw, isoMonth);
      const desc = String(data.desc ?? '').trim();
      const { normalizedName, isRepaymentReceipt } = normalizeCounterpartyName(desc);
      obligations.push({
        id,
        source: 'legacy_flat',
        entityType: 'Obligations',
        category: String(data.category ?? 'Borrowed'),
        desc,
        amt: toNumber(data.amt),
        dateRaw,
        isoDate,
        isoMonth,
        originIsoMonth,
        isDone: Boolean(itemOrData(data, 'isDone')),
        isRepaymentReceipt,
        normalizedName,
        missingYear,
      });
    }
  }

  salary.sort((a, b) => a.sortKey - b.sortKey);
  fuel.sort((a, b) => a.odo - b.odo);

  const detectedSchema =
    sawFlat && sawLedger
      ? 'hybrid'
      : sawLedger
      ? 'ledger'
      : sawFlat
      ? 'flat'
      : docs.length > 0
      ? 'flat'
      : 'empty';

  return {
    salary,
    expenses,
    obligations,
    fuel,
    rawDocCount: docs.length,
    detectedSchema,
  };
}

function itemOrData(obj: Record<string, unknown>, key: string): unknown {
  return obj[key];
}

/** Adapter specifically for seed-data.json shape */
export function adaptSeedJson(seed: {
  Salary?: Array<Record<string, unknown>>;
  Expenses?: Array<Record<string, unknown>>;
  Obligations?: Array<Record<string, unknown>>;
  Fuel?: Array<Record<string, unknown>>;
}): LegacySnapshot {
  const docs: Array<{ id: string; data: Record<string, unknown> }> = [];
  for (const s of seed.Salary ?? []) {
    docs.push({ id: String(s.id ?? `salary_${s.isoMonth ?? s.monthYear}`), data: { ...s, entityType: 'Salary' } });
  }
  for (const e of seed.Expenses ?? []) {
    docs.push({ id: String(e.id ?? `exp_${e.isoMonth}_${Math.random()}`), data: { ...e, entityType: 'Expenses' } });
  }
  for (const o of seed.Obligations ?? []) {
    docs.push({ id: String(o.id ?? `obl_${o.isoMonth}_${Math.random()}`), data: { ...o, entityType: 'Obligations' } });
  }
  for (const f of seed.Fuel ?? []) {
    docs.push({ id: String(f.id ?? `fuel_${f.odo}`), data: { ...f, entityType: 'Fuel' } });
  }
  return adaptLegacyFirestoreDocs(docs);
}
