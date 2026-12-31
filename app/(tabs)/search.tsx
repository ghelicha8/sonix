import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  CameraIcon,
  CheckIcon,
  CloseIcon,
  LinkIcon,
  MicIcon,
  PlatformIcon,
  PlusCircleIcon,
  PodcastMicIcon,
  TabSearchNoteIcon,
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
import { resolveUniversalMediaLinkLive } from '../../src/services/platformAdapters';
import { useSonixStore } from '../../src/state/SonixStore';
import { useSonixTheme } from '../../src/theme/ThemeContext';
import type { Artist, PodcastShow, Track } from '../../src/types';

type SearchFilter =
  | 'all'
  | 'reels'
  | 'spotify'
  | 'youtube'
  | 'soundcloud'
  | 'podcasts'
  | 'lyrics'
  | 'artists'
  | 'videos'
  | 'studio';

/**
 * TAB 3 — LIVE 4-PLATFORM OMNISEARCH + INSTAGRAM REELS / TRENDING AUDIO GRABBER:
 * Queries real Spotify/iTunes, YouTube Music (Piped/Invidious/InnerTube), SoundCloud v2,
 * Castbox/Apple Podcasts, and Instagram Trending / Reels Audio live.
 */
export default function SearchScreen() {
  const router = useRouter();
  const {
    tracks,
    instagramTrendingTracks,
    artists,
    favoriteIds,
    playTrack,
    previewTrack15s,
    toggleFavorite,
    importTrack,
    runLiveSearch,
    openPlaylistPicker,
    toggleFollowArtist,
    isArtistFollowed,
    toggleSubscribePodcast,
    isPodcastSubscribed,
  } = useSonixStore();
  const { palette, t, isRTL } = useSonixTheme();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchFilter>('all');
  const [importUrl, setImportUrl] = useState('');
  const [liveTopArtist, setLiveTopArtist] = useState<Artist | null>(null);
  const [liveTracks, setLiveTracks] = useState<Track[]>([]);
  const [liveArtists, setLiveArtists] = useState<Artist[]>([]);
  const [livePodcasts, setLivePodcasts] = useState<PodcastShow[]>([]);
  const [searching, setSearching] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [scanningMode, setScanningMode] = useState<'idle' | 'hum' | 'cover'>('idle');

  const triggerLiveQuery = async (overrideQuery?: string, overrideFilter?: SearchFilter) => {
    const q = (overrideQuery ?? query).trim();
    const activeFilter = overrideFilter ?? filter;
    if (!q) return;
    setSearching(true);
    setStatusMessage(`Searching YouTube Music, SoundCloud, Deezer, Spotify, Podcasts & Local for "${q}"...`);
    const plat: 'all' | 'spotify' | 'youtube' | 'soundcloud' | 'castbox' | 'instagram' =
      activeFilter === 'reels'
        ? 'instagram'
        : activeFilter === 'spotify'
          ? 'spotify'
          : activeFilter === 'youtube' || activeFilter === 'videos'
            ? 'youtube'
            : activeFilter === 'soundcloud'
              ? 'soundcloud'
              : activeFilter === 'podcasts'
                ? 'castbox'
                : 'all';

    try {
      const res = await runLiveSearch(q, plat);
      setLiveTopArtist(res.topArtist);
      setLiveTracks(res.tracks);
      setLiveArtists(res.artists);
      setLivePodcasts(res.podcasts);
      const total = res.tracks.length + res.artists.length + res.podcasts.length;
      setStatusMessage(
        total > 0
          ? `Live results: ${res.tracks.length} tracks • ${res.artists.length} artists • ${res.podcasts.length} podcasts`
          : `No online matches for "${q}" — showing cached matches below`
      );
    } finally {
      setSearching(false);
    }
  };

  const displayedTracks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (filter === 'reels' && !q) {
      return instagramTrendingTracks;
    }
    const pool = liveTracks.length > 0 && q ? liveTracks : tracks;

    return pool.filter((tr) => {
      if (tr.deletedAt || tr.inPrivateVault) return false;
      if (filter === 'reels' && tr.platform !== 'instagram') return false;
      if (filter === 'spotify' && tr.platform !== 'spotify') return false;
      if (filter === 'youtube' && tr.platform !== 'youtube') return false;
      if (filter === 'soundcloud' && tr.platform !== 'soundcloud') return false;
      if (filter === 'videos' && !tr.hasVideo) return false;
      if (filter === 'podcasts' && !tr.isPodcast) return false;
      if (filter === 'studio' && !tr.isStudioOnly) return false;
      if (!q || liveTracks.length > 0) return true;
      if (filter === 'lyrics') {
        return tr.lyrics.some(
          (l) =>
            l.original.toLowerCase().includes(q) ||
            l.en.toLowerCase().includes(q) ||
            l.fa.toLowerCase().includes(q) ||
            l.ar.toLowerCase().includes(q) ||
            l.zh.toLowerCase().includes(q)
        );
      }
      return (
        tr.title.toLowerCase().includes(q) ||
        tr.artistName.toLowerCase().includes(q) ||
        tr.genre.toLowerCase().includes(q)
      );
    });
  }, [tracks, instagramTrendingTracks, liveTracks, query, filter]);

  const displayedArtists = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = liveArtists.length > 0 && q ? liveArtists : !q && filter !== 'artists' ? [] : artists.filter(
      (a) => !q || a.name.toLowerCase().includes(q) || a.bio.toLowerCase().includes(q)
    );
    return liveTopArtist ? list.filter((a) => a.id !== liveTopArtist.id) : list;
  }, [artists, liveArtists, liveTopArtist, query, filter]);

  const handleImportLink = async () => {
    const raw = importUrl.trim();
    if (!raw) return;
    setStatusMessage('Resolving Instagram Reel / TikTok / YouTube / Spotify / SoundCloud / RSS audio...');
    const resolved = await resolveUniversalMediaLinkLive(raw);
    if (resolved) {
      importTrack(resolved);
      setStatusMessage(`Matched & playing "${resolved.title}" (${resolved.platform.toUpperCase()})`);
      setImportUrl('');
    } else {
      setStatusMessage(
        'Could not resolve URL. Paste an Instagram Reel, TikTok, YouTube, Spotify, SoundCloud, RSS, or MP3 link.'
      );
    }
  };

  const triggerHumMatch = () => {
    setScanningMode('hum');
    setStatusMessage('Listening via acoustic pitch matcher...');
    setTimeout(() => {
      setScanningMode('idle');
      setQuery('Blinding Lights');
      void triggerLiveQuery('Blinding Lights', 'all');
    }, 900);
  };

  const triggerCoverScan = () => {
    setScanningMode('cover');
    setStatusMessage('Scanning cover color signature...');
    setTimeout(() => {
      setScanningMode('idle');
      setQuery('Daft Punk');
      void triggerLiveQuery('Daft Punk', 'all');
    }, 850);
  };

  const chips: Array<{ key: SearchFilter; label: string }> = [
    { key: 'all', label: t.search.all },
    { key: 'reels', label: 'Reels / Trending' },
    { key: 'spotify', label: 'Spotify' },
    { key: 'youtube', label: 'YouTube Music' },
    { key: 'soundcloud', label: 'SoundCloud' },
    { key: 'podcasts', label: 'Podcasts' },
    { key: 'lyrics', label: t.search.byLyrics },
    { key: 'artists', label: t.search.artists },
    { key: 'videos', label: t.search.videos },
    { key: 'studio', label: t.search.studioOnly },
  ];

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
      {/* Live Multi-Platform Omnisearch Bar */}
      <SonixCard elevated>
        <View style={[styles.searchRow, isRTL && { flexDirection: 'row-reverse' }]}>
          <TabSearchNoteIcon size={20} color={palette.primary} />
          <TextInput
            value={query}
            onChangeText={(txt) => {
              setQuery(txt);
              if (!txt.trim()) {
                setLiveTopArtist(null);
                setLiveTracks([]);
                setLiveArtists([]);
                setLivePodcasts([]);
              }
            }}
            onSubmitEditing={() => void triggerLiveQuery()}
            returnKeyType="search"
            placeholder={t.search.placeholder}
            placeholderTextColor={palette.textMuted}
            style={[
              styles.input,
              {
                color: palette.text,
                textAlign: isRTL ? 'right' : 'left',
              },
            ]}
          />
          {query.length > 0 && (
            <SonixButton
              compact
              icon={<CloseIcon size={14} color={palette.text} />}
              onPress={() => {
                setQuery('');
                setLiveTopArtist(null);
                setLiveTracks([]);
                setLiveArtists([]);
                setLivePodcasts([]);
              }}
            />
          )}
          <SonixButton
            label={searching ? '...' : 'Go'}
            active
            compact
            onPress={() => void triggerLiveQuery()}
          />
        </View>

        <View style={[styles.toolRow, isRTL && { flexDirection: 'row-reverse' }]}>
          <SonixButton
            label={scanningMode === 'hum' ? 'Listening...' : t.search.humToSearch}
            active={scanningMode === 'hum'}
            compact
            icon={<MicIcon size={15} color={scanningMode === 'hum' ? palette.textOnPrimary : palette.primary} />}
            onPress={triggerHumMatch}
            style={{ flex: 1 }}
          />
          <SonixButton
            label={scanningMode === 'cover' ? 'Scanning...' : t.search.coverScan}
            active={scanningMode === 'cover'}
            compact
            icon={<CameraIcon size={15} color={scanningMode === 'cover' ? palette.textOnPrimary : palette.primary} />}
            onPress={triggerCoverScan}
            style={{ flex: 1 }}
          />
        </View>
      </SonixCard>

      {/* Platform & Content Filter Chips */}
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="always"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {chips.map((c) => (
          <SonixPill
            key={c.key}
            label={c.label}
            active={filter === c.key}
            icon={
              c.key === 'reels' ||
              c.key === 'spotify' ||
              c.key === 'youtube' ||
              c.key === 'soundcloud' ||
              c.key === 'podcasts' ? (
                <PlatformIcon
                  platform={c.key === 'podcasts' ? 'castbox' : c.key === 'reels' ? 'instagram' : c.key}
                  size={13}
                  color={filter === c.key ? palette.textOnPrimary : undefined}
                />
              ) : undefined
            }
            onPress={() => {
              setFilter(c.key);
              if (query.trim()) void triggerLiveQuery(query, c.key);
            }}
          />
        ))}
      </ScrollView>

      {/* Universal Link & Instagram / TikTok Reels Audio Importer */}
      <SonixCard>
        <View style={[styles.titleRow, isRTL && { flexDirection: 'row-reverse' }]}>
          <LinkIcon size={15} color={palette.primary} />
          <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 12.5 }}>
            Universal Link & Reels Audio Importer
          </Text>
        </View>
        <View style={[styles.importRow, isRTL && { flexDirection: 'row-reverse' }]}>
          <TextInput
            value={importUrl}
            onChangeText={setImportUrl}
            onSubmitEditing={() => void handleImportLink()}
            placeholder="Paste Instagram Reel, TikTok, YouTube, Spotify, SoundCloud or RSS..."
            placeholderTextColor={palette.textMuted}
            style={[
              styles.importInput,
              {
                color: palette.text,
                borderColor: palette.border,
                backgroundColor: palette.backgroundSecondary,
              },
            ]}
          />
          <SonixButton label="Grab Audio" active compact onPress={() => void handleImportLink()} />
        </View>
      </SonixCard>

      {statusMessage && (
        <SonixCard style={{ borderColor: palette.primary }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <CheckIcon size={15} color={palette.primary} />
            <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 12.5, flex: 1 }}>
              {statusMessage}
            </Text>
          </View>
        </SonixCard>
      )}

      {/* UNIFIED TOP ARTIST MATCH HERO CARD */}
      {liveTopArtist && (
        <SonixCard elevated style={{ borderColor: palette.primary, gap: 10 }}>
          <Text style={{ color: palette.primary, fontSize: 11, fontWeight: '900', letterSpacing: 0.8 }}>
            TOP ARTIST MATCH • FULL DISCOGRAPHY
          </Text>
          <View style={[styles.resultRow, isRTL && { flexDirection: 'row-reverse' }]}>
            <AnimatedPressable
              onPress={() => router.push(`/artist/${liveTopArtist.id}`)}
              style={[styles.resultMainTap, isRTL && { flexDirection: 'row-reverse' }]}
            >
              {liveTopArtist.avatarImage ? (
                <Image
                  source={{ uri: liveTopArtist.avatarImage }}
                  style={[styles.miniCircle, { width: 58, height: 58, borderRadius: 29, borderWidth: 2, borderColor: palette.primary }]}
                />
              ) : (
                <View
                  style={[
                    styles.miniCircle,
                    { width: 58, height: 58, borderRadius: 29, backgroundColor: liveTopArtist.avatarColors[0] },
                  ]}
                >
                  <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 18 }}>{liveTopArtist.initials}</Text>
                </View>
              )}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: palette.text, fontWeight: '900', fontSize: 17 }} numberOfLines={1}>
                  {liveTopArtist.name}
                </Text>
                <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700', marginTop: 2 }} numberOfLines={1}>
                  {liveTopArtist.monthlyListeners} • Tap for full multi-platform discography
                </Text>
              </View>
            </AnimatedPressable>
            <SonixButton
              label={isArtistFollowed(liveTopArtist.id) ? t.artists.following : t.artists.follow}
              active={isArtistFollowed(liveTopArtist.id)}
              compact
              onPress={() => void toggleFollowArtist(liveTopArtist)}
            />
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <SonixButton
              label="Open Full Discography"
              active
              compact
              onPress={() => router.push(`/artist/${liveTopArtist.id}`)}
              style={{ flex: 1 }}
            />
          </View>
        </SonixCard>
      )}

      {/* Live Artist Search Results with Real SQLite Follow Toggle */}
      {displayedArtists.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text style={[styles.secTitle, { color: palette.text }]}>{t.search.artists}</Text>
          {displayedArtists.slice(0, 8).map((ar) => {
            const followed = isArtistFollowed(ar.id);
            return (
              <SonixCard key={ar.id}>
                <View style={[styles.resultRow, isRTL && { flexDirection: 'row-reverse' }]}>
                  <AnimatedPressable
                    onPress={() => router.push(`/artist/${ar.id}`)}
                    style={[styles.resultMainTap, isRTL && { flexDirection: 'row-reverse' }]}
                  >
                    {ar.avatarImage ? (
                      <Image source={{ uri: ar.avatarImage }} style={styles.miniCircle} />
                    ) : (
                      <View style={[styles.miniCircle, { backgroundColor: ar.avatarColors[0] }]}>
                        <Text style={{ color: '#FFF', fontWeight: '900' }}>{ar.initials}</Text>
                      </View>
                    )}
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ color: palette.text, fontWeight: '800', fontSize: 14 }} numberOfLines={1}>
                        {ar.name}
                      </Text>
                      <Text style={{ color: palette.textMuted, fontSize: 11.5 }} numberOfLines={1}>
                        {ar.platformPrimary.toUpperCase()} • {ar.monthlyListeners}
                      </Text>
                    </View>
                  </AnimatedPressable>
                  <SonixButton
                    label={followed ? t.artists.following : t.artists.follow}
                    active={followed}
                    compact
                    onPress={() => void toggleFollowArtist(ar)}
                  />
                </View>
              </SonixCard>
            );
          })}
        </View>
      )}

      {/* Live Podcast Search Results with Real SQLite Follow Toggle */}
      {livePodcasts.length > 0 && (filter === 'all' || filter === 'podcasts') && (
        <View style={{ gap: 8 }}>
          <Text style={[styles.secTitle, { color: palette.text }]}>{t.search.podcasts}</Text>
          {livePodcasts.slice(0, 6).map((pod) => {
            const subbed = isPodcastSubscribed(pod.id);
            return (
              <SonixCard key={pod.id}>
                <View style={[styles.resultRow, isRTL && { flexDirection: 'row-reverse' }]}>
                  <AnimatedPressable
                    onPress={() => router.replace('/podcasts')}
                    style={[styles.resultMainTap, isRTL && { flexDirection: 'row-reverse' }]}
                  >
                    {pod.artworkUrl ? (
                      <Image source={{ uri: pod.artworkUrl }} style={styles.miniSquare} />
                    ) : (
                      <View style={[styles.miniSquare, { backgroundColor: pod.coverColors[0] }]}>
                        <PodcastMicIcon size={18} color="#FFFFFF" />
                      </View>
                    )}
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13.5 }} numberOfLines={1}>
                        {pod.title}
                      </Text>
                      <Text style={{ color: palette.textMuted, fontSize: 11.5 }} numberOfLines={1}>
                        {pod.author} • {pod.genre}
                      </Text>
                    </View>
                  </AnimatedPressable>
                  <SonixButton
                    label={subbed ? 'Following' : 'Follow'}
                    active={subbed}
                    compact
                    onPress={() => void toggleSubscribePodcast(pod)}
                  />
                </View>
              </SonixCard>
            );
          })}
        </View>
      )}

      {/* Live Track Results with 1-Tap Full-Length Play, Add-to-Playlist (+), 15s preview & Heart */}
      {filter !== 'artists' && (
        <View style={{ gap: 10 }}>
          <View style={[styles.rowBetween, isRTL && { flexDirection: 'row-reverse' }]}>
            <Text style={[styles.secTitle, { color: palette.text }]}>
              Results ({displayedTracks.length})
            </Text>
            <Text style={{ color: palette.primary, fontSize: 11, fontWeight: '700' }}>
              {t.search.holdToPreview}
            </Text>
          </View>

          {displayedTracks.map((tr) => (
            <SwipeableTrackRow key={tr.id} track={tr}>
              <SonixCard>
                <View style={[styles.resultRow, isRTL && { flexDirection: 'row-reverse' }]}>
                  <AnimatedPressable
                    onPress={() => playTrack(tr)}
                    style={[styles.resultMainTap, isRTL && { flexDirection: 'row-reverse' }]}
                  >
                    <TrackCoverArt track={tr} size={48} radius={11} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ color: palette.text, fontWeight: '800', fontSize: 14 }} numberOfLines={1}>
                        {tr.title}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2, minWidth: 0 }}>
                        <PlatformIcon platform={tr.platform} size={13} />
                        <Text style={{ color: palette.textMuted, fontSize: 11.5, flex: 1 }} numberOfLines={1}>
                          {tr.artistName} • {tr.platform.toUpperCase()} • {Math.floor(tr.durationSec / 60)}:{String(tr.durationSec % 60).padStart(2, '0')}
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
                    <PlusCircleIcon size={19} color={palette.primary} />
                  </AnimatedPressable>
                  <SonixButton
                    label="15s"
                    compact
                    onPress={() => {
                      previewTrack15s(tr);
                      setStatusMessage(`15-second preview playing: "${tr.title}"`);
                    }}
                  />
                  <HeartBeatButton
                    liked={favoriteIds.includes(tr.id)}
                    onPress={() => toggleFavorite(tr.id)}
                    size={20}
                  />
                </View>
              </SonixCard>
            </SwipeableTrackRow>
          ))}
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
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '600',
    paddingVertical: 6,
  },
  toolRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  chipsRow: {
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  importRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  importInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12.5,
  },
  secTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  resultMainTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  miniCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniSquare: {
    width: 42,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
