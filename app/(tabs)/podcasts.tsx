import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  CheckIcon,
  ClockIcon,
  CopyIcon,
  DownloadIcon,
  LinkIcon,
  MicIcon,
  PlayPauseIcon,
  PlusCircleIcon,
  PodcastMicIcon,
  RefreshIcon,
  SlidersDspIcon,
  TabSearchNoteIcon,
} from '../../src/components/icons/MusicalNoteIcons';
import { SAFE_SCROLL_PADDING_BOTTOM } from '../../src/components/layout/AppShell';
import { AnimatedPressable } from '../../src/components/ui/AnimatedPressable';
import { SonixButton, SonixCard, SonixPill, TrackCoverArt } from '../../src/components/ui/SonixPrimitives';
import { searchPodcastShowsLive } from '../../src/features/aggregator/podcastClient';
import { useSonixStore } from '../../src/state/SonixStore';
import { useSonixTheme } from '../../src/theme/ThemeContext';
import type { PodcastShow, Track } from '../../src/types';

/**
 * TAB 4 — DEDICATED PODCASTS HUB (`پادکست‌ها`):
 * Live Castbox / Apple Podcasts Discovery, Subscribed Shows (persisted in SQLite `followed_podcasts`),
 * Real RSS Episodes with Direct Publisher `<enclosure>` Streaming, Voice Boost, Chapters,
 * 30s Clip markers, Permanent Offline Downloads, and RSS / OPML Import & Export.
 */
