import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Image, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  DnaGraphIcon,
  PlatformIcon,
  PlayPauseIcon,
  PlusCircleIcon,
  StarIcon,
  VideoFilmIcon,
} from '../../src/components/icons/MusicalNoteIcons';
import { ModalShell } from '../../src/components/layout/ModalShell';
import { AnimatedPressable } from '../../src/components/ui/AnimatedPressable';
import {
  HeartBeatButton,
  SonixButton,
  SonixCard,
  SonixPill,
  TrackCoverArt,
} from '../../src/components/ui/SonixPrimitives';
import { fetchSpotifyArtistProfile } from '../../src/features/aggregator/spotifyClient';
import { fetchYouTubeChannelLive } from '../../src/features/aggregator/youtubeClient';
import { useSonixStore } from '../../src/state/SonixStore';
import { useSonixTheme } from '../../src/theme/ThemeContext';
import type { Artist, Track } from '../../src/types';

export default function ArtistDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const {
    artists,
    tracks,
    favoriteIds,
    toggleFollowArtist,
    isArtistFollowed,
    toggleFavorite,
    playTrack,
    openPlaylistPicker,
    settings,
  } = useSonixStore();
  const { palette, t } = useSonixTheme();

  const baseArtist = artists.find((a) => a.id === id) ?? null;
  const [liveArtist, setLiveArtist] = useState<Artist | null>(baseArtist);
  const [liveTracks, setLiveTracks] = useState<Track[]>([]);
  const [supportTipped, setSupportTipped] = useState(false);

  useEffect(() => {
    setLiveArtist(baseArtist);
    if (!baseArtist) return;
    let active = true;
    (async () => {
      if (baseArtist.spotifyArtistId && settings.spotifyAccessToken) {
        const res = await fetchSpotifyArtistProfile(baseArtist.spotifyArtistId, settings.spotifyAccessToken);
        if (active && res.artist) {
          setLiveArtist(res.artist);
          setLiveTracks(res.tracks);
        }
      } else if (baseArtist.channelId) {
        const res = await fetchYouTubeChannelLive(baseArtist.channelId);
        if (active && res.artist) {
          setLiveArtist(res.artist);
          setLiveTracks(res.tracks);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [baseArtist?.id, settings.spotifyAccessToken]);

  const artist = liveArtist ?? baseArtist;

  if (!artist) {
    return (
      <ModalShell title="Artist" subtitle="Live Profile">
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 }}>
          <Text style={{ color: palette.text, fontWeight: '900', fontSize: 16 }}>Artist not loaded yet</Text>
          <SonixButton label="Search Live Artists" active onPress={() => router.replace('/search')} />
        </View>
      </ModalShell>
    );
  }

  const followed = isArtistFollowed(artist.id);
  const matchingLocal = tracks.filter(
    (tr) =>
      !tr.deletedAt &&
      (tr.artistId === artist.id || tr.artistName.toLowerCase().includes(artist.name.toLowerCase()))
  );
  const combinedTopTracks = liveTracks.length > 0 ? liveTracks : matchingLocal;
  const musicVideos = combinedTopTracks.filter((tr) => tr.hasVideo);

  return (
    <ModalShell title={artist.name} subtitle={`${artist.platformPrimary.toUpperCase()} • ${artist.monthlyListeners}`}>
      <ScrollView
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="always"
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <SonixCard elevated>
          <View style={styles.heroRow}>
            {artist.avatarImage ? (
              <Image source={{ uri: artist.avatarImage }} style={styles.heroAvatar} />
            ) : (
              <LinearGradient colors={artist.avatarColors} style={styles.heroAvatar}>
                <Text style={styles.heroInitials}>{artist.initials}</Text>
              </LinearGradient>
            )}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ color: palette.text, fontSize: 19, fontWeight: '900' }} numberOfLines={2}>
                {artist.name}
              </Text>
              <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
                {artist.handle} • {artist.monthlyListeners}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                <SonixButton
                  label={followed ? t.artists.following : t.artists.follow}
                  active={followed}
                  compact
                  onPress={() => void toggleFollowArtist(artist)}
                />
                <SonixButton
                  label={supportTipped ? 'Official Link Opened' : 'Official Page'}
                  active={supportTipped}
                  compact
                  icon={<StarIcon size={13} color={supportTipped ? palette.textOnPrimary : palette.primary} />}
                  onPress={() => {
                    setSupportTipped(true);
                    if (artist.directSupportUrl) {
                      void Linking.openURL(artist.directSupportUrl).catch(() => {});
                    }
                  }}
                />
              </View>
            </View>
          </View>
          <Text style={{ color: palette.textMuted, fontSize: 12.5, lineHeight: 19, marginTop: 12 }}>
            {artist.bio}
          </Text>
        </SonixCard>

        <SonixCard>
          <Text style={[styles.secTitle, { color: palette.text }]}>
            Top Live Tracks ({combinedTopTracks.length})
          </Text>
          <View style={{ gap: 10, marginTop: 10 }}>
            {combinedTopTracks.length === 0 ? (
              <Text style={{ color: palette.textMuted, fontSize: 12.5 }}>
                Search "{artist.name}" in the Search tab to pull more cross-platform tracks.
              </Text>
            ) : (
              combinedTopTracks.map((tr) => (
                <View key={tr.id} style={styles.trackRow}>
                  <TrackCoverArt track={tr} size={46} radius={10} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13.5 }} numberOfLines={1}>
                      {tr.title}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
                      <PlatformIcon platform={tr.platform} size={12} />
                      <Text style={{ color: palette.textMuted, fontSize: 11.5 }} numberOfLines={1}>
                        {tr.platform.toUpperCase()} • {tr.album}
                      </Text>
                    </View>
                  </View>
                  <AnimatedPressable
                    onPress={() => openPlaylistPicker(tr)}
                    stopPropagation
                    style={{ padding: 5 }}
                    accessibilityLabel="Add to Playlist"
                  >
                    <PlusCircleIcon size={18} color={palette.primary} />
                  </AnimatedPressable>
                  <SonixButton
                    active
                    compact
                    icon={<PlayPauseIcon playing={false} size={14} color={palette.textOnPrimary} />}
                    onPress={() => playTrack(tr)}
                  />
                  <HeartBeatButton
                    liked={favoriteIds.includes(tr.id)}
                    onPress={() => toggleFavorite(tr.id)}
                    size={19}
                  />
                </View>
              ))
            )}
          </View>
        </SonixCard>

        {musicVideos.length > 0 && (
          <SonixCard>
            <View style={styles.secHeaderRow}>
              <VideoFilmIcon size={16} color={palette.primary} />
              <Text style={[styles.secTitle, { color: palette.text }]}>
                Official Videos ({musicVideos.length})
              </Text>
            </View>
            <View style={{ gap: 8, marginTop: 10 }}>
              {musicVideos.map((mv) => (
                <SonixPill
                  key={mv.id}
                  label={`Watch: ${mv.title}`}
                  icon={<PlayPauseIcon playing={false} size={13} color={palette.primary} />}
                  onPress={() => {
                    playTrack(mv);
                    router.push('/player');
                  }}
                />
              ))}
            </View>
          </SonixCard>
        )}

        {artist.dnaGenres.length > 0 && (
          <SonixCard>
            <View style={styles.secHeaderRow}>
              <DnaGraphIcon size={16} color={palette.primary} />
              <Text style={[styles.secTitle, { color: palette.text }]}>Artist Genre Profile</Text>
            </View>
            <View style={{ gap: 9, marginTop: 10 }}>
              {artist.dnaGenres.map((g) => (
                <View key={g.label} style={{ gap: 4 }}>
                  <View style={styles.rowBetween}>
                    <Text style={{ color: palette.text, fontWeight: '700', fontSize: 12.5 }}>{g.label}</Text>
                    <Text style={{ color: palette.primary, fontWeight: '800', fontSize: 12 }}>{g.weight}%</Text>
                  </View>
                  <View style={[styles.dnaTrack, { backgroundColor: palette.surfaceElevated }]}>
                    <View style={[styles.dnaFill, { width: `${g.weight}%`, backgroundColor: palette.primary }]} />
                  </View>
                </View>
              ))}
            </View>
          </SonixCard>
        )}
      </ScrollView>
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 14,
    gap: 14,
    paddingBottom: 44,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  heroAvatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.45)',
  },
  heroInitials: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 24,
  },
  secHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  secTitle: {
    fontSize: 14.5,
    fontWeight: '900',
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dnaTrack: {
    height: 7,
    borderRadius: 999,
    overflow: 'hidden',
  },
  dnaFill: {
    height: '100%',
    borderRadius: 999,
  },
});
