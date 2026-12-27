// Home map: the runner's position, the current run's route line, every
// runner's territories, the recenter button, the "finding location" banner
// and the "Territory claimed" message when a live claim appears.

import { memo, RefObject, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Vibration,
  View,
  Text,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Platform,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import MapView, {
  Marker,
  Polyline,
  PROVIDER_GOOGLE,
  Region,
  Polygon,
  LatLng,
} from 'react-native-maps';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { ConfirmedTerritory } from '../services/runStorage';
import { initialsOf, isAnonymousName, pickColor } from '../services/ownerBadge';
import { ILAQA_MAP_STYLE } from '../theme/mapStyle';
import { colors, radius, sizes, territoryColors, text } from '../theme/tokens';
import { formatLandArea } from '../services/runStats';
import CountUp from './ui/CountUp';
import TerritorySheet from './TerritorySheet';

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

// Mine is kept light (volt is very bright when zoomed in).
function fillAlpha(isMine: boolean, isNew: boolean): number {
  if (isMine) return isNew ? 0.35 : 0.15;
  return isNew ? 0.6 : 0.22;
}

// A rival's colour: one palette colour, the same for the same runner.
function rivalColor(territory: ConfirmedTerritory): string {
  return pickColor(territory.colorHex, territory.ownerLabel, territoryColors);
}

// Vulnerable land pulses: one 1.2 s cycle, redrawn about 25 times a second
// from the clock, so the fade is smooth (a sine wave, no visible steps).
const PULSE_CYCLE_MS = 1200;
const PULSE_FRAME_MS = 40;

function pulseAlpha(now: number): number {
  const phase = (now % PULSE_CYCLE_MS) / PULSE_CYCLE_MS;
  const wave = 0.5 - 0.5 * Math.cos(2 * Math.PI * phase);
  return 0.1 + 0.35 * wave; // 0.10 .. 0.45
}

// A vulnerable territory: dashed edge and a pulsing fill. It has its own
// timer, so only this polygon re-renders, not the whole map.
function VulnerablePolygon({
  territory,
  color,
  onPress,
}: {
  territory: ConfirmedTerritory;
  color: string;
  onPress: () => void;
}) {
  const reduceMotion = useReduceMotion();
  const [pulse, setPulse] = useState(() => pulseAlpha(Date.now()));

  useEffect(() => {
    if (reduceMotion) return;
    const timer = setInterval(() => setPulse(pulseAlpha(Date.now())), PULSE_FRAME_MS);
    return () => clearInterval(timer);
  }, [reduceMotion]);

  const alpha = reduceMotion ? fillAlpha(territory.isMine === true, false) : pulse;
  return (
    <Polygon
      coordinates={territory.boundary}
      holes={territory.holes}
      fillColor={withAlpha(color, alpha)}
      strokeColor={color}
      strokeWidth={2.5}
      lineDashPattern={[12, 8]}
      tappable
      onPress={onPress}
    />
  );
}

// New land: the fill and edge pulse for the length of the highlight (the
// claim banner is shown for the same few seconds). Same clock-driven pattern
// as VulnerablePolygon; static with "reduce motion".
const NEW_LAND_CYCLE_MS = 800;

function newLandPulse(now: number): number {
  const phase = (now % NEW_LAND_CYCLE_MS) / NEW_LAND_CYCLE_MS;
  return 0.5 - 0.5 * Math.cos(2 * Math.PI * phase); // 0 .. 1
}

function NewLandPolygon({
  territory,
  color,
  onPress,
}: {
  territory: ConfirmedTerritory;
  color: string;
  onPress: () => void;
}) {
  const reduceMotion = useReduceMotion();
  const [wave, setWave] = useState(() => newLandPulse(Date.now()));

  useEffect(() => {
    if (reduceMotion) return;
    const timer = setInterval(() => setWave(newLandPulse(Date.now())), PULSE_FRAME_MS);
    return () => clearInterval(timer);
  }, [reduceMotion]);

  const base = fillAlpha(territory.isMine === true, true);
  const alpha = reduceMotion ? base : base * (0.6 + 0.4 * wave);
  return (
    <Polygon
      coordinates={territory.boundary}
      holes={territory.holes}
      fillColor={withAlpha(color, alpha)}
      strokeColor={color}
      strokeWidth={reduceMotion ? 4 : 3 + 3 * wave}
      tappable
      onPress={onPress}
    />
  );
}

// Slide-down claim banner: "Territory claimed · +N m²" with the area counting
// up, and one short vibration when it appears.
function ClaimBanner({ area, top }: { area: number | null; top: number }) {
  const reduceMotion = useReduceMotion();
  const slide = useRef(new Animated.Value(0)).current;
  // Keep the last area while the banner slides away.
  const [shownArea, setShownArea] = useState<number | null>(area);

  useEffect(() => {
    if (area !== null) {
      setShownArea(area);
      Vibration.vibrate(40);
    }
    if (reduceMotion) {
      slide.setValue(area === null ? 0 : 1);
      if (area === null) setShownArea(null);
      return;
    }
    Animated.timing(slide, {
      toValue: area === null ? 0 : 1,
      duration: area === null ? 200 : 320,
      easing: area === null ? Easing.in(Easing.cubic) : Easing.out(Easing.back(1.2)),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && area === null) setShownArea(null);
    });
  }, [area, reduceMotion, slide]);

  if (shownArea === null) return null;

  return (
    <Animated.View
      style={[
        styles.claimBanner,
        {
          top,
          opacity: slide,
          transform: [
            { translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [-90, 0] }) },
          ],
        },
      ]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Ionicons name="shield-checkmark-outline" size={22} color={colors.volt} />
      <Text style={styles.claimText}>
        Territory claimed · +
        <CountUp value={shownArea} format={formatLandArea} durationMs={900} /> m²
      </Text>
    </Animated.View>
  );
}

