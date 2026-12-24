import { z } from 'zod';

/** ISO month key: "YYYY-MM" */
export type IsoMonth = string;

/** ISO date key: "YYYY-MM-DD" */
export type IsoDate = string;

export type ObligationKind = 'emi' | 'borrowed' | 'lent';

export type TransactionType =
  | 'expense'
  | 'repayment_out'
  | 'repayment_in'
  | 'emi_payment'
  | 'fuel';

export interface SalaryRecord {
  id: string;
  monthYear: string;
  isoMonth: IsoMonth;
  sortKey: number;
  empNumber?: string;
  uan?: string;
  bankName?: string;
  bankAccount?: string;
  grade?: string;
  taxRegime?: string;
  totalEarnings: number;
  totalDeductions: number;
  employeePF: number;
  taxDeduction: number;
  gratuity: number;
  createdAt?: string;
}

export interface LegacyItem {
  id: string;
  source: 'legacy_flat' | 'legacy_ledger';
  entityType: 'Expenses' | 'Obligations';
  category: 'Home' | 'Misc' | 'EMI' | 'Borrowed' | 'Lent' | string;
  desc: string;
  amt: number;
  dateRaw: string;
  isoDate?: IsoDate;
  isoMonth: IsoMonth;
  originIsoMonth?: IsoMonth;
  isDone: boolean;
  isRepaymentReceipt: boolean;
  normalizedName: string;
  missingYear: boolean;
}

export interface FuelLog {
  id: string;
  isoMonth: IsoMonth;
  dateRaw: string;
  isoDate?: IsoDate;
  odo: number;
  fTrip: number;
  trueReserveOdo: number;
  amount: number;
  rate: number;
  liters: number;
  createdAt?: string;
}

export interface Counterparty {
  id: string;
  displayName: string;
  normalizedName: string;
  aliases: string[];
  note?: string;
}

export interface Obligation {
  id: string;
  kind: ObligationKind;
  counterpartyId?: string;
  title: string;
  normalizedTitle: string;
  principalAmount: number;
  monthlyAmount?: number;
  totalInstallments?: number;
  paidInstallments?: number;
  startMonth: IsoMonth;
  dueDay: number;
  status: 'active' | 'closed';
  /** Month in which the loan was marked closed; it will NOT appear from closedMonth + 1 onward */
  closedMonth?: IsoMonth;
  origin: 'legacy' | 'v4';
  legacyRefIds: string[];
  note?: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  date: IsoDate;
  month: IsoMonth;
  /** For emi_payment rows, the specific installment month ("YYYY-MM") settled */
  emiMonth?: IsoMonth;
  category: string;
  title: string;
  obligationId?: string;
  counterpartyId?: string;
  isDone: boolean;
  origin: 'legacy' | 'v4';
  legacyRefId?: string;
  notes?: string;
  deletedAt?: string;
  createdAt: string;
}

export type ReconciliationIssueType =
  | 'overpayment'
  | 'orphan_repayment'
  | 'ambiguous_match'
  | 'missing_year';

export type ReconciliationResolution =
  | 'pending'
  | 'merged'
  | 'kept_separate'
  | 'confirmed_as_is';

export interface ReconciliationItem {
  id: string;
  issueType: ReconciliationIssueType;
  personName: string;
  normalizedName: string;
  summary: string;
  debtIds: string[];
  repaymentIds: string[];
  debtTotal: number;
  repaymentTotal: number;
  difference: number;
  severity: 'high' | 'medium' | 'low';
  resolution: ReconciliationResolution;
}

export interface V4OverlayState {
  /** Custom transactions created in v4 shadow store (never touches legacy) */
  transactions: Transaction[];
  /** Custom obligations/EMIs created or edited in v4 shadow store */
  obligations: Obligation[];
  /** Custom fuel logs added in v4 shadow store */
  fuelLogs: FuelLog[];
  /** Custom or edited salary slips added via app */
  salaryRecords?: SalaryRecord[];
  /** Soft-deleted salary record IDs (for legacy salary entries removed by user) */
  deletedSalaryIds?: string[];
  /** Soft-deleted fuel record IDs */
  deletedFuelIds?: string[];
  /** Resolved reconciliation decisions keyed by ReconciliationItem.id */
  reconciliationDecisions: Record<string, ReconciliationResolution>;
  /** Dismissed/settled legacy obligation IDs mapped to total shadow-paid amount */
  legacySettlementOverrides: Record<string, { paid: number; lastDate: IsoDate }>;
  /** When true, archived EMI & People records from GP_FCC_finance are hidden for a clean start */
  hideLegacyObligations?: boolean;
  /** Custom monthly budget target for Home/Misc variable spending */
  plannedMonthlyVariableBudget: number;
  updatedAt?: string;
}

export interface LegacySnapshot {
  salary: SalaryRecord[];
  expenses: LegacyItem[];
  obligations: LegacyItem[];
  fuel: FuelLog[];
  rawDocCount: number;
  detectedSchema: 'flat' | 'ledger' | 'hybrid' | 'empty';
}

export const QuickExpenseSchema = z.object({
  title: z.string().trim().min(1, 'Enter a description'),
  amount: z.number().finite().positive('Amount must be greater than 0'),
  category: z.enum(['Home', 'Misc']),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date'),
  isDone: z.boolean().default(true),
  notes: z.string().optional(),
});

export const QuickObligationSchema = z.object({
  kind: z.enum(['emi', 'borrowed', 'lent']),
  title: z.string().trim().min(1, 'Enter a name'),
  amount: z.number().finite().positive('Amount must be greater than 0'),
  dueDay: z.number().int().min(1).max(31).default(5),
  totalInstallments: z.number().int().min(1).max(360).optional(),
  paidInstallments: z.number().int().min(0).max(360).optional(),
  startMonth: z.string().regex(/^\d{4}-\d{2}$/),
  note: z.string().optional(),
});

export const QuickFuelSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  odo: z.number().finite().positive('Odometer must be positive'),
  fTrip: z.number().finite().min(0).default(0),
  amount: z.number().finite().positive('Amount must be positive'),
  rate: z.number().finite().positive('Fuel rate must be positive'),
});
