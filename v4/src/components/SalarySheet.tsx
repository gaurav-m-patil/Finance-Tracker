import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { getLocalCurrentMonth } from '../domain/financeMath';
import type { SalaryRecord } from '../domain/types';

interface Props {
  open: boolean;
  initialRecord?: SalaryRecord | null;
  latestRecord?: SalaryRecord | null;
  onClose: () => void;
  onSave: (record: SalaryRecord) => void;
}

const MONTH_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function toDisplayMonthYear(isoMonth: string): string {
  const [y, m] = isoMonth.split('-');
  const idx = parseInt(m, 10) - 1;
  return `${MONTH_NAMES[idx] ?? 'JAN'} ${y}`;
}

export function SalarySheet({ open, initialRecord, latestRecord, onClose, onSave }: Props) {
  const defaultIso = getLocalCurrentMonth();
  const [isoMonth, setIsoMonth] = useState(defaultIso);
  const [totalEarnings, setTotalEarnings] = useState('');
  const [totalDeductions, setTotalDeductions] = useState('');
  const [employeePF, setEmployeePF] = useState('');
  const [taxDeduction, setTaxDeduction] = useState('0');
  const [gratuity, setGratuity] = useState('');
  const [showBank, setShowBank] = useState(false);
  const [empNumber, setEmpNumber] = useState('');
  const [uan, setUan] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [grade, setGrade] = useState('');
  const [taxRegime, setTaxRegime] = useState('New');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const src = initialRecord ?? latestRecord;
    setIsoMonth(initialRecord?.isoMonth ?? defaultIso);
    setTotalEarnings(initialRecord ? String(initialRecord.totalEarnings) : '');
    setTotalDeductions(initialRecord ? String(initialRecord.totalDeductions) : '');
    setEmployeePF(initialRecord ? String(initialRecord.employeePF) : latestRecord ? String(latestRecord.employeePF) : '');
    setTaxDeduction(initialRecord ? String(initialRecord.taxDeduction) : '0');
    setGratuity(initialRecord ? String(initialRecord.gratuity) : latestRecord ? String(latestRecord.gratuity) : '');
    setEmpNumber(src?.empNumber ?? '');
    setUan(src?.uan ?? '');
    setBankName(src?.bankName ?? '');
    setBankAccount(src?.bankAccount ?? '');
    setGrade(src?.grade ?? '');
    setTaxRegime(src?.taxRegime ?? 'New');
    setShowBank(false);
    setError('');
  }, [open, initialRecord, latestRecord, defaultIso]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const earn = parseFloat(totalEarnings);
    const ded = parseFloat(totalDeductions) || 0;
    const pf = parseFloat(employeePF) || 0;
    const tax = parseFloat(taxDeduction) || 0;
    const grat = parseFloat(gratuity) || 0;

    if (!/^\d{4}-\d{2}$/.test(isoMonth)) {
      setError('Select a valid salary month.');
      return;
    }
    if (!Number.isFinite(earn) || earn <= 0) {
      setError('Enter valid earnings greater than ₹0.');
      return;
    }

    const [yStr, mStr] = isoMonth.split('-');
    const sortKey = parseInt(yStr, 10) * 100 + parseInt(mStr, 10);

    onSave({
      id: initialRecord?.id ?? `salary_${isoMonth}`,
      monthYear: toDisplayMonthYear(isoMonth),
      isoMonth,
      sortKey,
      empNumber: empNumber.trim() || undefined,
      uan: uan.trim() || undefined,
      bankName: bankName.trim() || undefined,
      bankAccount: bankAccount.trim() || undefined,
      grade: grade.trim() || undefined,
      taxRegime,
      totalEarnings: earn,
      totalDeductions: ded,
      employeePF: pf,
      taxDeduction: tax,
      gratuity: grat,
      createdAt: initialRecord?.createdAt ?? new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="card w-full max-w-[460px] max-h-[90vh] overflow-y-auto rounded-b-none rounded-t-3xl px-5 pt-3 pb-7 safe-bottom shadow-2xl">
        <div
          className="mx-auto mb-3 h-1 w-10 rounded-full opacity-30"
          style={{ background: 'var(--text-muted)' }}
        />
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold">
              {initialRecord ? 'Edit Salary Slip' : 'Add Salary Slip'}
            </h3>
            <p className="text-[11px] text-muted">
              Bank &amp; ID details auto-prefill from your previous slip
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="surface-muted flex h-8 w-8 items-center justify-center rounded-full"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-xs text-muted block mb-1">Salary Month</label>
            <input
              type="month"
              value={isoMonth}
              onChange={(e) => setIsoMonth(e.target.value)}
              className="surface-muted w-full rounded-xl px-3.5 py-2 text-sm font-semibold tabular outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-xs text-muted block mb-1">Earnings (₹)</label>
              <input
                type="number"
                inputMode="decimal"
                value={totalEarnings}
                onChange={(e) => setTotalEarnings(e.target.value)}
                placeholder="0"
                className="surface-muted w-full rounded-xl px-3.5 py-2 text-sm font-semibold tabular outline-none"
                autoFocus
              />
            </div>
            <div>
              <label className="text-xs text-muted block mb-1">Deductions (₹)</label>
              <input
                type="number"
                inputMode="decimal"
                value={totalDeductions}
                onChange={(e) => setTotalDeductions(e.target.value)}
                placeholder="0"
                className="surface-muted w-full rounded-xl px-3.5 py-2 text-sm font-semibold tabular outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[11px] text-muted block mb-1">Emp. PF</label>
              <input
                type="number"
                value={employeePF}
                onChange={(e) => setEmployeePF(e.target.value)}
                className="surface-muted w-full rounded-xl px-2.5 py-2 text-xs font-semibold tabular outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] text-muted block mb-1">Tax Cut</label>
              <input
                type="number"
                value={taxDeduction}
                onChange={(e) => setTaxDeduction(e.target.value)}
                className="surface-muted w-full rounded-xl px-2.5 py-2 text-xs font-semibold tabular outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] text-muted block mb-1">Gratuity</label>
              <input
                type="number"
                value={gratuity}
                onChange={(e) => setGratuity(e.target.value)}
                className="surface-muted w-full rounded-xl px-2.5 py-2 text-xs font-semibold tabular outline-none"
              />
            </div>
          </div>

          {/* Collapsible Identity & Bank Section */}
          <button
            type="button"
            onClick={() => setShowBank((b) => !b)}
            className="surface-muted w-full flex items-center justify-between rounded-xl px-3.5 py-2 text-xs font-medium"
          >
            <span>Identity &amp; Bank Details</span>
            {showBank ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {showBank && (
            <div className="grid grid-cols-2 gap-2.5">
              <input
                placeholder="Employee ID"
                value={empNumber}
                onChange={(e) => setEmpNumber(e.target.value)}
                className="surface-muted rounded-xl px-3 py-2 text-xs outline-none"
              />
              <input
                placeholder="UAN Number"
                value={uan}
                onChange={(e) => setUan(e.target.value)}
                className="surface-muted rounded-xl px-3 py-2 text-xs outline-none"
              />
              <input
                placeholder="Bank Name"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="surface-muted rounded-xl px-3 py-2 text-xs outline-none"
              />
              <input
                placeholder="Account No."
                value={bankAccount}
                onChange={(e) => setBankAccount(e.target.value)}
                className="surface-muted rounded-xl px-3 py-2 text-xs outline-none"
              />
              <input
                placeholder="Grade"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="surface-muted rounded-xl px-3 py-2 text-xs outline-none"
              />
              <select
                value={taxRegime}
                onChange={(e) => setTaxRegime(e.target.value)}
                className="surface-muted rounded-xl px-3 py-2 text-xs outline-none"
              >
                <option value="New">New Regime</option>
                <option value="Old">Old Regime</option>
              </select>
            </div>
          )}

          {error && (
            <p className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded-xl py-3 text-sm font-semibold text-white active:scale-[0.98]"
            style={{ background: 'var(--accent)' }}
          >
            {initialRecord ? 'Save Salary Changes' : 'Save Salary Slip'}
          </button>
        </form>
      </div>
    </div>
  );
}
