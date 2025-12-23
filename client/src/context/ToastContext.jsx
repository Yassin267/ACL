import { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';

const ToastContext = createContext();

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const removeToast = useCallback((id) => {
    // Clear any existing timers for this toast
    if (timersRef.current.has(id)) {
      const timers = timersRef.current.get(id);
      if (timers.dismiss) clearTimeout(timers.dismiss);
      if (timers.remove) clearTimeout(timers.remove);
      timersRef.current.delete(id);
    }

    // Start closing animation
    setToasts(prev => {
      const updated = prev.map(t => t.id === id ? { ...t, closing: true } : t);
      return updated;
    });
    
    // Remove after animation completes
    const removeTimer = setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
      timersRef.current.delete(id);
    }, 300);

    // Store remove timer
    const existing = timersRef.current.get(id) || {};
    timersRef.current.set(id, { ...existing, remove: removeTimer });
  }, []);

  const showToast = useCallback((message, type = 'info', duration = 5000) => {
    const id = Date.now() + Math.random();
    
    // Add toast
    setToasts(prev => [...prev, { id, message, type }]);

    // Set auto-dismiss timer
    if (duration > 0) {
      const dismissTimer = setTimeout(() => {
        removeToast(id);
      }, duration);

      // Store timer reference
      timersRef.current.set(id, { dismiss: dismissTimer });
    }

    return id;
  }, [removeToast]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      timersRef.current.forEach(timers => {
        if (timers.dismiss) clearTimeout(timers.dismiss);
        if (timers.remove) clearTimeout(timers.remove);
      });
      timersRef.current.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ toasts, showToast, removeToast }}>
      {children}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return context;
}
