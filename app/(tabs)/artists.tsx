import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  MusicalNoteIcon,
  PlatformIcon,
  StarIcon,
} from '../../src/components/icons/MusicalNoteIcons';
import { SAFE_SCROLL_PADDING_BOTTOM } from '../../src/components/layout/AppShell';
import { AnimatedPressable } from '../../src/components/ui/AnimatedPressable';
import { SonixButton, SonixCard, SonixPill } from '../../src/components/ui/SonixPrimitives';
import { useSonixStore } from '../../src/state/SonixStore';
import { useSonixTheme } from '../../src/theme/ThemeContext';

/**
 * TAB 2 — ARTISTS SCREEN (SQLite `followed_artists` backed):
 * Shows real followed artists persisted in SQLite + live discovered artists from Spotify/YouTube/SoundCloud.
 * Tapping Follow persists immediately to SQLite and triggers latest release alerts in the Notification Bell.
 */
export default function ArtistsScreen() {
  const router = useRouter();
  const { artists, followedArtists, toggleFollowArtist, isArtistFollowed } = useSonixStore();
  const { palette, t, isRTL } = useSonixTheme();
  const [viewMode, setViewMode] = useState<'following' | 'discover'>(
    followedArtists.length > 0 ? 'following' : 'discover'
  );

  const visibleArtists = viewMode === 'following' ? followedArtists : artists;

  return (
    <ScrollView
      style={{ flex: 1 }}
      keyboardShouldPersistTaps="always"
      contentContainerStyle={[
        styles.container,
        { paddingBottom: SAFE_SCROLL_PADDING_BOTTOM },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.heading, { color: palette.text, textAlign: isRTL ? 'right' : 'left' }]}>
        {t.artists.followedCreators}
      </Text>

      <ScrollView
        horizontal
        keyboardShouldPersistTaps="always"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        <SonixPill
          label={`${t.artists.following} (${followedArtists.length})`}
          active={viewMode === 'following'}
          icon={<StarIcon size={14} color={viewMode === 'following' ? palette.textOnPrimary : palette.primary} />}
          onPress={() => setViewMode('following')}
        />
        <SonixPill
          label={`Discover Live (${artists.length})`}
          active={viewMode === 'discover'}
          icon={<MusicalNoteIcon size={14} color={viewMode === 'discover' ? palette.textOnPrimary : palette.primary} />}
          onPress={() => setViewMode('discover')}
        />
      </ScrollView>

      {visibleArtists.length === 0 ? (
        <SonixCard>
          <View style={{ alignItems: 'center', paddingVertical: 22, gap: 10 }}>
            <StarIcon size={28} color={palette.primary} />
            <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14.5 }}>
              {viewMode === 'following'
                ? 'No followed artists saved in SQLite yet'
                : 'Loading live artists...'}
            </Text>
            <Text style={{ color: palette.textMuted, fontSize: 12, textAlign: 'center' }}>
              Tap Follow on any artist in Discover or Search to save them permanently in SQLite and get new release notifications.
            </Text>
            {viewMode === 'following' && (
              <SonixButton
                label="Browse Live Artists"
                active
                compact
                onPress={() => setViewMode('discover')}
              />
            )}
          </View>
        </SonixCard>
      ) : (
        <View style={{ gap: 12 }}>
          {visibleArtists.map((artist) => {
            const followed = isArtistFollowed(artist.id);
            return (
              <SonixCard key={artist.id}>
                <View style={[styles.row, isRTL && { flexDirection: 'row-reverse' }]}>
                  <AnimatedPressable
                    onPress={() => router.push(`/artist/${artist.id}`)}
                    style={[styles.rowMain, isRTL && { flexDirection: 'row-reverse' }]}
                  >
                    {artist.avatarImage ? (
                      <Image source={{ uri: artist.avatarImage }} style={styles.avatar} />
                    ) : (
                      <LinearGradient colors={artist.avatarColors} style={styles.avatar}>
                        <Text style={styles.initials}>{artist.initials}</Text>
                      </LinearGradient>
                    )}

                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.name, { color: palette.text }]} numberOfLines={1}>
                        {artist.name}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2, minWidth: 0 }}>
                        <PlatformIcon platform={artist.platformPrimary} size={13} />
                        <Text style={{ color: palette.primary, fontSize: 11.5, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                          {artist.platformPrimary.toUpperCase()} • {artist.monthlyListeners}
                        </Text>
                      </View>
                      <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 3 }} numberOfLines={2}>
                        {artist.bio}
                      </Text>
                    </View>
                  </AnimatedPressable>

                  <SonixButton
                    label={followed ? t.artists.following : t.artists.follow}
                    active={followed}
                    compact
                    onPress={() => void toggleFollowArtist(artist)}
                  />
                </View>
              </SonixCard>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 14,
    gap: 14,
  },
  heading: {
    fontSize: 16,
    fontWeight: '900',
  },
  filterRow: {
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  initials: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 18,
  },
  name: {
    fontSize: 15,
    fontWeight: '900',
  },
});
