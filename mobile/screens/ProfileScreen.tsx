// Profile tab (board 17): hero (avatar, name, rank chip, @username, bio), my
// stats and account information. Edits the display name, bio and profile visibility
// here; the photo and account deletion live in components/ProfilePhoto and
// components/DeleteAccount. Sign out is the icon in the header.

import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  Switch,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import EditableProfileField from '../components/EditableProfileField';
import ProfilePhoto from '../components/ProfilePhoto';
import LoadingScreen from '../components/LoadingScreen';
import WelcomeScreen from './WelcomeScreen';
import DeleteAccount from '../components/DeleteAccount';
import AppPopup, { MessagePopup, usePopup } from '../components/AppPopup';
import { Button, Card } from '../components/ui';
import CountUp from '../components/ui/CountUp';
import { authFetch, responseFailure } from '../services/api';
import { failureText, inlineFailureText } from '../services/errorText';
import { MyStats, formatActiveTime, formatKm, formatRank, formatRankValue } from '../services/ranks';
import { getActiveRunId } from '../services/runStorage';
import { displayTicket, loadDisplay, saveDisplay } from '../services/displayStore';
import { refreshLabel } from '../services/displayCache';
import { FailureKind, failureKind } from '../services/requestFailure';
import { colors, fonts, radius, sizes, text } from '../theme/tokens';

type RunnerProfile = {
  id: string;
  username: string;
  email: string;
  displayName: string;
  bio: string | null;
  profilePictureUrl: string | null;
  isProfilePublic: boolean;
  createdAt: string;
};

type ProfileScreenProps = {
  // For the stats kept on the phone (display only).
  runnerId: string;
  onDisplayNameUpdated: (newName: string) => void;
  onAccountDeleted: () => Promise<void>;
  onLogout: () => void;
};

