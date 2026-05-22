import { useToast } from '@/hooks/useToast';
import './Toast.css';

const ICONS = {
  success: '✓', error: '✕', warning: '⚠', info: 'ℹ',
};

export default function ToastContainer() {
  const { toasts, removeToast } = useToast();

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast-${toast.type} animate-fadeInUp`}>
          <span className="toast-icon">{ICONS[toast.type]}</span>
          <span className="toast-message">{toast.message}</span>
          <button className="toast-dismiss" onClick={() => removeToast(toast.id)} aria-label="Fechar">
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
