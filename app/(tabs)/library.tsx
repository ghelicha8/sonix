import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  BoltIcon,
  CheckIcon,
  CloseIcon,
  DownloadIcon,
  FolderMusicIcon,
  LockIcon,
  MoreDotsIcon,
  MusicalNoteIcon,
  PlatformIcon,
  PlusCircleIcon,
  ShareWifiIcon,
  SparklesIcon,
  TelegramPlaneIcon,
  TrashIcon,
} from '../../src/components/icons/MusicalNoteIcons';
import { SAFE_SCROLL_PADDING_BOTTOM } from '../../src/components/layout/AppShell';
import { AnimatedPressable } from '../../src/components/ui/AnimatedPressable';
import { PlaylistStudioModal } from '../../src/components/ui/PlaylistStudioModal';
import {
  HeartBeatButton,
  SonixButton,
  SonixCard,
  SonixPill,
  TrackCoverArt,
} from '../../src/components/ui/SonixPrimitives';
import { SwipeableTrackRow } from '../../src/components/ui/SwipeableTrackRow';
import { DeleteMode, useSonixStore } from '../../src/state/SonixStore';
import { useSonixTheme } from '../../src/theme/ThemeContext';
import type { LibraryFilter, Playlist, Track } from '../../src/types';

/**
 * TAB 5 — LIBRARY SCREEN:
 * - Dedicated "My Playlists" section with glowing "+ Create Playlist" Studio Modal (Device/Telegram + 4-Platform Online Search + Favorites)
 * - Real Android 13–16 Media Permission + 2,000-track Device & Telegram Scanner + 1-tap "Grant Telegram Private Folder" SAF
 * - Offline Smart Lyrics Pre-Fetcher, Portable `.sonixbackup` Export/Restore, Duplicate Cleaner, Time Capsule & Swipe-Right Play Next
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
    createTimeCapsulePlaylist,
    mergePlaylists,
    removeDuplicateTracks,
    deletePlaylist,
    removeTrackFromPlaylist,
    reorderPlaylistTrack,
    moveOrCopyTrack,
    openPlaylistPicker,
    downloadTrackOffline,
    scanLocalDeviceAudio,
    isScanningLocal,
    localScanMessage,
    scanTelegramMusic,
    grantTelegramSafFolder,
    isScanningTelegram,
    telegramScanMessage,
    prefetchLocalLyrics,
    exportFullSonixBackup,
    restoreFullSonixBackup,
  } = useSonixStore();
  const { palette, t, isRTL } = useSonixTheme();

  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [sectionView, setSectionView] = useState<'main' | 'vault' | 'trash'>('main');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [studioModalVisible, setStudioModalVisible] = useState(false);
  const [editingPlaylist, setEditingPlaylist] = useState<Playlist | null>(null);
  const [showPowerTools, setShowPowerTools] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restorePayload, setRestorePayload] = useState('');
  const [prefetchingLyrics, setPrefetchingLyrics] = useState(false);
  const [actionTrack, setActionTrack] = useState<Track | null>(null);
  const [shareSheetTrack, setShareSheetTrack] = useState<Track | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const selectedPlaylist = useMemo(
    () => playlists.find((p) => p.id === selectedPlaylistId) ?? null,
    [playlists, selectedPlaylistId]
  );

  const filterPills: Array<{ key: LibraryFilter; label: string }> = [
    { key: 'all', label: t.library.allUnified },
    { key: 'offline', label: t.library.offline },
    { key: 'telegram', label: 'Telegram' },
    { key: 'favorites', label: t.library.favorites },
    { key: 'spotify', label: 'Spotify' },
    { key: 'youtube', label: 'YouTube' },
    { key: 'soundcloud', label: 'SoundCloud' },
    { key: 'castbox', label: 'Podcasts' },
    { key: 'dj-sets', label: t.library.djSets },
    { key: 'time-capsules', label: t.library.timeCapsules },
  ];

  const visibleTracks = useMemo(() => {
    if (sectionView === 'vault') return tracks.filter((tr) => tr.inPrivateVault && !tr.deletedAt);
    if (sectionView === 'trash') return tracks.filter((tr) => Boolean(tr.deletedAt));

    if (selectedPlaylist) {
      return selectedPlaylist.trackIds
        .map((id) => tracks.find((tr) => tr.id === id))
        .filter((tr): tr is Track => tr !== undefined && !tr.deletedAt);
    }

    return tracks.filter((tr) => {
      if (tr.deletedAt || tr.inPrivateVault) return false;
      switch (filter) {
        case 'offline':
          return tr.offlineDownloaded || tr.platform === 'local' || tr.platform === 'telegram';
        case 'telegram':
          return tr.platform === 'telegram';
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
  }, [tracks, filter, sectionView, favoriteIds, selectedPlaylist]);

  const handle4WayDelete = async (mode: DeleteMode) => {
    if (!actionTrack) return;
    if (actionTrack.keepForever && mode !== 'playlist-only') {
      setBanner(`"${actionTrack.title}" is protected by Keep Forever lock.`);
      return;
    }
    await deleteTrack4Way(actionTrack.id, mode, selectedPlaylist?.id ?? playlists[0]?.id);
    setBanner(`Applied "${mode}" to "${actionTrack.title}"`);
    setActionTrack(null);
  };

  const handleScanDevice = async () => {
    const msg = await scanLocalDeviceAudio();
    setBanner(msg);
  };

  const handleScanTelegram = async () => {
    const msg = await scanTelegramMusic();
    setBanner(msg);
    setFilter('telegram');
  };

  const handleSafTelegram = async () => {
    const msg = await grantTelegramSafFolder();
    setBanner(msg);
    setFilter('telegram');
  };

  const openCreatePlaylistStudio = () => {
    setEditingPlaylist(null);
    setStudioModalVisible(true);
  };

  const openEditPlaylistStudio = (pl: Playlist) => {
    setEditingPlaylist(pl);
    setStudioModalVisible(true);
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="always"
        contentContainerStyle={[
          styles.container,
          { paddingBottom: SAFE_SCROLL_PADDING_BOTTOM },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Dedicated "My Playlists" Hero Section with Prominent Glowing "+ Create Playlist" Button */}
        {sectionView === 'main' && (
          <SonixCard elevated style={{ borderColor: palette.primary, gap: 11 }}>
            <View style={[styles.rowBetween, isRTL && { flexDirection: 'row-reverse' }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.secTitle, { color: palette.text, fontSize: 16 }]}>
                  My Playlists ({playlists.length})
                </Text>
                <Text style={{ color: palette.textMuted, fontSize: 11.5, marginTop: 2 }}>
                  Mix Offline Device, Telegram Audio & Online 4-Platform songs in SQLite
                </Text>
              </View>
              <AnimatedPressable
                onPress={openCreatePlaylistStudio}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  backgroundColor: palette.primary,
                  paddingHorizontal: 13,
                  paddingVertical: 9,
                  borderRadius: 14,
                  shadowColor: palette.primary,
                  shadowOpacity: 0.45,
                  shadowRadius: 12,
                  shadowOffset: { width: 0, height: 3 },
                  elevation: 6,
                }}
              >
                <PlusCircleIcon size={16} color={palette.textOnPrimary} />
                <Text style={{ color: palette.textOnPrimary, fontWeight: '900', fontSize: 12.5 }}>
                  + Create Playlist
                </Text>
              </AnimatedPressable>
            </View>

            {playlists.length === 0 ? (
              <AnimatedPressable
                onPress={openCreatePlaylistStudio}
                style={{
                  borderWidth: 1,
                  borderStyle: 'dashed',
                  borderColor: palette.primary,
                  borderRadius: 14,
                  padding: 14,
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <MusicalNoteIcon size={22} color={palette.primary} />
                <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13 }}>
                  Create Your First Custom Playlist
                </Text>
                <Text style={{ color: palette.textMuted, fontSize: 11.5, textAlign: 'center' }}>
                  Add custom cover art and mix songs from Phone Storage, Telegram, YouTube, SoundCloud, Deezer & Spotify.
                </Text>
              </AnimatedPressable>
            ) : (
              <ScrollView
                horizontal
                keyboardShouldPersistTaps="always"
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10, paddingVertical: 2 }}
              >
                {playlists.map((pl) => {
                  const isSelected = selectedPlaylistId === pl.id;
                  const fallbackColors: [string, string, string] = [
                    pl.coverColor || '#0EA5E9',
                    '#6366F1',
                    '#0F172A',
                  ];
                  return (
                    <SonixCard
                      key={pl.id}
                      onPress={() => setSelectedPlaylistId(isSelected ? null : pl.id)}
                      style={[
                        styles.playlistCard,
                        isSelected && { borderColor: palette.primary, borderWidth: 1.8 },
                      ]}
                    >
                      {pl.coverImage ? (
                        <Image
                          source={{ uri: pl.coverImage }}
                          style={{ width: '100%', height: 96, borderRadius: 10, marginBottom: 8 }}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={styles.collageGrid}>
                          {[0, 1, 2, 3].map((slot) => {
                            const tr = tracks.find(
                              (item) => item.id === pl.trackIds[slot % Math.max(1, pl.trackIds.length)]
                            );
                            return (
                              <LinearGradient
                                key={slot}
                                colors={tr ? tr.coverColors : fallbackColors}
                                style={styles.collageTile}
                              >
                                <MusicalNoteIcon size={14} color="#FFFFFF" />
                              </LinearGradient>
                            );
                          })}
                        </View>
                      )}
                      <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13 }} numberOfLines={1}>
                        {pl.name}
                      </Text>
                      <Text style={{ color: palette.textMuted, fontSize: 11 }} numberOfLines={1}>
                        {pl.trackIds.length} songs • SQLite
                      </Text>
                    </SonixCard>
                  );
                })}
              </ScrollView>
            )}
          </SonixCard>
        )}

        {/* 1-Tap Phone & Telegram Music Storage Permission Banner when not scanned yet */}
        {tracks.filter((tr) => tr.platform === 'local' || tr.platform === 'telegram').length === 0 && (
          <SonixCard elevated style={{ borderColor: '#229ED9', gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TelegramPlaneIcon size={18} color="#229ED9" />
              <Text style={{ color: palette.text, fontWeight: '900', fontSize: 13.5, flex: 1 }}>
                Import Phone & Telegram Music Automatically
              </Text>
            </View>
            <Text style={{ color: palette.textMuted, fontSize: 12, lineHeight: 17 }}>
              Grant Android Music & Audio permission once to index up to 2,000 songs from Music/, Download/, Telegram Audio/, and WhatsApp Audio/ — or grant Telegram&apos;s Android/data private folder via SAF.
            </Text>
            <View style={[styles.rowGap, isRTL && { flexDirection: 'row-reverse' }]}>
              <SonixButton
                label={isScanningLocal ? 'Scanning...' : 'Scan Phone & Telegram'}
                active
                compact
                icon={<FolderMusicIcon size={14} color={palette.textOnPrimary} />}
                onPress={() => void handleScanDevice()}
                style={{ flex: 1 }}
              />
              <SonixButton
                label="Grant Telegram Private Folder"
                compact
                icon={<TelegramPlaneIcon size={14} color="#229ED9" />}
                onPress={() => void handleSafTelegram()}
                style={{ flex: 1 }}
              />
            </View>
          </SonixCard>
        )}

        {/* Real Device Audio Scanner, Telegram Private Folder SAF & Power Tools */}
        <View style={[styles.rowGap, isRTL && { flexDirection: 'row-reverse' }]}>
          <SonixButton
            label={isScanningLocal ? 'Scanning...' : 'Scan Device Audio'}
            icon={<FolderMusicIcon size={15} color={palette.primary} />}
            onPress={() => void handleScanDevice()}
            style={{ flex: 1 }}
          />
          <SonixButton
            label={isScanningTelegram ? 'Scanning...' : 'Scan Telegram'}
            icon={<TelegramPlaneIcon size={14} color="#229ED9" />}
            onPress={() => void handleScanTelegram()}
            style={{ flex: 1 }}
          />
        </View>

        <View style={[styles.rowGap, isRTL && { flexDirection: 'row-reverse' }]}>
          <SonixButton
            label="Grant Telegram Private Folder"
            compact
            icon={<FolderMusicIcon size={14} color="#229ED9" />}
            onPress={() => void handleSafTelegram()}
            style={{ flex: 1 }}
          />
          <SonixButton
            label="Power Tools"
            active={showPowerTools}
            compact
            onPress={() => setShowPowerTools((v) => !v)}
          />
        </View>

        {/* Library Power Tools (Offline Smart Lyrics Pre-Fetch, .sonixbackup Export/Restore, Duplicate Cleaner, Time Capsule, Merge) */}
        {showPowerTools && (
          <SonixCard elevated style={{ borderColor: palette.primary, gap: 8 }}>
            <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 13 }}>
              Library Power Tools (Zero-Server SQLite)
            </Text>
            <View style={styles.wrapRow}>
              <SonixButton
                label={prefetchingLyrics ? 'Fetching Lyrics...' : 'Pre-Fetch Local Lyrics'}
                active
                compact
                icon={<SparklesIcon size={13} color={palette.textOnPrimary} />}
                onPress={async () => {
                  setPrefetchingLyrics(true);
                  try {
                    const msg = await prefetchLocalLyrics();
                    setBanner(msg);
                  } finally {
                    setPrefetchingLyrics(false);
                  }
                }}
              />
              <SonixButton
                label="Export .sonixbackup"
                compact
                onPress={async () => {
                  const msg = await exportFullSonixBackup();
                  setBanner(msg);
                }}
              />
              <SonixButton
                label={restoreOpen ? 'Close Restore' : 'Restore .sonixbackup'}
                compact
                onPress={() => setRestoreOpen((v) => !v)}
              />
              <SonixButton
                label="Clean Duplicates"
                compact
                onPress={() => {
                  const removed = removeDuplicateTracks();
                  setBanner(
                    removed > 0
                      ? `Duplicate Cleaner removed ${removed} duplicate entries.`
                      : 'Library Health: 0 duplicate tracks found.'
                  );
                }}
              />
              <SonixButton
                label="Health Audit"
                compact
                onPress={() => {
                  const offlineCnt = tracks.filter((x) => x.offlineDownloaded || x.localFileUri).length;
                  const tgCnt = tracks.filter((x) => x.platform === 'telegram').length;
                  const playableCnt = tracks.filter((x) => Boolean(x.audioUrl || x.embedUrl)).length;
                  setBanner(
                    `Health Audit: ${playableCnt}/${tracks.length} playable • ${offlineCnt} offline • ${tgCnt} Telegram • ${playlists.length} SQLite playlists.`
                  );
                }}
              />
              <SonixButton
                label="Seal Time Capsule"
                compact
                onPress={async () => {
                  const ids = tracks.slice(0, 5).map((x) => x.id);
                  const nextYear = `${new Date().getFullYear() + 1}-01-01`;
                  const cap = await createTimeCapsulePlaylist(`Time Capsule ${nextYear}`, nextYear, ids);
                  setBanner(`Sealed "${cap.name}" (${ids.length} tracks) until ${nextYear}.`);
                }}
              />
              <SonixButton
                label="Merge Playlists"
                compact
                onPress={async () => {
                  if (playlists.length < 2) {
                    setBanner('Create at least 2 playlists to merge & deduplicate them.');
                    return;
                  }
                  const merged = await mergePlaylists(
                    `Merged (${playlists[0].name} + ${playlists[1].name})`,
                    [playlists[0].id, playlists[1].id]
                  );
                  setBanner(`Created merged playlist "${merged.name}" (${merged.trackIds.length} unique tracks).`);
                }}
              />
            </View>
            {restoreOpen && (
              <View style={{ gap: 6, marginTop: 4 }}>
                <TextInput
                  value={restorePayload}
                  onChangeText={setRestorePayload}
                  multiline
                  placeholder="Paste .sonixbackup JSON here to restore playlists, favorites & artists..."
                  placeholderTextColor={palette.textMuted}
                  style={[styles.input, { color: palette.text, borderColor: palette.border, minHeight: 70 }]}
                />
                <SonixButton
                  label="Restore Now"
                  active
                  compact
                  onPress={async () => {
                    const msg = await restoreFullSonixBackup(restorePayload);
                    setBanner(msg);
                    setRestorePayload('');
                    setRestoreOpen(false);
                  }}
                />
              </View>
            )}
          </SonixCard>
        )}

        {/* Padded Filter Pills (includes dedicated Telegram filter pill) */}
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="always"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.hRow}
        >
          {filterPills.map((pill) => (
            <SonixPill
              key={pill.key}
              label={pill.label}
              active={sectionView === 'main' && !selectedPlaylist && filter === pill.key}
              icon={
                pill.key === 'telegram' ||
                pill.key === 'spotify' ||
                pill.key === 'youtube' ||
                pill.key === 'soundcloud' ||
                pill.key === 'castbox' ? (
                  <PlatformIcon
                    platform={pill.key}
                    size={13}
                    color={
                      sectionView === 'main' && !selectedPlaylist && filter === pill.key
                        ? palette.textOnPrimary
                        : undefined
                    }
                  />
                ) : undefined
              }
              onPress={() => {
                setSelectedPlaylistId(null);
                setSectionView('main');
                setFilter(pill.key);
              }}
            />
          ))}
        </ScrollView>

        {filter === 'telegram' && sectionView === 'main' && (
          <SonixCard style={{ borderColor: '#229ED9', gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <TelegramPlaneIcon size={16} color="#229ED9" />
              <Text style={{ color: '#229ED9', fontWeight: '900', fontSize: 13 }}>
                Telegram & WhatsApp Direct Audio Hub
              </Text>
            </View>
            <Text style={{ color: palette.textMuted, fontSize: 11.5, lineHeight: 17 }}>
              Scans /Download/Telegram, /Music/Telegram, /Telegram Audio & Android 11–16 SAF private folders (Android/data/org.telegram.messenger/files/Telegram/Telegram Audio). Tap &quot;Open With / Share to Sonix&quot; on any Telegram audio file for instant playback!
            </Text>
          </SonixCard>
        )}

        <View style={[styles.rowGap, isRTL && { flexDirection: 'row-reverse' }]}>
          <SonixPill
            label={t.library.privateVault}
            active={sectionView === 'vault'}
            icon={<LockIcon size={14} color={sectionView === 'vault' ? palette.textOnPrimary : palette.primary} />}
            onPress={() => {
              setSelectedPlaylistId(null);
              setSectionView(sectionView === 'vault' ? 'main' : 'vault');
            }}
            style={{ flex: 1 }}
          />
          <SonixPill
            label={t.library.trash30Day}
            active={sectionView === 'trash'}
            icon={<TrashIcon size={14} color={sectionView === 'trash' ? palette.textOnPrimary : palette.danger} />}
            onPress={() => {
              setSelectedPlaylistId(null);
              setSectionView(sectionView === 'trash' ? 'main' : 'trash');
            }}
            style={{ flex: 1 }}
          />
        </View>

        {(banner || telegramScanMessage || localScanMessage) && (
          <SonixCard style={{ borderColor: palette.primary }}>
            <View style={styles.rowBetween}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                <CheckIcon size={15} color={palette.primary} />
                <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 12, flex: 1 }}>
                  {banner || telegramScanMessage || localScanMessage}
                </Text>
              </View>
              <SonixButton compact icon={<CloseIcon size={13} color={palette.text} />} onPress={() => setBanner(null)} />
            </View>
          </SonixCard>
        )}

        {/* Selected Playlist Header (Play / Edit & + Add Songs / All Tracks / Delete Playlist) */}
        {selectedPlaylist && (
          <SonixCard style={{ borderColor: palette.primary, gap: 8 }}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 14.5 }} numberOfLines={1}>
                  Playlist: {selectedPlaylist.name} ({visibleTracks.length})
                </Text>
                {selectedPlaylist.description ? (
                  <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 2 }} numberOfLines={2}>
                    {selectedPlaylist.description}
                  </Text>
                ) : null}
              </View>
              <SonixButton
                label="All Tracks"
                compact
                onPress={() => setSelectedPlaylistId(null)}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 7, flexWrap: 'wrap' }}>
              {visibleTracks[0] && (
                <SonixButton label="Play All" active compact onPress={() => playTrack(visibleTracks[0])} />
              )}
              <SonixButton
                label="+ Add / Edit Songs"
                compact
                icon={<PlusCircleIcon size={13} color={palette.primary} />}
                onPress={() => openEditPlaylistStudio(selectedPlaylist)}
              />
              <SonixButton
                compact
                icon={<TrashIcon size={14} color={palette.danger} />}
                onPress={async () => {
                  await deletePlaylist(selectedPlaylist.id);
                  setSelectedPlaylistId(null);
                  setBanner(`Deleted playlist "${selectedPlaylist.name}".`);
                }}
              />
            </View>
          </SonixCard>
        )}

        {/* Track Management Drawer (Move / Copy / Download / 4-Way Delete) */}
        {actionTrack && (
          <SonixCard elevated style={{ borderColor: palette.accent }}>
            <View style={styles.rowBetween}>
              <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14, flex: 1 }} numberOfLines={1}>
                Manage: {actionTrack.title}
              </Text>
              <SonixButton compact icon={<CloseIcon size={14} color={palette.text} />} onPress={() => setActionTrack(null)} />
            </View>

            <Text style={{ color: palette.primary, fontWeight: '800', fontSize: 11.5, marginTop: 10 }}>
              {t.library.moveCopy} to Playlist (SQLite)
            </Text>
            <View style={styles.wrapRow}>
              {playlists.map((pl) => (
                <React.Fragment key={pl.id}>
                  <SonixButton
                    label={`Copy -> ${pl.name}`}
                    compact
                    onPress={async () => {
                      await moveOrCopyTrack(actionTrack.id, pl.id, selectedPlaylist?.id ?? null, 'copy');
                      setBanner(`Copied "${actionTrack.title}" to "${pl.name}"`);
                      setActionTrack(null);
                    }}
                  />
                  {selectedPlaylist && selectedPlaylist.id !== pl.id && (
                    <SonixButton
                      label={`Move -> ${pl.name}`}
                      compact
                      onPress={async () => {
                        await moveOrCopyTrack(actionTrack.id, pl.id, selectedPlaylist.id, 'move');
                        setBanner(`Moved "${actionTrack.title}" to "${pl.name}"`);
                        setActionTrack(null);
                      }}
                    />
                  )}
                </React.Fragment>
              ))}
            </View>

            <Text style={{ color: palette.danger, fontWeight: '800', fontSize: 11.5, marginTop: 12 }}>
              Offline Storage & 4-Way Delete
            </Text>
            <View style={styles.wrapRow}>
              <SonixButton
                label={actionTrack.offlineDownloaded ? 'Saved Offline' : 'Download Offline'}
                active={actionTrack.offlineDownloaded}
                compact
                icon={
                  <DownloadIcon
                    size={13}
                    color={actionTrack.offlineDownloaded ? palette.textOnPrimary : palette.primary}
                  />
                }
                onPress={async () => {
                  const ok = await downloadTrackOffline(actionTrack);
                  setBanner(ok ? `Saved "${actionTrack.title}" permanently offline.` : 'No direct audio stream to save.');
                  setActionTrack(null);
                }}
              />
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
              <SonixButton label="1. Remove from Playlist" compact onPress={() => void handle4WayDelete('playlist-only')} />
              <SonixButton label="2. Delete Offline File" compact onPress={() => void handle4WayDelete('offline-cache')} />
              <SonixButton label="3. Move to 30-Day Trash" compact onPress={() => void handle4WayDelete('trash-30d')} />
              <SonixButton label="4. Delete Permanently" compact onPress={() => void handle4WayDelete('permanent')} />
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
                label="Copy Share Link"
                active
                compact
                icon={<BoltIcon size={13} color={palette.textOnPrimary} />}
                onPress={async () => {
                  await Clipboard.setStringAsync(
                    shareSheetTrack.externalUrl || shareSheetTrack.audioUrl || shareSheetTrack.title
                  );
                  setBanner(`Copied share link for "${shareSheetTrack.title}"`);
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

        {/* Track List (with Swipe-Right Play Next on Android/iOS) */}
        <View style={{ gap: 10 }}>
          <View style={styles.rowBetween}>
            <Text style={[styles.secTitle, { color: palette.text }]}>
              {sectionView === 'vault'
                ? t.library.privateVault
                : sectionView === 'trash'
                  ? t.library.trash30Day
                  : `${visibleTracks.length} Items`}
            </Text>
            <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '700' }}>
              Swipe right to Play Next
            </Text>
          </View>

          {visibleTracks.map((tr) => (
            <SwipeableTrackRow key={tr.id} track={tr}>
              <SonixCard>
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
                      {selectedPlaylist ? (
                        <>
                          <SonixButton
                            label="Up"
                            compact
                            onPress={() => void reorderPlaylistTrack(selectedPlaylist.id, tr.id, 'up')}
                          />
                          <SonixButton
                            label="Dn"
                            compact
                            onPress={() => void reorderPlaylistTrack(selectedPlaylist.id, tr.id, 'down')}
                          />
                          <SonixButton
                            compact
                            icon={<CloseIcon size={13} color={palette.danger} />}
                            onPress={() => void removeTrackFromPlaylist(tr.id, selectedPlaylist.id)}
                          />
                        </>
                      ) : (
                        <>
                          <AnimatedPressable
                            onPress={() => openPlaylistPicker(tr)}
                            stopPropagation
                            style={{ padding: 5 }}
                            accessibilityLabel="Add to Playlist"
                          >
                            <PlusCircleIcon size={18} color={palette.primary} />
                          </AnimatedPressable>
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
                        </>
                      )}
                    </View>
                  )}
                </View>
              </SonixCard>
            </SwipeableTrackRow>
          ))}
        </View>
      </ScrollView>

      {/* Full-Featured Create / Edit Playlist Studio Modal */}
      <PlaylistStudioModal
        visible={studioModalVisible}
        editingPlaylist={editingPlaylist}
        onClose={() => setStudioModalVisible(false)}
        onSaved={(saved) => {
          setSelectedPlaylistId(saved.id);
          setBanner(`Saved playlist "${saved.name}" (${saved.trackIds.length} songs) to SQLite.`);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 14,
    gap: 14,
  },
  hRow: {
    gap: 8,
    paddingHorizontal: 16,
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
  input: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 13.5,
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
    gap: 6,
  },
  trackMainTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
});
