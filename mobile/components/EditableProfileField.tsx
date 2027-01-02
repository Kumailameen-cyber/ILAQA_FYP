// Profile text that can be edited in place (display name or bio): shows the
// value with a pencil button, or an input with SAVE / CANCEL.

import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { appAlert } from './AppAlert';
import { failureText } from '../services/errorText';
import { colors, fonts, radius, text } from '../theme/tokens';

type EditableProfileFieldProps = {
  value: string;
  placeholder: string;
  maxLength: number;
  multiline?: boolean;
  isName?: boolean;
  onSave: (newValue: string) => Promise<void>;
};

export default function EditableProfileField({
  value,
  placeholder,
  maxLength,
  multiline = false,
  isName = false,
  onSave,
}: EditableProfileFieldProps) {
  const [editing, setEditing] = useState(false);
  const [input, setInput] = useState(value);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    const newValue = input.trim();

    if (isName && newValue.length < 2) {
      appAlert('warning', 'Invalid name', 'Name must be at least 2 characters.');
      return;
    }

    if (newValue.length > maxLength) {
      appAlert('warning', 'Too long', `Maximum ${maxLength} characters allowed.`);
      return;
    }

    if (newValue === value) {
      setEditing(false);
      return;
    }

    setSaving(true);

    try {
      await onSave(newValue);
      setEditing(false);
    } catch (error) {
      const message = failureText(error, "Couldn't save your changes. Try again.");
      if (message) appAlert('error', 'Update failed', message);
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <View style={styles.editor}>
        <TextInput
          style={[
            styles.input,
            multiline && styles.multilineInput,
          ]}
          value={input}
          onChangeText={setInput}
          maxLength={maxLength}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          placeholder={placeholder}
          placeholderTextColor={colors.text3}
          editable={!saving}
          autoFocus
        />

        {multiline && (
          <Text style={styles.counter}>
            {input.length}/{maxLength}
          </Text>
        )}

        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.saveButton}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color={colors.onVolt} />
            ) : (
              <Text style={styles.saveText}>SAVE</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => setEditing(false)}
            disabled={saving}
          >
            <Text style={styles.cancelText}>CANCEL</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.displayRow}>
      <Text
        style={[
          styles.displayText,
          isName ? styles.nameText : styles.bioText,
        ]}
        numberOfLines={isName ? 1 : undefined}
        adjustsFontSizeToFit={isName}
        minimumFontScale={0.65}
      >
        {value || placeholder}
      </Text>

      <TouchableOpacity
        style={styles.pencilButton}
        onPress={() => {
          setInput(value);
          setEditing(true);
        }}
        accessibilityLabel={`Edit ${isName ? 'display name' : 'bio'}`}
      >
        <Ionicons
          name="pencil"
          size={18}
          color={colors.volt}
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  displayRow: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginTop: 12,
  },
  displayText: {
    textAlign: 'center',
    maxWidth: '75%',
  },
  nameText: {
    ...text.display,
    fontSize: 34,
    lineHeight: 38,
  },
  bioText: {
    ...text.body,
    color: colors.text2,
    fontSize: 14,
    lineHeight: 22,
  },
  pencilButton: {
    position: 'absolute',
    right: 0,
    padding: 8,
  },
  editor: {
    width: '100%',
    marginTop: 12,
  },
  input: {
    backgroundColor: colors.ink,
    borderWidth: 1,
    borderColor: colors.volt,
    borderRadius: radius.input,
    padding: 14,
    color: colors.chalk,
    fontFamily: fonts.body,
    fontSize: 16,
  },
  multilineInput: {
    minHeight: 100,
  },
  counter: {
    color: colors.text3,
    fontFamily: fonts.body,
    fontSize: 12,
    textAlign: 'right',
    marginTop: 6,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  saveButton: {
    flex: 1,
    backgroundColor: colors.volt,
    borderRadius: radius.buttonSmall,
    padding: 13,
    alignItems: 'center',
  },
  saveText: {
    ...text.number,
    color: colors.onVolt,
    fontSize: 14,
  },
  cancelButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.buttonSmall,
    padding: 13,
    alignItems: 'center',
  },
  cancelText: {
    ...text.number,
    fontSize: 14,
  },
});
