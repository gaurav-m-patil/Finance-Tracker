import { useState } from 'react';
import { EmisView } from './EmisView';
import { PeopleView } from './PeopleView';
import type { RecurringEmiView } from '../domain/financeMath';
import type { PersonSummary } from '../domain/selectors';

interface Props {
  initialSection?: 'emis' | 'dues';
  currentMonth: string;
  onChangeMonth: (nextMonth: string) => void;
  emis: RecurringEmiView[];
  closedEmis: RecurringEmiView[];
  monthlyEmiTotal: number;
  emiLoadRatioPct: number;
  latestInHand: number;
  onAddEmi: () => void;
  onToggleInstallmentPaid: (
    emi: RecurringEmiView,
    month: string,
    isPaid: boolean,
    paymentTxId?: string
  ) => void;
  onPayAllDue: (emi: RecurringEmiView) => void;
  onEditEmi: (
    emiId: string,
    patch: { title: string; monthlyAmount: number; dueDay: number; startMonth: string }
  ) => void;
  onDeleteEmi: (emiId: string) => void;
  onCloseLoan: (emiId: string, closedMonth: string) => void;
  onReopenLoan: (emiId: string) => void;
  people: PersonSummary[];
  totalBorrowed: number;
  totalLent: number;
  onLogPayment: (
    name: string,
    direction: 'repayment_out' | 'repayment_in',
    suggestedAmount: number
  ) => void;
  onEditDueEntry: (
    entryId: string,
    source: 'legacy' | 'v4',
    kind: 'borrowed' | 'lent' | 'repaid_out' | 'repaid_in',
    patch: { title: string; amount: number }
  ) => void;
  onDeleteDueEntry: (
    entryId: string,
    kind: 'borrowed' | 'lent' | 'repaid_out' | 'repaid_in'
  ) => void;
}

export function CommitView(props: Props) {
  const [section, setSection] = useState<'emis' | 'dues'>(props.initialSection ?? 'emis');

  return (
    <div className="space-y-3.5">
      <div className="surface-muted grid grid-cols-2 rounded-xl p-1 gap-1 text-xs">
        <button
          type="button"
          onClick={() => setSection('emis')}
          className="rounded-lg py-1.5 font-semibold transition"
          style={{
            background: section === 'emis' ? 'var(--surface)' : 'transparent',
            color: section === 'emis' ? 'var(--text)' : 'var(--text-muted)',
          }}
        >
          EMIs ({props.emis.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('dues')}
          className="rounded-lg py-1.5 font-semibold transition"
          style={{
            background: section === 'dues' ? 'var(--surface)' : 'transparent',
            color: section === 'dues' ? 'var(--text)' : 'var(--text-muted)',
          }}
        >
          Dues ({props.people.length})
        </button>
      </div>

      {section === 'emis' ? (
        <EmisView
          currentMonth={props.currentMonth}
          onChangeMonth={props.onChangeMonth}
          emis={props.emis}
          closedEmis={props.closedEmis}
          monthlyEmiTotal={props.monthlyEmiTotal}
          emiLoadRatioPct={props.emiLoadRatioPct}
          latestInHand={props.latestInHand}
          onAddEmi={props.onAddEmi}
          onToggleInstallmentPaid={props.onToggleInstallmentPaid}
          onPayAllDue={props.onPayAllDue}
          onEditEmi={props.onEditEmi}
          onDeleteEmi={props.onDeleteEmi}
          onCloseLoan={props.onCloseLoan}
          onReopenLoan={props.onReopenLoan}
        />
      ) : (
        <PeopleView
          people={props.people}
          totalBorrowed={props.totalBorrowed}
          totalLent={props.totalLent}
          onLogPayment={props.onLogPayment}
          onEditEntry={props.onEditDueEntry}
          onDeleteEntry={props.onDeleteDueEntry}
        />
      )}
    </div>
  );
}
