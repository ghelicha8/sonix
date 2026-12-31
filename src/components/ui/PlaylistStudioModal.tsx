import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSonixStore } from '../../state/SonixStore';
import { useSonixTheme } from '../../theme/ThemeContext';
import type { Playlist, Track } from '../../types';
import {
  CheckIcon,
  CloseIcon,
  FolderMusicIcon,
  MusicalNoteIcon,
  PlatformIcon,
  PlusCircleIcon,
  TabSearchNoteIcon,
} from '../icons/MusicalNoteIcons';
import { AnimatedPressable } from './AnimatedPressable';
import { SonixButton, SonixCard, SonixPill, TrackCoverArt } from './SonixPrimitives';

const COVER_SWATCHES = ['#0EA5E9', '#8B5CF6', '#EC4899', '#10B981', '#F59E0B', '#EF4444', '#6366F1', '#14B8A6'];

type PickerTab = 'device' | 'online' | 'favorites';

/**
 * Full-Featured Create / Edit Custom Playlist Studio Modal:
 * 1. Custom playlist name, optional description, custom cover image picker (or Musical-Note collage swatches).
 * 2. Unified 3-Tab "+ Add Songs" picker mixing:
 *    - Device & Telegram (offline device files + Telegram audio)
 *    - Online Search (4 Platforms live Omnisearch: Deezer, iTunes, SoundCloud, YouTube Music)
 *    - Favorites
 * 3. Instant SQLite persistence (`playlists` + `playlist_tracks`).
 */
