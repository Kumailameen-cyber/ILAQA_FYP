// Delete account (board 19): the button, the password bottom sheet, the final
// confirmation, and the DELETE request.

import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppPopup, { PopupMessage } from './AppPopup';
import PasswordInput from './PasswordInput';
import { Button } from './ui';
import { authFetch, errorMessage, readErrorMessage } from '../services/api';
import { colors, fonts, radius, text } from '../theme/tokens';

type DeleteAccountProps = {
  onAccountDeleted: () => Promise<void>;
  showNotice: (type: PopupMessage['type'], title: string, message: string) => void;
};

export default function DeleteAccount({
  onAccountDeleted,
  showNotice,
}: DeleteAccountProps) {
  const insets = useSafeAreaInsets();
  const [modalVisible, setModalVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);

  const canDelete = password.trim().length > 0 && !deleting;

  const closeModal = () => {
    setModalVisible(false);
    setPassword('');
  };

  const deleteMyAccount = async () => {
    if (deleting || !password.trim()) return;

    setDeleting(true);

    try {
      const response = await authFetch('/api/runner/me', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      if (!response.ok) {
        throw new Error(
          await readErrorMessage(response, 'Unable to delete account.')
        );
      }

      // Backend confirmed that the account was deleted.
      closeModal();

      // Clear local login tokens and return to Login.
      await onAccountDeleted();
    } catch (err) {
      showNotice(
        'error',
        'ACCOUNT DELETION FAILED',
        errorMessage(err, 'Something went wrong.')
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Button
        label="DELETE ACCOUNT"
        variant="danger"
        onPress={() => setModalVisible(true)}
        icon={<Ionicons name="trash-outline" size={20} color={colors.danger} />}
        style={styles.deleteAccountButton}
      />

      {/* Ask for the password */}
      <Modal
        visible={modalVisible && !confirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deleting) closeModal();
        }}
      >
        <KeyboardAvoidingView
          style={styles.overlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Tap the scrim to dismiss (not while deleting). */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              if (!deleting) closeModal();
            }}
            accessibilityLabel="Close"
          />

          <View style={[styles.sheet, { paddingBottom: 24 + insets.bottom }]}>
            <View style={styles.grab} />

            <View style={styles.iconBadge}>
              <Ionicons name="trash-outline" size={26} color={colors.danger} />
            </View>

            <Text style={styles.title}>DELETE ACCOUNT</Text>

            <Text style={styles.warning}>This action is permanent.</Text>
            <Text style={styles.detail}>
              Your account and associated data will be deleted and cannot be
              recovered.
            </Text>

            <Text style={styles.label}>ENTER YOUR PASSWORD TO CONFIRM</Text>

            <View style={styles.field}>
              <PasswordInput
                value={password}
                onChangeText={setPassword}
                placeholder="Current password"
                autoComplete="current-password"
                editable={!deleting}
              />
            </View>

            <Button
              label="DELETE PERMANENTLY"
              variant="danger"
              onPress={() => setConfirmVisible(true)}
              disabled={!canDelete}
              loading={deleting}
            />

            <Pressable
              style={styles.cancel}
              onPress={closeModal}
              disabled={deleting}
              accessibilityRole="button"
              accessibilityLabel="Cancel"
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <AppPopup
        visible={confirmVisible}
        type="confirm"
        title="DELETE ACCOUNT?"
        message="This action is permanent. Your account and associated data cannot be recovered."
        confirmText="DELETE"
        cancelText="CANCEL"
        destructive
        loading={deleting}
        onClose={() => setConfirmVisible(false)}
        onConfirm={() => {
          setConfirmVisible(false);
          deleteMyAccount();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  deleteAccountButton: {
    marginTop: 28,
  },
  overlay: {
    flex: 1,
    backgroundColor: colors.scrim,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingTop: 28,
    paddingHorizontal: 20,
  },
  grab: {
    position: 'absolute',
    top: 10,
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.grab,
  },
  // Danger colour at about 15% (hex alpha suffix), so no literal colour.
  iconBadge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: `${colors.danger}26`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...text.display,
    fontSize: 32,
    lineHeight: 36,
    marginTop: 16,
  },
  warning: {
    fontFamily: fonts.bodySemi,
    fontSize: 16,
    lineHeight: 22,
    color: colors.danger,
    marginTop: 10,
  },
  detail: {
    ...text.body,
    color: colors.text2,
    lineHeight: 22,
    marginTop: 4,
    marginBottom: 22,
  },
  label: {
    ...text.caption,
    marginBottom: 10,
  },
  field: {
    marginBottom: 22,
  },
  cancel: {
    alignItems: 'center',
    paddingVertical: 18,
  },
  cancelText: {
    fontFamily: fonts.bodySemi,
    fontSize: 16,
    color: colors.chalk,
  },
});
