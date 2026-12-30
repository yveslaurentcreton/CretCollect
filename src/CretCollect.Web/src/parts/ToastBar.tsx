import { useToast } from '../toasts';
import { Icon } from './Icon';
import { Progress } from './Progress';

export function ToastBar() {
  const toast = useToast();
  return (
    <div className="toasts" role="status">
      {toast && (
        <div key={toast.id} className={toast.isProblem ? 'toast problem' : 'toast'}>
          {toast.isDone ? <Progress isDone /> : <Icon name="notice" />}
          <p>
            {toast.text}
            {toast.more && <small>{toast.more}</small>}
          </p>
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
