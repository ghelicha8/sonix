import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Linking } from 'react-native';
import { INITIAL_SYNCED_DEVICES } from '../data/catalog';
import { sonixDb } from '../db/sonixDatabase';
import { fetchInstagramTrendingReelsLive } from '../features/aggregator/instagramTrending';
import {
  exportPodcastsToOpml,
  fetchPodcastEpisodesFromRss,
  fetchTopPodcastShowsLive,
  parseOpmlPodcasts,
  resolveCastboxOrRssUrl,
  searchPodcastShowsLive,
} from '../features/aggregator/podcastClient';
import {
  loginSpotifyPKCE,
  syncSpotifyFollowArtist,
  syncSpotifyLikeTrack,
  syncSpotifyUserLibrary,
} from '../features/aggregator/spotifyClient';
import { resolveYouTubeStreamUrls } from '../features/aggregator/youtubeClient';
import {
  parseIncomingSharedAudioUri,
  requestAndroid11TelegramFolderAccess,
  scanTelegramMusicAuto,
} from '../features/library-storage/telegramScanner';
import {
  extractLinesFromSubscriptionText,
  fetchLiveNoteShieldNodes,
  parseAndDeduplicateUris,
  probeLiveLatency,
} from '../features/note-shield/githubFetcher';
import {
  autoTranslateLyricsAll4Languages,
  fetchLiveSyncedLyrics,
  translateTextLive,
} from '../features/search-lyrics/lyricsClient';
import {
  checkForGitHubReleaseUpdate,
  downloadAndInstallAndroidApk,
  type DownloadUpdateProgress,
  type GitHubUpdateInfo,
} from '../features/updater/githubUpdater';
import { audioEngine, EQ_PRESETS } from '../services/audioEngine';
import { crossDeviceSync } from '../services/crossDeviceSync';
import {
  deleteLocalDownloadFile,
  downloadTrackPermanently,
  scanDeviceLocalAudio,
} from '../services/localMediaService';
import {
  searchAllPlatformsLive,
  searchSoundCloudLive,
  searchSpotifyAndCatalogLive,
  searchYouTubeMusicLive,
} from '../services/platformAdapters';
import type {
  Artist,
  AudioBookmark,
  AudioEqState,
  ContentLanguage,
  LyricLine,
  NoteShieldNode,
  NotificationItem,
  Playlist,
  PodcastShow,
  QuoteItem,
  RepeatMode,
  SonixSettings,
  SyncedDevice,
  Track,
  VocabItem,
} from '../types';

const KV_SETTINGS = 'sonix.settings.v4';
const KV_FAVORITES = 'sonix.favorites.v4';
const KV_PINNED = 'sonix.pinned.v4';
const KV_VOCAB = 'sonix.vocab.v4';
const KV_QUOTES = 'sonix.quotes.v4';
const KV_BOOKMARKS = 'sonix.bookmarks.v4';

export const DEFAULT_SETTINGS: SonixSettings = {
  uiLanguage: 'en',
  contentLanguage: 'original',
  dualLineLyrics: true,
  showPinyinRomanization: true,
  autoTranslate4OnDownload: true,

  uiStyle: 'glassmorphism',
  colorTheme: 'crystal-neon',
  dynamicCoverTheme: false,
  autoThemeSchedule: false,
  appIconVariant: 'crystal-3d',
  highContrastMode: false,
  batterySaverMode: false,
  oneHandMode: false,
  materialYouSync: false,

  zeroLoginMode: true,
  googleConnected: false,
  oauthConnections: {
    spotify: false,
    youtube: true,
    soundcloud: true,
    castbox: true,
  },
  spotifyClientId: '',
  spotifyAccessToken: '',
  customProxySubUrl: '',
  customPodcastRssUrl: '',
  revenuePriorityMode: 'artist-first',
  activeSupportIndicator: true,

  videoPlaybackMode: 'resizable-pip',
  pipDataSaverQuality: '480p',
  subtitle: {
    fontFamily: 'System',
    fontSize: 16,
    color: '#FFFFFF',
    bgOpacity: 0.65,
    syncOffsetSec: 0,
  },
  airGestures: true,
  volumeKeyTrackSkip: true,

  permanentStorageDefault: true,
  storageLocation: 'internal',
  dataSaver: false,
  audioCodecOptimizer: 'opus-160',
  weeklyAutoBackup: true,
  zeroTrackerShield: true,
  zeroBloatEngine: true,
  hearingHealthGuard: true,
  hearingMaxDb: 82,

  previewViewport: 'mobile',
  autoCheckUpdates: true,
};

export type DeleteMode = 'playlist-only' | 'offline-cache' | 'trash-30d' | 'permanent';

interface SonixStoreValue {
  // Real catalog & SQLite entities
  tracks: Track[];
  instagramTrendingTracks: Track[];
  artists: Artist[];
  followedArtists: Artist[];
  playlists: Playlist[];
  trendingPodcasts: PodcastShow[];
  subscribedPodcasts: PodcastShow[];
  podcastEpisodesByFeed: Record<string, Track[]>;
  notifications: NotificationItem[];
  unreadNotificationCount: number;
  favoriteIds: string[];
  pinnedIds: string[];
  vocabDeck: VocabItem[];
  quoteVault: QuoteItem[];
  bookmarks: AudioBookmark[];

  // Live statuses
  liveCatalogStatus: 'loading' | 'live' | 'offline';
  isScanningLocal: boolean;
  localScanMessage: string | null;
  isScanningTelegram: boolean;
  telegramScanMessage: string | null;
  isLoadingLyrics: boolean;
  voiceBoostEnabled: boolean;
  setVoiceBoostEnabled: (enabled: boolean) => void;
  vocalRemoverLevel: number;
  setVocalRemoverLevel: (level: number) => void;

  // In-App GitHub Auto-Updater
  updateInfo: GitHubUpdateInfo | null;
  checkingUpdate: boolean;
  updateDownloading: boolean;
  updateProgress: DownloadUpdateProgress | null;
  updateStatusMsg: string | null;
  checkAppUpdate: (silent?: boolean) => Promise<GitHubUpdateInfo | null>;
  installAppUpdate: () => Promise<void>;
  cancelAppUpdateDownload: () => void;

  // Live fetching & search
  refreshLiveCatalog: () => Promise<void>;
  refreshTrendingPodcasts: () => Promise<void>;
  refreshInstagramTrending: () => Promise<void>;
  runLiveSearch: (
    query: string,
    platform?: 'all' | 'spotify' | 'youtube' | 'soundcloud' | 'castbox' | 'instagram'
  ) => Promise<{ tracks: Track[]; artists: Artist[]; podcasts: PodcastShow[] }>;
  scanLocalDeviceAudio: () => Promise<string>;
  scanTelegramMusic: () => Promise<string>;
  grantTelegramSafFolder: () => Promise<string>;
  connectSpotifyPKCE: (clientId: string) => Promise<{ ok: boolean; message: string }>;
  syncSpotifyAccount: () => Promise<string>;

  // Player controls
  currentTrack: Track | null;
  isPlaying: boolean;
  positionSec: number;
  shuffleEnabled: boolean;
  repeatMode: RepeatMode;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  floatingLyricsOpen: boolean;
  setFloatingLyricsOpen: (open: boolean) => void;
  playTrack: (track: Track) => void;
  togglePlayPause: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seekTo: (sec: number) => void;
  previewTrack15s: (track: Track) => void;
  addBookmark: (label?: string) => void;
  removeBookmark: (id: string) => void;
  reorderQueueTrack: (trackId: string, direction: 'up' | 'down') => void;

  // Global Add-to-Playlist modal trigger
  playlistPickerTrack: Track | null;
  openPlaylistPicker: (track: Track | null) => void;

