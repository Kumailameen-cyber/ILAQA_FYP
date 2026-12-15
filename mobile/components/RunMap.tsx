// Home map: the runner's position, the current run's route line, every
// runner's territories, the recenter button, the "finding location" banner
// and the "Territory claimed" message when a live claim appears.

import { memo, RefObject, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import MapView, {
  Marker,
  Polyline,
  PROVIDER_GOOGLE,
  Region,
  Polygon,
  LatLng,
} from 'react-native-maps';
import { ConfirmedTerritory } from '../services/runStorage';
import { ILAQA_MAP_STYLE } from '../theme/mapStyle';
import { colors, radius, sizes, text } from '../theme/tokens';

const KARACHI_REGION: Region = {
  latitude: 24.8607,
  longitude: 67.0011,
  latitudeDelta: 0.04,
  longitudeDelta: 0.04,
};

// "#RRGGBB" -> "rgba(r, g, b, alpha)" for translucent territory fills.
function withAlpha(hex: string, alpha: number): string {
  const value = parseInt(hex.replace('#', ''), 16);
  if (!Number.isFinite(value)) return `rgba(212, 255, 0, ${alpha})`;
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function showTerritoryDetails(territory: ConfirmedTerritory) {
  Alert.alert(
    territory.isMine ? 'Your Territory' : 'Territory',
    `Owner: ${territory.ownerLabel ?? 'Anonymous profile'}\n` +
      `Area: ${territory.areaSquareMeters.toFixed(2)} m²\n` +
      `Status: ${territory.isShielded === false ? 'Vulnerable' : 'Shielded'}`
  );
}

type RunMapProps = {
  mapRef: RefObject<MapView | null>;
  location: { latitude: number; longitude: number } | null;
  routeSegments: LatLng[][];
  territories: ConfirmedTerritory[];
  loading: boolean;
  onRecenter: () => void;
  // Newly claimed land, drawn brighter for a few seconds.
  highlightIds: string[];
  // "Territory claimed · +N m²", or null when nothing is shown.
  claimMessage: string | null;
  // Space covered by the floating header (top) and run panel (bottom), so
  // the blue dot and the Google logo stay visible and the buttons sit clear.
  topInset: number;
  bottomInset: number;
};

// memo: the run timer re-renders the Home screen every second; the map only
// needs to redraw when its own data changes.
function RunMap({
  mapRef,
  location,
  routeSegments,
  territories,
  loading,
  onRecenter,
  highlightIds,
  claimMessage,
  topInset,
  bottomInset,
}: RunMapProps) {
  const [mapReady, setMapReady] = useState(false);

  return (
    <View style={styles.mapContainer}>
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        initialRegion={KARACHI_REGION}
        customMapStyle={ILAQA_MAP_STYLE}
        onMapReady={() => setMapReady(true)}
        mapPadding={mapReady ? { top: topInset, bottom: bottomInset, left: 0, right: 0 } : undefined}
        userInterfaceStyle="dark"
        showsBuildings={false}
        showsIndoors={false}
        toolbarEnabled={false}
        showsUserLocation={location !== null}
        showsMyLocationButton={false}
        showsCompass
        rotateEnabled
      >
        {location && (
          <Marker
            coordinate={{
              latitude: location.latitude,
              longitude: location.longitude,
            }}
            title="Your Location"
            pinColor={colors.volt}
          />
        )}

        {/* The current run only: one line per leg (Start/Resume). */}
        {routeSegments.map((segment, index) =>
          segment.length >= 2 ? (
            <Polyline
              key={index}
              coordinates={segment}
              strokeColor={colors.chalk}
              strokeWidth={4}
              lineCap="round"
              lineJoin="round"
            />
          ) : null
        )}

        {territories.map((territory) => {
          // Your own land is volt; other runners keep their own colour.
          const color = territory.isMine
            ? colors.volt
            : territory.colorHex ?? colors.volt;
          const isNew = highlightIds.includes(territory.territoryId);
          return (
            <Polygon
              // The key changes with the shape (and the highlight), so a
              // merged or reduced territory is redrawn (Android maps do not
              // always redraw changed points or colours).
              key={`saved-${territory.territoryId}-${territory.boundary.length}-${territory.holes?.length ?? 0}-${territory.areaSquareMeters}-${isNew ? 'new' : 'old'}`}
              coordinates={territory.boundary}
              holes={territory.holes}
              fillColor={withAlpha(color, isNew ? 0.6 : 0.25)}
              strokeColor={color}
              strokeWidth={isNew ? 4 : territory.isMine ? 2 : 1.5}
              tappable
              onPress={() => showTerritoryDetails(territory)}
            />
          );
        })}
      </MapView>

      <TouchableOpacity
        style={[styles.recenterButton, { bottom: bottomInset + 16 }]}
        onPress={onRecenter}
        disabled={!location}
      >
        <Ionicons name="locate-outline" size={22} color={colors.chalk} />
      </TouchableOpacity>

      {claimMessage && (
        <View
          style={[styles.claimBanner, { top: topInset + 8 }]}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          <Ionicons name="shield-checkmark-outline" size={22} color={colors.volt} />
          <Text style={styles.claimText}>{claimMessage}</Text>
        </View>
      )}

      {loading && (
        <View style={[styles.loadingOverlay, { top: topInset + 8 }]}>
          <ActivityIndicator size="large" color={colors.volt} />
          <Text style={styles.loadingText}>Finding your location…</Text>
        </View>
      )}
    </View>
  );
}

export default memo(RunMap);

const styles = StyleSheet.create({
  // Full-bleed: the map fills the screen above the tab bar; the header and
  // the run panel float on top of it (HomeScreen).
  mapContainer: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.ink,
  },
  map: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  // Board .iconbtn: 44 round, surface, subtle border.
  recenterButton: {
    position: 'absolute',
    right: 16,
    backgroundColor: colors.surface,
    width: sizes.iconButton,
    height: sizes.iconButton,
    borderRadius: sizes.iconButton / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 16,
  },
  // Board 12 banner: forest card, 16 radius, Archivo 900 italic title.
  claimBanner: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.forest,
    borderRadius: radius.card,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  claimText: {
    ...text.display,
    flex: 1,
    fontSize: 20,
    lineHeight: 22,
  },
  loadingText: {
    ...text.caption,
    marginTop: 10,
  },
});
