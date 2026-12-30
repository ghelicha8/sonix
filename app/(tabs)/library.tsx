import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  BoltIcon,
  CheckIcon,
  CloseIcon,
  LockIcon,
  MoreDotsIcon,
  MusicalNoteIcon,
  PlatformIcon,
  ShareWifiIcon,
  TrashIcon,
} from '../../src/components/icons/MusicalNoteIcons';
import { SAFE_SCROLL_PADDING_BOTTOM } from '../../src/components/layout/AppShell';
import { AnimatedPressable } from '../../src/components/ui/AnimatedPressable';
import {
  HeartBeatButton,
  SonixButton,
  SonixCard,
  SonixPill,
  TrackCoverArt,
} from '../../src/components/ui/SonixPrimitives';
import { DeleteMode, useSonixStore } from '../../src/state/SonixStore';
import { useSonixTheme } from '../../src/theme/ThemeContext';
import type { LibraryFilter, Track } from '../../src/types';

/**
 * LIBRARY SCREEN — STRICT SINGLE-RESPONSIBILITY (Pillar 1):
 * 9 filter pills, Musical-Note collage playlists, Move/Copy, 4-Way Delete + Keep Forever,
 * Private Vault, 30-Day Trash, Dual-Mode Share. ZERO emojis, 100% single-tap.
 */
