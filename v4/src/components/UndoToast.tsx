import { RotateCcw, CheckCircle2 } from 'lucide-react';

export interface ToastNotice {
  id: number;
  message: string;
  onUndo?: () => void;
}

interface Props {
  toast: ToastNotice | null;
  onDismiss: () => void;
}

export function UndoToast({ toast, onDismiss }: Props) {
  if (!toast) return null;
  return (
    <div className="fixed bottom-24 left-1/2 z-50 w-[92%] max-w-[420px] -translate-x-1/2">
      <div
        className="flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm text-white shadow-xl"
        style={{ background: '#0f172a', border: '1px solid #1e293b' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span className="truncate">{toast.message}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {toast.onUndo && (
            <button
              type="button"
              onClick={() => {
                toast.onUndo?.();
                onDismiss();
              }}
              className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-medium text-indigo-300 hover:bg-white/20"
            >
              <RotateCcw className="h-3 w-3" />
              Undo
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
