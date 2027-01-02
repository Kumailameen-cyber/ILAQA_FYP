// Popups (board 99): the shared ILAQA popup card, plus a hook and wrapper for
// screens that show one message at a time. Raised card on a scrim, an icon
// per type, display-font title, secondary-text message and the shared Button.

import { ComponentProps, useCallback, useState } from 'react';
import { Modal, View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from './ui';
import { colors, radius, text } from '../theme/tokens';

export type PopupType = 'success' | 'error' | 'warning' | 'confirm';

type AppPopupProps = {
  visible: boolean;
  type: PopupType;
  title: string;
  message: string;
  // Android back key: only closes the popup.
  onClose: () => void;
  // The cancel button. Defaults to onClose. Use it when the cancel button does
  // something the back key must not do.
  onCancel?: () => void;
  onConfirm?: () => void;
  confirmText?: string;
  cancelText?: string;
  loading?: boolean;
  // A confirm that deletes or ends something: the confirm button is red.
  destructive?: boolean;
};

const TYPE_COLOR: Record<PopupType, string> = {
  success: colors.success,
  error: colors.danger,
  warning: colors.warning,
  confirm: colors.volt,
};

const TYPE_ICON: Record<PopupType, ComponentProps<typeof Ionicons>['name']> = {
  success: 'checkmark-circle-outline',
  error: 'close-circle-outline',
  warning: 'warning-outline',
  confirm: 'help-circle-outline',
};

export default function AppPopup({
  visible,
  type,
  title,
  message,
  onClose,
  onCancel,
  onConfirm,
  confirmText = 'CONFIRM',
  cancelText = 'CANCEL',
  loading = false,
  destructive = false,
}: AppPopupProps) {
  const isConfirm = type === 'confirm';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!loading) onClose();
      }}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Ionicons name={TYPE_ICON[type]} size={46} color={TYPE_COLOR[type]} />

          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>

          <View style={styles.actions}>
            {isConfirm && (
              <Button
                label={cancelText}
                variant="secondary"
                onPress={onCancel ?? onClose}
                disabled={loading}
                style={styles.action}
              />
            )}

            <Button
              label={isConfirm ? confirmText : 'OK'}
              variant={destructive ? 'danger' : 'primary'}
              onPress={isConfirm ? (onConfirm ?? onClose) : onClose}
              loading={loading}
              style={styles.action}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.scrim,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    backgroundColor: colors.raised,
    borderRadius: radius.popup,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: 24,
    alignItems: 'center',
  },
  title: {
    ...text.display,
    fontSize: 22,
    lineHeight: 26,
    marginTop: 16,
    textAlign: 'center',
  },
  message: {
    ...text.body,
    color: colors.text2,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 24,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  action: {
    flex: 1,
  },
});

export type PopupMessage = {
  type: 'success' | 'error' | 'warning';
  title: string;
  message: string;
};

// State for a screen's message popup (null = hidden).
export function usePopup() {
  const [popup, setPopup] = useState<PopupMessage | null>(null);

  const showPopup = useCallback(
    (type: PopupMessage['type'], title: string, message: string) =>
      setPopup({ type, title, message }),
    []
  );
  const closePopup = useCallback(() => setPopup(null), []);

  return { popup, showPopup, closePopup };
}

// AppPopup showing the message from usePopup.
export function MessagePopup({
  popup,
  onClose,
}: {
  popup: PopupMessage | null;
  onClose: () => void;
}) {
  return (
    <AppPopup
      visible={popup !== null}
      type={popup?.type ?? 'error'}
      title={popup?.title ?? ''}
      message={popup?.message ?? ''}
      onClose={onClose}
    />
  );
}