export default function LibraryScreen() {
  const router = useRouter();
  const {
    tracks,
    playlists,
    favoriteIds,
    playTrack,
    toggleFavorite,
    toggleKeepForever,
    togglePrivateVault,
    deleteTrack4Way,
    restoreFromTrash,
    moveOrCopyTrack,
  } = useSonixStore();
  const { palette, t, isRTL } = useSonixTheme();

  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [sectionView, setSectionView] = useState<'main' | 'vault' | 'trash'>('main');
  const [actionTrack, setActionTrack] = useState<Track | null>(null);
  const [shareSheetTrack, setShareSheetTrack] = useState<Track | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const filterPills: Array<{ key: LibraryFilter; label: string }> = [
    { key: 'offline', label: t.library.offline },
    { key: 'favorites', label: t.library.favorites },
    { key: 'all', label: t.library.allUnified },
    { key: 'spotify', label: 'Spotify' },
    { key: 'youtube', label: 'YouTube' },
    { key: 'soundcloud', label: 'SoundCloud' },
    { key: 'castbox', label: 'Castbox' },
    { key: 'dj-sets', label: t.library.djSets },
    { key: 'time-capsules', label: t.library.timeCapsules },
  ];

  const visibleTracks = useMemo(() => {
    if (sectionView === 'vault') return tracks.filter((tr) => tr.inPrivateVault && !tr.deletedAt);
    if (sectionView === 'trash') return tracks.filter((tr) => Boolean(tr.deletedAt));

    return tracks.filter((tr) => {
      if (tr.deletedAt || tr.inPrivateVault) return false;
      switch (filter) {
        case 'offline':
          return tr.offlineDownloaded;
        case 'favorites':
          return favoriteIds.includes(tr.id);
        case 'spotify':
          return tr.platform === 'spotify';
        case 'youtube':
          return tr.platform === 'youtube';
        case 'soundcloud':
          return tr.platform === 'soundcloud';
        case 'castbox':
          return tr.platform === 'castbox';
        case 'dj-sets':
          return tr.platform === 'dj-set';
        case 'time-capsules':
          return tr.platform === 'time-capsule';
        default:
          return true;
      }
    });
  }, [tracks, filter, sectionView, favoriteIds]);

  const handle4WayDelete = (mode: DeleteMode) => {
    if (!actionTrack) return;
    if (actionTrack.keepForever && mode !== 'playlist-only') {
      setBanner(`"${actionTrack.title}" is protected by Keep Forever lock.`);
      return;
    }
    deleteTrack4Way(actionTrack.id, mode, playlists[0]?.id);
    setBanner(`Applied "${mode}" to "${actionTrack.title}"`);
    setActionTrack(null);
  };

  return (
    <ScrollView
      style={{ flex: 1 }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.container,
        { paddingBottom: SAFE_SCROLL_PADDING_BOTTOM },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
        {filterPills.map((pill) => (
          <SonixPill
            key={pill.key}
            label={pill.label}
            active={sectionView === 'main' && filter === pill.key}
            icon={
              pill.key === 'spotify' ||
              pill.key === 'youtube' ||
              pill.key === 'soundcloud' ||
              pill.key === 'castbox' ? (
                <PlatformIcon
                  platform={pill.key}
                  size={13}
                  color={sectionView === 'main' && filter === pill.key ? palette.textOnPrimary : undefined}
                />
              ) : undefined
            }
            onPress={() => {
              setSectionView('main');
              setFilter(pill.key);
            }}
          />
        ))}
      </ScrollView>

      <View style={[styles.rowGap, isRTL && { flexDirection: 'row-reverse' }]}>
        <SonixPill
          label={t.library.privateVault}
          active={sectionView === 'vault'}
          icon={<LockIcon size={14} color={sectionView === 'vault' ? palette.textOnPrimary : palette.primary} />}
          onPress={() => setSectionView(sectionView === 'vault' ? 'main' : 'vault')}
          style={{ flex: 1 }}
        />
        <SonixPill
          label={t.library.trash30Day}
          active={sectionView === 'trash'}
          icon={<TrashIcon size={14} color={sectionView === 'trash' ? palette.textOnPrimary : palette.danger} />}
          onPress={() => setSectionView(sectionView === 'trash' ? 'main' : 'trash')}
          style={{ flex: 1 }}
        />
      </View>

      {banner && (
        <SonixCard style={{ borderColor: palette.primary }}>
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
              <CheckIcon size={15} color={palette.primary} />
              <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 12, flex: 1 }}>
                {banner}
              </Text>
            </View>
            <SonixButton compact icon={<CloseIcon size={13} color={palette.text} />} onPress={() => setBanner(null)} />
          </View>
        </SonixCard>
      )}

      {sectionView === 'main' && (
        <View style={{ gap: 10 }}>
          <Text style={[styles.secTitle, { color: palette.text, textAlign: isRTL ? 'right' : 'left' }]}>
            {t.library.playlists}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
            {playlists.map((pl) => {
              const firstTrack = tracks.find((tr) => tr.id === pl.trackIds[0]) ?? tracks[0];
              return (
                <SonixCard
                  key={pl.id}
                  onPress={() => firstTrack && playTrack(firstTrack)}
                  style={styles.playlistCard}
                >
                  <View style={styles.collageGrid}>
                    {[0, 1, 2, 3].map((slot) => {
                      const tr =
                        tracks.find((item) => item.id === pl.trackIds[slot % Math.max(1, pl.trackIds.length)]) ??
                        tracks[slot % tracks.length];
                      return (
                        <LinearGradient
                          key={slot}
                          colors={tr.coverColors}
                          style={styles.collageTile}
                        >
                          <MusicalNoteIcon size={14} color="#FFFFFF" />
                        </LinearGradient>
                      );
                    })}
                  </View>
                  <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13 }} numberOfLines={1}>
                    {pl.name}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11 }} numberOfLines={1}>
                    {pl.trackIds.length} tracks {pl.isTimeCapsule ? `• ${pl.unlockDate}` : ''}
                  </Text>
                </SonixCard>
              );
            })}
          </ScrollView>
        </View>
      )}

      {actionTrack && (
        <SonixCard elevated style={{ borderColor: palette.accent }}>
          <View style={styles.rowBetween}>
            <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14, flex: 1 }} numberOfLines={1}>
              Manage: {actionTrack.title}
            </Text>
            <SonixButton compact icon={<CloseIcon size={14} color={palette.text} />} onPress={() => setActionTrack(null)} />
          </View>

          <Text style={{ color: palette.primary, fontWeight: '800', fontSize: 11.5, marginTop: 10 }}>
            {t.library.moveCopy} to Playlist
          </Text>
          <View style={styles.wrapRow}>
            {playlists.map((pl) => (
              <SonixButton
                key={pl.id}
                label={`Copy -> ${pl.name}`}
                compact
                onPress={() => {
                  moveOrCopyTrack(actionTrack.id, pl.id, null, 'copy');
                  setBanner(`Copied "${actionTrack.title}" to "${pl.name}"`);
                  setActionTrack(null);
                }}
              />
            ))}
          </View>

          <Text style={{ color: palette.danger, fontWeight: '800', fontSize: 11.5, marginTop: 12 }}>
            4-Way Delete & Locks
          </Text>
          <View style={styles.wrapRow}>
            <SonixButton
              label={actionTrack.keepForever ? 'Keep Forever: ON' : 'Lock Keep Forever'}
              active={actionTrack.keepForever}
              compact
              icon={
                <LockIcon
                  size={13}
                  color={actionTrack.keepForever ? palette.textOnPrimary : palette.primary}
                  unlocked={!actionTrack.keepForever}
                />
              }
              onPress={() => {
                toggleKeepForever(actionTrack.id);
                setActionTrack({ ...actionTrack, keepForever: !actionTrack.keepForever });
              }}
            />
            <SonixButton
              label={actionTrack.inPrivateVault ? 'Remove from Vault' : 'Move to Private Vault'}
              compact
              icon={<LockIcon size={13} color={palette.text} />}
              onPress={() => {
                togglePrivateVault(actionTrack.id);
                setActionTrack(null);
              }}
            />
            <SonixButton label="1. Remove from Playlist" compact onPress={() => handle4WayDelete('playlist-only')} />
            <SonixButton label="2. Clear Offline Cache" compact onPress={() => handle4WayDelete('offline-cache')} />
            <SonixButton label="3. Move to 30-Day Trash" compact onPress={() => handle4WayDelete('trash-30d')} />
            <SonixButton label="4. Delete Permanently" compact onPress={() => handle4WayDelete('permanent')} />
          </View>
        </SonixCard>
      )}

      {shareSheetTrack && (
        <SonixCard elevated style={{ borderColor: palette.primary }}>
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
              <ShareWifiIcon size={16} color={palette.primary} />
              <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 14, flex: 1 }} numberOfLines={1}>
                {t.library.dualShare}: {shareSheetTrack.title}
              </Text>
            </View>
            <SonixButton compact icon={<CloseIcon size={14} color={palette.text} />} onPress={() => setShareSheetTrack(null)} />
          </View>
          <View style={[styles.rowGap, { marginTop: 10 }]}>
            <SonixButton
              label="Light Share (Link)"
              active
              compact
              icon={<BoltIcon size={13} color={palette.textOnPrimary} />}
              onPress={() => {
                setBanner(`Light Share link copied for "${shareSheetTrack.title}"`);
                setShareSheetTrack(null);
              }}
              style={{ flex: 1 }}
            />
            <SonixButton
              label="Full Wi-Fi Pack"
              compact
              icon={<ShareWifiIcon size={14} color={palette.primary} />}
              onPress={() => {
                setBanner(`Broadcasting "${shareSheetTrack.title}" over local Wi-Fi mDNS`);
                setShareSheetTrack(null);
              }}
              style={{ flex: 1 }}
            />
          </View>
        </SonixCard>
      )}

      <View style={{ gap: 10 }}>
        <Text style={[styles.secTitle, { color: palette.text }]}>
          {sectionView === 'vault'
            ? t.library.privateVault
            : sectionView === 'trash'
              ? t.library.trash30Day
              : `${visibleTracks.length} Items`}
        </Text>

        {visibleTracks.map((tr) => (
          <SonixCard key={tr.id}>
            <View style={[styles.trackRow, isRTL && { flexDirection: 'row-reverse' }]}>
              <AnimatedPressable
                onPress={() => {
                  playTrack(tr);
                  if (tr.embedUrl && !tr.audioUrl) router.push('/player');
                }}
                style={[styles.trackMainTap, isRTL && { flexDirection: 'row-reverse' }]}
              >
                <TrackCoverArt track={tr} size={48} radius={11} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: 0 }}>
                    {tr.keepForever && <LockIcon size={12} color={palette.primary} />}
                    <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13.5, flex: 1 }} numberOfLines={1}>
                      {tr.title}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2, minWidth: 0 }}>
                    <PlatformIcon platform={tr.platform} size={12} />
                    <Text style={{ color: palette.textMuted, fontSize: 11.5, flex: 1 }} numberOfLines={1}>
                      {tr.artistName} • {tr.platform.toUpperCase()} {tr.offlineDownloaded ? '• OFFLINE' : ''}
                    </Text>
                  </View>
                </View>
              </AnimatedPressable>

              {sectionView === 'trash' ? (
                <SonixButton label="Restore" active compact onPress={() => restoreFromTrash(tr.id)} />
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <SonixButton
                    compact
                    icon={<ShareWifiIcon size={14} color={palette.primary} />}
                    onPress={() => setShareSheetTrack(tr)}
                  />
                  <SonixButton
                    compact
                    icon={<MoreDotsIcon size={14} color={palette.text} />}
                    onPress={() => setActionTrack(tr)}
                  />
                  <HeartBeatButton
                    liked={favoriteIds.includes(tr.id)}
                    onPress={() => toggleFavorite(tr.id)}
                    size={19}
                  />
                </View>
              )}
            </View>
          </SonixCard>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 14,
    gap: 14,
  },
  hRow: {
    gap: 8,
    paddingVertical: 2,
  },
  rowGap: {
    flexDirection: 'row',
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  secTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  playlistCard: {
    width: 156,
    padding: 10,
  },
  collageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginBottom: 8,
  },
  collageTile: {
    width: 62,
    height: 46,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 8,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trackMainTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
});
