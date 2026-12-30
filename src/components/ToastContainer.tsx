import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useScheduleStore } from '../store/useScheduleStore';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useScheduleStore();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[90] flex flex-col gap-2 pointer-events-none w-max max-w-[92vw]">
      {toasts.map((t) => {
        const icon =
          t.kind === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : t.kind === 'info' ? (
            <Info className="w-4 h-4 text-sky-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          );

        return (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-2 px-4 py-2.5 rounded-full bg-zinc-900/92 text-white text-sm font-medium shadow-xl backdrop-blur-md animate-toast-in"
            style={{ transform: 'none' }}
          >
            {icon}
            <span className="truncate max-w-[70vw]">{t.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="ml-1 opacity-60 hover:opacity-100 cursor-pointer"
              aria-label="关闭提示"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
