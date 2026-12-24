import { normalizeCounterpartyName } from './legacyAdapter';
import type {
  LegacyItem,
  ReconciliationItem,
  ReconciliationResolution,
} from './types';

/**
 * Analyzes legacy obligations for split-brain repayment rows ("Repaid: X" vs "X"),
 * overpayments (e.g., Vinay V ₹30,000 pending vs ₹40,000 repaid), orphan repayments,
 * and ambiguous matching. NEVER silently merges or discards money.
 */
export function analyzeReconciliation(
  legacyObligations: LegacyItem[],
  savedDecisions: Record<string, ReconciliationResolution> = {}
): ReconciliationItem[] {
  const issues: ReconciliationItem[] = [];
  const personBuckets = new Map<
    string,
    { displayName: string; debts: LegacyItem[]; repayments: LegacyItem[] }
  >();

  for (const item of legacyObligations) {
    if (item.category !== 'Borrowed' && item.category !== 'Lent') continue;
    const { cleanName, normalizedName, isRepaymentReceipt } =
      normalizeCounterpartyName(item.desc);
    if (!normalizedName) continue;

    let bucket = personBuckets.get(normalizedName);
    if (!bucket) {
      bucket = { displayName: cleanName, debts: [], repayments: [] };
      personBuckets.set(normalizedName, bucket);
    }

    if (isRepaymentReceipt) {
      bucket.repayments.push(item);
    } else {
      bucket.debts.push(item);
    }
  }

  for (const [normalizedName, bucket] of personBuckets.entries()) {
    const { displayName, debts, repayments } = bucket;
    if (repayments.length === 0) continue;

    const debtTotal = debts.reduce((sum, d) => sum + d.amt, 0);
    const pendingDebtTotal = debts
      .filter((d) => !d.isDone)
      .reduce((sum, d) => sum + d.amt, 0);
    const repaymentTotal = repayments.reduce((sum, r) => sum + r.amt, 0);

    const baseId = `rec_${normalizedName.replace(/\s+/g, '_')}`;

    if (debts.length === 0) {
      issues.push({
        id: `${baseId}_orphan`,
        issueType: 'orphan_repayment',
        personName: displayName,
        normalizedName,
        summary: `Repayment of ₹${repaymentTotal.toLocaleString('en-IN')} logged with no matching original debt row.`,
        debtIds: [],
        repaymentIds: repayments.map((r) => r.id),
        debtTotal: 0,
        repaymentTotal,
        difference: repaymentTotal,
        severity: 'high',
        resolution: savedDecisions[`${baseId}_orphan`] ?? 'pending',
      });
      continue;
    }

    if (repaymentTotal > debtTotal) {
      issues.push({
        id: `${baseId}_overpay`,
        issueType: 'overpayment',
        personName: displayName,
        normalizedName,
        summary: `Repaid ₹${repaymentTotal.toLocaleString('en-IN')} exceeds logged debt of ₹${debtTotal.toLocaleString('en-IN')} by ₹${(repaymentTotal - debtTotal).toLocaleString('en-IN')}. Confirm if original debt was already reduced.`,
        debtIds: debts.map((d) => d.id),
        repaymentIds: repayments.map((r) => r.id),
        debtTotal,
        repaymentTotal,
        difference: repaymentTotal - debtTotal,
        severity: 'high',
        resolution: savedDecisions[`${baseId}_overpay`] ?? 'pending',
      });
      continue;
    }

    // Legacy confirmSettlement() subtracted partial repayment from original row AND created a separate "Repaid:" row
    if (pendingDebtTotal > 0 && repaymentTotal > 0) {
      issues.push({
        id: `${baseId}_split`,
        issueType: 'ambiguous_match',
        personName: displayName,
        normalizedName,
        summary: `Shows ₹${pendingDebtTotal.toLocaleString('en-IN')} still pending plus a separate ₹${repaymentTotal.toLocaleString('en-IN')} "Repaid:" receipt. Confirm whether original borrowed total was ₹${(pendingDebtTotal + repaymentTotal).toLocaleString('en-IN')}.`,
        debtIds: debts.map((d) => d.id),
        repaymentIds: repayments.map((r) => r.id),
        debtTotal: pendingDebtTotal,
        repaymentTotal,
        difference: pendingDebtTotal + repaymentTotal,
        severity: 'medium',
        resolution: savedDecisions[`${baseId}_split`] ?? 'pending',
      });
    }
  }

  return issues.sort((a, b) => {
    const sevOrder = { high: 0, medium: 1, low: 2 };
    return sevOrder[a.severity] - sevOrder[b.severity] || b.difference - a.difference;
  });
}
