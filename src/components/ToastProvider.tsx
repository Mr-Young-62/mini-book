import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, CalendarClock, CheckCircle2, X } from 'lucide-react';

export type ToastTone = 'success' | 'loan' | 'warning' | 'error';

export interface ToastInput {
  tone: ToastTone;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

interface ToastItem extends ToastInput {
  id: string;
  exiting?: boolean;
}

interface ToastContextValue {
  notify: (input: ToastInput) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE_STYLES: Record<
  ToastTone,
  {
    iconWrap: string;
    actionBtn: string;
  }
> = {
  success: {
    iconWrap: 'bg-primary-container text-primary',
    actionBtn: 'bg-primary-container text-on-primary-container hover:bg-primary-container-hover',
  },
  loan: {
    iconWrap: 'bg-secondary-container text-on-secondary-container',
    actionBtn: 'bg-secondary-container text-on-secondary-container hover:bg-secondary-container-hover',
  },
  warning: {
    iconWrap: 'bg-warning-container text-on-warning-container',
    actionBtn: 'bg-warning-container text-on-warning-container hover:bg-warning-container-hover',
  },
  error: {
    iconWrap: 'bg-error-container text-on-error-container',
    actionBtn: 'bg-error-container text-on-error-container hover:bg-error-container-hover',
  },
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());
  const exitTimersRef = useRef<Map<string, number>>(new Map());

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    if (exitTimersRef.current.has(id)) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      setToasts((prev) => prev.filter((item) => item.id !== id));
      return;
    }

    setToasts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, exiting: true } : item)),
    );
    const exitTimer = window.setTimeout(() => {
      exitTimersRef.current.delete(id);
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 155);
    exitTimersRef.current.set(id, exitTimer);
  }, []);

  const notify = useCallback(
    (input: ToastInput) => {
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;
      const durationMs = input.durationMs ?? (input.tone === 'warning' || input.tone === 'error' ? 7500 : 5000);

      setToasts((prev) => {
        const next = [...prev, { ...input, id }];
        if (next.length > 3) {
          const evicted = next[0];
          const oldTimer = timersRef.current.get(evicted.id);
          if (oldTimer !== undefined) {
            window.clearTimeout(oldTimer);
            timersRef.current.delete(evicted.id);
          }
          const oldExitTimer = exitTimersRef.current.get(evicted.id);
          if (oldExitTimer !== undefined) {
            window.clearTimeout(oldExitTimer);
            exitTimersRef.current.delete(evicted.id);
          }
          return next.slice(-3);
        }
        return next;
      });

      const timer = window.setTimeout(() => {
        timersRef.current.delete(id);
        dismiss(id);
      }, durationMs);
      timersRef.current.set(id, timer);
    },
    [dismiss],
  );

  useEffect(() => {
    const timers = timersRef.current;
    const exitTimers = exitTimersRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
      for (const exitTimer of exitTimers.values()) {
        window.clearTimeout(exitTimer);
      }
      exitTimers.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed inset-x-4 top-[calc(1rem+env(safe-area-inset-top,0px))] sm:left-auto sm:right-5 sm:top-5 sm:w-[360px] z-[110] space-y-2.5 pointer-events-none"
        >
          {toasts.map((toast) => {
            const style = TONE_STYLES[toast.tone];
            const isAlert = toast.tone === 'warning' || toast.tone === 'error';
            return (
              <div
                key={toast.id}
                role={isAlert ? 'alert' : 'status'}
                className={`${toast.exiting ? 'toast-exit' : 'toast-enter'} pointer-events-auto relative overflow-hidden rounded-[18px] bg-white shadow-[0_12px_32px_rgba(74,56,38,0.14)] p-3.5 flex items-start gap-3`}
              >
                <span
                  aria-hidden="true"
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] ${style.iconWrap}`}
                >
                  {toast.tone === 'success' ? (
                    <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
                  ) : toast.tone === 'loan' ? (
                    <CalendarClock className="h-4 w-4" strokeWidth={1.75} />
                  ) : toast.tone === 'warning' ? (
                    <AlertTriangle className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <AlertCircle className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </span>

                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="text-[13px] font-bold leading-snug text-on-surface">
                    {toast.title}
                  </p>
                  {toast.description && (
                    <p className="mt-0.5 text-[12px] leading-relaxed text-on-surface-subtle">
                      {toast.description}
                    </p>
                  )}
                  {toast.actionLabel && toast.onAction && (
                    <button
                      type="button"
                      onClick={() => {
                        toast.onAction?.();
                        dismiss(toast.id);
                      }}
                      className={`touch-target-y mt-2 inline-flex min-h-[36px] items-center rounded-full px-3.5 text-[11.5px] font-semibold transition-colors ${style.actionBtn}`}
                    >
                      {toast.actionLabel}
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label="Tutup notifikasi"
                  className="touch-target inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      notify: () => {},
    };
  }
  return ctx;
}