export function PlaylistStudioModal({
  visible,
  editingPlaylist,
  onClose,
  onSaved,
}: {
  visible: boolean;
  editingPlaylist: Playlist | null;
  onClose: () => void;
  onSaved?: (playlist: Playlist) => void;
}) {
  const insets = useSafeAreaInsets();
  const { palette } = useSonixTheme();
  const {
    tracks,
    favoriteIds,
    createPlaylist,
    updatePlaylistDetails,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    runLiveSearch,
  } = useSonixStore();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [coverColor, setCoverColor] = useState(COVER_SWATCHES[0]);
  const [coverImage, setCoverImage] = useState<string | undefined>(undefined);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedTracksCache, setSelectedTracksCache] = useState<Record<string, Track>>({});
  const [pickerOpen, setPickerOpen] = useState(true);
  const [pickerTab, setPickerTab] = useState<PickerTab>('device');
  const [onlineQuery, setOnlineQuery] = useState('');
  const [onlineResults, setOnlineResults] = useState<Track[]>([]);
  const [searchingOnline, setSearchingOnline] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (editingPlaylist) {
      setName(editingPlaylist.name);
      setDescription(editingPlaylist.description || '');
      setCoverColor(editingPlaylist.coverColor || COVER_SWATCHES[0]);
      setCoverImage(editingPlaylist.coverImage);
      setSelectedIds([...editingPlaylist.trackIds]);
    } else {
      setName('');
      setDescription('');
      setCoverColor(COVER_SWATCHES[0]);
      setCoverImage(undefined);
      setSelectedIds([]);
    }
    setOnlineQuery('');
    setOnlineResults([]);
  }, [visible, editingPlaylist]);

  const deviceAndTelegramTracks = useMemo(
    () =>
      tracks.filter(
        (t) =>
          !t.deletedAt &&
          (t.platform === 'local' || t.platform === 'telegram' || t.offlineDownloaded)
      ),
    [tracks]
  );

  const favoriteTracks = useMemo(
    () => tracks.filter((t) => !t.deletedAt && favoriteIds.includes(t.id)),
    [tracks, favoriteIds]
  );

  const toggleTrackSelection = (tr: Track) => {
    setSelectedTracksCache((prev) => ({ ...prev, [tr.id]: tr }));
    setSelectedIds((prev) =>
      prev.includes(tr.id) ? prev.filter((id) => id !== tr.id) : [...prev, tr.id]
    );
  };

  const handlePickCoverImage = async () => {
    if (Platform.OS === 'web') return;
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return;
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!res.canceled && res.assets?.[0]?.uri) {
        setCoverImage(res.assets[0].uri);
      }
    } catch {
      // ignore picker cancel
    }
  };

  const handleOnlineSearch = async () => {
    const q = onlineQuery.trim();
    if (!q) return;
    setSearchingOnline(true);
    try {
      const res = await runLiveSearch(q, 'all');
      setOnlineResults(res.tracks);
    } finally {
      setSearchingOnline(false);
    }
  };

  const handleSave = async () => {
    const cleanName = name.trim() || 'My Mixed Playlist';
    setSaving(true);
    try {
      let target: Playlist;
      if (editingPlaylist) {
        target = await updatePlaylistDetails(editingPlaylist.id, {
          name: cleanName,
          description: description.trim(),
          coverColor,
          coverImage,
          trackIds: selectedIds,
        });
      } else {
        target = await createPlaylist(cleanName, description.trim(), coverColor, coverImage);
        for (const id of selectedIds) {
          const tr = selectedTracksCache[id] || tracks.find((t) => t.id === id);
          if (tr) {
            await addTrackToPlaylist(tr, target.id);
          }
        }
        target = { ...target, trackIds: selectedIds };
      }
      // Sync removals on edit if any track was unchecked
      if (editingPlaylist) {
        for (const oldId of editingPlaylist.trackIds) {
          if (!selectedIds.includes(oldId)) {
            await removeTrackFromPlaylist(oldId, target.id);
          }
        }
        for (const id of selectedIds) {
          if (!editingPlaylist.trackIds.includes(id)) {
            const tr = selectedTracksCache[id] || tracks.find((t) => t.id === id);
            if (tr) await addTrackToPlaylist(tr, target.id);
          }
        }
      }
      onSaved?.(target);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const activeTabList: Track[] =
    pickerTab === 'device'
      ? deviceAndTelegramTracks
      : pickerTab === 'favorites'
        ? favoriteTracks
        : onlineResults.length > 0
          ? onlineResults
          : tracks.filter((t) => !t.deletedAt && t.platform !== 'local' && t.platform !== 'telegram').slice(0, 20);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: palette.overlay }]}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: palette.background,
              borderColor: palette.primary,
              paddingTop: Math.max(16, insets.top + 8),
              paddingBottom: Math.max(insets.bottom, 20) + 12,
            },
          ]}
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <Text style={{ color: palette.text, fontWeight: '900', fontSize: 17, flex: 1 }}>
              {editingPlaylist ? 'Edit Custom Playlist' : 'Create Custom Playlist'}
            </Text>
            <SonixButton
              label={saving ? 'Saving...' : `Save (${selectedIds.length})`}
              active
              compact
              onPress={() => void handleSave()}
            />
            <Pressable onPress={onClose} style={{ padding: 6 }}>
              <CloseIcon size={18} color={palette.textMuted} />
            </Pressable>
          </View>

          <ScrollView
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="always"
            contentContainerStyle={{ gap: 12, paddingBottom: 24 }}
            showsVerticalScrollIndicator={false}
          >
            {/* Cover Preview + Metadata Inputs */}
            <SonixCard elevated style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <AnimatedPressable onPress={() => void handlePickCoverImage()} style={styles.coverBox}>
                  {coverImage ? (
                    <Image source={{ uri: coverImage }} style={styles.coverImg} />
                  ) : (
                    <LinearGradient
                      colors={[coverColor, palette.secondary, '#0F172A']}
                      style={styles.coverImg}
                    >
                      <MusicalNoteIcon size={28} color="#FFFFFF" />
                      <Text style={{ color: '#FFFFFF', fontSize: 9.5, fontWeight: '900', marginTop: 3 }}>
                        {Platform.OS === 'web' ? 'COLLAGE' : 'PICK PHOTO'}
                      </Text>
                    </LinearGradient>
                  )}
                </AnimatedPressable>
                <View style={{ flex: 1, gap: 8 }}>
                  <TextInput
                    value={name}
                    onChangeText={setName}
                    placeholder="Playlist name (e.g. Tehran Night Drive)"
                    placeholderTextColor={palette.textMuted}
                    style={[
                      styles.input,
                      { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceElevated },
                    ]}
                  />
                  <TextInput
                    value={description}
                    onChangeText={setDescription}
                    placeholder="Optional description..."
                    placeholderTextColor={palette.textMuted}
                    style={[
                      styles.input,
                      { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceElevated },
                    ]}
                  />
                </View>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {COVER_SWATCHES.map((c) => (
                  <AnimatedPressable
                    key={c}
                    onPress={() => {
                      setCoverColor(c);
                      setCoverImage(undefined);
                    }}
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      backgroundColor: c,
                      borderWidth: coverColor === c && !coverImage ? 2.5 : 0,
                      borderColor: palette.text,
                    }}
                  >
                    <View />
                  </AnimatedPressable>
                ))}
                {Platform.OS !== 'web' && (
                  <SonixButton
                    label={coverImage ? 'Change Photo' : 'Custom Photo'}
                    compact
                    onPress={() => void handlePickCoverImage()}
                    style={{ marginLeft: 'auto' }}
                  />
                )}
              </View>
            </SonixCard>

            {/* + Add Songs Section Header */}
            <View style={styles.headerRow}>
              <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 13.5 }}>
                + Add Songs (Mix Local, Telegram & Online)
              </Text>
              <SonixButton
                label={pickerOpen ? 'Hide Picker' : '+ Add Songs'}
                compact
                onPress={() => setPickerOpen((v) => !v)}
              />
            </View>

            {/* Unified 3-Tab Song Picker */}
            {pickerOpen && (
              <SonixCard style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  <SonixPill
                    label={`Device & Telegram (${deviceAndTelegramTracks.length})`}
                    active={pickerTab === 'device'}
                    icon={
                      <FolderMusicIcon
                        size={13}
                        color={pickerTab === 'device' ? palette.textOnPrimary : palette.primary}
                      />
                    }
                    onPress={() => setPickerTab('device')}
                  />
                  <SonixPill
                    label="Online Search (4 Platforms)"
                    active={pickerTab === 'online'}
                    icon={
                      <TabSearchNoteIcon
                        size={13}
                        color={pickerTab === 'online' ? palette.textOnPrimary : palette.primary}
                      />
                    }
                    onPress={() => setPickerTab('online')}
                  />
                  <SonixPill
                    label={`Favorites (${favoriteTracks.length})`}
                    active={pickerTab === 'favorites'}
                    onPress={() => setPickerTab('favorites')}
                  />
                </View>

                {pickerTab === 'online' && (
                  <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                    <TextInput
                      value={onlineQuery}
                      onChangeText={setOnlineQuery}
                      onSubmitEditing={() => void handleOnlineSearch()}
                      placeholder="Search Deezer, iTunes, SoundCloud, YouTube..."
                      placeholderTextColor={palette.textMuted}
                      style={[
                        styles.input,
                        {
                          flex: 1,
                          color: palette.text,
                          borderColor: palette.border,
                          backgroundColor: palette.surfaceElevated,
                        },
                      ]}
                    />
                    <SonixButton
                      label={searchingOnline ? '...' : 'Search'}
                      active
                      compact
                      onPress={() => void handleOnlineSearch()}
                    />
                  </View>
                )}

                {searchingOnline && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 }}>
                    <ActivityIndicator size="small" color={palette.primary} />
                    <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                      Searching 4 platforms live...
                    </Text>
                  </View>
                )}

                <View style={{ gap: 8 }}>
                  {activeTabList.length === 0 ? (
                    <Text style={{ color: palette.textMuted, fontSize: 12, paddingVertical: 6 }}>
                      {pickerTab === 'device'
                        ? 'No local/Telegram tracks scanned yet. Tap "Scan Device Audio" in Library first.'
                        : pickerTab === 'favorites'
                          ? 'No liked favorites yet. Tap the heart on any song!'
                          : 'Type any artist or song above to search across all 4 platforms.'}
                    </Text>
                  ) : (
                    activeTabList.slice(0, 40).map((tr) => {
                      const checked = selectedIds.includes(tr.id);
                      return (
                        <AnimatedPressable
                          key={tr.id}
                          onPress={() => toggleTrackSelection(tr)}
                          style={[
                            styles.pickRow,
                            {
                              backgroundColor: palette.surfaceElevated,
                              borderColor: checked ? palette.primary : palette.border,
                            },
                          ]}
                        >
                          <TrackCoverArt track={tr} size={40} radius={9} />
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13 }} numberOfLines={1}>
                              {tr.title}
                            </Text>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
                              <PlatformIcon platform={tr.platform} size={11} />
                              <Text style={{ color: palette.textMuted, fontSize: 11, flex: 1 }} numberOfLines={1}>
                                {tr.artistName} • {tr.platform.toUpperCase()}
                              </Text>
                            </View>
                          </View>
                          <View
                            style={[
                              styles.checkBadge,
                              {
                                backgroundColor: checked ? palette.primary : 'transparent',
                                borderColor: checked ? palette.primary : palette.border,
                              },
                            ]}
                          >
                            {checked ? (
                              <CheckIcon size={13} color={palette.textOnPrimary} />
                            ) : (
                              <PlusCircleIcon size={15} color={palette.textMuted} />
                            )}
                          </View>
                        </AnimatedPressable>
                      );
                    })
                  )}
                </View>
              </SonixCard>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    flex: 1,
    marginTop: 24,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 14,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  coverBox: {
    width: 82,
    height: 82,
    borderRadius: 16,
    overflow: 'hidden',
  },
  coverImg: {
    width: 82,
    height: 82,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  checkBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
