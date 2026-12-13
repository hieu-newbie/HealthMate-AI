import * as React from 'react';
import { CheckCircle2, Info, AlertCircle, X } from 'lucide-react';
import { cn, generateId } from '@/lib/utils';

export type ToastVariant = 'success' | 'info' | 'error';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  toast: (opts: { title: string; description?: string; variant?: ToastVariant }) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastItem[]>([]);

  const dismiss = React.useCallback((id: string) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = React.useCallback(
    ({
      title,
      description,
      variant = 'success'
    }: {
      title: string;
      description?: string;
      variant?: ToastVariant;
    }) => {
      const id = generateId('toast');
      setItems((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      window.setTimeout(() => dismiss(id), 4200);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-20 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 lg:bottom-5"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className={cn(
              'pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 shadow-xl backdrop-blur-md hm-fade-in',
              item.variant === 'success' &&
                'border-emerald-200 bg-white/95 text-slate-900 dark:border-emerald-900/70 dark:bg-slate-900/95 dark:text-slate-100',
              item.variant === 'info' &&
                'border-sky-200 bg-white/95 text-slate-900 dark:border-sky-900/70 dark:bg-slate-900/95 dark:text-slate-100',
              item.variant === 'error' &&
                'border-rose-200 bg-rose-50/95 text-rose-950 dark:border-rose-900/70 dark:bg-rose-950/95 dark:text-rose-100'
            )}
          >
            <div className="mt-0.5 shrink-0">
              {item.variant === 'success' && (
                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              )}
              {item.variant === 'info' && (
                <Info className="h-5 w-5 text-sky-600 dark:text-sky-400" />
              )}
              {item.variant === 'error' && (
                <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{item.title}</p>
              {item.description && (
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  {item.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Đóng thông báo"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) throw new Error('useToast phải được gọi bên trong ToastProvider');
  return ctx;
}
