import { useToast } from '../context/ToastContext.jsx';

export default function ToastContainer() {
  const { toasts, removeToast } = useToast();

  return (
    <div className="toast-wrap">
      {toasts.map(toast => (
        <div 
          key={toast.id} 
          className={`toast toast-${toast.type}${toast.closing ? ' closing' : ''}`}
          role="alert"
          aria-live="polite"
        >
          <div style={{flex:1}}>{toast.message}</div>
          <button 
            onClick={() => removeToast(toast.id)}
            aria-label="Close notification"
            style={{
              background: 'none',
              border: 'none',
              color: 'inherit',
              cursor: 'pointer',
              fontSize: '16px',
              padding: '0 0 0 8px',
              display: 'flex',
              alignItems: 'center',
              opacity: 0.7,
              transition: 'opacity 0.2s',
              flexShrink: 0
            }}
            onMouseEnter={e => e.target.style.opacity = '1'}
            onMouseLeave={e => e.target.style.opacity = '0.7'}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
