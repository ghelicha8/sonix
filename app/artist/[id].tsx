import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
import { SwipeableTrackRow } from '../../src/components/ui/SwipeableTrackRow';
import { expandMultilingualQuery, strictMatchesArtist } from '../../src/features/search-lyrics/omnisearch';
import { useSonixStore } from '../../src/state/SonixStore';
import { useSonixTheme } from '../../src/theme/ThemeContext';
import type { Artist, Track } from '../../src/types';

export default function ArtistDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    artists,
    tracks,
    favoriteIds,
    toggleFollowArtist,
    isArtistFollowed,
    toggleFavorite,
    playTrack,
    openPlaylistPicker,
    loadArtistDiscography,
  } = useSonixStore();
  const { palette, t } = useSonixTheme();

  const baseArtist = artists.find((a) => a.id === id) ?? null;
  const [liveArtist, setLiveArtist] = useState<Artist | null>(baseArtist);
  const [allDiscography, setAllDiscography] = useState<Track[]>([]);
  const [topTracks, setTopTracks] = useState<Track[]>([]);
  const [musicVideos, setMusicVideos] = useState<Track[]>([]);
  const [sourcesLoaded, setSourcesLoaded] = useState<string[]>([]);
  const [loadingDiscog, setLoadingDiscog] = useState(false);
  const [tab, setTab] = useState<'all' | 'top' | 'videos'>('all');
  const [showLimit, setShowLimit] = useState(25);
  const [supportTipped, setSupportTipped] = useState(false);

  useEffect(() => {
    setLiveArtist(baseArtist);
    if (!baseArtist) return;
    let active = true;
    setLoadingDiscog(true);

    loadArtistDiscography(baseArtist)
      .then((res) => {
        if (!active) return;
        setLiveArtist(res.enrichedArtist);
        setAllDiscography(res.allTracks);
        setTopTracks(res.topTracks);
        setMusicVideos(res.musicVideos);
        setSourcesLoaded(res.sourcesLoaded);
      })
      .finally(() => {
        if (active) setLoadingDiscog(false);
      });

    return () => {
      active = false;
    };
  }, [baseArtist?.id, loadArtistDiscography]);

  const artist = liveArtist ?? baseArtist;

  if (!artist) {
    return (
      <ModalShell title="Artist" subtitle="Multi-Platform Profile">
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 }}>
          <Text style={{ color: palette.text, fontWeight: '900', fontSize: 16 }}>Artist not loaded yet</Text>
          <SonixButton label="Search Live Artists" active onPress={() => router.replace('/search')} />
        </View>
      </ModalShell>
    );
  }

  const followed = isArtistFollowed(artist.id);
  const aliases = expandMultilingualQuery(artist.name).aliases;
  const matchingLocal = tracks.filter(
    (tr) =>
      !tr.deletedAt &&
      (tr.artistId === artist.id ||
        strictMatchesArtist(tr, artist.name, aliases, artist.isPodcastCreator))
  );
  const mergedAll = allDiscography.length > 0 ? allDiscography : matchingLocal;
  const mergedTop = topTracks.length > 0 ? topTracks : mergedAll.slice(0, 12);
  const mergedVideos = musicVideos.length > 0 ? musicVideos : mergedAll.filter((tr) => tr.hasVideo);

  const displayedList =
    tab === 'top' ? mergedTop : tab === 'videos' ? mergedVideos : mergedAll.slice(0, showLimit);

  return (
    <ModalShell
      title={artist.name}
      subtitle={`${mergedAll.length} Tracks • ${artist.monthlyListeners}`}
    >
      <ScrollView
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="always"
        contentContainerStyle={[
          styles.container,
          { paddingBottom: Math.max(insets.bottom, 24) + 140 },
        ]}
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
              <Text style={{ color: palette.text, fontSize: 20, fontWeight: '900' }} numberOfLines={2}>
                {artist.name}
              </Text>
              <Text style={{ color: palette.primary, fontSize: 12.5, fontWeight: '700', marginTop: 2 }} numberOfLines={1}>
                {artist.handle} • {artist.monthlyListeners}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                <SonixButton
                  label={followed ? t.artists.following : t.artists.follow}
                  active={followed}
                  compact
                  onPress={() => void toggleFollowArtist(artist)}
                />
                {mergedAll.length > 0 && (
                  <SonixButton
                    label="Play Top"
                    compact
                    icon={<PlayPauseIcon playing={false} size={13} color={palette.primary} />}
                    onPress={() => {
                      playTrack(mergedAll[0]);
                      router.push('/player');
                    }}
                  />
                )}
                <SonixButton
                  label={supportTipped ? 'Opened' : 'Official'}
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

          {sourcesLoaded.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
              {sourcesLoaded.map((src) => (
                <View
                  key={src}
                  style={{
                    paddingHorizontal: 9,
                    paddingVertical: 4,
                    borderRadius: 999,
                    backgroundColor: palette.surfaceElevated,
                    borderWidth: 1,
                    borderColor: palette.border,
                  }}
                >
                  <Text style={{ color: palette.primary, fontSize: 10.5, fontWeight: '800' }}>{src}</Text>
                </View>
              ))}
            </View>
          )}

          <Text style={{ color: palette.textMuted, fontSize: 12.5, lineHeight: 19, marginTop: 10 }}>
            {artist.bio}
          </Text>
        </SonixCard>

        {/* Discography Section Tabs */}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <SonixPill
            label={`All Tracks (${mergedAll.length})`}
            active={tab === 'all'}
            onPress={() => setTab('all')}
          />
          <SonixPill
            label={`Top (${mergedTop.length})`}
            active={tab === 'top'}
            onPress={() => setTab('top')}
          />
          <SonixPill
            label={`Videos (${mergedVideos.length})`}
            active={tab === 'videos'}
            onPress={() => setTab('videos')}
          />
        </View>

        <SonixCard>
          <View style={styles.rowBetween}>
            <Text style={[styles.secTitle, { color: palette.text }]}>
              {tab === 'all'
                ? `Complete Multi-Platform Discography (${mergedAll.length})`
                : tab === 'top'
                  ? `Top Popular Tracks (${mergedTop.length})`
                  : `Official Music Videos (${mergedVideos.length})`}
            </Text>
            {loadingDiscog && <ActivityIndicator size="small" color={palette.primary} />}
          </View>

          {loadingDiscog && displayedList.length === 0 && (
            <Text style={{ color: palette.textMuted, fontSize: 12.5, marginTop: 10 }}>
              Aggregating full discography from Deezer, SoundCloud, YouTube Music & Spotify...
            </Text>
          )}

          <View style={{ gap: 10, marginTop: 12 }}>
            {!loadingDiscog && displayedList.length === 0 ? (
              <Text style={{ color: palette.textMuted, fontSize: 12.5 }}>
                No tracks found in this section yet.
              </Text>
            ) : (
              displayedList.map((tr, idx) => (
                <SwipeableTrackRow key={tr.id} track={tr}>
                  <View style={styles.trackRow}>
                    <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '800', width: 20 }}>
                      {idx + 1}
                    </Text>
                    <AnimatedPressable
                      onPress={() => playTrack(tr)}
                      style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9, minWidth: 0 }}
                    >
                      <TrackCoverArt track={tr} size={46} radius={10} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13.5 }} numberOfLines={1}>
                          {tr.title}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
                          <PlatformIcon platform={tr.platform} size={12} />
                          <Text style={{ color: palette.textMuted, fontSize: 11.5, flex: 1 }} numberOfLines={1}>
                            {tr.album} • {Math.floor(tr.durationSec / 60)}:{String(tr.durationSec % 60).padStart(2, '0')}
                          </Text>
                        </View>
                      </View>
                    </AnimatedPressable>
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
                      icon={<PlayPauseIcon playing={false} size={13} color={palette.textOnPrimary} />}
                      onPress={() => playTrack(tr)}
                    />
                    <HeartBeatButton
                      liked={favoriteIds.includes(tr.id)}
                      onPress={() => toggleFavorite(tr.id)}
                      size={19}
                    />
                  </View>
                </SwipeableTrackRow>
              ))
            )}
          </View>

          {tab === 'all' && mergedAll.length > showLimit && (
            <SonixButton
              label={`Show All ${mergedAll.length} Tracks`}
              onPress={() => setShowLimit(mergedAll.length)}
              style={{ marginTop: 12 }}
            />
          )}
        </SonixCard>

        {mergedVideos.length > 0 && tab !== 'videos' && (
          <SonixCard>
            <View style={styles.secHeaderRow}>
              <VideoFilmIcon size={16} color={palette.primary} />
              <Text style={[styles.secTitle, { color: palette.text }]}>
                Official Videos ({mergedVideos.length})
              </Text>
            </View>
            <View style={{ gap: 8, marginTop: 10 }}>
              {mergedVideos.slice(0, 6).map((mv) => (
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
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  heroAvatar: {
    width: 78,
    height: 78,
    borderRadius: 39,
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
    gap: 7,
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