// Owner badge on a territory: a circle (photo, initials or a person icon for
// an anonymous profile) with a crown on top. The marker view is taller than
// the circle, so the anchor puts the CIRCLE centre on the territory point.
type Point = { latitude: number; longitude: number };

// Everything (crown, circle, border, shadow) is drawn inside one fixed box,
// so Android does not clip it when it turns the view into the marker image.
const BADGE_SIZE = 36; // the circle, border included
const BOX_WIDTH = 44;
const BOX_HEIGHT = 58;
const CROWN_SIZE = 16;
const CROWN_TOP = 2;
const CROWN_OVERLAP = 4; // how far the crown dips into the circle
const CIRCLE_TOP = CROWN_TOP + CROWN_SIZE - CROWN_OVERLAP;
const CIRCLE_LEFT = (BOX_WIDTH - BADGE_SIZE) / 2;
// The circle centre sits on the territory point.
const BADGE_ANCHOR = { x: 0.5, y: (CIRCLE_TOP + BADGE_SIZE / 2) / BOX_HEIGHT };

function isInside(point: Point, ring: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    if (
      a.latitude > point.latitude !== b.latitude > point.latitude &&
      point.longitude <
        ((b.longitude - a.longitude) * (point.latitude - a.latitude)) /
          (b.latitude - a.latitude) +
          a.longitude
    ) {
      inside = !inside;
    }
  }
  return inside;
}

