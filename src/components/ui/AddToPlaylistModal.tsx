import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSonixStore } from '../../state/SonixStore';
import { useSonixTheme } from '../../theme/ThemeContext';
import { CheckIcon, CloseIcon, MusicalNoteIcon, PlusCircleIcon } from '../icons/MusicalNoteIcons';
import { AnimatedPressable } from './AnimatedPressable';
import { SonixButton } from './SonixPrimitives';

const PLAYLIST_COLORS = ['#0EA5E9', '#8B5CF6', '#EC4899', '#10B981', '#F59E0B', '#EF4444'];

/**
 * Global 1-Tap "Add to Playlist" Modal persisted directly to SQLite (`playlists`, `playlist_tracks`).
 * Mounts cleanly ONLY when `playlistPickerTrack !== null`, never blocking touches when closed.
 */
export function AddToPlaylistModal() {
  const {
    playlistPickerTrack,
    openPlaylistPicker,
    playlists,
    createPlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
  } = useSonixStore();
  const { palette } = useSonixTheme();

  const [newName, setNewName] = useState('');
  const [pickedColor, setPickedColor] = useState(PLAYLIST_COLORS[0]);
  const [status, setStatus] = useState<string | null>(null);

  if (!playlistPickerTrack) return null;

  const handleQuickCreateAndAdd = async () => {
    const clean = newName.trim();
    if (!clean) return;
    const pl = await createPlaylist(clean, '', pickedColor);
    await addTrackToPlaylist(playlistPickerTrack, pl.id);
    setNewName('');
    setStatus(`Created "${pl.name}" & added track!`);
    setTimeout(() => setStatus(null), 2200);
  };

  return (
    <View style={styles.backdrop}>
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: palette.isDark ? '#0B1120' : '#FFFFFF',
            borderColor: palette.primary,
          },
        ]}
      >
        <View style={styles.header}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: palette.text, fontSize: 16, fontWeight: '900' }}>
              Add to Playlist
            </Text>
            <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 2 }} numberOfLines={1}>
              {playlistPickerTrack.title} — {playlistPickerTrack.artistName}
            </Text>
          </View>
          <AnimatedPressable
            onPress={() => openPlaylistPicker(null)}
            style={[styles.closeBtn, { backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}
          >
            <CloseIcon size={16} color={palette.text} />
          </AnimatedPressable>
        </View>

        {status && (
          <View style={[styles.statusBanner, { backgroundColor: palette.primary }]}>
            <CheckIcon size={14} color={palette.textOnPrimary} />
            <Text style={{ color: palette.textOnPrimary, fontSize: 12, fontWeight: '800' }}>
              {status}
            </Text>
          </View>
        )}

        {/* Quick Create New Custom Playlist */}
        <View style={[styles.createBox, { backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}>
          <TextInput
            value={newName}
            onChangeText={setNewName}
            placeholder="New custom playlist name..."
            placeholderTextColor={palette.textMuted}
            style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            returnKeyType="done"
            onSubmitEditing={() => void handleQuickCreateAndAdd()}
          />
          <View style={styles.colorRow}>
            {PLAYLIST_COLORS.map((c) => (
              <AnimatedPressable
                key={c}
                onPress={() => setPickedColor(c)}
                style={[
                  styles.colorDot,
                  {
                    backgroundColor: c,
                    borderColor: pickedColor === c ? palette.text : 'transparent',
                    borderWidth: pickedColor === c ? 2.5 : 0,
                  },
                ]}
              >
                <View />
              </AnimatedPressable>
            ))}
            <SonixButton
              label="Create + Add"
              active
              compact
              icon={<PlusCircleIcon size={14} color={palette.textOnPrimary} />}
              onPress={() => void handleQuickCreateAndAdd()}
              style={{ marginLeft: 'auto' }}
            />
          </View>
        </View>

        {/* Existing SQLite Playlists */}
        <ScrollView
          style={{ maxHeight: 260 }}
          keyboardShouldPersistTaps="always"
          contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
        >
          {playlists.length === 0 ? (
            <Text style={{ color: palette.textMuted, fontSize: 12.5, textAlign: 'center', paddingVertical: 18 }}>
              No custom playlists yet — create your first one above (saved in SQLite).
            </Text>
          ) : (
            playlists.map((pl) => {
              const included = pl.trackIds.includes(playlistPickerTrack.id);
              return (
                <AnimatedPressable
                  key={pl.id}
                  onPress={async () => {
                    if (included) {
                      await removeTrackFromPlaylist(playlistPickerTrack.id, pl.id);
                      setStatus(`Removed from "${pl.name}"`);
                    } else {
                      await addTrackToPlaylist(playlistPickerTrack, pl.id);
                      setStatus(`Added to "${pl.name}"`);
                    }
                  }}
                  style={[
                    styles.playlistRow,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: included ? palette.primary : palette.border,
                    },
                  ]}
                >
                  <View style={[styles.swatch, { backgroundColor: pl.coverColor || palette.primary }]}>
                    <MusicalNoteIcon size={16} color="#FFFFFF" />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13.5 }} numberOfLines={1}>
                      {pl.name}
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                      {pl.trackIds.length} tracks • SQLite synced
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.checkBadge,
                      {
                        backgroundColor: included ? palette.primary : 'transparent',
                        borderColor: included ? palette.primary : palette.border,
                      },
                    ]}
                  >
                    {included ? (
                      <CheckIcon size={13} color={palette.textOnPrimary} />
                    ) : (
                      <PlusCircleIcon size={14} color={palette.textMuted} />
                    )}
                  </View>
                </AnimatedPressable>
              );
            })
          )}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(2, 6, 23, 0.76)',
    zIndex: 900,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  sheet: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 22,
    borderWidth: 1.5,
    padding: 16,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  createBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    gap: 10,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 13.5,
  },
  colorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  colorDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  playlistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 13,
    borderWidth: 1.2,
  },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