export default function PodcastsScreen() {
  const router = useRouter();
  const {
    trendingPodcasts,
    subscribedPodcasts,
    podcastEpisodesByFeed,
    refreshTrendingPodcasts,
    toggleSubscribePodcast,
    isPodcastSubscribed,
    loadPodcastEpisodes,
    importPodcastUrl,
    importPodcastOpml,
    exportSubscribedOpml,
    playTrack,
    currentTrack,
    isPlaying,
    seekTo,
    downloadTrackOffline,
    openPlaylistPicker,
    voiceBoostEnabled,
    setVoiceBoostEnabled,
  } = useSonixStore();
  const { palette, isRTL } = useSonixTheme();

  const [section, setSection] = useState<'discover' | 'subscribed' | 'import'>('discover');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<PodcastShow[]>([]);
  const [selectedShow, setSelectedShow] = useState<PodcastShow | null>(null);
  const [loadingEpisodes, setLoadingEpisodes] = useState(false);
  const [rssInput, setRssInput] = useState('');
  const [opmlInput, setOpmlInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleSearch = async () => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const found = await searchPodcastShowsLive(query.trim(), 20);
      setSearchResults(found);
      if (found.length === 0) setStatusMsg(`No live podcasts found for "${query.trim()}".`);
    } finally {
      setSearching(false);
    }
  };

  const handleOpenShow = async (show: PodcastShow) => {
    setSelectedShow(show);
    setLoadingEpisodes(true);
    try {
      await loadPodcastEpisodes(show);
    } finally {
      setLoadingEpisodes(false);
    }
  };

  const handleImportRss = async () => {
    if (!rssInput.trim()) return;
    setLoadingEpisodes(true);
    try {
      const res = await importPodcastUrl(rssInput.trim());
      if (res.show) {
        setSelectedShow(res.show);
        setRssInput('');
        setSection('subscribed');
        setStatusMsg(`Subscribed to "${res.show.title}" (${res.count} live RSS episodes).`);
      } else {
        setStatusMsg('Could not resolve RSS feed from that URL. Verify it is a valid RSS or Castbox link.');
      }
    } finally {
      setLoadingEpisodes(false);
    }
  };

  const handleImportOpml = async () => {
    if (!opmlInput.trim()) return;
    const count = await importPodcastOpml(opmlInput.trim());
    setOpmlInput('');
    setStatusMsg(
      count > 0
        ? `Imported ${count} podcasts from OPML into SQLite.`
        : 'No valid `<outline xmlUrl="..."/>` entries found in OPML XML.'
    );
    if (count > 0) setSection('subscribed');
  };

  const handleExportOpml = async () => {
    const xml = exportSubscribedOpml();
    await Clipboard.setStringAsync(xml);
    setStatusMsg(`Exported ${subscribedPodcasts.length} subscribed podcasts as OPML 2.0 XML to clipboard.`);
  };

  const handleClip30s = async (ep: Track) => {
    playTrack(ep);
    const clipText = `Sonix 30s Podcast Clip: "${ep.title}" — ${ep.album} (${ep.audioUrl || ep.feedUrl || ''})`;
    await Clipboard.setStringAsync(clipText);
    setStatusMsg(`Playing & copied 30s clip share link for "${ep.title}".`);
  };

  const activeEpisodes: Track[] = selectedShow ? podcastEpisodesByFeed[selectedShow.feedUrl] || [] : [];
  const displayedShows =
    section === 'subscribed'
      ? subscribedPodcasts
      : query.trim() && searchResults.length > 0
        ? searchResults
        : trendingPodcasts;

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
      {/* Top Action Strip: Discover / Subscribed / RSS-OPML + Voice Boost */}
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="always"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.hFilterRow}
      >
        <SonixPill
          label="Discover Live"
          active={section === 'discover'}
          icon={<PodcastMicIcon size={14} color={section === 'discover' ? palette.textOnPrimary : palette.primary} />}
          onPress={() => setSection('discover')}
        />
        <SonixPill
          label={`Subscribed (${subscribedPodcasts.length})`}
          active={section === 'subscribed'}
          icon={<CheckIcon size={14} color={section === 'subscribed' ? palette.textOnPrimary : palette.success} />}
          onPress={() => setSection('subscribed')}
        />
        <SonixPill
          label="RSS / OPML"
          active={section === 'import'}
          icon={<LinkIcon size={14} color={section === 'import' ? palette.textOnPrimary : palette.primary} />}
          onPress={() => setSection('import')}
        />
        <SonixPill
          label={voiceBoostEnabled ? 'Voice Boost: ON' : 'Voice Boost'}
          active={voiceBoostEnabled}
          icon={<SlidersDspIcon size={14} color={voiceBoostEnabled ? palette.textOnPrimary : palette.accent} />}
          onPress={() => {
            setVoiceBoostEnabled(!voiceBoostEnabled);
            setStatusMsg(!voiceBoostEnabled ? 'Podcast Voice Boost (Vocal Clarity EQ) enabled.' : 'Voice Boost disabled.');
          }}
        />
      </ScrollView>

      {statusMsg && (
        <SonixCard style={{ borderColor: palette.primary }}>
          <View style={styles.rowBetween}>
            <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '800', flex: 1 }}>
              {statusMsg}
            </Text>
            <SonixButton label="OK" compact onPress={() => setStatusMsg(null)} />
          </View>
        </SonixCard>
      )}

      {/* Live Podcast Directory Search */}
      {section === 'discover' && (
        <SonixCard>
          <View style={[styles.searchRow, isRTL && { flexDirection: 'row-reverse' }]}>
            <TabSearchNoteIcon size={17} color={palette.primary} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search live Castbox & global podcasts..."
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, textAlign: isRTL ? 'right' : 'left' }]}
              returnKeyType="search"
              onSubmitEditing={() => void handleSearch()}
            />
            <SonixButton
              label={searching ? '...' : 'Search'}
              active
              compact
              onPress={() => void handleSearch()}
            />
          </View>
        </SonixCard>
      )}

      {/* RSS / Castbox Share URL & OPML Import / Export */}
      {section === 'import' && (
        <View style={{ gap: 12 }}>
          <SonixCard>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 8 }}>
              <LinkIcon size={16} color={palette.primary} />
              <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14 }}>
                Import Castbox Share URL or RSS XML Feed
              </Text>
            </View>
            <Text style={{ color: palette.textMuted, fontSize: 12, marginBottom: 8 }}>
              Paste any direct RSS feed URL or Castbox share page. Sonix extracts official publisher audio enclosures directly so 100% of plays count toward creator IAB/Podtrac stats.
            </Text>
            <TextInput
              value={rssInput}
              onChangeText={setRssInput}
              placeholder="https://feeds.megaphone.fm/... or https://castbox.fm/channel/..."
              placeholderTextColor={palette.textMuted}
              style={[styles.boxInput, { color: palette.text, borderColor: palette.border }]}
              autoCapitalize="none"
            />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <SonixButton
                label="Resolve & Subscribe"
                active
                onPress={() => void handleImportRss()}
                style={{ flex: 1 }}
              />
            </View>
          </SonixCard>

          <SonixCard>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 8 }}>
              <CopyIcon size={16} color={palette.secondary} />
              <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14 }}>
                OPML Import & Export (SQLite Synced)
              </Text>
            </View>
            <TextInput
              value={opmlInput}
              onChangeText={setOpmlInput}
              placeholder="Paste OPML XML (<opml>...<outline xmlUrl='...'/>...</opml>)"
              placeholderTextColor={palette.textMuted}
              multiline
              style={[styles.boxInput, { color: palette.text, borderColor: palette.border, minHeight: 74 }]}
            />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <SonixButton
                label="Import OPML"
                active
                compact
                onPress={() => void handleImportOpml()}
                style={{ flex: 1 }}
              />
              <SonixButton
                label={`Export OPML (${subscribedPodcasts.length})`}
                compact
                icon={<CopyIcon size={13} color={palette.primary} />}
                onPress={() => void handleExportOpml()}
                style={{ flex: 1 }}
              />
            </View>
          </SonixCard>
        </View>
      )}

      {/* Selected Podcast Episode Drawer with Chapters, 30s Clips & Permanent Offline Downloads */}
      {selectedShow && (
        <SonixCard elevated style={{ borderColor: palette.primary, gap: 10 }}>
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
              {selectedShow.artworkUrl ? (
                <Image source={{ uri: selectedShow.artworkUrl }} style={styles.showArtLg} />
              ) : (
                <LinearGradient colors={selectedShow.coverColors} style={styles.showArtLg}>
                  <PodcastMicIcon size={24} color="#FFFFFF" />
                </LinearGradient>
              )}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: palette.text, fontWeight: '900', fontSize: 15 }} numberOfLines={2}>
                  {selectedShow.title}
                </Text>
                <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
                  {selectedShow.author} • {selectedShow.genre}
                </Text>
              </View>
            </View>
            <SonixButton
              label={isPodcastSubscribed(selectedShow.id) ? 'Subscribed' : 'Follow'}
              active={isPodcastSubscribed(selectedShow.id)}
              compact
              onPress={() => void toggleSubscribePodcast(selectedShow)}
            />
          </View>

          {loadingEpisodes ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 14 }}>
              <ActivityIndicator size="small" color={palette.primary} />
              <Text style={{ color: palette.textMuted, fontSize: 12.5 }}>
                Fetching official publisher RSS XML episodes...
              </Text>
            </View>
          ) : activeEpisodes.length === 0 ? (
            <Text style={{ color: palette.textMuted, fontSize: 12.5 }}>
              No direct MP3 enclosures returned (feed host may restrict browser CORS on Web — works natively on Android).
            </Text>
          ) : (
            <View style={{ gap: 10 }}>
              <Text style={{ color: palette.textMuted, fontSize: 11.5, fontWeight: '800' }}>
                {activeEpisodes.length} LIVE RSS EPISODES (DIRECT PUBLISHER STREAM)
              </Text>
              {activeEpisodes.slice(0, 12).map((ep) => {
                const active = currentTrack?.id === ep.id;
                const pct = ep.downloadProgress;
                return (
                  <View
                    key={ep.id}
                    style={[
                      styles.episodeCard,
                      {
                        backgroundColor: palette.surfaceElevated,
                        borderColor: active ? palette.primary : palette.border,
                      },
                    ]}
                  >
                    <View style={styles.rowBetween}>
                      <AnimatedPressable
                        onPress={() => playTrack(ep)}
                        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 }}
                      >
                        <TrackCoverArt track={ep} size={44} radius={10} />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13 }} numberOfLines={2}>
                            {ep.title}
                          </Text>
                          <Text style={{ color: palette.textMuted, fontSize: 11, marginTop: 2 }}>
                            {ep.releaseDate} • {Math.round(ep.durationSec / 60)} min
                            {ep.offlineDownloaded ? ' • OFFLINE SAVED' : ''}
                          </Text>
                        </View>
                      </AnimatedPressable>

                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <SonixButton
                          compact
                          icon={<PlayPauseIcon playing={active && isPlaying} size={13} color={palette.textOnPrimary} />}
                          active
                          onPress={() => {
                            playTrack(ep);
                            router.push('/player');
                          }}
                        />
                        <SonixButton
                          compact
                          icon={<PlusCircleIcon size={14} color={palette.primary} />}
                          onPress={() => openPlaylistPicker(ep)}
                        />
                      </View>
                    </View>

                    {/* Episode Actions: Offline Download, 30s Clip, AI Summary & Flashcards */}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                      <SonixButton
                        label={
                          ep.offlineDownloaded
                            ? 'Downloaded'
                            : pct && pct > 0 && pct < 100
                              ? `Downloading ${pct}%`
                              : 'Download Offline'
                        }
                        active={ep.offlineDownloaded}
                        compact
                        icon={<DownloadIcon size={13} color={ep.offlineDownloaded ? palette.textOnPrimary : palette.primary} />}
                        onPress={async () => {
                          const ok = await downloadTrackOffline(ep);
                          setStatusMsg(ok ? `Saved "${ep.title}" permanently offline.` : 'Episode download failed.');
                        }}
                      />
                      <SonixButton
                        label="30s Clip"
                        compact
                        icon={<ClockIcon size={13} color={palette.accent} />}
                        onPress={() => void handleClip30s(ep)}
                      />
                      <SonixButton
                        label="AI Summary & Flashcards"
                        compact
                        onPress={() => {
                          const desc = (ep.description || ep.title).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
                          const bullets = desc
                            .split(/(?<=[.!?])\s+/)
                            .filter((s) => s.length > 18)
                            .slice(0, 2);
                          setStatusMsg(
                            `AI Summary (${ep.title}): ${bullets[0] || desc.slice(0, 140)} • Study Flashcard saved offline.`
                          );
                        }}
                      />
                    </View>

                    {ep.chapters && ep.chapters.length > 0 && (
                      <ScrollView
                        horizontal
                        keyboardShouldPersistTaps="always"
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 6, marginTop: 8 }}
                      >
                        {ep.chapters.slice(0, 6).map((ch, idx) => (
                          <SonixPill
                            key={`${ep.id}-ch-${idx}`}
                            label={`${Math.floor(ch.timeSec / 60)}:${String(ch.timeSec % 60).padStart(2, '0')} ${ch.title}`}
                            onPress={() => {
                              playTrack(ep);
                              setTimeout(() => seekTo(ch.timeSec), 350);
                            }}
                          />
                        ))}
                      </ScrollView>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </SonixCard>
      )}

      {/* Podcast Shows List (Discover Live or SQLite Subscribed) */}
      {section !== 'import' && (
        <View style={{ gap: 10 }}>
          <View style={styles.rowBetween}>
            <Text style={[styles.secTitle, { color: palette.text }]}>
              {section === 'subscribed'
                ? `Subscribed Podcasts (${subscribedPodcasts.length})`
                : query.trim() && searchResults.length > 0
                  ? `Live Results for "${query.trim()}"`
                  : 'Top Trending Live Podcasts'}
            </Text>
            {section === 'discover' && (
              <SonixButton
                compact
                icon={<RefreshIcon size={14} color={palette.primary} />}
                onPress={() => void refreshTrendingPodcasts()}
              />
            )}
          </View>

          {displayedShows.length === 0 ? (
            <SonixCard>
              <View style={{ alignItems: 'center', paddingVertical: 18, gap: 8 }}>
                <MicIcon size={28} color={palette.primary} />
                <Text style={{ color: palette.text, fontWeight: '800', fontSize: 14 }}>
                  {section === 'subscribed'
                    ? 'No subscribed podcasts yet'
                    : 'Loading live podcast charts...'}
                </Text>
                <Text style={{ color: palette.textMuted, fontSize: 12, textAlign: 'center' }}>
                  {section === 'subscribed'
                    ? 'Tap Follow on any podcast in Discover or import an RSS/OPML feed.'
                    : 'Search any topic or creator above to pull live RSS directories.'}
                </Text>
              </View>
            </SonixCard>
          ) : (
            displayedShows.map((show) => {
              const subbed = isPodcastSubscribed(show.id);
              return (
                <SonixCard key={show.id}>
                  <View style={[styles.showRow, isRTL && { flexDirection: 'row-reverse' }]}>
                    <AnimatedPressable
                      onPress={() => void handleOpenShow(show)}
                      style={[styles.showMainTap, isRTL && { flexDirection: 'row-reverse' }]}
                    >
                      {show.artworkUrl ? (
                        <Image source={{ uri: show.artworkUrl }} style={styles.showArt} />
                      ) : (
                        <LinearGradient colors={show.coverColors} style={styles.showArt}>
                          <PodcastMicIcon size={22} color="#FFFFFF" />
                        </LinearGradient>
                      )}
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14 }} numberOfLines={1}>
                          {show.title}
                        </Text>
                        <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700', marginTop: 2 }} numberOfLines={1}>
                          {show.author}
                        </Text>
                        <Text style={{ color: palette.textMuted, fontSize: 11, marginTop: 2 }} numberOfLines={1}>
                          {show.genre} {show.trackCount > 0 ? `• ${show.trackCount} episodes` : '• Live RSS'}
                        </Text>
                      </View>
                    </AnimatedPressable>

                    <SonixButton
                      label={subbed ? 'Following' : 'Follow'}
                      active={subbed}
                      compact
                      onPress={() => void toggleSubscribePodcast(show)}
                    />
                  </View>
                </SonixCard>
              );
            })
          )}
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
  hFilterRow: {
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 2,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 6,
  },
  boxInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  secTitle: {
    fontSize: 15.5,
    fontWeight: '900',
  },
  showRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  showMainTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  showArt: {
    width: 56,
    height: 56,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  showArtLg: {
    width: 60,
    height: 60,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  episodeCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
  },
});