// Where the badge goes: the average of the boundary points. For an L or U
// shape that point can fall outside the land; then a horizontal line is cast
// through it and the middle of the widest stretch inside the land is used.
function badgePosition(boundary: Point[]): Point {
  let latitude = 0;
  let longitude = 0;
  for (const point of boundary) {
    latitude += point.latitude;
    longitude += point.longitude;
  }
  const centre = { latitude: latitude / boundary.length, longitude: longitude / boundary.length };
  if (isInside(centre, boundary)) return centre;

  const crossings: number[] = [];
  for (let i = 0, j = boundary.length - 1; i < boundary.length; j = i++) {
    const a = boundary[i];
    const b = boundary[j];
    if (a.latitude > centre.latitude !== b.latitude > centre.latitude) {
      crossings.push(
        a.longitude +
          ((centre.latitude - a.latitude) * (b.longitude - a.longitude)) /
            (b.latitude - a.latitude)
      );
    }
  }
  crossings.sort((x, y) => x - y);
  // Crossings pair up (1st-2nd, 3rd-4th, ...): each pair is a stretch inside.
  let best: Point | null = null;
  let bestWidth = 0;
  for (let i = 0; i + 1 < crossings.length; i += 2) {
    const width = crossings[i + 1] - crossings[i];
    if (width > bestWidth) {
      bestWidth = width;
      best = { latitude: centre.latitude, longitude: (crossings[i] + crossings[i + 1]) / 2 };
    }
  }
  return best ?? centre;
}

function OwnerBadge({
  territory,
  color,
  onPictureDone,
}: {
  territory: ConfirmedTerritory;
  color: string;
  onPictureDone: () => void;
}) {
  const isMine = territory.isMine === true;
  const name = territory.ownerLabel;
  const isAnonymous = isAnonymousName(name);
  const initials = name ? initialsOf(name) : '';
  const pictureUrl = territory.ownerPictureUrl;
  return (
    <View style={styles.badgeBox} collapsable={false}>
      <View
        style={[
          styles.badge,
          { borderColor: color },
          isMine && { backgroundColor: colors.volt },
        ]}
      >
        {/* Initials (or the icon) sit under the photo, so they still show
            while the picture loads or if it fails. */}
        {isAnonymous || initials === '' ? (
          <Ionicons
            name="person-outline"
            size={18}
            color={isMine ? colors.onVolt : colors.chalk}
          />
        ) : (
          <Text style={[styles.badgeText, isMine && { color: colors.onVolt }]}>{initials}</Text>
        )}
        {pictureUrl ? (
          <Image
            source={{ uri: pictureUrl }}
            style={styles.badgePicture}
            fadeDuration={0} // Android's fade would leave the marker image blank
            onLoadStart={() => console.log('ILAQA badge image loading:', pictureUrl)}
            onLoad={() => {
              console.log('ILAQA badge image loaded:', pictureUrl);
              onPictureDone();
            }}
            onError={(event) => {
              console.log('ILAQA badge image failed:', pictureUrl, event.nativeEvent?.error);
              onPictureDone();
            }}
          />
        ) : null}
      </View>
      <View style={styles.crown} pointerEvents="none">
        <MaterialCommunityIcons
          name="crown"
          size={CROWN_SIZE}
          color={color}
          style={styles.crownIcon}
        />
      </View>
    </View>
  );
}

