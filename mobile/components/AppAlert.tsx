// A drop-in for Alert.alert that shows the AppPopup card, for code that has no
// screen state (hooks, App.tsx): appAlert(type, title, message, buttons?).
// Mount <AppAlertHost /> once at the app root. Several alerts wait in a queue
// and show one after the other. Without a host (it is not mounted yet) the
// phone's own alert is used, so a message is never lost.

import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import AppPopup, { PopupType } from './AppPopup';

export type AppAlertButton = {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
};

type Dialog = {
  type: PopupType;
  title: string;
  message: string;
  buttons?: AppAlertButton[];
};

let enqueue: ((dialog: Dialog) => void) | null = null;

// Two buttons (cancel + action) make a confirm popup; no buttons or one
// button make a plain message with OK.
export function appAlert(
  type: PopupType,
  title: string,
  message: string,
  buttons?: AppAlertButton[]
) {
  if (enqueue) {
    enqueue({ type, title, message, buttons });
  } else {
    Alert.alert(title, message, buttons);
  }
}

export function AppAlertHost() {
  const [queue, setQueue] = useState<Dialog[]>([]);

  useEffect(() => {
    enqueue = (dialog) => setQueue((current) => [...current, dialog]);
    return () => {
      enqueue = null;
    };
  }, []);

  const dialog = queue[0];
  const next = () => setQueue((current) => current.slice(1));

  if (!dialog) return null;

  const buttons = dialog.buttons ?? [];
  const cancel = buttons.find((button) => button.style === 'cancel');
  const action = buttons.find((button) => button !== cancel);

  // Cancel + action: a confirm popup. The cancel button runs its own
  // handler; the Android back key only closes the popup.
  if (cancel && action) {
    return (
      <AppPopup
        visible
        type="confirm"
        title={dialog.title.toUpperCase()}
        message={dialog.message}
        cancelText={cancel.text.toUpperCase()}
        confirmText={action.text.toUpperCase()}
        destructive={action.style === 'destructive'}
        onClose={next}
        onCancel={() => {
          next();
          cancel.onPress?.();
        }}
        onConfirm={() => {
          next();
          action.onPress?.();
        }}
      />
    );
  }

  return (
    <AppPopup
      visible
      type={dialog.type === 'confirm' ? 'warning' : dialog.type}
      title={dialog.title.toUpperCase()}
      message={dialog.message}
      onClose={() => {
        next();
        buttons[0]?.onPress?.();
      }}
    />
  );
}
