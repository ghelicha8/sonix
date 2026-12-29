import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SAFE_SCROLL_PADDING_BOTTOM } from '../../src/components/layout/AppShell';
import { AnimatedPressable } from '../../src/components/ui/AnimatedPressable';
import {
  HeartBeatButton,
  SonixCard,
  SonixPill,
  TrackCoverArt,
} from '../../src/components/ui/SonixPrimitives';
import { useSonixStore } from '../../src/state/SonixStore';
import { useSonixTheme } from '../../src/theme/ThemeContext';

/**
 * HOME SCREEN — STRICT SINGLE-RESPONSIBILITY (Pillar 1):
 * ONLY: AI Mixes For You, Recommended Artists Near You (+ Local Top 50),
 * New Releases (+ Upcoming Release Countdown), Pinned items (max 5),
 * and compact launch pills for Sonix DJ Studio & Instant Hum Recorder.
 * ZERO settings toggles, ZERO theme switches, ZERO language selectors.
 */
export default function HomeScreen() {
  const router = useRouter();
  const {
    tracks,
    artists,
    playlists,
    pinnedIds,
    favoriteIds,
    playTrack,
    toggleFavorite,
    currentTrack,
  } = useSonixStore();
  const { palette, t, isRTL } = useSonixTheme();
  const [countdownText, setCountdownText] = useState('02d 06h 14m');

  const upcomingArtist = artists.find((a) => a.upcomingRelease);

  useEffect(() => {
    if (!upcomingArtist?.upcomingRelease) return;
    const update = () => {
      const diff = Math.max(0, upcomingArtist.upcomingRelease!.releaseTimestamp - Date.now());
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setCountdownText(`${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`);
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [upcomingArtist]);

  const activeTracks = tracks.filter((tr) => !tr.deletedAt && !tr.inPrivateVault);
  const newReleases = activeTracks.slice(0, 4);
  const localTop50 = [...activeTracks].sort((a, b) => b.playCount - a.playCount).slice(0, 3);

  const aiMixes = [
    {
      id: 'mix-crystal',
      title: 'Midnight Crystal Pulse',
      subtitle: '122–128 BPM • Synth & Spatial Vocals',
      colors: ['#0284C7', '#7C3AED'] as [string, string],
      track: activeTracks[0],
    },
    {
      id: 'mix-silk',
      title: 'Silk Road Nocturne',
      subtitle: 'Oud Fusion • Rainy Taipei Lo-Fi',
      colors: ['#D97706', '#DB2777'] as [string, string],
      track: activeTracks[2] ?? activeTracks[0],
    },
    {
      id: 'mix-cyber',
      title: 'Neon Overdrive Club',
      subtitle: 'High-Energy Bass & Live Sets',
      colors: ['#FF2A85', '#4F46E5'] as [string, string],
      track: activeTracks[1] ?? activeTracks[0],
    },
  ];

  const pinnedItems = pinnedIds.slice(0, 5).map((id) => {
    const pl = playlists.find((p) => p.id === id);
    if (pl) return { id, label: `♪ ${pl.name}`, type: 'playlist' as const };
    const tr = tracks.find((item) => item.id === id);
    if (tr) return { id, label: `▶ ${tr.title}`, type: 'track' as const, track: tr };
    const ar = artists.find((a) => a.id === id);
    if (ar) return { id, label: `★ ${ar.name}`, type: 'artist' as const, artistId: ar.id };
    return null;
  }).filter(Boolean);

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[
        styles.container,
        { paddingBottom: SAFE_SCROLL_PADDING_BOTTOM },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Compact Studio Launch Pills: Sonix DJ Studio & Instant Hum Recorder */}
      <View style={[styles.launchRow, isRTL && { flexDirection: 'row-reverse' }]}>
        <SonixPill
          label={`🎛 ${t.home.djStudio}`}
          active
          onPress={() => router.push('/dj-studio')}
          style={{ flex: 1 }}
        />
        <SonixPill
          label={`🎙 ${t.home.humRecorder}`}
          onPress={() => router.push('/utilities')}
          style={{ flex: 1 }}
        />
      </View>

      {/* Pinned Items (Max 5) */}
      {pinnedItems.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: palette.text, textAlign: isRTL ? 'right' : 'left' }]}>
            {t.home.pinned}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
            {pinnedItems.map((item) => {
              if (!item) return null;
              return (
                <SonixPill
                  key={item.id}
                  label={item.label}
                  onPress={() => {
                    if (item.type === 'track' && item.track) playTrack(item.track);
                    else if (item.type === 'artist' && item.artistId) router.push(`/artist/${item.artistId}`);
                    else router.replace('/library');
                  }}
                />
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* AI Mixes For You */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: palette.text, textAlign: isRTL ? 'right' : 'left' }]}>
          {t.home.aiMixes}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
          {aiMixes.map((mix) => (
            <SonixCard
              key={mix.id}
              onPress={() => mix.track && playTrack(mix.track)}
              style={styles.mixCard}
            >
              <LinearGradient
                colors={mix.colors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.mixHero}
              >
                <Text style={styles.mixBadge}>AI MIX</Text>
                <Text style={styles.mixHeroNote}>♫</Text>
              </LinearGradient>
              <Text style={[styles.cardTitle, { color: palette.text }]} numberOfLines={1}>
                {mix.title}
              </Text>
              <Text style={[styles.cardSub, { color: palette.textMuted }]} numberOfLines={2}>
                {mix.subtitle}
              </Text>
            </SonixCard>
          ))}
        </ScrollView>
      </View>

      {/* Recommended Artists Near You + Local Top 50 */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: palette.text, textAlign: isRTL ? 'right' : 'left' }]}>
          {t.home.recommendedNearYou}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
          {artists.slice(0, 5).map((artist) => (
            <SonixCard
              key={artist.id}
              onPress={() => router.push(`/artist/${artist.id}`)}
              style={styles.artistMiniCard}
            >
              <LinearGradient colors={artist.avatarColors} style={styles.artistAvatar}>
                <Text style={styles.avatarInitials}>{artist.initials}</Text>
              </LinearGradient>
              <Text style={[styles.artistName, { color: palette.text }]} numberOfLines={1}>
                {artist.name}
              </Text>
              <Text style={{ color: palette.primary, fontSize: 10.5, fontWeight: '700' }} numberOfLines={1}>
                {artist.region}
              </Text>
            </SonixCard>
          ))}
        </ScrollView>

        {/* Local Top 50 Chart Card */}
        <SonixCard style={{ marginTop: 12 }}>
          <View style={[styles.rowBetween, isRTL && { flexDirection: 'row-reverse' }]}>
            <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 13 }}>
              🔥 {t.home.localTop50}
            </Text>
            <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '700' }}>
              LIVE CHART
            </Text>
          </View>
          <View style={{ gap: 10, marginTop: 10 }}>
            {localTop50.map((tr, index) => (
              <AnimatedPressable
                key={tr.id}
                onPress={() => playTrack(tr)}
                style={[styles.chartRow, isRTL && { flexDirection: 'row-reverse' }]}
              >
                <Text style={[styles.chartRank, { color: palette.primary }]}>#{index + 1}</Text>
                <TrackCoverArt track={tr} size={42} radius={10} />
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      color: currentTrack.id === tr.id ? palette.primary : palette.text,
                      fontWeight: '800',
                      fontSize: 13.5,
                    }}
                    numberOfLines={1}
                  >
                    {tr.title}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11.5 }} numberOfLines={1}>
                    {tr.artistName} • {tr.playCount}K plays
                  </Text>
                </View>
                <HeartBeatButton
                  liked={favoriteIds.includes(tr.id)}
                  onPress={() => toggleFavorite(tr.id)}
                  size={20}
                />
              </AnimatedPressable>
            ))}
          </View>
        </SonixCard>
      </View>

      {/* Upcoming Release Countdown */}
      {upcomingArtist?.upcomingRelease && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: palette.text, textAlign: isRTL ? 'right' : 'left' }]}>
            {t.home.upcomingCountdown}
          </Text>
          <SonixCard
            elevated
            onPress={() => router.push(`/artist/${upcomingArtist.id}`)}
          >
            <View style={[styles.rowBetween, isRTL && { flexDirection: 'row-reverse' }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: palette.primary, fontWeight: '800', fontSize: 11 }}>
                  PRE-SAVE • {upcomingArtist.name.toUpperCase()}
                </Text>
                <Text style={{ color: palette.text, fontWeight: '900', fontSize: 16, marginTop: 3 }}>
                  {upcomingArtist.upcomingRelease.title}
                </Text>
              </View>
              <View
                style={{
                  backgroundColor: palette.primary,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 10,
                }}
              >
                <Text style={{ color: palette.textOnPrimary, fontWeight: '900', fontSize: 12 }}>
                  ⏱ {countdownText}
                </Text>
              </View>
            </View>
          </SonixCard>
        </View>
      )}

      {/* New Releases */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: palette.text, textAlign: isRTL ? 'right' : 'left' }]}>
          {t.home.newReleases}
        </Text>
        <View style={{ gap: 10 }}>
          {newReleases.map((tr) => (
            <SonixCard key={tr.id} onPress={() => playTrack(tr)}>
              <View style={[styles.chartRow, isRTL && { flexDirection: 'row-reverse' }]}>
                <TrackCoverArt track={tr} size={50} radius={12} />
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      color: currentTrack.id === tr.id ? palette.primary : palette.text,
                      fontWeight: '800',
                      fontSize: 14,
                    }}
                    numberOfLines={1}
                  >
                    {tr.title}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 12 }} numberOfLines={1}>
                    {tr.artistName} • {tr.platform.toUpperCase()} • {tr.bpm} BPM
                  </Text>
                </View>
                <HeartBeatButton
                  liked={favoriteIds.includes(tr.id)}
                  onPress={() => toggleFavorite(tr.id)}
                  size={21}
                />
              </View>
            </SonixCard>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 14,
    gap: 18,
  },
  launchRow: {
    flexDirection: 'row',
    gap: 10,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  hRow: {
    gap: 10,
    paddingVertical: 2,
  },
  mixCard: {
    width: 174,
    padding: 11,
  },
  mixHero: {
    height: 92,
    borderRadius: 14,
    padding: 10,
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  mixBadge: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(0,0,0,0.32)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  mixHeroNote: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '900',
    alignSelf: 'flex-end',
  },
  cardTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  cardSub: {
    fontSize: 11,
    marginTop: 3,
  },
  artistMiniCard: {
    width: 126,
    alignItems: 'center',
    padding: 12,
  },
  artistAvatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.45)',
  },
  avatarInitials: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 18,
  },
  artistName: {
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  chartRank: {
    fontSize: 15,
    fontWeight: '900',
    width: 26,
  },
});
