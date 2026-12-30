import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ClockIcon,
  DjTurntableIcon,
  FlameChartIcon,
  MicIcon,
  MusicalNoteIcon,
  PinIcon,
  PlatformIcon,
  PlayPauseIcon,
  StarIcon,
} from '../../src/components/icons/MusicalNoteIcons';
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
 * ZERO emojis, ZERO misplaced settings/theme/language controls, 100% single-tap.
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
    liveCatalogStatus,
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
      setCountdownText(
        `${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`
      );
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [upcomingArtist]);

  const activeTracks = tracks.filter((tr) => !tr.deletedAt && !tr.inPrivateVault);
  const newReleases = activeTracks.slice(0, 6);
  const localTop50 = [...activeTracks].sort((a, b) => b.playCount - a.playCount).slice(0, 4);

  const aiMixes = [
    {
      id: 'mix-spotify',
      title: 'Global Hits & Spatial',
      subtitle: 'Spotify / Live Catalog Mix',
      colors: ['#047857', '#0EA5E9'] as [string, string],
      track: activeTracks.find((tr) => tr.platform === 'spotify') ?? activeTracks[0],
      platform: 'spotify' as const,
    },
    {
      id: 'mix-soundcloud',
      title: 'Full-Length Club & Indie',
      subtitle: 'SoundCloud / Audius Live Streams',
      colors: ['#EA580C', '#DB2777'] as [string, string],
      track: activeTracks.find((tr) => tr.platform === 'soundcloud') ?? activeTracks[0],
      platform: 'soundcloud' as const,
    },
    {
      id: 'mix-youtube',
      title: 'YouTube Music & Videos',
      subtitle: 'Live Official Music Streams',
      colors: ['#B91C1C', '#7C3AED'] as [string, string],
      track: activeTracks.find((tr) => tr.platform === 'youtube') ?? activeTracks[0],
      platform: 'youtube' as const,
    },
    {
      id: 'mix-castbox',
      title: 'Castbox Live Podcasts',
      subtitle: 'Open RSS Episodes & Audio',
      colors: ['#0F766E', '#2563EB'] as [string, string],
      track: activeTracks.find((tr) => tr.platform === 'castbox') ?? activeTracks[0],
      platform: 'castbox' as const,
    },
  ];

  const pinnedItems = pinnedIds
    .slice(0, 5)
    .map((id) => {
      const pl = playlists.find((p) => p.id === id);
      if (pl) return { id, label: pl.name, type: 'playlist' as const };
      const tr = tracks.find((item) => item.id === id);
      if (tr) return { id, label: tr.title, type: 'track' as const, track: tr };
      const ar = artists.find((a) => a.id === id);
      if (ar) return { id, label: ar.name, type: 'artist' as const, artistId: ar.id };
      return null;
    })
    .filter(Boolean);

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
      {/* Compact Studio Launch Pills: Sonix DJ Studio & Instant Hum Recorder */}
      <View style={[styles.launchRow, isRTL && { flexDirection: 'row-reverse' }]}>
        <SonixPill
          label={t.home.djStudio}
          active
          icon={<DjTurntableIcon size={16} color={palette.textOnPrimary} />}
          onPress={() => router.push('/dj-studio')}
          style={{ flex: 1 }}
        />
        <SonixPill
          label={t.home.humRecorder}
          icon={<MicIcon size={16} color={palette.primary} />}
          onPress={() => router.push('/utilities')}
          style={{ flex: 1 }}
        />
      </View>

      {/* Pinned Items (Max 5) */}
      {pinnedItems.length > 0 && (
        <View style={styles.section}>
          <View style={[styles.secTitleRow, isRTL && { flexDirection: 'row-reverse' }]}>
            <PinIcon size={15} color={palette.primary} />
            <Text style={[styles.sectionTitle, { color: palette.text }]}>{t.home.pinned}</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
            {pinnedItems.map((item) => {
              if (!item) return null;
              return (
                <SonixPill
                  key={item.id}
                  label={item.label}
                  icon={
                    item.type === 'artist' ? (
                      <StarIcon size={14} color={palette.primary} />
                    ) : item.type === 'track' ? (
                      <PlayPauseIcon playing={false} size={13} color={palette.primary} />
                    ) : (
                      <MusicalNoteIcon size={14} color={palette.primary} />
                    )
                  }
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

      {/* AI Mixes For You (Live across Spotify, SoundCloud, YouTube Music, Castbox) */}
      <View style={styles.section}>
        <View style={[styles.rowBetween, isRTL && { flexDirection: 'row-reverse' }]}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>{t.home.aiMixes}</Text>
          <Text style={{ color: palette.primary, fontSize: 11, fontWeight: '800' }}>
            {liveCatalogStatus === 'live' ? '4 PLATFORMS LIVE' : liveCatalogStatus === 'loading' ? 'SYNCING LIVE...' : 'OFFLINE CACHE'}
          </Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
          {aiMixes.map((mix) => (
            <SonixCard
              key={mix.id}
              onPress={() => {
                if (mix.track) {
                  playTrack(mix.track);
                  if (mix.track.embedUrl && !mix.track.audioUrl) router.push('/player');
                }
              }}
              style={styles.mixCard}
            >
              <LinearGradient
                colors={mix.colors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.mixHero}
              >
                <View style={styles.mixTopBadge}>
                  <PlatformIcon platform={mix.platform} size={13} color="#FFFFFF" />
                  <Text style={styles.mixBadgeText}>AI MIX</Text>
                </View>
                <View style={{ alignSelf: 'flex-end' }}>
                  <MusicalNoteIcon size={26} color="#FFFFFF" />
                </View>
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
            <View style={[styles.secTitleRow, isRTL && { flexDirection: 'row-reverse' }]}>
              <FlameChartIcon size={17} color={palette.accent} />
              <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 13 }}>
                {t.home.localTop50}
              </Text>
            </View>
            <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '700' }}>
              LIVE CHART
            </Text>
          </View>
          <View style={{ gap: 10, marginTop: 10 }}>
            {localTop50.map((tr, index) => (
              <View key={tr.id} style={[styles.chartRow, isRTL && { flexDirection: 'row-reverse' }]}>
                <AnimatedPressable
                  onPress={() => {
                    playTrack(tr);
                    if (tr.embedUrl && !tr.audioUrl) router.push('/player');
                  }}
                  style={[styles.chartMainTap, isRTL && { flexDirection: 'row-reverse' }]}
                >
                  <Text style={[styles.chartRank, { color: palette.primary }]}>#{index + 1}</Text>
                  <TrackCoverArt track={tr} size={44} radius={10} />
                  <View style={{ flex: 1, minWidth: 0 }}>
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
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2, minWidth: 0 }}>
                      <PlatformIcon platform={tr.platform} size={12} />
                      <Text style={{ color: palette.textMuted, fontSize: 11.5, flex: 1 }} numberOfLines={1}>
                        {tr.artistName}
                      </Text>
                    </View>
                  </View>
                </AnimatedPressable>
                <HeartBeatButton
                  liked={favoriteIds.includes(tr.id)}
                  onPress={() => toggleFavorite(tr.id)}
                  size={20}
                />
              </View>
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
          <SonixCard elevated onPress={() => router.push(`/artist/${upcomingArtist.id}`)}>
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
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <ClockIcon size={13} color={palette.textOnPrimary} />
                <Text style={{ color: palette.textOnPrimary, fontWeight: '900', fontSize: 12 }}>
                  {countdownText}
                </Text>
              </View>
            </View>
          </SonixCard>
        </View>
      )}

      {/* New Releases (Live Streams Across 4 Platforms) */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: palette.text, textAlign: isRTL ? 'right' : 'left' }]}>
          {t.home.newReleases}
        </Text>
        <View style={{ gap: 10 }}>
          {newReleases.map((tr) => (
            <SonixCard key={tr.id}>
              <View style={[styles.chartRow, isRTL && { flexDirection: 'row-reverse' }]}>
                <AnimatedPressable
                  onPress={() => {
                    playTrack(tr);
                    if (tr.embedUrl && !tr.audioUrl) router.push('/player');
                  }}
                  style={[styles.chartMainTap, isRTL && { flexDirection: 'row-reverse' }]}
                >
                  <TrackCoverArt track={tr} size={50} radius={12} />
                  <View style={{ flex: 1, minWidth: 0 }}>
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
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3, minWidth: 0 }}>
                      <PlatformIcon platform={tr.platform} size={13} />
                      <Text style={{ color: palette.textMuted, fontSize: 12, flex: 1 }} numberOfLines={1}>
                        {tr.artistName} • {tr.platform.toUpperCase()}
                      </Text>
                    </View>
                  </View>
                </AnimatedPressable>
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
  secTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
  mixTopBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(0,0,0,0.34)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  mixBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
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
    gap: 8,
  },
  chartMainTap: {
    flex: 1,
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
