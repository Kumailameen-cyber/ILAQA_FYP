// Bottom sheet shown when a territory on the map is tapped. Uses the same
// transparent Modal pattern as AppPopup.

import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmedTerritory } from '../services/runStorage';
import { colors, fonts, radius, text } from '../theme/tokens';
import { Button } from './ui';

type TerritorySheetProps = {
  // null = hidden.
  territory: ConfirmedTerritory | null;
  onClose: () => void;
};

export default function TerritorySheet({ territory, onClose }: TerritorySheetProps) {
  const insets = useSafeAreaInsets();
  if (!territory) return null;

  const isMine = territory.isMine === true;
  const isVulnerable = territory.isShielded === false;
  // Volt for your own land, the owner's colour for everyone else.
  const accent = isMine ? colors.volt : territory.colorHex ?? colors.volt;
  const area = Math.round(territory.areaSquareMeters).toLocaleString();

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        {/* Tap the scrim to dismiss. */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close"
        />

        <View style={[styles.sheet, { paddingBottom: 20 + insets.bottom }]}>
          <View style={[styles.accentStrip, { backgroundColor: accent }]} />
          <View style={styles.grab} />

          <Text style={text.caption}>{isMine ? 'YOUR TERRITORY' : 'TERRITORY'}</Text>

          {!isMine && (
            <Text style={styles.owner}>{territory.ownerLabel ?? 'Anonymous profile'}</Text>
          )}

          <View style={styles.areaRow}>
            <Text style={styles.areaValue}>{area}</Text>
            <Text style={styles.areaUnit}>m²</Text>
          </View>

          <View style={[styles.chip, isVulnerable ? styles.chipVulnerable : styles.chipShielded]}>
            <Ionicons
              name={isVulnerable ? 'warning-outline' : 'shield-checkmark-outline'}
              size={18}
              color={isVulnerable ? colors.danger : colors.volt}
            />
            <Text
              style={[styles.chipText, { color: isVulnerable ? colors.danger : colors.chalk }]}
            >
              {isVulnerable ? 'VULNERABLE · run a loop here to take it' : 'SHIELDED'}
            </Text>
          </View>

          <Button label="CLOSE" variant="secondary" onPress={onClose} style={styles.close} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.scrim,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    overflow: 'hidden', // clips the accent strip to the rounded corners
    paddingTop: 28,
    paddingLeft: 24,
    paddingRight: 20,
  },
  accentStrip: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 4,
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
  owner: {
    fontFamily: fonts.bodySemi,
    fontSize: 17,
    color: colors.chalk,
    marginTop: 6,
  },
  areaRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 10,
  },
  areaValue: {
    ...text.number,
    fontSize: 44,
    lineHeight: 50,
  },
  areaUnit: {
    ...text.number,
    fontSize: 20,
    color: colors.text2,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    marginTop: 14,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
  },
  chipShielded: {
    backgroundColor: colors.forest,
  },
  // Danger colour at about 15% (hex alpha suffix), so no literal colour.
  chipVulnerable: {
    backgroundColor: `${colors.danger}26`,
  },
  chipText: {
    flexShrink: 1,
    fontFamily: fonts.bodySemi,
    fontSize: 13,
    letterSpacing: 0.4,
  },
  close: {
    marginTop: 22,
  },
});
