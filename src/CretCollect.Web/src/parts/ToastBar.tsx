import { useToast } from '../toasts';

export function ToastBar() {
  const toast = useToast();
  return (
    <div className="toasts" role="status">
      {toast && (
        <div key={toast.id} className={toast.isProblem ? 'toast problem' : 'toast'}>
          <span>{toast.text}</span>
          {toast.action && (
            <button type="button" onClick={toast.action.run}>
              {toast.action.name}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