  // Real SQLite Custom Playlist CRUD & Library Utilities
  createPlaylist: (name: string, description?: string, coverColor?: string) => Promise<Playlist>;
  createTimeCapsulePlaylist: (name: string, unlockDate: string, trackIds: string[]) => Promise<Playlist>;
  mergePlaylists: (name: string, sourcePlaylistIds: string[]) => Promise<Playlist>;
  removeDuplicateTracks: () => number;
  deletePlaylist: (playlistId: string) => Promise<void>;
  addTrackToPlaylist: (track: Track, playlistId: string) => Promise<void>;
  removeTrackFromPlaylist: (trackId: string, playlistId: string) => Promise<void>;
  reorderPlaylistTrack: (playlistId: string, trackId: string, direction: 'up' | 'down') => Promise<void>;
  moveOrCopyTrack: (
    trackId: string,
    targetPlaylistId: string,
    sourcePlaylistId: string | null,
    mode: 'move' | 'copy'
  ) => Promise<void>;

  // Real SQLite Artist & Podcast Following
  toggleFollowArtist: (artistOrId: Artist | string) => Promise<void>;
  isArtistFollowed: (artistId: string) => boolean;
  toggleSubscribePodcast: (show: PodcastShow) => Promise<void>;
  isPodcastSubscribed: (podcastId: string) => boolean;
  loadPodcastEpisodes: (show: PodcastShow) => Promise<Track[]>;
  importPodcastUrl: (url: string) => Promise<{ show: PodcastShow | null; count: number }>;
  importPodcastOpml: (opmlXml: string) => Promise<number>;
  exportSubscribedOpml: () => string;

  // Track actions & real Downloads
  toggleFavorite: (trackId: string) => void;
  markAllNotificationsRead: () => void;
  togglePinItem: (id: string) => void;
  importTrack: (track: Track) => void;
  downloadTrackOffline: (track: Track) => Promise<boolean>;
  toggleOfflineDownload: (trackId: string) => void;
  toggleKeepForever: (trackId: string) => void;
  togglePrivateVault: (trackId: string) => void;
  deleteTrack4Way: (trackId: string, mode: DeleteMode, playlistId?: string) => Promise<void>;
  restoreFromTrash: (trackId: string) => void;
  saveVocabWord: (word: string, translation: string, lang: ContentLanguage) => void;
  saveLyricQuote: (text: string) => void;

  // Settings & EQ
  settings: SonixSettings;
  updateSettings: (patch: Partial<SonixSettings>) => void;
  eqState: AudioEqState;
  updateEq: (patch: Partial<AudioEqState>) => void;
  applyEqPreset: (preset: AudioEqState['preset']) => void;

  // Note Shield
  noteShieldConnected: boolean;
  noteShieldNodes: NoteShieldNode[];
  activeNodeIndex: number;
  activeNode: NoteShieldNode | null;
  noteShieldScanning: boolean;
  noteShieldSourceMode: 'live-github' | 'offline-empty';
  noteShieldFetchedSources: string[];
  noteShieldDuplicatesRemoved: number;
  noteShieldLastSynced: string;
  toggleNoteShield: () => void;
  refreshNoteShield: (customSubUrl?: string) => Promise<void>;
  importCustomProxyInput: (input: string) => Promise<number>;
  emergencySwitchNode: () => void;
  selectNoteShieldNode: (index: number) => void;

  // Multi-device Sync
  syncedDevices: SyncedDevice[];
  lastSyncMessage: string | null;
  handoffToDevice: (deviceId: string) => void;
  updateDeviceProfile: (deviceId: string, patch: Partial<SyncedDevice>) => void;
  simulatedPosture: 'normal' | 'flex-tabletop' | 'tv-leanback';
  setSimulatedPosture: (posture: 'normal' | 'flex-tabletop' | 'tv-leanback') => void;
}

const SonixStoreContext = createContext<SonixStoreValue | null>(null);

