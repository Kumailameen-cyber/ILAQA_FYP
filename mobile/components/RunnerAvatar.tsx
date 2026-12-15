// Round runner badge for the Ranks screen, in the same style as the map
// badge: border in the runner's colour (volt for me), initials, a person icon
// for an anonymous profile, and the photo on top when there is one. The
// podium winner also gets a crown.

import { Image, StyleSheet, Text, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { initialsOf, isAnonymousName, pickColor } from '../services/ownerBadge';
import { colors, territoryColors, text } from '../theme/tokens';

type RunnerAvatarProps = {
  name: string;
  colorHex?: string;
  isMine: boolean;
  pictureUrl?: string | null;
  size?: number;
  // Border (and crown) colour; default: volt for me, else the palette colour.
  color?: string;
  crown?: boolean;
};

export default function RunnerAvatar({
  name,
  colorHex,
  isMine,
  pictureUrl,
  size = 40,
  color,
  crown = false,
}: RunnerAvatarProps) {
  const ringColor = color ?? (isMine ? colors.volt : pickColor(colorHex, name, territoryColors));
  const initials = initialsOf(name);
  const showIcon = isAnonymousName(name) || initials === '';
  const crownSize = Math.round(size * 0.45);
  const initialsSize = Math.round(size * 0.38);

  return (
    <View
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View
        style={[
          styles.circle,
          { width: size, height: size, borderRadius: size / 2, borderColor: ringColor },
          isMine && styles.mine,
        ]}
      >
        {/* Under the photo, so they still show if the picture is slow or fails. */}
        {showIcon ? (
          <Ionicons
            name="person-outline"
            size={Math.round(size * 0.5)}
            color={isMine ? colors.onVolt : colors.chalk}
          />
        ) : (
          <Text
            style={[
              styles.initials,
              { fontSize: initialsSize, lineHeight: initialsSize },
              isMine && { color: colors.onVolt },
            ]}
          >
            {initials}
          </Text>
        )}
        {pictureUrl ? <Image source={{ uri: pictureUrl }} style={styles.picture} /> : null}
      </View>
      {crown ? (
        <View style={[styles.crown, { top: -crownSize + 4, left: (size - crownSize) / 2 }]}>
          <MaterialCommunityIcons
            name="crown"
            size={crownSize}
            color={ringColor}
            style={styles.crownIcon}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    borderWidth: 2,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  mine: {
    backgroundColor: colors.volt,
  },
  initials: {
    ...text.number,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  picture: {
    ...StyleSheet.absoluteFill,
  },
  crown: {
    position: 'absolute',
  },
  // Dark halo so the crown shows on the dark background.
  crownIcon: {
    textShadowColor: colors.ink,
    textShadowRadius: 3,
    textShadowOffset: { width: 0, height: 0 },
  },
});
