import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { ModalShell } from '../../src/components/layout/ModalShell';
import {
  HeartBeatButton,
  SonixButton,
  SonixCard,
  SonixPill,
  TrackCoverArt,
} from '../../src/components/ui/SonixPrimitives';
import { useSonixStore } from '../../src/state/SonixStore';
import { useSonixTheme } from '../../src/theme/ThemeContext';

/**
 * UNIFIED ARTIST DETAIL PAGE (Pillar 1):
 * Bio, Follow, Combined Top Tracks across 3 platforms, All Tracks, Music Videos,
 * Live Hub, Top Fan Covers, Artist DNA Graph, and Direct Artist Support.
 */
export default function ArtistDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const {
    artists,
    tracks,
    favoriteIds,
    toggleFollowArtist,
    toggleFavorite,
    playTrack,
  } = useSonixStore();
  const { palette, t } = useSonixTheme();
  const [supportTipped, setSupportTipped] = useState(false);

  const artist = artists.find((a) => a.id === id) ?? artists[0];
  const artistTracks = tracks.filter((tr) => tr.artistId === artist.id && !tr.deletedAt);
  const combinedTopTracks = artistTracks.length > 0 ? artistTracks : tracks.slice(0, 3);
  const musicVideos = combinedTopTracks.filter((tr) => tr.hasVideo);

  return (
    <ModalShell title={artist.name} subtitle={`${artist.region} • ${artist.monthlyListeners}`}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Bio & Follow */}
        <SonixCard elevated>
          <View style={styles.heroRow}>
            <LinearGradient colors={artist.avatarColors} style={styles.heroAvatar}>
              <Text style={styles.heroInitials}>{artist.initials}</Text>
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={{ color: palette.text, fontSize: 19, fontWeight: '900' }}>
                {artist.name}
              </Text>
              <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700' }}>
                {artist.handle} • {artist.monthlyListeners} {t.artists.monthlyListeners}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <SonixButton
                  label={artist.followed ? t.artists.following : t.artists.follow}
                  active={artist.followed}
                  compact
                  onPress={() => toggleFollowArtist(artist.id)}
                />
                <SonixButton
                  label={supportTipped ? '💎 Supported!' : '💎 Direct Support'}
                  active={supportTipped}
                  compact
                  onPress={() => setSupportTipped(true)}
                />
              </View>
            </View>
          </View>
          <Text style={{ color: palette.textMuted, fontSize: 12.5, lineHeight: 19, marginTop: 12 }}>
            {artist.bio}
          </Text>
        </SonixCard>

        {/* Combined Top Tracks Across 3 Platforms */}
        <SonixCard>
          <Text style={[styles.secTitle, { color: palette.text }]}>
            Combined Top Tracks (Spotify • YouTube • SoundCloud)
          </Text>
          <View style={{ gap: 10, marginTop: 10 }}>
            {combinedTopTracks.map((tr) => (
              <View key={tr.id} style={styles.trackRow}>
                <TrackCoverArt track={tr} size={46} radius={10} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13.5 }} numberOfLines={1}>
                    {tr.title}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                    {tr.platform.toUpperCase()} • {tr.playCount}K streams
                  </Text>
                </View>
                <SonixButton label="▶" active compact onPress={() => playTrack(tr)} />
                <HeartBeatButton
                  liked={favoriteIds.includes(tr.id)}
                  onPress={() => toggleFavorite(tr.id)}
                  size={19}
                />
              </View>
            ))}
          </View>
        </SonixCard>

        {/* Music Videos */}
        {musicVideos.length > 0 && (
          <SonixCard>
            <Text style={[styles.secTitle, { color: palette.text }]}>
              🎬 Music Videos ({musicVideos.length})
            </Text>
            <View style={{ gap: 8, marginTop: 10 }}>
              {musicVideos.map((mv) => (
                <SonixPill
                  key={mv.id}
                  label={`▶ Watch Video: ${mv.title}`}
                  onPress={() => {
                    playTrack(mv);
                    router.push('/player');
                  }}
                />
              ))}
            </View>
          </SonixCard>
        )}

        {/* Artist DNA Graph */}
        <SonixCard>
          <Text style={[styles.secTitle, { color: palette.text }]}>
            🧬 Artist DNA Graph
          </Text>
          <View style={{ gap: 9, marginTop: 10 }}>
            {artist.dnaGenres.map((g) => (
              <View key={g.label} style={{ gap: 4 }}>
                <View style={styles.rowBetween}>
                  <Text style={{ color: palette.text, fontWeight: '700', fontSize: 12.5 }}>{g.label}</Text>
                  <Text style={{ color: palette.primary, fontWeight: '800', fontSize: 12 }}>{g.weight}%</Text>
                </View>
                <View style={[styles.dnaTrack, { backgroundColor: palette.surfaceElevated }]}>
                  <View
                    style={[
                      styles.dnaFill,
                      { width: `${g.weight}%`, backgroundColor: palette.primary },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>
        </SonixCard>

        {/* Live Hub */}
        {artist.liveEvents.length > 0 && (
          <SonixCard>
            <Text style={[styles.secTitle, { color: palette.text }]}>
              🏟 Live Hub & Upcoming Shows
            </Text>
            <View style={{ gap: 8, marginTop: 10 }}>
              {artist.liveEvents.map((ev) => (
                <View
                  key={ev.id}
                  style={[styles.liveRow, { borderColor: ev.liveNow ? palette.danger : palette.border }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13 }}>
                      {ev.city} — {ev.venue}
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>{ev.date}</Text>
                  </View>
                  {ev.liveNow && (
                    <View style={{ backgroundColor: palette.danger, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
                      <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 10 }}>LIVE NOW</Text>
                    </View>
                  )}
                </View>
              ))}
            </View>
          </SonixCard>
        )}

        {/* Top Fan Covers */}
        {artist.fanCovers.length > 0 && (
          <SonixCard>
            <Text style={[styles.secTitle, { color: palette.text }]}>
              🎸 Top Fan Covers
            </Text>
            <View style={{ gap: 8, marginTop: 10 }}>
              {artist.fanCovers.map((fc) => (
                <View key={fc.id} style={[styles.liveRow, { borderColor: palette.border }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13 }}>{fc.title}</Text>
                    <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                      by {fc.creator} • {fc.duration} • ♥ {fc.likes.toLocaleString()}
                    </Text>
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
    paddingBottom: 42,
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
  secTitle: {
    fontSize: 14.5,
    fontWeight: '900',
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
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
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
});