export function SonixStoreProvider({ children }: { children: React.ReactNode }) {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [instagramTrendingTracks, setInstagramTrendingTracks] = useState<Track[]>([]);
  const [discoveredArtists, setDiscoveredArtists] = useState<Artist[]>([]);
  const [followedArtists, setFollowedArtists] = useState<Artist[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [trendingPodcasts, setTrendingPodcasts] = useState<PodcastShow[]>([]);
  const [subscribedPodcasts, setSubscribedPodcasts] = useState<PodcastShow[]>([]);
  const [podcastEpisodesByFeed, setPodcastEpisodesByFeed] = useState<Record<string, Track[]>>({});

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [pinnedIds, setPinnedIds] = useState<string[]>([]);
  const [vocabDeck, setVocabDeck] = useState<VocabItem[]>([]);
  const [quoteVault, setQuoteVault] = useState<QuoteItem[]>([]);
  const [bookmarks, setBookmarks] = useState<AudioBookmark[]>([]);

  const [liveCatalogStatus, setLiveCatalogStatus] = useState<'loading' | 'live' | 'offline'>('loading');
  const [isScanningLocal, setIsScanningLocal] = useState(false);
  const [localScanMessage, setLocalScanMessage] = useState<string | null>(null);
  const [isScanningTelegram, setIsScanningTelegram] = useState(false);
  const [telegramScanMessage, setTelegramScanMessage] = useState<string | null>(null);
  const [isLoadingLyrics, setIsLoadingLyrics] = useState(false);
  const [voiceBoostEnabled, setVoiceBoostEnabledState] = useState(false);
  const [vocalRemoverLevel, setVocalRemoverLevelState] = useState(0);

  // In-App GitHub Auto-Updater state
  const [updateInfo, setUpdateInfo] = useState<GitHubUpdateInfo | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateDownloading, setUpdateDownloading] = useState(false);
  const [updateProgress, setUpdateProgress] = useState<DownloadUpdateProgress | null>(null);
  const [updateStatusMsg, setUpdateStatusMsg] = useState<string | null>(null);
  const updateAbortRef = useRef<AbortController | null>(null);

  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [positionSec, setPositionSec] = useState(0);
  const [shuffleEnabled, setShuffleEnabled] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [floatingLyricsOpen, setFloatingLyricsOpen] = useState(false);
  const [playlistPickerTrack, setPlaylistPickerTrack] = useState<Track | null>(null);

  const [settings, setSettings] = useState<SonixSettings>(DEFAULT_SETTINGS);
  const [eqState, setEqState] = useState<AudioEqState>({
    enabled: true,
    preset: 'Crystal Flat',
    bands: [...EQ_PRESETS['Crystal Flat']],
    bassBoost: 24,
    spatial3D: 30,
    playbackRate: 1.0,
  });

  // Note Shield
  const [noteShieldConnected, setNoteShieldConnected] = useState(true);
  const [noteShieldNodes, setNoteShieldNodes] = useState<NoteShieldNode[]>([]);
  const [activeNodeIndex, setActiveNodeIndex] = useState(0);
  const [noteShieldScanning, setNoteShieldScanning] = useState(false);
  const [noteShieldSourceMode, setNoteShieldSourceMode] = useState<'live-github' | 'offline-empty'>('offline-empty');
  const [noteShieldFetchedSources, setNoteShieldFetchedSources] = useState<string[]>([]);
  const [noteShieldDuplicatesRemoved, setNoteShieldDuplicatesRemoved] = useState(0);
  const [noteShieldLastSynced, setNoteShieldLastSynced] = useState('Syncing...');

  // Multi-device Sync
  const [syncedDevices, setSyncedDevices] = useState<SyncedDevice[]>(INITIAL_SYNCED_DEVICES);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);
  const [simulatedPosture, setSimulatedPosture] = useState<'normal' | 'flex-tabletop' | 'tv-leanback'>('normal');

  const previewTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydratedLiveRef = useRef(false);

  const currentTrack = useMemo(
    () => (currentTrackId ? tracks.find((t) => t.id === currentTrackId) ?? tracks[0] ?? null : tracks[0] ?? null),
    [tracks, currentTrackId]
  );

  // Merge followed + discovered artists (deduped by id, with followed status authoritative from SQLite)
  const artists = useMemo(() => {
    const followedMap = new Map(followedArtists.map((a) => [a.id, { ...a, followed: true }]));
    const merged = new Map<string, Artist>(followedMap);
    for (const a of discoveredArtists) {
      if (!merged.has(a.id)) {
        merged.set(a.id, { ...a, followed: false });
      }
    }
    return Array.from(merged.values());
  }, [followedArtists, discoveredArtists]);

  // 1. Hydrate ALL persisted relational tables from SQLite on cold start!
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await sonixDb.init();
        const [
          dbPlaylists,
          dbArtists,
          dbPodcasts,
          dbCachedTracks,
          dbDownloads,
          rawSettings,
          rawFavs,
          rawPinned,
          rawVocab,
          rawQuotes,
          rawBookmarks,
        ] = await Promise.all([
          sonixDb.getPlaylists(),
          sonixDb.getFollowedArtists(),
          sonixDb.getFollowedPodcasts(),
          sonixDb.getCachedTracks(),
          sonixDb.getDownloads(),
          sonixDb.getKV(KV_SETTINGS),
          sonixDb.getKV(KV_FAVORITES),
          sonixDb.getKV(KV_PINNED),
          sonixDb.getKV(KV_VOCAB),
          sonixDb.getKV(KV_QUOTES),
          sonixDb.getKV(KV_BOOKMARKS),
        ]);

        if (!active) return;
        setPlaylists(dbPlaylists);
        setFollowedArtists(dbArtists.map((a) => ({ ...a, followed: true })));
        setSubscribedPodcasts(dbPodcasts.map((p) => ({ ...p, subscribed: true })));

        if (rawSettings) {
          setSettings((prev) => ({ ...prev, ...JSON.parse(rawSettings) }));
        }
        if (rawFavs) setFavoriteIds(JSON.parse(rawFavs));
        if (rawPinned) setPinnedIds(JSON.parse(rawPinned));
        if (rawVocab) setVocabDeck(JSON.parse(rawVocab));
        if (rawQuotes) setQuoteVault(JSON.parse(rawQuotes));
        if (rawBookmarks) setBookmarks(JSON.parse(rawBookmarks));

        if (dbCachedTracks.length > 0) {
          const dlMap = new Map(dbDownloads.map((d) => [d.trackId, d]));
          const restored = dbCachedTracks.map((tr) => {
            const dl = dlMap.get(tr.id);
            return dl
              ? { ...tr, offlineDownloaded: true, localFileUri: dl.localUri, keepForever: dl.keepForever }
              : tr;
          });
          setTracks((prev) => {
            const existing = new Set(prev.map((t) => t.id));
            return [...prev, ...restored.filter((r) => !existing.has(r.id))];
          });
        }
      } catch {
        // graceful start
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const mergeTracksAndCache = useCallback((incoming: Track[], prepend = true) => {
    if (incoming.length === 0) return;
    setTracks((prev) => {
      const map = new Map<string, Track>();
      if (prepend) {
        for (const t of incoming) map.set(t.id, t);
        for (const t of prev) if (!map.has(t.id)) map.set(t.id, t);
      } else {
        for (const t of prev) map.set(t.id, t);
        for (const t of incoming) if (!map.has(t.id)) map.set(t.id, t);
      }
      return Array.from(map.values());
    });
    void sonixDb.upsertCachedTracks(incoming).catch(() => {});
  }, []);

  const mergeArtists = useCallback((incoming: Artist[]) => {
    if (incoming.length === 0) return;
    setDiscoveredArtists((prev) => {
      const map = new Map<string, Artist>();
      for (const a of prev) map.set(a.id, a);
      for (const a of incoming) {
        if (!map.has(a.id)) map.set(a.id, a);
      }
      return Array.from(map.values());
    });
  }, []);

  // 2. Hydrate REAL Top / Trending Podcasts (iTunes RSS directory — zero API key!)
  const refreshTrendingPodcasts = useCallback(async () => {
    const cc = settings.uiLanguage === 'zh' ? 'cn' : 'us';
    const top = await fetchTopPodcastShowsLive(cc, 16);
    if (top.length > 0) {
      setTrendingPodcasts(top);
      // Pre-load latest episodes from #1 trending podcast so user gets live playable episodes immediately
      const topRss = await fetchPodcastEpisodesFromRss(top[0].feedUrl, top[0]);
      if (topRss.episodes.length > 0) {
        setPodcastEpisodesByFeed((prev) => ({ ...prev, [top[0].feedUrl]: topRss.episodes }));
        mergeTracksAndCache(topRss.episodes.slice(0, 4), false);
      }
    } else {
      const fallbackSearch = await searchPodcastShowsLive('technology music science', 12);
      if (fallbackSearch.length > 0) setTrendingPodcasts(fallbackSearch);
    }
  }, [settings.uiLanguage, mergeTracksAndCache]);

  // 3. Hydrate REAL live tracks & real artists across all 4 platforms on startup (ZERO mock data!)
  const refreshLiveCatalog = useCallback(async () => {
    setLiveCatalogStatus('loading');
    try {
      const [scRes, spRes, ytRes] = await Promise.allSettled([
        searchSoundCloudLive(undefined, 6),
        searchSpotifyAndCatalogLive('The Weeknd', settings.spotifyAccessToken, 6),
        searchYouTubeMusicLive('Daft Punk music', 6),
      ]);

      const incomingTracks: Track[] = [];
      const incomingArtists: Artist[] = [];

      if (scRes.status === 'fulfilled') incomingTracks.push(...scRes.value);
      if (spRes.status === 'fulfilled') {
        incomingTracks.push(...spRes.value.tracks);
        incomingArtists.push(...spRes.value.artists);
      }
      if (ytRes.status === 'fulfilled') {
        incomingTracks.push(...ytRes.value);
      }

      if (incomingTracks.length > 0) {
        mergeTracksAndCache(incomingTracks, true);
        mergeArtists(incomingArtists);
        if (!hydratedLiveRef.current) {
          hydratedLiveRef.current = true;
          const firstPlayable = incomingTracks.find((t) => Boolean(t.audioUrl)) ?? incomingTracks[0];
          if (firstPlayable) setCurrentTrackId(firstPlayable.id);
        }
        setLiveCatalogStatus('live');
      } else {
        setLiveCatalogStatus('offline');
      }
    } catch {
      setLiveCatalogStatus('offline');
    }
  }, [settings.spotifyAccessToken, mergeTracksAndCache, mergeArtists]);

  // 3b. Hydrate REAL Instagram Trending / Reels Hits
  const refreshInstagramTrending = useCallback(async () => {
    try {
      const reels = await fetchInstagramTrendingReelsLive(settings.uiLanguage, 16);
      if (reels.length > 0) {
        setInstagramTrendingTracks(reels);
        mergeTracksAndCache(reels, false);
      }
    } catch {
      // ignore if offline
    }
  }, [settings.uiLanguage, mergeTracksAndCache]);

  useEffect(() => {
    void refreshLiveCatalog();
    void refreshTrendingPodcasts();
    void refreshInstagramTrending();
  }, [refreshLiveCatalog, refreshTrendingPodcasts, refreshInstagramTrending]);

  // 4. Unified 4-Platform + Instagram Reels Live Search
  const runLiveSearch = useCallback(
    async (
      query: string,
      platform: 'all' | 'spotify' | 'youtube' | 'soundcloud' | 'castbox' | 'instagram' = 'all'
    ): Promise<{ tracks: Track[]; artists: Artist[]; podcasts: PodcastShow[] }> => {
      const res = await searchAllPlatformsLive(query, {
        platform,
        spotifyAccessToken: settings.spotifyAccessToken,
      });
      if (res.tracks.length > 0) mergeTracksAndCache(res.tracks, true);
      if (res.artists.length > 0) mergeArtists(res.artists);
      return res;
    },
    [settings.spotifyAccessToken, mergeTracksAndCache, mergeArtists]
  );

  // 5. Real LRCLIB Synced Lyrics + SQLite Cache + Auto-Translation
  useEffect(() => {
    if (!currentTrack || currentTrack.isPodcast) return;
    if (currentTrack.lyricsLoadedFromApi && currentTrack.lyrics.length > 0) return;

    let cancelled = false;
    setIsLoadingLyrics(true);
    fetchLiveSyncedLyrics(currentTrack.title, currentTrack.artistName)
      .then((lines) => {
        if (cancelled) return;
        if (lines.length > 0) {
          setTracks((prev) =>
            prev.map((t) =>
              t.id === currentTrack.id ? { ...t, lyrics: lines, lyricsLoadedFromApi: true } : t
            )
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingLyrics(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id, currentTrack?.title, currentTrack?.artistName, currentTrack?.isPodcast]);

  useEffect(() => {
    const lang = settings.contentLanguage;
    if (lang === 'original' || !currentTrack || currentTrack.lyrics.length === 0) return;
    const needsTranslation = currentTrack.lyrics.some((l) => !l[lang] || l[lang].trim() === '');
    if (!needsTranslation) return;

    let cancelled = false;
    (async () => {
      const sample = currentTrack.lyrics.slice(0, 20);
      const joined = sample.map((l) => l.original).join('\n');
      const translatedBlock = await translateTextLive(joined, lang);
      if (cancelled || !translatedBlock || translatedBlock === joined) return;
      const splitLines = translatedBlock.split(/\r?\n/);

      setTracks((prev) =>
        prev.map((t) => {
          if (t.id !== currentTrack.id) return t;
          const updatedLyrics: LyricLine[] = t.lyrics.map((line, idx) => ({
            ...line,
            [lang]: splitLines[idx]?.trim() || line[lang] || line.original,
          }));
          return { ...t, lyrics: updatedLyrics };
        })
      );
    })();

    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id, currentTrack?.lyrics.length, settings.contentLanguage]);

  // 6. Real Note Shield GitHub Fetcher
  const refreshNoteShield = useCallback(
    async (overrideUrl?: string) => {
      setNoteShieldScanning(true);
      try {
        const result = await fetchLiveNoteShieldNodes(overrideUrl ?? settings.customProxySubUrl);
        setNoteShieldNodes(result.nodes);
        setNoteShieldSourceMode(result.sourceMode);
        setNoteShieldFetchedSources(result.fetchedFiles);
        setNoteShieldDuplicatesRemoved(result.duplicatesRemoved);
        setNoteShieldLastSynced(result.lastSyncedAt);
        setActiveNodeIndex(0);
      } finally {
        setNoteShieldScanning(false);
      }
    },
    [settings.customProxySubUrl]
  );

  useEffect(() => {
    void refreshNoteShield();
  }, [refreshNoteShield]);

  const updateSettings = useCallback((patch: Partial<SonixSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void sonixDb.setKV(KV_SETTINGS, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const importCustomProxyInput = useCallback(
    async (input: string): Promise<number> => {
      const clean = input.trim();
      if (!clean) return 0;
      if (/^https?:\/\//i.test(clean) && !clean.includes('t.me/proxy')) {
        updateSettings({ customProxySubUrl: clean });
        await refreshNoteShield(clean);
        return noteShieldNodes.length;
      }
      const lines = extractLinesFromSubscriptionText(clean);
      const parsed = parseAndDeduplicateUris(lines, 'User Imported Configs');
      if (parsed.nodes.length > 0) {
        const probed = await probeLiveLatency(parsed.nodes);
        setNoteShieldNodes((prev) => {
          const existingHashes = new Set(prev.map((n) => n.hash));
          const unique = probed.filter((n) => !existingHashes.has(n.hash));
          return [...unique, ...prev];
        });
        setNoteShieldSourceMode('live-github');
        setActiveNodeIndex(0);
      }
      return parsed.nodes.length;
    },
    [noteShieldNodes.length, refreshNoteShield, updateSettings]
  );

  // 7. Audio Engine progress + Repeat/Shuffle auto-advance
  const playTrack = useCallback(
    (track: Track) => {
      if (previewTimeoutRef.current) {
        clearTimeout(previewTimeoutRef.current);
        previewTimeoutRef.current = null;
      }
      const resolvedTrack = track.localFileUri ? { ...track, audioUrl: track.localFileUri } : track;
      setTracks((prev) =>
        prev.some((t) => t.id === resolvedTrack.id)
          ? prev.map((t) => (t.id === resolvedTrack.id ? { ...t, playCount: t.playCount + 1 } : t))
          : [{ ...resolvedTrack, playCount: 1 }, ...prev]
      );
      setCurrentTrackId(resolvedTrack.id);
      setPositionSec(0);
      setIsPlaying(true);
      audioEngine.startTrack(resolvedTrack);

      // If YouTube track lacks direct audioUrl, resolve real Piped/Invidious audio stream asynchronously!
      if (resolvedTrack.platform === 'youtube' && resolvedTrack.youtubeId && !resolvedTrack.audioUrl) {
        void resolveYouTubeStreamUrls(resolvedTrack.youtubeId).then((streams) => {
          if (streams.audioUrl) {
            setTracks((prev) =>
              prev.map((t) =>
                t.id === resolvedTrack.id
                  ? { ...t, audioUrl: streams.audioUrl, videoStreamUrl: streams.videoUrl }
                  : t
              )
            );
          }
        });
      }
    },
    []
  );

  const nextTrack = useCallback(() => {
    const activeList = tracks.filter((t) => !t.deletedAt && !t.inPrivateVault);
    if (activeList.length === 0) return;
    if (repeatMode === 'one' && currentTrack) {
      playTrack(currentTrack);
      return;
    }
    if (shuffleEnabled && activeList.length > 1) {
      const candidates = activeList.filter((t) => t.id !== currentTrack?.id);
      const picked = candidates[Math.floor(Math.random() * candidates.length)] ?? activeList[0];
      playTrack(picked);
      return;
    }
    const idx = currentTrack ? activeList.findIndex((t) => t.id === currentTrack.id) : -1;
    const next = activeList[(idx + 1) % activeList.length] ?? activeList[0];
    playTrack(next);
  }, [tracks, currentTrack, playTrack, repeatMode, shuffleEnabled]);

  const prevTrack = useCallback(() => {
    const activeList = tracks.filter((t) => !t.deletedAt && !t.inPrivateVault);
    if (activeList.length === 0) return;
    const idx = currentTrack ? activeList.findIndex((t) => t.id === currentTrack.id) : 0;
    const prev = activeList[(idx - 1 + activeList.length) % activeList.length] ?? activeList[0];
    playTrack(prev);
  }, [tracks, currentTrack, playTrack]);

  useEffect(() => {
    return audioEngine.subscribeProgress((pos, dur, playing) => {
      setPositionSec(pos);
      if (currentTrack && dur > 0 && Math.abs(dur - currentTrack.durationSec) > 3) {
        setTracks((prev) =>
          prev.map((t) => (t.id === currentTrack.id ? { ...t, durationSec: Math.round(dur) } : t))
        );
      }
      if (!playing && pos === 0) {
        if (repeatMode === 'one' && currentTrack) {
          playTrack(currentTrack);
        } else if (repeatMode === 'all') {
          nextTrack();
        } else {
          setIsPlaying(false);
        }
      }
    });
  }, [currentTrack, repeatMode, playTrack, nextTrack]);

  useEffect(() => {
    if (!isPlaying || !currentTrack) return;
    const timer = setInterval(() => {
      const nativeTime = audioEngine.getCurrentNativeTime();
      if (nativeTime && audioEngine.isUsingRealStream()) {
        setPositionSec(nativeTime.currentTime);
        return;
      }
      setPositionSec((prev) => {
        const next = prev + 0.5 * eqState.playbackRate;
        return next >= currentTrack.durationSec ? 0 : next;
      });
    }, 500);
    return () => clearInterval(timer);
  }, [isPlaying, currentTrack, eqState.playbackRate]);

  useEffect(() => {
    return crossDeviceSync.subscribe((payload) => {
      setCurrentTrackId(payload.trackId);
      setPositionSec(Math.floor(payload.positionMs / 1000));
      setSettings((prev) => ({
        ...prev,
        uiStyle: payload.uiStyle,
        colorTheme: payload.colorTheme,
        dynamicCoverTheme: payload.dynamicCoverTheme,
      }));
      setLastSyncMessage(`Synced live from ${payload.senderDevice}`);
    });
  }, []);

  const togglePlayPause = useCallback(() => {
    if (!currentTrack) return;
    setIsPlaying((prev) => {
      if (prev) {
        audioEngine.pause();
        return false;
      }
      audioEngine.resume();
      if (!audioEngine.getCurrentNativeTime()) {
        audioEngine.startTrack(currentTrack);
      }
      return true;
    });
  }, [currentTrack]);

  const seekTo = useCallback(
    (sec: number) => {
      if (!currentTrack) return;
      const clamped = Math.max(0, Math.min(currentTrack.durationSec, sec));
      setPositionSec(clamped);
      audioEngine.seekTo(clamped);
    },
    [currentTrack]
  );

  const previewTrack15s = useCallback(
    (track: Track) => {
      playTrack(track);
      previewTimeoutRef.current = setTimeout(() => {
        audioEngine.pause();
        setIsPlaying(false);
      }, 15000);
    },
    [playTrack]
  );

  const toggleShuffle = useCallback(() => setShuffleEnabled((s) => !s), []);
  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'));
  }, []);

  // 8. REAL SQLite Custom Playlist CRUD
  const createPlaylist = useCallback(
    async (name: string, description = '', coverColor = '#0EA5E9'): Promise<Playlist> => {
      const cleanName = name.trim() || 'Untitled Playlist';
      const created: Playlist = {
        id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        description: description.trim(),
        coverColor,
        trackIds: [],
        createdAt: new Date().toISOString(),
      };
      setPlaylists((prev) => [created, ...prev]);
      await sonixDb.upsertPlaylist(created);
      return created;
    },
    []
  );

  const deletePlaylist = useCallback(async (playlistId: string) => {
    setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
    await sonixDb.deletePlaylist(playlistId);
  }, []);

  const addTrackToPlaylist = useCallback(
    async (track: Track, playlistId: string) => {
      mergeTracksAndCache([track], false);
      let updatedIds: string[] = [];
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          updatedIds = pl.trackIds.includes(track.id) ? pl.trackIds : [...pl.trackIds, track.id];
          return { ...pl, trackIds: updatedIds };
        })
      );
      await sonixDb.setPlaylistTracks(playlistId, updatedIds);
    },
    [mergeTracksAndCache]
  );

  const removeTrackFromPlaylist = useCallback(async (trackId: string, playlistId: string) => {
    let updatedIds: string[] = [];
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        updatedIds = pl.trackIds.filter((id) => id !== trackId);
        return { ...pl, trackIds: updatedIds };
      })
    );
    await sonixDb.setPlaylistTracks(playlistId, updatedIds);
  }, []);

  const reorderPlaylistTrack = useCallback(
    async (playlistId: string, trackId: string, direction: 'up' | 'down') => {
      let updatedIds: string[] = [];
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const arr = [...pl.trackIds];
          const idx = arr.indexOf(trackId);
          if (idx < 0) return pl;
          const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
          if (swapIdx < 0 || swapIdx >= arr.length) return pl;
          [arr[idx], arr[swapIdx]] = [arr[swapIdx], arr[idx]];
          updatedIds = arr;
          return { ...pl, trackIds: arr };
        })
      );
      if (updatedIds.length > 0) {
        await sonixDb.setPlaylistTracks(playlistId, updatedIds);
      }
    },
    []
  );

  const moveOrCopyTrack = useCallback(
    async (
      trackId: string,
      targetPlaylistId: string,
      sourcePlaylistId: string | null,
      mode: 'move' | 'copy'
    ) => {
      const toPersist: Array<{ id: string; trackIds: string[] }> = [];
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id === targetPlaylistId) {
            const nextIds = pl.trackIds.includes(trackId) ? pl.trackIds : [...pl.trackIds, trackId];
            toPersist.push({ id: pl.id, trackIds: nextIds });
            return { ...pl, trackIds: nextIds };
          }
          if (mode === 'move' && sourcePlaylistId && pl.id === sourcePlaylistId && pl.id !== targetPlaylistId) {
            const nextIds = pl.trackIds.filter((id) => id !== trackId);
            toPersist.push({ id: pl.id, trackIds: nextIds });
            return { ...pl, trackIds: nextIds };
          }
          return pl;
        })
      );
      for (const item of toPersist) {
        await sonixDb.setPlaylistTracks(item.id, item.trackIds);
      }
    },
    []
  );

  // 9. REAL SQLite Artist Following + Immediate Latest Release Check for Home Notification Bell!
  const isArtistFollowed = useCallback(
    (artistId: string) => followedArtists.some((a) => a.id === artistId),
    [followedArtists]
  );

  const toggleFollowArtist = useCallback(
    async (artistOrId: Artist | string) => {
      const artistObj =
        typeof artistOrId === 'string'
          ? artists.find((a) => a.id === artistOrId)
          : artistOrId;
      if (!artistObj) return;

      const currentlyFollowed = followedArtists.some((a) => a.id === artistObj.id);
      if (currentlyFollowed) {
        setFollowedArtists((prev) => prev.filter((a) => a.id !== artistObj.id));
        await sonixDb.removeFollowedArtist(artistObj.id);
        if (artistObj.spotifyArtistId && settings.spotifyAccessToken) {
          void syncSpotifyFollowArtist(artistObj.spotifyArtistId, settings.spotifyAccessToken, false);
        }
      } else {
        const nextArtist: Artist = { ...artistObj, followed: true };
        setFollowedArtists((prev) => [nextArtist, ...prev.filter((a) => a.id !== nextArtist.id)]);
        await sonixDb.upsertFollowedArtist(nextArtist);
        if (artistObj.spotifyArtistId && settings.spotifyAccessToken) {
          void syncSpotifyFollowArtist(artistObj.spotifyArtistId, settings.spotifyAccessToken, true);
        }
        // Immediately check latest releases for this followed artist and surface in Home Notification Bell!
        void searchSpotifyAndCatalogLive(artistObj.name, settings.spotifyAccessToken, 3).then((res) => {
          if (res.tracks.length > 0) {
            mergeTracksAndCache(res.tracks, false);
            const latest = res.tracks[0];
            setNotifications((prev) => [
              {
                id: `notif-art-${artistObj.id}-${Date.now()}`,
                title: `${artistObj.name} — ${latest.title}`,
                subtitle: `Following active • Latest release (${latest.releaseDate})`,
                artistId: artistObj.id,
                timestamp: 'Just now',
                read: false,
                type: 'release',
              },
              ...prev.slice(0, 19),
            ]);
          }
        });
      }
    },
    [artists, followedArtists, settings.spotifyAccessToken, mergeTracksAndCache]
  );

  // 10. REAL SQLite Podcast Subscription + RSS Episode Fetch + Notification Bell Check
  const isPodcastSubscribed = useCallback(
    (podcastId: string) => subscribedPodcasts.some((p) => p.id === podcastId),
    [subscribedPodcasts]
  );

  const loadPodcastEpisodes = useCallback(
    async (show: PodcastShow): Promise<Track[]> => {
      const res = await fetchPodcastEpisodesFromRss(show.feedUrl, show);
      if (res.episodes.length > 0) {
        setPodcastEpisodesByFeed((prev) => ({ ...prev, [show.feedUrl]: res.episodes }));
        mergeTracksAndCache(res.episodes.slice(0, 8), false);
      }
      return res.episodes;
    },
    [mergeTracksAndCache]
  );

  const toggleSubscribePodcast = useCallback(
    async (show: PodcastShow) => {
      const exists = subscribedPodcasts.some((p) => p.id === show.id);
      if (exists) {
        setSubscribedPodcasts((prev) => prev.filter((p) => p.id !== show.id));
        await sonixDb.removeFollowedPodcast(show.id);
      } else {
        const sub: PodcastShow = { ...show, subscribed: true, subscribedAt: new Date().toISOString() };
        setSubscribedPodcasts((prev) => [sub, ...prev.filter((p) => p.id !== sub.id)]);
        await sonixDb.upsertFollowedPodcast(sub);
        // Immediately fetch newest RSS episodes & push into Notification Bell!
        void loadPodcastEpisodes(sub).then((eps) => {
          if (eps[0]) {
            setNotifications((prev) => [
              {
                id: `notif-pod-${sub.id}-${Date.now()}`,
                title: `${sub.title}: ${eps[0].title}`,
                subtitle: `Subscribed Podcast • Newest episode (${eps[0].releaseDate})`,
                timestamp: 'Just now',
                read: false,
                type: 'podcast',
              },
              ...prev.slice(0, 19),
            ]);
          }
        });
      }
    },
    [subscribedPodcasts, loadPodcastEpisodes]
  );

  const importPodcastUrl = useCallback(
    async (url: string): Promise<{ show: PodcastShow | null; count: number }> => {
      const res = await resolveCastboxOrRssUrl(url);
      if (res.show) {
        const sub: PodcastShow = { ...res.show, subscribed: true, subscribedAt: new Date().toISOString() };
        setSubscribedPodcasts((prev) => [sub, ...prev.filter((p) => p.id !== sub.id)]);
        await sonixDb.upsertFollowedPodcast(sub);
        if (res.episodes.length > 0) {
          setPodcastEpisodesByFeed((prev) => ({ ...prev, [sub.feedUrl]: res.episodes }));
          mergeTracksAndCache(res.episodes.slice(0, 10), false);
        }
        return { show: sub, count: res.episodes.length };
      }
      return { show: null, count: 0 };
    },
    [mergeTracksAndCache]
  );

  const importPodcastOpml = useCallback(async (opmlXml: string): Promise<number> => {
    const parsed = parseOpmlPodcasts(opmlXml);
    for (const show of parsed) {
      await sonixDb.upsertFollowedPodcast(show);
    }
    if (parsed.length > 0) {
      setSubscribedPodcasts((prev) => {
        const map = new Map(prev.map((p) => [p.feedUrl, p]));
        for (const p of parsed) if (!map.has(p.feedUrl)) map.set(p.feedUrl, p);
        return Array.from(map.values());
      });
    }
    return parsed.length;
  }, []);

  const exportSubscribedOpml = useCallback(
    () => exportPodcastsToOpml(subscribedPodcasts),
    [subscribedPodcasts]
  );

  // 11. Real Local Android Music Scanner
  const scanLocalDeviceAudio = useCallback(async (): Promise<string> => {
    setIsScanningLocal(true);
    try {
      const res = await scanDeviceLocalAudio();
      setLocalScanMessage(res.message);
      if (res.tracks.length > 0) {
        mergeTracksAndCache(res.tracks, true);
      }
      return res.message;
    } finally {
      setIsScanningLocal(false);
    }
  }, [mergeTracksAndCache]);

  // 12. Real Spotify OAuth 2.0 PKCE + Library Sync
  const connectSpotifyPKCE = useCallback(
    async (clientId: string): Promise<{ ok: boolean; message: string }> => {
      const cleanId = clientId.trim();
      if (!cleanId) {
        return { ok: false, message: 'Enter your Spotify Developer App Client ID first.' };
      }
      updateSettings({ spotifyClientId: cleanId });
      try {
        const tokenData = await loginSpotifyPKCE(cleanId);
        if (!tokenData?.accessToken) {
          return { ok: false, message: 'Spotify OAuth PKCE was cancelled or failed.' };
        }
        updateSettings({
          spotifyAccessToken: tokenData.accessToken,
          oauthConnections: { ...settings.oauthConnections, spotify: true },
        });
        return { ok: true, message: 'Connected to Spotify Web API via OAuth 2.0 PKCE!' };
      } catch (err) {
        return {
          ok: false,
          message: `Spotify OAuth error: ${err instanceof Error ? err.message : 'Check redirect URI sonix://spotify-callback'}`,
        };
      }
    },
    [settings.oauthConnections, updateSettings]
  );

  const syncSpotifyAccount = useCallback(async (): Promise<string> => {
    if (!settings.spotifyAccessToken.trim()) {
      return 'Connect Spotify via OAuth PKCE or paste a Bearer token first.';
    }
    const { playlists: spPlaylists, likedTracks } = await syncSpotifyUserLibrary(settings.spotifyAccessToken);
    if (likedTracks.length > 0) {
      mergeTracksAndCache(likedTracks, true);
      setFavoriteIds((prev) => {
        const merged = Array.from(new Set([...likedTracks.map((t) => t.id), ...prev]));
        void sonixDb.setKV(KV_FAVORITES, JSON.stringify(merged));
        return merged;
      });
    }
    for (const pl of spPlaylists) {
      await sonixDb.upsertPlaylist(pl);
    }
    if (spPlaylists.length > 0) {
      setPlaylists((prev) => {
        const map = new Map(prev.map((p) => [p.id, p]));
        for (const p of spPlaylists) if (!map.has(p.id)) map.set(p.id, p);
        return Array.from(map.values());
      });
    }
    return `Synced ${spPlaylists.length} Spotify playlists & ${likedTracks.length} liked tracks!`;
  }, [settings.spotifyAccessToken, mergeTracksAndCache]);

  // 13. Real Permanent Downloads + 4-Language Offline Lyrics Auto-Translation + 4-Way Delete
  const downloadTrackOffline = useCallback(
    async (track: Track): Promise<boolean> => {
      if (!track.audioUrl) return false;
      setTracks((prev) =>
        prev.map((t) => (t.id === track.id ? { ...t, downloadProgress: 5 } : t))
      );
      const res = await downloadTrackPermanently(track, (pct) => {
        setTracks((prev) =>
          prev.map((t) => (t.id === track.id ? { ...t, downloadProgress: pct } : t))
        );
      });
      if (!res) {
        setTracks((prev) =>
          prev.map((t) => (t.id === track.id ? { ...t, downloadProgress: undefined } : t))
        );
        return false;
      }

      // Auto-translate synced lyrics into all 4 languages (EN / FA / AR / ZH) and cache in SQLite!
      let enrichedLyrics = track.lyrics;
      if (settings.autoTranslate4OnDownload && !track.isPodcast) {
        const baseLyrics =
          track.lyrics.length > 0 ? track.lyrics : await fetchLiveSyncedLyrics(track.title, track.artistName);
        if (baseLyrics.length > 0) {
          enrichedLyrics = await autoTranslateLyricsAll4Languages(track.title, track.artistName, baseLyrics);
        }
      }

      const updated: Track = {
        ...track,
        localFileUri: res.localUri,
        offlineDownloaded: true,
        downloadProgress: 100,
        lyrics: enrichedLyrics,
        lyricsLoadedFromApi: enrichedLyrics.length > 0,
      };
      setTracks((prev) => prev.map((t) => (t.id === track.id ? updated : t)));
      void sonixDb.upsertCachedTracks([updated]);
      return true;
    },
    [settings.autoTranslate4OnDownload]
  );

  const toggleOfflineDownload = useCallback(
    (trackId: string) => {
      const target = tracks.find((t) => t.id === trackId);
      if (!target) return;
      if (target.offlineDownloaded) {
        void deleteLocalDownloadFile(trackId, target.localFileUri);
        setTracks((prev) =>
          prev.map((t) =>
            t.id === trackId
              ? { ...t, offlineDownloaded: false, localFileUri: undefined, downloadProgress: undefined }
              : t
          )
        );
      } else {
        void downloadTrackOffline(target);
      }
    },
    [tracks, downloadTrackOffline]
  );

  const toggleFavorite = useCallback(
    (trackId: string) => {
      const target = tracks.find((t) => t.id === trackId);
      setFavoriteIds((prev) => {
        const willLike = !prev.includes(trackId);
        const next = willLike ? [trackId, ...prev] : prev.filter((id) => id !== trackId);
        void sonixDb.setKV(KV_FAVORITES, JSON.stringify(next)).catch(() => {});
        if (target?.spotifyId && settings.spotifyAccessToken) {
          void syncSpotifyLikeTrack(target.spotifyId, settings.spotifyAccessToken, willLike);
        }
        return next;
      });
    },
    [tracks, settings.spotifyAccessToken]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const togglePinItem = useCallback((id: string) => {
    setPinnedIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : prev.length >= 5
          ? [...prev.slice(1), id]
          : [...prev, id];
      void sonixDb.setKV(KV_PINNED, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const importTrack = useCallback(
    (track: Track) => {
      mergeTracksAndCache([track], true);
      playTrack(track);
    },
    [mergeTracksAndCache, playTrack]
  );

  const toggleKeepForever = useCallback((trackId: string) => {
    setTracks((prev) =>
      prev.map((t) => (t.id === trackId ? { ...t, keepForever: !t.keepForever } : t))
    );
  }, []);

  const togglePrivateVault = useCallback((trackId: string) => {
    setTracks((prev) =>
      prev.map((t) => (t.id === trackId ? { ...t, inPrivateVault: !t.inPrivateVault } : t))
    );
  }, []);

  const deleteTrack4Way = useCallback(
    async (trackId: string, mode: DeleteMode, playlistId?: string) => {
      const target = tracks.find((t) => t.id === trackId);
      if (target?.keepForever && mode !== 'playlist-only') return;

      if (mode === 'playlist-only' && playlistId) {
        await removeTrackFromPlaylist(trackId, playlistId);
      } else if (mode === 'offline-cache') {
        await deleteLocalDownloadFile(trackId, target?.localFileUri);
        setTracks((prev) =>
          prev.map((t) =>
            t.id === trackId
              ? { ...t, offlineDownloaded: false, localFileUri: undefined, downloadProgress: undefined }
              : t
          )
        );
      } else if (mode === 'trash-30d') {
        setTracks((prev) =>
          prev.map((t) => (t.id === trackId ? { ...t, deletedAt: Date.now() } : t))
        );
      } else if (mode === 'permanent') {
        await deleteLocalDownloadFile(trackId, target?.localFileUri);
        setTracks((prev) => prev.filter((t) => t.id !== trackId));
      }
    },
    [tracks, removeTrackFromPlaylist]
  );

  const restoreFromTrash = useCallback((trackId: string) => {
    setTracks((prev) => prev.map((t) => (t.id === trackId ? { ...t, deletedAt: null } : t)));
  }, []);

  const saveVocabWord = useCallback(
    (word: string, translation: string, lang: ContentLanguage) => {
      setVocabDeck((prev) => {
        const next: VocabItem[] = [
          {
            id: `voc-${Date.now()}`,
            word,
            translation,
            language: lang,
            trackTitle: currentTrack?.title || 'Track',
            timeSec: Math.max(0, Math.floor(positionSec)),
            savedAt: new Date().toLocaleTimeString(),
          },
          ...prev,
        ];
        void sonixDb.setKV(KV_VOCAB, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    [currentTrack?.title, positionSec]
  );

  const saveLyricQuote = useCallback(
    (text: string) => {
      setQuoteVault((prev) => {
        const next: QuoteItem[] = [
          {
            id: `qt-${Date.now()}`,
            text,
            trackTitle: currentTrack?.title || 'Track',
            artistName: currentTrack?.artistName || 'Artist',
            savedAt: new Date().toLocaleTimeString(),
          },
          ...prev,
        ];
        void sonixDb.setKV(KV_QUOTES, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    [currentTrack?.title, currentTrack?.artistName]
  );

  const addBookmark = useCallback(
    (label?: string) => {
      if (!currentTrack) return;
      const tSec = Math.max(0, Math.floor(positionSec));
      const m = Math.floor(tSec / 60);
      const s = tSec % 60;
      const item: AudioBookmark = {
        id: `bm-${Date.now()}`,
        trackId: currentTrack.id,
        timeSec: tSec,
        label: label?.trim() || `Moment ${m}:${s < 10 ? '0' : ''}${s}`,
      };
      setBookmarks((prev) => {
        const next = [item, ...prev.slice(0, 49)];
        void sonixDb.setKV(KV_BOOKMARKS, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    [currentTrack, positionSec]
  );

  const removeBookmark = useCallback((id: string) => {
    setBookmarks((prev) => {
      const next = prev.filter((b) => b.id !== id);
      void sonixDb.setKV(KV_BOOKMARKS, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const reorderQueueTrack = useCallback((trackId: string, direction: 'up' | 'down') => {
    setTracks((prev) => {
      const idx = prev.findIndex((t) => t.id === trackId);
      if (idx < 0) return prev;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
      return copy;
    });
  }, []);

  const createTimeCapsulePlaylist = useCallback(
    async (name: string, unlockDate: string, trackIds: string[]): Promise<Playlist> => {
      const created: Playlist = {
        id: `capsule-${Date.now()}`,
        name: name.trim() || 'Music Time Capsule',
        description: `Sealed until ${unlockDate}`,
        coverColor: '#A855F7',
        trackIds,
        isTimeCapsule: true,
        unlockDate,
        createdAt: new Date().toISOString(),
      };
      setPlaylists((prev) => [created, ...prev]);
      await sonixDb.upsertPlaylist(created);
      return created;
    },
    []
  );

  const mergePlaylists = useCallback(
    async (name: string, sourcePlaylistIds: string[]): Promise<Playlist> => {
      const selected = playlists.filter((p) => sourcePlaylistIds.includes(p.id));
      const mergedIds = Array.from(new Set(selected.flatMap((p) => p.trackIds)));
      const created: Playlist = {
        id: `pl-merged-${Date.now()}`,
        name: name.trim() || 'Merged Playlist',
        description: `Merged ${selected.length} playlists (${mergedIds.length} unique tracks)`,
        coverColor: '#10B981',
        trackIds: mergedIds,
        createdAt: new Date().toISOString(),
      };
      setPlaylists((prev) => [created, ...prev]);
      await sonixDb.upsertPlaylist(created);
      return created;
    },
    [playlists]
  );

  const removeDuplicateTracks = useCallback((): number => {
    let removedCount = 0;
    setTracks((prev) => {
      const seen = new Set<string>();
      const cleaned: Track[] = [];
      for (const tr of prev) {
        const key = `${tr.title.toLowerCase().trim()}::${tr.artistName.toLowerCase().trim()}`;
        if (seen.has(key)) {
          removedCount += 1;
          continue;
        }
        seen.add(key);
        cleaned.push(tr);
      }
      return cleaned;
    });
    return removedCount;
  }, []);

  // 14. Real Telegram Music Detector + Android 11+ SAF + Direct Open-With / Share Intent
  const scanTelegramMusic = useCallback(async (): Promise<string> => {
    setIsScanningTelegram(true);
    try {
      const res = await scanTelegramMusicAuto();
      setTelegramScanMessage(res.message);
      if (res.tracks.length > 0) {
        mergeTracksAndCache(res.tracks, true);
      }
      return res.message;
    } finally {
      setIsScanningTelegram(false);
    }
  }, [mergeTracksAndCache]);

  const grantTelegramSafFolder = useCallback(async (): Promise<string> => {
    setIsScanningTelegram(true);
    try {
      const res = await requestAndroid11TelegramFolderAccess();
      setTelegramScanMessage(res.message);
      if (res.tracks.length > 0) {
        mergeTracksAndCache(res.tracks, true);
      }
      return res.message;
    } finally {
      setIsScanningTelegram(false);
    }
  }, [mergeTracksAndCache]);

  useEffect(() => {
    const handleIncomingAudio = (url: string | null | undefined) => {
      if (!url) return;
      const incoming = parseIncomingSharedAudioUri(url);
      if (incoming) {
        mergeTracksAndCache([incoming], true);
        playTrack(incoming);
        setTelegramScanMessage(`Opened shared audio: ${incoming.title}`);
      }
    };
    void Linking.getInitialURL().then(handleIncomingAudio).catch(() => {});
    const sub = Linking.addEventListener('url', ({ url }) => handleIncomingAudio(url));
    return () => sub.remove();
  }, [mergeTracksAndCache, playTrack]);

  // 15. In-App GitHub Auto-Updater (`ghelicha8/sonix`)
  const checkAppUpdate = useCallback(async (silent = false): Promise<GitHubUpdateInfo | null> => {
    setCheckingUpdate(true);
    if (!silent) setUpdateStatusMsg('Checking GitHub Releases (ghelicha8/sonix)...');
    try {
      const info = await checkForGitHubReleaseUpdate();
      setUpdateInfo(info);
      setUpdateStatusMsg(
        info.hasUpdate
          ? `New version ${info.tagName} available! Tap Download & Install for seamless in-place update.`
          : `You are up to date (v${info.currentVersion} • latest ${info.tagName}).`
      );
      return info;
    } catch (err) {
      if (!silent) {
        setUpdateStatusMsg(
          `Update check failed: ${err instanceof Error ? err.message : 'Check internet or Note Shield.'}`
        );
      }
      return null;
    } finally {
      setCheckingUpdate(false);
    }
  }, []);

  const cancelAppUpdateDownload = useCallback(() => {
    updateAbortRef.current?.abort();
    updateAbortRef.current = null;
    setUpdateDownloading(false);
    setUpdateProgress(null);
    setUpdateStatusMsg('Update download cancelled.');
  }, []);

  const installAppUpdate = useCallback(async () => {
    const info = updateInfo || (await checkAppUpdate(false));
    if (!info?.apkDownloadUrl) {
      setUpdateStatusMsg('No direct .apk download URL found in the latest release yet.');
      return;
    }
    const controller = new AbortController();
    updateAbortRef.current = controller;
    setUpdateDownloading(true);
    setUpdateProgress({ percent: 0, downloadedBytes: 0, totalBytes: info.apkSizeBytes });
    setUpdateStatusMsg(`Downloading ${info.apkFileName}...`);
    try {
      const res = await downloadAndInstallAndroidApk(
        info.apkDownloadUrl,
        info.apkFileName,
        (prog) => setUpdateProgress(prog),
        controller.signal
      );
      setUpdateStatusMsg(res.message);
    } catch (err) {
      setUpdateStatusMsg(
        controller.signal.aborted
          ? 'Update download cancelled.'
          : `Download error: ${err instanceof Error ? err.message : 'Tap Retry to resume.'}`
      );
    } finally {
      setUpdateDownloading(false);
      updateAbortRef.current = null;
    }
  }, [updateInfo, checkAppUpdate]);

  useEffect(() => {
    if (!settings.autoCheckUpdates) return;
    const t = setTimeout(() => {
      void checkAppUpdate(true);
    }, 1800);
    return () => clearTimeout(t);
  }, [settings.autoCheckUpdates, checkAppUpdate]);

  const setVocalRemoverLevel = useCallback((level: number) => {
    const clamped = Math.max(0, Math.min(1, level));
    setVocalRemoverLevelState(clamped);
    audioEngine.setVocalRemover(clamped);
  }, []);

  const updateEq = useCallback((patch: Partial<AudioEqState>) => {
    setEqState((prev) => {
      const next = { ...prev, ...patch };
      audioEngine.applyEq(next);
      return next;
    });
  }, []);

  const applyEqPreset = useCallback((preset: AudioEqState['preset']) => {
    setEqState((prev) => {
      const next: AudioEqState = { ...prev, preset, bands: [...EQ_PRESETS[preset]] };
      audioEngine.applyEq(next);
      return next;
    });
  }, []);

  const setVoiceBoostEnabled = useCallback(
    (enabled: boolean) => {
      setVoiceBoostEnabledState(enabled);
      applyEqPreset(enabled ? 'Vocal Clarity' : 'Crystal Flat');
    },
    [applyEqPreset]
  );

  const toggleNoteShield = useCallback(() => setNoteShieldConnected((p) => !p), []);
  const emergencySwitchNode = useCallback(() => {
    setNoteShieldConnected(true);
    setActiveNodeIndex((prev) => (noteShieldNodes.length > 0 ? (prev + 1) % noteShieldNodes.length : 0));
  }, [noteShieldNodes.length]);
  const selectNoteShieldNode = useCallback((index: number) => {
    setActiveNodeIndex(index);
    setNoteShieldConnected(true);
  }, []);

  const handoffToDevice = useCallback(
    (deviceId: string) => {
      const device = syncedDevices.find((d) => d.id === deviceId);
      if (!device || !currentTrack) return;
      crossDeviceSync.broadcastHandoff({
        senderDevice: device.name,
        trackId: currentTrack.id,
        positionMs: Math.round(positionSec * 1000),
        isPlaying,
        uiStyle: settings.uiStyle,
        colorTheme: settings.colorTheme,
        dynamicCoverTheme: settings.dynamicCoverTheme,
        timestamp: Date.now(),
      });
      applyEqPreset(device.eqProfile);
      setSyncedDevices((prev) =>
        prev.map((d) => (d.id === deviceId ? { ...d, connected: true, lastSeenMs: Date.now() } : d))
      );
      setLastSyncMessage(
        `Handed off "${currentTrack.title}" + ${settings.uiStyle} + ${device.eqProfile} EQ to ${device.name}`
      );
    },
    [syncedDevices, currentTrack, positionSec, isPlaying, settings, applyEqPreset]
  );

  const updateDeviceProfile = useCallback((deviceId: string, patch: Partial<SyncedDevice>) => {
    setSyncedDevices((prev) => prev.map((d) => (d.id === deviceId ? { ...d, ...patch } : d)));
  }, []);

  const activeNode = noteShieldNodes[activeNodeIndex] ?? null;
  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  return (
    <SonixStoreContext.Provider
      value={{
        tracks,
        instagramTrendingTracks,
        artists,
        followedArtists,
        playlists,
        trendingPodcasts,
        subscribedPodcasts,
        podcastEpisodesByFeed,
        notifications,
        unreadNotificationCount,
        favoriteIds,
        pinnedIds,
        vocabDeck,
        quoteVault,
        bookmarks,
        liveCatalogStatus,
        isScanningLocal,
        localScanMessage,
        isScanningTelegram,
        telegramScanMessage,
        isLoadingLyrics,
        voiceBoostEnabled,
        setVoiceBoostEnabled,
        vocalRemoverLevel,
        setVocalRemoverLevel,
        updateInfo,
        checkingUpdate,
        updateDownloading,
        updateProgress,
        updateStatusMsg,
        checkAppUpdate,
        installAppUpdate,
        cancelAppUpdateDownload,
        refreshLiveCatalog,
        refreshTrendingPodcasts,
        refreshInstagramTrending,
        runLiveSearch,
        scanLocalDeviceAudio,
        scanTelegramMusic,
        grantTelegramSafFolder,
        connectSpotifyPKCE,
        syncSpotifyAccount,
        currentTrack,
        isPlaying,
        positionSec,
        shuffleEnabled,
        repeatMode,
        toggleShuffle,
        cycleRepeatMode,
        floatingLyricsOpen,
        setFloatingLyricsOpen,
        playTrack,
        togglePlayPause,
        nextTrack,
        prevTrack,
        seekTo,
        previewTrack15s,
        addBookmark,
        removeBookmark,
        reorderQueueTrack,
        playlistPickerTrack,
        openPlaylistPicker: setPlaylistPickerTrack,
        createPlaylist,
        createTimeCapsulePlaylist,
        mergePlaylists,
        removeDuplicateTracks,
        deletePlaylist,
        addTrackToPlaylist,
        removeTrackFromPlaylist,
        reorderPlaylistTrack,
        moveOrCopyTrack,
        toggleFollowArtist,
        isArtistFollowed,
        toggleSubscribePodcast,
        isPodcastSubscribed,
        loadPodcastEpisodes,
        importPodcastUrl,
        importPodcastOpml,
        exportSubscribedOpml,
        toggleFavorite,
        markAllNotificationsRead,
        togglePinItem,
        importTrack,
        downloadTrackOffline,
        toggleOfflineDownload,
        toggleKeepForever,
        togglePrivateVault,
        deleteTrack4Way,
        restoreFromTrash,
        saveVocabWord,
        saveLyricQuote,
        settings,
        updateSettings,
        eqState,
        updateEq,
        applyEqPreset,
        noteShieldConnected,
        noteShieldNodes,
        activeNodeIndex,
        activeNode,
        noteShieldScanning,
        noteShieldSourceMode,
        noteShieldFetchedSources,
        noteShieldDuplicatesRemoved,
        noteShieldLastSynced,
        toggleNoteShield,
        refreshNoteShield,
        importCustomProxyInput,
        emergencySwitchNode,
        selectNoteShieldNode,
        syncedDevices,
        lastSyncMessage,
        handoffToDevice,
        updateDeviceProfile,
        simulatedPosture,
        setSimulatedPosture,
      }}
    >
      {children}
    </SonixStoreContext.Provider>
  );
}

export function useSonixStore(): SonixStoreValue {
  const ctx = useContext(SonixStoreContext);
  if (!ctx) throw new Error('useSonixStore must be used inside SonixStoreProvider');
  return ctx;
}