export default function ProfileScreen({
  runnerId,
  onDisplayNameUpdated,
  onAccountDeleted,
  onLogout,
}: ProfileScreenProps) {
  const [profile, setProfile] = useState<RunnerProfile | null>(null);
  const [stats, setStats] = useState<MyStats | null>(null);
  // How the latest stats load failed ('none' = it worked).
  const [statsFailure, setStatsFailure] = useState<'none' | FailureKind>('none');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingVisibility, setSavingVisibility] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  // "How ILAQA works": the welcome slides again (does not touch the first-run flag).
  const [showHowItWorks, setShowHowItWorks] = useState(false);
  const { popup: notice, showPopup: showNotice, closePopup: closeNotice } =
    usePopup();

  const loadProfile = async () => {
    setLoading(true);
    setError('');

    try {
      const response = await authFetch('/api/runner/me');

      if (!response.ok) throw await responseFailure(response);

      const data: RunnerProfile = await response.json();
      setProfile(data);

      // Keep the Home screen name in sync.
      onDisplayNameUpdated(data.displayName);
    } catch (err) {
      // Nothing to show when the session ended: the Welcome screen says it.
      setError(inlineFailureText(err, "Couldn't load your profile.") ?? '');
    } finally {
      setLoading(false);
    }
  };

  // My numbers. If this fails the tiles show the last numbers saved on the
  // phone (display only), or dashes when there are none, with a retry button.
  const loadStats = useCallback(async () => {
    setStatsFailure('none');
    // Remembered now: a sign-out before the answer arrives cancels the save.
    const ticket = displayTicket(runnerId);

    const showSavedStats = async () => {
      const saved = await loadDisplay('stats', runnerId);
      if (saved && typeof saved === 'object') {
        setStats((current) => current ?? (saved as MyStats));
      }
    };

    try {
      const response = await authFetch('/api/stats/me');
      if (!response.ok) {
        console.log('ILAQA stats failed: HTTP', response.status);
        setStatsFailure('server');
        await showSavedStats();
        return;
      }
      const data: MyStats = await response.json();
      setStats(data);
      void saveDisplay('stats', data, ticket);
    } catch (err) {
      console.log('ILAQA stats failed:', err);
      setStatsFailure(failureKind(err));
      await showSavedStats();
    }
  }, [runnerId]);

  // Load once when the tab opens.
  useEffect(() => {
    loadProfile();
    loadStats();
  }, []);

  // Saves name, bio or visibility; the screen updates after the server agrees.
  const updateProfile = async (
    changes: Partial<
      Pick<RunnerProfile, 'displayName' | 'bio' | 'isProfilePublic'>
    >
  ) => {
    if (!profile) {
      throw new Error("Couldn't find your profile. Close the app and open it again.");
    }

    const updatedProfile = { ...profile, ...changes };

    const response = await authFetch('/api/runner/me', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: updatedProfile.displayName,
        bio: updatedProfile.bio,
        isProfilePublic: updatedProfile.isProfilePublic,
      }),
    });

    if (!response.ok) throw await responseFailure(response);

    setProfile(updatedProfile);

    if (changes.displayName !== undefined) {
      onDisplayNameUpdated(updatedProfile.displayName);
    }
  };

  const changeProfileVisibility = async (newValue: boolean) => {
    if (!profile || savingVisibility) return;

    setSavingVisibility(true);

    try {
      await updateProfile({ isProfilePublic: newValue });
    } catch (err) {
      const message = failureText(err, "Couldn't change your visibility. Try again.");
      if (message) showNotice('error', 'UPDATE FAILED', message);
    } finally {
      setSavingVisibility(false);
    }
  };

  // Signing out while a run is recording would leave its GPS running, so the
  // run has to be finished on Home first.
  const askSignOut = async () => {
    try {
      if (await getActiveRunId()) {
        showNotice(
          'warning',
          'RUN IN PROGRESS',
          'Finish your current run on the Home tab before signing out.'
        );
        return;
      }
    } catch {
      // If the check fails, the confirmation below still protects the user.
    }
    setConfirmSignOut(true);
  };

  if (loading) {
    return <LoadingScreen message="Loading profile…" />;
  }

  if (error || !profile) {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={40} color={colors.danger} />

        <Text style={styles.errorText}>{error || "Couldn't load your profile. Try again."}</Text>

        <Button
          label="TRY AGAIN"
          variant="secondary"
          onPress={loadProfile}
          style={styles.retryButton}
        />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Hero: no card around it. */}
        <View style={styles.hero}>
          <Pressable
            style={styles.signOut}
            onPress={askSignOut}
            accessibilityRole="button"
            accessibilityLabel="Sign out"
          >
            <Ionicons name="log-out-outline" size={22} color={colors.chalk} />
          </Pressable>

          <ProfilePhoto
            name={profile.displayName}
            pictureUrl={profile.profilePictureUrl}
            onPictureChanged={(pictureUrl) =>
              setProfile((current) =>
                current ? { ...current, profilePictureUrl: pictureUrl } : current
              )
            }
            showNotice={showNotice}
          />

          <EditableProfileField
            value={profile.displayName}
            placeholder="Display name"
            maxLength={50}
            isName
            onSave={(displayName) => updateProfile({ displayName })}
          />

          <View style={styles.handleRow}>
            <Text style={styles.username} numberOfLines={1}>
              @{profile.username}
            </Text>
            {stats?.areaRank != null && (
              <View style={styles.rankChip}>
                <Text style={styles.rankChipText} numberOfLines={1}>
                  {formatRank(stats.areaRank)} IN KARACHI
                </Text>
              </View>
            )}
          </View>

          <EditableProfileField
            value={profile.bio ?? ''}
            placeholder="No bio added yet."
            maxLength={250}
            multiline
            onSave={(bio) => updateProfile({ bio })}
          />
        </View>

        {/* Stats: always shown; dashes if they could not be loaded. */}
        <View style={styles.bigRow}>
          <BigTile
            label="LAND"
            amount={stats?.totalAreaSquareMeters ?? null}
            format={(value) => formatRankValue('area', value)}
            accent
          />
          <BigTile label="DISTANCE" amount={stats?.totalDistanceMeters ?? null} format={formatKm} />
        </View>
        <View style={styles.gridRow}>
          <Stat label="TERRITORIES" amount={stats?.territoryCount ?? null} />
          <Stat label="RUNS" amount={stats?.completedRuns ?? null} />
          <Stat label="ACTIVE TIME" amount={stats?.totalActiveSeconds ?? null} format={formatActiveTime} />
        </View>
        <View style={styles.gridRow}>
          <Stat label="SHIELDED" amount={stats?.shieldedCount ?? null} />
          <Stat label="OPEN" amount={stats?.vulnerableCount ?? null} />
          <Stat label="AREA RANK" value={stats ? formatRank(stats.areaRank) : '—'} />
        </View>

        {statsFailure !== 'none' && (
          <View style={styles.statsError}>
            <Text style={styles.statsErrorText}>
              {refreshLabel(statsFailure, stats !== null) ?? "Couldn't load stats."}
            </Text>
            <Button label="RETRY" variant="secondary" small onPress={loadStats} />
          </View>
        )}

        <Text style={styles.sectionTitle}>ACCOUNT INFORMATION</Text>

        <Card style={styles.infoCard}>
          <Text style={styles.label}>EMAIL</Text>
          <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {profile.email}
          </Text>

          <View style={styles.divider} />

          <View style={styles.visibilityRow}>
            <View style={styles.visibilityInfo}>
              <Text style={styles.label}>PROFILE VISIBILITY</Text>
              <Text style={styles.value}>
                {profile.isProfilePublic ? 'Public' : 'Private'}
              </Text>
            </View>

            <Switch
              value={profile.isProfilePublic}
              onValueChange={changeProfileVisibility}
              disabled={savingVisibility}
              trackColor={{ false: colors.borderSubtle, true: colors.forest }}
              thumbColor={profile.isProfilePublic ? colors.volt : colors.text2}
            />
          </View>

          <View style={styles.divider} />

          <Text style={styles.label}>MEMBER SINCE</Text>
          <Text style={[styles.value, styles.lastValue]}>
            {profile.createdAt
              ? new Date(profile.createdAt).toLocaleDateString()
              : 'Unknown'}
          </Text>

          <View style={styles.divider} />

          <Pressable
            style={styles.visibilityRow}
            onPress={() => setShowHowItWorks(true)}
            accessibilityRole="button"
            accessibilityLabel="How ILAQA works"
          >
            <View style={styles.visibilityInfo}>
              <Text style={styles.label}>HOW ILAQA WORKS</Text>
              <Text style={[styles.value, styles.lastValue]}>Replay the welcome slides</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.text2} />
          </Pressable>
        </Card>

        <DeleteAccount
          onAccountDeleted={onAccountDeleted}
          showNotice={showNotice}
        />
      </ScrollView>

      <Modal
        visible={showHowItWorks}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowHowItWorks(false)}
      >
        <WelcomeScreen onClose={() => setShowHowItWorks(false)} />
      </Modal>

      <MessagePopup popup={notice} onClose={closeNotice} />

      <AppPopup
        visible={confirmSignOut}
        type="confirm"
        title="SIGN OUT?"
        message="Do you want to sign out of ILAQA?"
        confirmText="SIGN OUT"
        cancelText="CANCEL"
        onClose={() => setConfirmSignOut(false)}
        onConfirm={() => {
          setConfirmSignOut(false);
          onLogout();
        }}
      />
    </SafeAreaView>
  );
}

