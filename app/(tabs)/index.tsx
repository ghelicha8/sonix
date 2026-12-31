import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  DjTurntableIcon,
  FlameChartIcon,
  InstagramReelIcon,
  MicIcon,
  MusicalNoteIcon,
  PinIcon,
  PlatformIcon,
  PlayPauseIcon,
  PlusCircleIcon,
  RefreshIcon,
  StarIcon,
  UpdateCloudIcon,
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
import { SwipeableTrackRow } from '../../src/components/ui/SwipeableTrackRow';
import { useSonixStore } from '../../src/state/SonixStore';
import { useSonixTheme } from '../../src/theme/ThemeContext';

/**
 * HOME SCREEN — 100% REAL LIVE DATA (ZERO MOCKS):
 * Subtle GitHub Update Banner, Live 4-Platform Mixes, Live Instagram Trending / Reels Hits,
 * Live Recommended Artists, Live Chart, New Releases, Pinned Items, and 1-tap Add-to-Playlist.
 */
export default function HomeScreen() {
  const router = useRouter();
  const {
    tracks,
    instagramTrendingTracks,
    artists,
    playlists,
    pinnedIds,
    favoriteIds,
    playTrack,
    playNextInQueue,
    toggleFavorite,
    openPlaylistPicker,
    currentTrack,
    liveCatalogStatus,
    refreshLiveCatalog,
    refreshInstagramTrending,
    updateInfo,
    userRegion,
    setManualRegionCode,
    regionalAiMixes,
  } = useSonixStore();
  const { palette, t, isRTL } = useSonixTheme();

  const activeTracks = tracks.filter((tr) => !tr.deletedAt && !tr.inPrivateVault);
  const newReleases = activeTracks.slice(0, 8);
  const localTop50 = [...activeTracks].slice(0, 5);

  const aiMixes =
    regionalAiMixes.length > 0
      ? regionalAiMixes.map((m) => ({
          ...m,
          track: m.tracks[0] ?? activeTracks[0],
        }))
      : [
          {
            id: 'mix-spotify',
            title: 'Global Hits & Spatial',
            subtitle: 'Spotify / Live Music Catalog',
            colors: ['#047857', '#0EA5E9'] as [string, string],
            track: activeTracks.find((tr) => tr.platform === 'spotify') ?? activeTracks[0],
            platform: 'spotify' as const,
            tracks: activeTracks.slice(0, 6),
            coverImage: activeTracks.find((tr) => tr.platform === 'spotify')?.coverImage,
          },
          {
            id: 'mix-soundcloud',
            title: 'Full-Length Club & Indie',
            subtitle: 'SoundCloud Live Streams',
            colors: ['#EA580C', '#DB2777'] as [string, string],
            track: activeTracks.find((tr) => tr.platform === 'soundcloud') ?? activeTracks[0],
            platform: 'soundcloud' as const,
            tracks: activeTracks.slice(0, 6),
            coverImage: activeTracks.find((tr) => tr.platform === 'soundcloud')?.coverImage,
          },
          {
            id: 'mix-youtube',
            title: 'YouTube Music & Videos',
            subtitle: 'Live Multi-Instance Streams',
            colors: ['#B91C1C', '#7C3AED'] as [string, string],
            track: activeTracks.find((tr) => tr.platform === 'youtube') ?? activeTracks[0],
            platform: 'youtube' as const,
            tracks: activeTracks.slice(0, 6),
            coverImage: activeTracks.find((tr) => tr.platform === 'youtube')?.coverImage,
          },
          {
            id: 'mix-castbox',
            title: 'Podcasts & Live RSS',
            subtitle: 'Direct Publisher Episodes',
            colors: ['#0F766E', '#2563EB'] as [string, string],
            track: activeTracks.find((tr) => tr.platform === 'castbox') ?? activeTracks[0],
            platform: 'castbox' as const,
            tracks: activeTracks.slice(0, 6),
            coverImage: activeTracks.find((tr) => tr.platform === 'castbox')?.coverImage,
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
      keyboardShouldPersistTaps="always"
      contentContainerStyle={[
        styles.container,
        { paddingBottom: SAFE_SCROLL_PADDING_BOTTOM },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Subtle In-App GitHub Update Available Banner */}
      {updateInfo?.hasUpdate && (
        <SonixCard
          onPress={() => router.push('/settings')}
          style={{ borderColor: palette.primary, borderWidth: 1.4, paddingVertical: 10 }}
        >
          <View style={[styles.rowBetween, isRTL && { flexDirection: 'row-reverse' }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 }}>
              <UpdateCloudIcon size={18} color={palette.primary} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 12.5 }}>
                  Sonix {updateInfo.tagName} Available (In-Place Update)
                </Text>
                <Text style={{ color: palette.textMuted, fontSize: 11 }} numberOfLines={1}>
                  Tap to download & install without uninstalling or losing playlists
                </Text>
              </View>
            </View>
            <SonixButton label="Update" active compact onPress={() => router.push('/settings')} />
          </View>
        </SonixCard>
      )}

      {/* Compact Studio Launch Pills */}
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

      {/* Instagram Trending / Reels Hits Live Carousel */}
      <View style={styles.section}>
        <View style={[styles.rowBetween, isRTL && { flexDirection: 'row-reverse' }]}>
          <View style={[styles.secTitleRow, isRTL && { flexDirection: 'row-reverse' }]}>
            <InstagramReelIcon size={16} color="#EC4899" />
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              Instagram Trending / Reels Hits
            </Text>
          </View>
          <SonixButton
            compact
            icon={<RefreshIcon size={13} color="#EC4899" />}
            onPress={() => void refreshInstagramTrending()}
          />
        </View>
        {instagramTrendingTracks.length === 0 ? (
          <SonixCard>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <ActivityIndicator size="small" color="#EC4899" />
              <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                Loading live Instagram Reels viral charts & audio streams...
              </Text>
            </View>
          </SonixCard>
        ) : (
          <ScrollView
            horizontal
            keyboardShouldPersistTaps="always"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.hRow}
          >
            {instagramTrendingTracks.slice(0, 10).map((tr) => (
              <SonixCard
                key={tr.id}
                onPress={() => {
                  playTrack(tr);
                  if (tr.embedUrl && !tr.audioUrl) router.push('/player');
                }}
                style={{ width: 158, padding: 10, gap: 6 }}
              >
                <TrackCoverArt track={tr} size={136} radius={12} />
                <Text
                  style={{
                    color: currentTrack?.id === tr.id ? palette.primary : palette.text,
                    fontWeight: '800',
                    fontSize: 12.5,
                  }}
                  numberOfLines={1}
                >
                  {tr.title}
                </Text>
                <View style={styles.rowBetween}>
                  <Text style={{ color: palette.textMuted, fontSize: 11, flex: 1 }} numberOfLines={1}>
                    {tr.artistName}
                  </Text>
                  <AnimatedPressable
                    onPress={() => openPlaylistPicker(tr)}
                    stopPropagation
                    style={{ padding: 3 }}
                    accessibilityLabel="Add to Playlist"
                  >
                    <PlusCircleIcon size={16} color="#EC4899" />
                  </AnimatedPressable>
                </View>
              </SonixCard>
            ))}
          </ScrollView>
        )}
      </View>

      {/* Pinned Items (Max 5) */}
      {pinnedItems.length > 0 && (
        <View style={styles.section}>
          <View style={[styles.secTitleRow, isRTL && { flexDirection: 'row-reverse' }]}>
            <PinIcon size={15} color={palette.primary} />
            <Text style={[styles.sectionTitle, { color: palette.text }]}>{t.home.pinned}</Text>
          </View>
          <ScrollView
            horizontal
            keyboardShouldPersistTaps="always"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.hRow}
          >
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

      {/* First-Launch Automatic Regional AI Mixes */}
      <View style={styles.section}>
        <View style={[styles.rowBetween, isRTL && { flexDirection: 'row-reverse' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>{t.home.aiMixes}</Text>
            <AnimatedPressable
              onPress={() => {
                const cycle = ['IR', 'GLOBAL', 'TR', 'AE'];
                const idx = cycle.indexOf(userRegion.countryCode);
                const next = cycle[(idx + 1) % cycle.length];
                setManualRegionCode(next);
              }}
              style={{
                paddingHorizontal: 8,
                paddingVertical: 3,
                borderRadius: 999,
                backgroundColor: palette.surfaceElevated,
                borderWidth: 1,
                borderColor: palette.primary,
              }}
            >
              <Text style={{ color: palette.primary, fontSize: 10, fontWeight: '900' }}>
                {userRegion.countryName.toUpperCase()} ({userRegion.countryCode})
              </Text>
            </AnimatedPressable>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={{ color: palette.primary, fontSize: 11, fontWeight: '800' }}>
              {liveCatalogStatus === 'live'
                ? 'LIVE APIS'
                : liveCatalogStatus === 'loading'
                  ? 'LOADING...'
                  : 'OFFLINE'}
            </Text>
            <SonixButton
              compact
              icon={<RefreshIcon size={13} color={palette.primary} />}
              onPress={() => void refreshLiveCatalog()}
            />
          </View>
        </View>
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="always"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.hRow}
        >
          {aiMixes.map((mix) => (
            <SonixCard
              key={mix.id}
              onPress={() => {
                if (mix.platform === 'castbox' && !mix.track) {
                  router.replace('/podcasts');
                  return;
                }
                if (mix.track) {
                  playTrack(mix.track);
                  if (mix.tracks.length > 1) {
                    mix.tracks.slice(1, 5).forEach((t) => playNextInQueue(t));
                  }
                }
              }}
              style={styles.mixCard}
            >
              <View style={[styles.mixHero, { overflow: 'hidden', position: 'relative' }]}>
                <LinearGradient
                  colors={mix.colors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                {mix.coverImage ? (
                  <Image
                    source={{ uri: mix.coverImage }}
                    style={[StyleSheet.absoluteFill, { opacity: 0.42 }]}
                    resizeMode="cover"
                  />
                ) : null}
                <View style={styles.mixTopBadge}>
                  <PlatformIcon platform={mix.platform} size={13} color="#FFFFFF" />
                  <Text style={styles.mixBadgeText}>
                    {mix.tracks.length > 0 ? `${mix.tracks.length} TRACKS` : 'AI MIX'}
                  </Text>
                </View>
                <View style={{ alignSelf: 'flex-end' }}>
                  <MusicalNoteIcon size={24} color="#FFFFFF" />
                </View>
              </View>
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

      {/* Recommended Artists (Populated from Live Catalog + Followed Artists) */}
      {artists.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: palette.text, textAlign: isRTL ? 'right' : 'left' }]}>
            {t.home.recommendedNearYou}
          </Text>
          <ScrollView
            horizontal
            keyboardShouldPersistTaps="always"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.hRow}
          >
            {artists.slice(0, 8).map((artist) => (
              <SonixCard
                key={artist.id}
                onPress={() => router.push(`/artist/${artist.id}`)}
                style={styles.artistMiniCard}
              >
                {artist.avatarImage ? (
                  <Image source={{ uri: artist.avatarImage }} style={styles.artistAvatar} />
                ) : (
                  <LinearGradient colors={artist.avatarColors} style={styles.artistAvatar}>
                    <Text style={styles.avatarInitials}>{artist.initials}</Text>
                  </LinearGradient>
                )}
                <Text style={[styles.artistName, { color: palette.text }]} numberOfLines={1}>
                  {artist.name}
                </Text>
                <Text style={{ color: palette.primary, fontSize: 10.5, fontWeight: '700' }} numberOfLines={1}>
                  {artist.followed ? 'Following' : artist.platformPrimary.toUpperCase()}
                </Text>
              </SonixCard>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Live Trending Chart Card */}
      <View style={styles.section}>
        <SonixCard>
          <View style={[styles.rowBetween, isRTL && { flexDirection: 'row-reverse' }]}>
            <View style={[styles.secTitleRow, isRTL && { flexDirection: 'row-reverse' }]}>
              <FlameChartIcon size={17} color={palette.accent} />
              <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 13 }}>
                {t.home.localTop50}
              </Text>
            </View>
            <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '700' }}>
              LIVE STREAMS
            </Text>
          </View>

          {localTop50.length === 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 18 }}>
              <ActivityIndicator size="small" color={palette.primary} />
              <Text style={{ color: palette.textMuted, fontSize: 12.5 }}>
                Connecting to Spotify, YouTube Music, SoundCloud & Podcast APIs...
              </Text>
            </View>
          ) : (
            <View style={{ gap: 10, marginTop: 10 }}>
              {localTop50.map((tr, index) => (
                <SwipeableTrackRow key={tr.id} track={tr}>
                  <View style={[styles.chartRow, isRTL && { flexDirection: 'row-reverse' }]}>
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
                            color: currentTrack?.id === tr.id ? palette.primary : palette.text,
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
                    <AnimatedPressable
                      onPress={() => openPlaylistPicker(tr)}
                      stopPropagation
                      style={{ padding: 6 }}
                      accessibilityLabel="Add to Playlist"
                    >
                      <PlusCircleIcon size={19} color={palette.primary} />
                    </AnimatedPressable>
                    <HeartBeatButton
                      liked={favoriteIds.includes(tr.id)}
                      onPress={() => toggleFavorite(tr.id)}
                      size={20}
                    />
                  </View>
                </SwipeableTrackRow>
              ))}
            </View>
          )}
        </SonixCard>
      </View>

      {/* New Releases (Live Streams Across 4 Platforms) */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: palette.text, textAlign: isRTL ? 'right' : 'left' }]}>
          {t.home.newReleases}
        </Text>
        <View style={{ gap: 10 }}>
          {newReleases.map((tr) => (
            <SwipeableTrackRow key={tr.id} track={tr}>
              <SonixCard>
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
                          color: currentTrack?.id === tr.id ? palette.primary : palette.text,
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
                  <AnimatedPressable
                    onPress={() => openPlaylistPicker(tr)}
                    stopPropagation
                    style={{ padding: 6 }}
                    accessibilityLabel="Add to Playlist"
                  >
                    <PlusCircleIcon size={19} color={palette.primary} />
                  </AnimatedPressable>
                  <HeartBeatButton
                    liked={favoriteIds.includes(tr.id)}
                    onPress={() => toggleFavorite(tr.id)}
                    size={21}
                  />
                </View>
              </SonixCard>
            </SwipeableTrackRow>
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
    paddingHorizontal: 2,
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
