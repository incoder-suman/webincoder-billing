import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AlertTriangle, HelpCircle } from 'lucide-react';
import Modal from '../components/ui/Modal.jsx';
import Button from '../components/ui/Button.jsx';

const ConfirmContext = createContext(null);

/**
 * confirm({ title, message, confirmText, danger }) -> Promise<boolean>
 */
export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback((opts) => new Promise((resolve) => {
    resolver.current = resolve;
    setState({ confirmText: 'Confirm', cancelText: 'Cancel', danger: false, ...opts });
  }), []);

  const close = (result) => {
    resolver.current?.(result);
    resolver.current = null;
    setState(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal open={!!state} onClose={() => close(false)} size="sm">
        {state && (
          <div className="p-6">
            <div className="flex gap-4">
              <div className={`flex h-10 w-10 flex-none items-center justify-center rounded-full ${state.danger ? 'bg-rose-50 text-rose-600' : 'bg-brand-50 text-brand-600'}`}>
                {state.danger ? <AlertTriangle className="h-5 w-5" /> : <HelpCircle className="h-5 w-5" />}
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-ink">{state.title}</h3>
                {state.message && <div className="mt-1.5 text-sm leading-relaxed text-ink-muted">{state.message}</div>}
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => close(false)}>{state.cancelText}</Button>
              <Button variant={state.danger ? 'danger' : 'primary'} onClick={() => close(true)} autoFocus>{state.confirmText}</Button>
            </div>
          </div>
        )}
      </Modal>
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmContext);