// The two big tiles (land, distance). The number counts up; null = dash.
function BigTile({
  label,
  amount,
  format,
  accent = false,
}: {
  label: string;
  amount: number | null;
  format: (value: number) => string;
  accent?: boolean;
}) {
  const valueStyle = [styles.bigValue, accent && { color: colors.volt }];
  return (
    <View style={styles.bigTile}>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
      {amount === null ? (
        <Text style={valueStyle} numberOfLines={1}>—</Text>
      ) : (
        <CountUp
          value={amount}
          format={format}
          style={valueStyle}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.5}
        />
      )}
    </View>
  );
}

// A small tile: a counting number (amount) or fixed text (value, e.g. a rank).
function Stat({
  label,
  amount,
  format,
  value,
}: {
  label: string;
  amount?: number | null;
  format?: (value: number) => string;
  value?: string;
}) {
  return (
    <View style={styles.stat}>
      {amount === undefined || amount === null ? (
        <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
          {value ?? '—'}
        </Text>
      ) : (
        <CountUp
          value={amount}
          format={format}
          style={styles.statValue}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        />
      )}
      <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.ink,
  },
  content: {
    padding: sizes.screenPadding,
    paddingBottom: 40,
  },
  center: {
    flex: 1,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  // Hero: centred on the page background, sign-out icon top right.
  hero: {
    alignItems: 'center',
    marginBottom: 24,
  },
  signOut: {
    position: 'absolute',
    top: 0,
    right: 0,
    zIndex: 1,
    width: sizes.iconButton,
    height: sizes.iconButton,
    borderRadius: sizes.iconButton / 2,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 6,
  },
  username: {
    fontFamily: fonts.bodySemi,
    fontSize: 15,
    color: colors.text2,
  },
  rankChip: {
    backgroundColor: colors.volt,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  rankChipText: {
    ...text.number,
    color: colors.onVolt,
    fontSize: 12,
    letterSpacing: 0.6,
  },
  bigRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  bigTile: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    paddingVertical: 18,
    paddingHorizontal: 16,
  },
  bigValue: {
    ...text.number,
    fontSize: 32,
    lineHeight: 38,
    marginTop: 6,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  statsError: {
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  statsErrorText: {
    ...text.body,
    fontSize: 13,
    color: colors.text2,
  },
  sectionTitle: {
    ...text.caption,
    marginTop: 28,
    marginBottom: 12,
  },
  stat: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    paddingVertical: 14,
    paddingHorizontal: 6,
  },
  statValue: {
    ...text.number,
    width: '100%',
    textAlign: 'center',
    fontSize: 17,
    marginBottom: 4,
  },
  statLabel: {
    ...text.caption,
    width: '100%',
    textAlign: 'center',
    fontSize: 10,
  },
  infoCard: {
    padding: 20,
  },
  label: {
    ...text.caption,
    marginBottom: 6,
  },
  value: {
    ...text.body,
    marginBottom: 12,
  },
  lastValue: {
    marginBottom: 0,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
    marginVertical: 12,
  },
  visibilityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  visibilityInfo: {
    flex: 1,
  },
  retryButton: {
    marginTop: 20,
    alignSelf: 'stretch',
  },
  errorText: {
    ...text.body,
    color: colors.danger,
    textAlign: 'center',
    marginTop: 12,
  },
});