// The marker follows view changes while a picture is loading, and stops
// 300 ms after it loaded or failed (Android needs one more frame to redraw).
function OwnerMarker({
  territory,
  color,
  onPress,
}: {
  territory: ConfirmedTerritory;
  color: string;
  onPress: () => void;
}) {
  const [tracking, setTracking] = useState(territory.ownerPictureUrl !== undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noLoadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // No load or error event within 4 s: say so, and keep tracking on.
    if (territory.ownerPictureUrl !== undefined) {
      noLoadTimer.current = setTimeout(
        () => console.log('ILAQA badge image no load event:', territory.ownerPictureUrl),
        4000
      );
    }
    return () => {
      if (timer.current) clearTimeout(timer.current);
      if (noLoadTimer.current) clearTimeout(noLoadTimer.current);
    };
  }, [territory.ownerPictureUrl]);

  const onPictureDone = () => {
    if (noLoadTimer.current) clearTimeout(noLoadTimer.current);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setTracking(false), 300);
  };

  return (
    <Marker
      coordinate={badgePosition(territory.boundary)}
      anchor={BADGE_ANCHOR}
      tracksViewChanges={tracking}
      onPress={onPress}
    >
      <OwnerBadge territory={territory} color={color} onPictureDone={onPictureDone} />
    </Marker>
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
  // Area of the land just claimed (the banner counts it up), or null.
  claimedArea: number | null;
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
  claimedArea,
  topInset,
  bottomInset,
}: RunMapProps) {
  const [mapReady, setMapReady] = useState(false);
  const [selected, setSelected] = useState<ConfirmedTerritory | null>(null);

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

        {territories.flatMap((territory) => {
          // Your own land is volt; each rival gets one palette colour.
          const color = territory.isMine ? colors.volt : rivalColor(territory);
          const isNew = highlightIds.includes(territory.territoryId);
          // The key changes with the shape (and the highlight), so a
          // merged or reduced territory is redrawn (Android maps do not
          // always redraw changed points or colours).
          const keyBase = `${territory.territoryId}-${territory.boundary.length}-${territory.holes?.length ?? 0}-${territory.areaSquareMeters}-${isNew ? 'new' : 'old'}`;
          return [
            // Soft glow under the territory.
            <Polygon
              key={`glow-${keyBase}`}
              coordinates={territory.boundary}
              holes={territory.holes}
              fillColor="transparent"
              strokeColor={withAlpha(color, 0.18)}
              strokeWidth={6}
            />,
            isNew ? (
              <NewLandPolygon
                key={`saved-${keyBase}`}
                territory={territory}
                color={color}
                onPress={() => setSelected(territory)}
              />
            ) : territory.isShielded === false ? (
              <VulnerablePolygon
                key={`saved-${keyBase}`}
                territory={territory}
                color={color}
                onPress={() => setSelected(territory)}
              />
            ) : (
              <Polygon
                key={`saved-${keyBase}`}
                coordinates={territory.boundary}
                holes={territory.holes}
                fillColor={withAlpha(color, fillAlpha(territory.isMine === true, isNew))}
                strokeColor={color}
                strokeWidth={isNew ? 4 : 2.5}
                tappable
                onPress={() => setSelected(territory)}
              />
            ),
            <OwnerMarker
              // Colour, name and picture are in the key: a marker with
              // tracking off does not redraw by itself.
              key={`badge-${territory.territoryId}-${color}-${territory.ownerLabel ?? ''}-${territory.ownerPictureUrl ?? ''}`}
              territory={territory}
              color={color}
              onPress={() => setSelected(territory)}
            />,
          ];
        })}
      </MapView>

      <TerritorySheet territory={selected} onClose={() => setSelected(null)} />

      <TouchableOpacity
        style={[styles.recenterButton, { bottom: bottomInset + 16 }]}
        onPress={onRecenter}
        disabled={!location}
      >
        <Ionicons name="locate-outline" size={22} color={colors.chalk} />
      </TouchableOpacity>

      <ClaimBanner area={claimedArea} top={topInset + 8} />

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
  badgeBox: {
    width: BOX_WIDTH,
    height: BOX_HEIGHT,
  },
  badge: {
    position: 'absolute',
    top: CIRCLE_TOP,
    left: CIRCLE_LEFT,
    width: BADGE_SIZE,
    height: BADGE_SIZE,
    borderRadius: BADGE_SIZE / 2,
    borderWidth: 2,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  crown: {
    position: 'absolute',
    top: CROWN_TOP,
    left: (BOX_WIDTH - CROWN_SIZE) / 2,
    width: CROWN_SIZE,
    height: CROWN_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Dark halo so the crown shows on any map colour.
  crownIcon: {
    textShadowColor: colors.ink,
    textShadowRadius: 3,
    textShadowOffset: { width: 0, height: 0 },
  },
  badgePicture: {
    ...StyleSheet.absoluteFill,
  },
  badgeText: {
    ...text.number,
    fontSize: 15,
    lineHeight: 15,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  loadingText: {
    ...text.caption,
    marginTop: 10,
  },
});
