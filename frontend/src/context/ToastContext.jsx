import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismiss = (id) => setToasts((prev) => prev.filter((t) => t.id !== id));

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-3 px-4 py-3 bg-surface-container border border-outline-variant/60 shadow-xl text-sm font-mono"
          >
            {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-success shrink-0" />}
            {t.type === 'error' && <AlertTriangle className="w-4 h-4 text-error shrink-0" />}
            {t.type === 'info' && <Info className="w-4 h-4 text-primary shrink-0" />}
            <span className="flex-1 text-on-surface text-xs">{t.message}</span>
            <button onClick={() => dismiss(t.id)} className="text-outline hover:text-on-surface">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
