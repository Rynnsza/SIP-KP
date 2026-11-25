/* oxlint-disable react/only-export-components */
/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

export type ToastVariant = 'default' | 'success' | 'error' | 'warning';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: ToastVariant;
}

export type ToastFn = {
  (options: Omit<ToastItem, 'id'>): void;
  (variantOrTitle: ToastVariant | string, descriptionOrMessage?: string, variant?: ToastVariant): void;
};

interface ToastContextValue {
  toast: ToastFn;
  showToast: ToastFn;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast harus digunakan di dalam ToastProvider');
  }
  return ctx;
};

export const ToastProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast: ToastFn = useCallback(
    (
      arg1: Omit<ToastItem, 'id'> | ToastVariant | string,
      arg2?: string,
      arg3?: ToastVariant
    ) => {
      let title = 'Pemberitahuan';
      let description: string | undefined;
      let variant: ToastVariant = 'default';

      if (typeof arg1 === 'object' && arg1 !== null) {
        title = arg1.title;
        description = arg1.description;
        variant = arg1.variant || 'default';
      } else if (
        arg1 === 'success' ||
        arg1 === 'error' ||
        arg1 === 'warning' ||
        arg1 === 'default'
      ) {
        variant = arg1 as ToastVariant;
        title =
          variant === 'success'
            ? 'Berhasil'
            : variant === 'error'
            ? 'Gagal'
            : variant === 'warning'
            ? 'Peringatan'
            : 'Pemberitahuan';
        description = arg2;
      } else {
        title = String(arg1);
        description = arg2;
        variant = arg3 || 'default';
      }

      const id = Math.random().toString(36).substring(2, 9);
      const newToast: ToastItem = { id, title, description, variant };

      setToasts((prev) => [newToast, ...prev].slice(0, 3)); // Max 3 toasts

      setTimeout(() => {
        removeToast(id);
      }, 5000);
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ toast, showToast: toast }}>
      {children}
      {/* Toast container overlay */}
      <div className="fixed top-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 p-4 rounded-xl shadow-lg border backdrop-blur-md transition-all duration-300 animate-in slide-in-from-top-2 ${
              t.variant === 'success'
                ? 'bg-emerald-50/95 border-emerald-200 text-emerald-900'
                : t.variant === 'error'
                ? 'bg-red-50/95 border-red-200 text-red-900'
                : t.variant === 'warning'
                ? 'bg-amber-50/95 border-amber-200 text-amber-900'
                : 'bg-white/95 border-slate-200 text-slate-800'
            }`}
          >
            <div className="shrink-0 mt-0.5">
              {t.variant === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-600" />}
              {t.variant === 'error' && <AlertCircle className="w-5 h-5 text-red-600" />}
              {t.variant === 'warning' && <AlertTriangle className="w-5 h-5 text-amber-600" />}
              {t.variant === 'default' && <Info className="w-5 h-5 text-blue-600" />}
            </div>

            <div className="flex-1 min-w-0">
              <h4 className="text-xs font-semibold">{t.title}</h4>
              {t.description && (
                <p className="text-xs mt-0.5 opacity-90 leading-relaxed">{t.description}</p>
              )}
            </div>

            <button
              onClick={() => removeToast(t.id)}
              className="shrink-0 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};
