import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform } from 'react-native';
import { INITIAL_SYNCED_DEVICES } from '../data/catalog';
import { sonixDb } from '../db/sonixDatabase';
import {
  detectRegionFromLocaleSync,
  detectUserRegionLive,
  getRegionalMixSpecs,
  type RegionalAiMix,
  type RegionContext,
} from '../features/ai-discovery/locationContext';
import {
  clearResolvedStreamCache,
  isShortPreviewUrl,
  resolveFullTrackStream,
  type ResolvedFullStream,
} from '../features/aggregator/fullStreamResolver';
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
import {
  parseIncomingSharedAudioUri,
  requestAndroid11TelegramFolderAccess,
  scanTelegramMusicAuto,
} from '../features/library-storage/telegramScanner';
import {
  extractLinesFromSubscriptionText,
  fetchLiveNoteShieldNodes,
  fetchSubscriptionUrlLines,
  parseAndDeduplicateUris,
  probeLiveLatency,
} from '../features/note-shield/githubFetcher';
import { nativeNoteShield } from '../features/note-shield/singBoxConfigBuilder';
import {
  autoTranslateLyricsAll4Languages,
  fetchLiveSyncedLyrics,
  translateTextLive,
} from '../features/search-lyrics/lyricsClient';
import { fetchCompleteArtistDiscography } from '../features/search-lyrics/omnisearch';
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
  requestAllSonixStartupPermissions,
  scanDeviceLocalAudio,
} from '../services/localMediaService';
import {
  searchAllPlatformsLive,
  searchItunesMusicDirect,
  searchSoundCloudLive,
  searchSpotifyAndCatalogLive,
  searchYouTubeMusicLive,
} from '../services/platformAdapters';
import type {
  Artist,
  AudioBookmark,
  AudioEqState,
  ColorThemeId,
  ContentLanguage,
  CustomPalette,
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
  UIStyleId,
  VocabItem,
} from '../types';

const KV_SETTINGS = 'sonix.settings.v4';
const KV_FAVORITES = 'sonix.favorites.v4';
const KV_PINNED = 'sonix.pinned.v4';
const KV_VOCAB = 'sonix.vocab.v4';
const KV_QUOTES = 'sonix.quotes.v4';
const KV_BOOKMARKS = 'sonix.bookmarks.v4';
const KV_CUSTOM_PROXY_NODES = 'sonix.custom_proxy_nodes.v1';
const KV_MANUAL_REGION = 'sonix.manual_region.v1';

const VALID_UI_STYLES: UIStyleId[] = [
  'minimalism',
  'cyberpunk',
  'neumorphism',
  'retro-vintage',
  'gradient-ui',
  'liquid-ui',
  'dreamy-fantasy',
  'modern-ios',
];

const VALID_COLOR_THEMES: ColorThemeId[] = [
  'midnight-black',
  'ocean-blue',
  'electric-purple',
  'cyber-neon',
  'sunset-orange',
  'rose-pink',
  'emerald-green',
  'champagne-gold',
  'lavender-dream',
  'arctic-ice',
  'cherry-red',
  'forest-green',
  'monochrome',
  'solar-yellow',
  'deep-burgundy',
  'aurora',
];

export function migrateLegacyUIStyle(raw?: string): UIStyleId {
  if (raw && (VALID_UI_STYLES as string[]).includes(raw)) return raw as UIStyleId;
  switch (raw) {
    case 'glassmorphism':
    case 'apple-cupertino':
    case 'material-you':
      return 'modern-ios';
    case 'plasma-glow':
    case 'neo-brutalism':
      return 'cyberpunk';
    case 'claymorphism':
    case 'bento-grid':
      return 'liquid-ui';
    case 'skeuomorphic-hardware':
      return 'retro-vintage';
    case 'spatial-3d':
      return 'dreamy-fantasy';
    case 'minimal-typography':
    case 'amoled-pure':
      return 'minimalism';
    default:
      return 'modern-ios';
  }
}

export function migrateLegacyColorTheme(raw?: string): ColorThemeId {
  if (raw && (VALID_COLOR_THEMES as string[]).includes(raw)) return raw as ColorThemeId;
  switch (raw) {
    case 'crystal-neon':
    case 'cyber-violet':
      return 'cyber-neon';
    case 'obsidian-gold':
      return 'champagne-gold';
    case 'crimson-velvet':
      return 'deep-burgundy';
    case 'emerald-matrix':
      return 'emerald-green';
    case 'sunset-amber':
      return 'sunset-orange';
    case 'crisp-light':
    case 'nordic-frost':
      return 'arctic-ice';
    case 'ocean-abyss':
      return 'ocean-blue';
    case 'sakura-bloom':
      return 'rose-pink';
    case 'solar-eclipse':
      return 'solar-yellow';
    case 'tokyo-midnight':
      return 'electric-purple';
    case 'amoled-pitch':
      return 'midnight-black';
    default:
      return 'cyber-neon';
  }
}

export const DEFAULT_SETTINGS: SonixSettings = {
  uiLanguage: 'en',
  contentLanguage: 'original',
  dualLineLyrics: true,
  showPinyinRomanization: true,
  autoTranslate4OnDownload: true,

  uiStyle: 'modern-ios',
  colorTheme: 'cyber-neon',
  activeCustomPaletteId: null,
  customPalettes: [],
  themeEffects: {
    appearanceMode: 'dark',
    dynamicAccentEffects: true,
    backgroundAnimations: true,
    blurIntensity: 68,
    shadowIntensity: 55,
    cornerRadiusScale: 1.0,
    transparencyLevel: 65,
    animationIntensity: 'rich',
  },
  typography: {
    fontFamily: 'System',
    fontScale: 1.0,
    fontWeightBias: 'medium',
    textDensity: 'comfortable',
  },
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

  // Location-Aware Discovery & First-Launch Regional AI Mixes
  userRegion: RegionContext;
  setManualRegionCode: (countryCode: string) => void;
  regionalAiMixes: RegionalAiMix[];

  // Live fetching & search
  refreshLiveCatalog: () => Promise<void>;
  refreshTrendingPodcasts: () => Promise<void>;
  refreshInstagramTrending: () => Promise<void>;
  runLiveSearch: (
    query: string,
    platform?: 'all' | 'spotify' | 'youtube' | 'soundcloud' | 'castbox' | 'instagram'
  ) => Promise<{ topArtist: Artist | null; tracks: Track[]; artists: Artist[]; podcasts: PodcastShow[] }>;
  loadArtistDiscography: (artist: Artist) => Promise<{
    enrichedArtist: Artist;
    allTracks: Track[];
    topTracks: Track[];
    musicVideos: Track[];
    sourcesLoaded: string[];
  }>;
  scanLocalDeviceAudio: () => Promise<string>;
  scanTelegramMusic: () => Promise<string>;
  grantTelegramSafFolder: () => Promise<string>;
  prefetchLocalLyrics: () => Promise<string>;
  connectSpotifyPKCE: (clientId: string) => Promise<{ ok: boolean; message: string }>;
  syncSpotifyAccount: () => Promise<string>;

  // Player controls (100% bound to real TrackPlayer / audioEngine callbacks — ZERO fake timers!)
  currentTrack: Track | null;
  isPlaying: boolean;
  isBuffering: boolean;
  playbackError: string | null;
  resolvedStreamSource: ResolvedFullStream['source'] | null;
  positionSec: number;
  shuffleEnabled: boolean;
  repeatMode: RepeatMode;
  queueToast: { title: string; coverImage?: string } | null;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  floatingLyricsOpen: boolean;
  setFloatingLyricsOpen: (open: boolean) => void;
  playTrack: (track: Track) => void;
  playNextInQueue: (track: Track) => void;
  switchCurrentTrackSource: (preferred: 'youtube' | 'soundcloud' | 'local') => Promise<void>;
  autoHealCurrentTrack: () => Promise<void>;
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

  // Real SQLite Custom Playlist CRUD, Backup & Library Utilities
  createPlaylist: (name: string, description?: string, coverColor?: string, coverImage?: string) => Promise<Playlist>;
  updatePlaylistDetails: (
    playlistId: string,
    patch: { name?: string; description?: string; coverColor?: string; coverImage?: string; trackIds?: string[] }
  ) => Promise<Playlist>;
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
  exportFullSonixBackup: () => Promise<string>;
  restoreFullSonixBackup: (rawJson: string) => Promise<string>;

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

  // Settings, Theme Engine Custom Palettes & EQ
  settings: SonixSettings;
  updateSettings: (patch: Partial<SonixSettings>) => void;
  saveCustomPalette: (palette: CustomPalette, activateNow?: boolean) => void;
  deleteCustomPalette: (paletteId: string) => void;
  duplicateCustomPalette: (paletteId: string) => CustomPalette | null;
  resetThemeToDefaults: () => void;
  eqState: AudioEqState;
  updateEq: (patch: Partial<AudioEqState>) => void;
  applyEqPreset: (preset: AudioEqState['preset']) => void;

  // Note Shield (Real Android sing-box Per-App VpnService)
  noteShieldConnected: boolean;
  noteShieldConnecting: boolean;
  noteShieldStatusMsg: string | null;
  noteShieldNodes: NoteShieldNode[];
  activeNodeIndex: number;
  activeNode: NoteShieldNode | null;
  noteShieldScanning: boolean;
  noteShieldSourceMode: 'live-github' | 'offline-empty';
  noteShieldFetchedSources: string[];
  noteShieldDuplicatesRemoved: number;
  noteShieldLastSynced: string;
  toggleNoteShield: () => Promise<void>;
  refreshNoteShield: (customSubUrl?: string) => Promise<void>;
  importCustomProxyInput: (input: string) => Promise<number>;
  emergencySwitchNode: () => Promise<void>;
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
  const [isBuffering, setIsBuffering] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [resolvedStreamSource, setResolvedStreamSource] = useState<ResolvedFullStream['source'] | null>(null);
  const [positionSec, setPositionSec] = useState(0);
  const [shuffleEnabled, setShuffleEnabled] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [queueToast, setQueueToast] = useState<{ title: string; coverImage?: string } | null>(null);
  const [floatingLyricsOpen, setFloatingLyricsOpen] = useState(false);
  const [playlistPickerTrack, setPlaylistPickerTrack] = useState<Track | null>(null);

  // Location-Aware Discovery & First-Launch Regional AI Mixes
  const [manualRegionOverride, setManualRegionOverride] = useState<string>('AUTO');
  const [userRegion, setUserRegion] = useState<RegionContext>(() => detectRegionFromLocaleSync());
  const [regionalAiMixes, setRegionalAiMixes] = useState<RegionalAiMix[]>([]);

  const [settings, setSettings] = useState<SonixSettings>(DEFAULT_SETTINGS);
  const [eqState, setEqState] = useState<AudioEqState>({
    enabled: true,
    preset: 'Crystal Flat',
    bands: [...EQ_PRESETS['Crystal Flat']],
    bassBoost: 24,
    spatial3D: 30,
    playbackRate: 1.0,
  });

  // Note Shield (Honest default false — reflects real native Android sing-box VpnService status!)
  const [noteShieldConnected, setNoteShieldConnected] = useState(false);
  const [noteShieldConnecting, setNoteShieldConnecting] = useState(false);
  const [noteShieldStatusMsg, setNoteShieldStatusMsg] = useState<string | null>(null);
  const [noteShieldNodes, setNoteShieldNodes] = useState<NoteShieldNode[]>([]);
  const [customProxyNodes, setCustomProxyNodes] = useState<NoteShieldNode[]>([]);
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

  const playRequestIdRef = useRef(0);
  const failedSourcesRef = useRef<ResolvedFullStream['source'][]>([]);
  const customProxyNodesRef = useRef<NoteShieldNode[]>([]);
  const hydratedLiveRef = useRef(false);
  const startupPermsRequestedRef = useRef(false);

  useEffect(() => {
    customProxyNodesRef.current = customProxyNodes;
  }, [customProxyNodes]);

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

  // 1. Hydrate ALL persisted relational tables from SQLite on cold start (with safe legacy theme migration!)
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
          rawCustomProxies,
          rawManualRegion,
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
          sonixDb.getKV(KV_CUSTOM_PROXY_NODES),
          sonixDb.getKV(KV_MANUAL_REGION),
        ]);

        if (!active) return;
        setPlaylists(dbPlaylists);
        setFollowedArtists(dbArtists.map((a) => ({ ...a, followed: true })));
        setSubscribedPodcasts(dbPodcasts.map((p) => ({ ...p, subscribed: true })));

        if (rawSettings) {
          const parsed = JSON.parse(rawSettings) as Partial<SonixSettings>;
          setSettings((prev) => ({
            ...prev,
            ...parsed,
            uiStyle: migrateLegacyUIStyle(parsed.uiStyle),
            colorTheme: migrateLegacyColorTheme(parsed.colorTheme),
            themeEffects: { ...prev.themeEffects, ...(parsed.themeEffects || {}) },
            typography: { ...prev.typography, ...(parsed.typography || {}) },
            subtitle: { ...prev.subtitle, ...(parsed.subtitle || {}) },
            customPalettes: Array.isArray(parsed.customPalettes) ? parsed.customPalettes : prev.customPalettes,
          }));
        }
        if (rawFavs) setFavoriteIds(JSON.parse(rawFavs));
        if (rawPinned) setPinnedIds(JSON.parse(rawPinned));
        if (rawVocab) setVocabDeck(JSON.parse(rawVocab));
        if (rawQuotes) setQuoteVault(JSON.parse(rawQuotes));
        if (rawBookmarks) setBookmarks(JSON.parse(rawBookmarks));
        if (rawManualRegion) setManualRegionOverride(rawManualRegion);

        if (rawCustomProxies) {
          const parsedProxies = JSON.parse(rawCustomProxies) as NoteShieldNode[];
          if (Array.isArray(parsedProxies) && parsedProxies.length > 0) {
            customProxyNodesRef.current = parsedProxies;
            setCustomProxyNodes(parsedProxies);
            setNoteShieldNodes((prev) => {
              const seen = new Set(parsedProxies.map((n) => n.hash));
              return [...parsedProxies, ...prev.filter((n) => !seen.has(n.hash))];
            });
          }
        }

        if (dbCachedTracks.length > 0) {
          const dlMap = new Map(dbDownloads.map((d) => [d.trackId, d]));
          const restored = dbCachedTracks.map((tr) => {
            const dl = dlMap.get(tr.id);
            const sanitizedAudioUrl = isShortPreviewUrl(tr.audioUrl) ? undefined : tr.audioUrl;
            const preservedPreview = tr.previewUrl || (isShortPreviewUrl(tr.audioUrl) ? tr.audioUrl : undefined);
            return dl
              ? {
                  ...tr,
                  audioUrl: dl.localUri || sanitizedAudioUrl,
                  previewUrl: preservedPreview,
                  offlineDownloaded: true,
                  localFileUri: dl.localUri,
                  keepForever: dl.keepForever,
                }
              : { ...tr, audioUrl: sanitizedAudioUrl, previewUrl: preservedPreview };
          });
          setTracks((prev) => {
            const existing = new Set(prev.map((t) => t.id));
            return [...prev, ...restored.filter((r) => !existing.has(r.id))];
          });
        }

        // Sync real Android Note Shield VpnService status on cold launch
        const vpnStat = await nativeNoteShield.getStatus();
        if (active && vpnStat.connected) {
          setNoteShieldConnected(true);
          setNoteShieldStatusMsg(
            `sing-box ${vpnStat.libboxVersion || ''} active (${vpnStat.protocol} • ${vpnStat.nodeName})`
          );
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
        const existing = map.get(a.id);
        map.set(
          a.id,
          existing
            ? {
                ...existing,
                ...a,
                avatarImage: a.avatarImage || existing.avatarImage,
                deezerArtistId: a.deezerArtistId || existing.deezerArtistId,
                soundcloudUserId: a.soundcloudUserId || existing.soundcloudUserId,
                spotifyArtistId: a.spotifyArtistId || existing.spotifyArtistId,
                channelId: a.channelId || existing.channelId,
              }
            : a
        );
      }
      return Array.from(map.values());
    });
  }, []);

  // Offline Smart Lyrics Pre-Fetcher for Local & Telegram Songs (background non-blocking)
  const prefetchLyricsForTracks = useCallback(
    async (localList: Track[]): Promise<number> => {
      const targets = localList
        .filter(
          (t) =>
            !t.isPodcast &&
            (t.platform === 'local' || t.platform === 'telegram') &&
            (!t.lyricsLoadedFromApi || t.lyrics.length === 0)
        )
        .slice(0, 12);
      let cachedCount = 0;
      for (const tr of targets) {
        try {
          const lines = await fetchLiveSyncedLyrics(tr.title, tr.artistName);
          if (lines.length > 0) {
            const enrichedLines = settings.autoTranslate4OnDownload
              ? await autoTranslateLyricsAll4Languages(tr.title, tr.artistName, lines)
              : lines;
            const updated: Track = { ...tr, lyrics: enrichedLines, lyricsLoadedFromApi: true };
            cachedCount += 1;
            setTracks((prev) => prev.map((item) => (item.id === tr.id ? updated : item)));
            void sonixDb.upsertCachedTracks([updated]).catch(() => {});
          }
        } catch {
          // continue cleanly
        }
      }
      return cachedCount;
    },
    [settings.autoTranslate4OnDownload]
  );

  const prefetchLocalLyrics = useCallback(async (): Promise<string> => {
    const locals = tracks.filter(
      (t) => !t.deletedAt && (t.platform === 'local' || t.platform === 'telegram')
    );
    if (locals.length === 0) {
      return 'No Local or Telegram songs scanned yet. Scan device audio first.';
    }
    const fetched = await prefetchLyricsForTracks(locals);
    return fetched > 0
      ? `Pre-fetched & cached synced lyrics for ${fetched} local/Telegram songs in SQLite.`
      : `Scanned ${locals.length} local/Telegram songs — lyrics already cached or unavailable on LRCLIB.`;
  }, [tracks, prefetchLyricsForTracks]);

  // 1b. First-launch Android Runtime Permissions (Audio Storage + Notifications) + Immediate Device & Telegram Scan!
  useEffect(() => {
    if (Platform.OS === 'web' || startupPermsRequestedRef.current) return;
    startupPermsRequestedRef.current = true;
    const timer = setTimeout(() => {
      void (async () => {
        const permRes = await requestAllSonixStartupPermissions();
        if (permRes.audioGranted) {
          const scanRes = await scanDeviceLocalAudio(true);
          setLocalScanMessage(scanRes.message);
          if (scanRes.tracks.length > 0) {
            mergeTracksAndCache(scanRes.tracks, true);
            void prefetchLyricsForTracks(scanRes.tracks);
          }
        }
      })();
    }, 900);
    return () => clearTimeout(timer);
  }, [mergeTracksAndCache, prefetchLyricsForTracks]);

  // 1c. Detect User Country / Region (GPS + Timezone/Locale zero-deadlock)
  const setManualRegionCode = useCallback((countryCode: string) => {
    setManualRegionOverride(countryCode);
    void sonixDb.setKV(KV_MANUAL_REGION, countryCode).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    void detectUserRegionLive(settings.uiLanguage, manualRegionOverride).then((ctx) => {
      if (active) setUserRegion(ctx);
    });
    return () => {
      active = false;
    };
  }, [settings.uiLanguage, manualRegionOverride]);

  // 2. Hydrate REAL Top / Trending Podcasts (iTunes RSS + Persian/regional discovery — zero API key!)
  const refreshTrendingPodcasts = useCallback(async () => {
    const cc =
      settings.uiLanguage === 'fa' || userRegion.countryCode === 'IR'
        ? 'fa'
        : settings.uiLanguage === 'zh'
          ? 'cn'
          : 'us';
    const top = await fetchTopPodcastShowsLive(cc, 25);
    if (top.length > 0) {
      setTrendingPodcasts(top);
      const topRss = await fetchPodcastEpisodesFromRss(top[0].feedUrl, top[0]);
      if (topRss.episodes.length > 0) {
        setPodcastEpisodesByFeed((prev) => ({ ...prev, [top[0].feedUrl]: topRss.episodes }));
        mergeTracksAndCache(topRss.episodes.slice(0, 4), false);
      }
    } else {
      const fallbackSearch = await searchPodcastShowsLive('technology music science', 16);
      if (fallbackSearch.length > 0) setTrendingPodcasts(fallbackSearch);
    }
  }, [settings.uiLanguage, userRegion.countryCode, mergeTracksAndCache]);

  // 3. Hydrate REAL live tracks, regional AI Mixes & artists across all 4 platforms on startup!
  const refreshLiveCatalog = useCallback(async () => {
    setLiveCatalogStatus('loading');
    try {
      const specs = getRegionalMixSpecs(userRegion.countryCode);
      const isIran = userRegion.countryCode === 'IR';

      const [mixResults, scRes, itRes, ytRes] = await Promise.all([
        Promise.allSettled(
          specs.map(async (spec): Promise<RegionalAiMix> => {
            if (spec.platform === 'castbox') {
              return { ...spec, tracks: [] };
            }
            const [itM, scM, ytM] = await Promise.allSettled([
              searchItunesMusicDirect(spec.query, 6),
              spec.platform === 'soundcloud' ? searchSoundCloudLive(spec.query, 6) : Promise.resolve([]),
              spec.platform === 'youtube' ? searchYouTubeMusicLive(spec.query, 6) : Promise.resolve([]),
            ]);
            const mixTracks: Track[] = [];
            if (scM.status === 'fulfilled') mixTracks.push(...scM.value);
            if (itM.status === 'fulfilled') mixTracks.push(...itM.value.tracks);
            if (ytM.status === 'fulfilled') mixTracks.push(...ytM.value);
            return {
              ...spec,
              tracks: mixTracks.slice(0, 8),
              coverImage: mixTracks.find((t) => Boolean(t.coverImage))?.coverImage,
            };
          })
        ),
        searchSoundCloudLive(isIran ? 'Yas Persian Rap' : undefined, 8).catch(() => []),
        searchItunesMusicDirect(isIran ? 'Shadmehr Aghili' : 'The Weeknd', 8).catch(() => ({
          tracks: [],
          artists: [],
        })),
        searchYouTubeMusicLive(isIran ? 'یاس آهنگ' : 'Daft Punk music', 6).catch(() => []),
      ]);

      const incomingTracks: Track[] = [];
      const incomingArtists: Artist[] = [];
      const builtMixes: RegionalAiMix[] = [];

      for (const r of mixResults) {
        if (r.status === 'fulfilled') {
          builtMixes.push(r.value);
          incomingTracks.push(...r.value.tracks.slice(0, 4));
        }
      }

      incomingTracks.push(...scRes, ...itRes.tracks, ...ytRes);
      incomingArtists.push(...itRes.artists);

      if (builtMixes.length > 0) {
        setRegionalAiMixes(builtMixes);
      }

      if (incomingTracks.length > 0) {
        mergeTracksAndCache(incomingTracks, true);
        mergeArtists(incomingArtists);
        if (!hydratedLiveRef.current) {
          hydratedLiveRef.current = true;
          const firstFull =
            incomingTracks.find((t) => Boolean(t.audioUrl) && !isShortPreviewUrl(t.audioUrl)) ??
            incomingTracks[0];
          if (firstFull) setCurrentTrackId(firstFull.id);
        }
        setLiveCatalogStatus('live');
      } else {
        setLiveCatalogStatus('offline');
      }
    } catch {
      setLiveCatalogStatus('offline');
    }
  }, [userRegion.countryCode, mergeTracksAndCache, mergeArtists]);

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

  // 4. Unified Multi-Platform Location-First Omnisearch (4 Live Platforms + Podcasts + Local/Telegram)
  const runLiveSearch = useCallback(
    async (
      query: string,
      platform: 'all' | 'spotify' | 'youtube' | 'soundcloud' | 'castbox' | 'instagram' = 'all'
    ): Promise<{ topArtist: Artist | null; tracks: Track[]; artists: Artist[]; podcasts: PodcastShow[] }> => {
      const localTracks = tracks.filter((t) => t.platform === 'local' || t.platform === 'telegram');
      const res = await searchAllPlatformsLive(query, {
        platform,
        spotifyAccessToken: settings.spotifyAccessToken,
        localTracks,
        regionCode: userRegion.countryCode,
      });
      if (res.tracks.length > 0) mergeTracksAndCache(res.tracks, true);
      if (res.topArtist) mergeArtists([res.topArtist, ...res.artists]);
      else if (res.artists.length > 0) mergeArtists(res.artists);
      return res;
    },
    [tracks, settings.spotifyAccessToken, userRegion.countryCode, mergeTracksAndCache, mergeArtists]
  );

  // 4b. Complete Strictly-Filtered Multi-Platform Artist Discography Loader
  const loadArtistDiscography = useCallback(
    async (artist: Artist) => {
      const res = await fetchCompleteArtistDiscography(
        artist,
        settings.spotifyAccessToken,
        userRegion.countryCode
      );
      mergeArtists([res.enrichedArtist]);
      if (res.allTracks.length > 0) {
        mergeTracksAndCache(res.allTracks, false);
      }
      if (res.musicVideos.length > 0) {
        mergeTracksAndCache(res.musicVideos, false);
      }
      return res;
    },
    [settings.spotifyAccessToken, userRegion.countryCode, mergeArtists, mergeTracksAndCache]
  );

  // 5. Real LRCLIB + lyrics.ovh Synced Lyrics + SQLite Cache + Auto-Translation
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

  // 6. Real Note Shield GitHub Fetcher (preserving SQLite custom user configs at top!)
  const refreshNoteShield = useCallback(
    async (overrideUrl?: string) => {
      setNoteShieldScanning(true);
      try {
        const result = await fetchLiveNoteShieldNodes(overrideUrl ?? settings.customProxySubUrl);
        const savedUser = customProxyNodesRef.current;
        const userHashes = new Set(savedUser.map((n) => n.hash));
        const merged = [...savedUser, ...result.nodes.filter((n) => !userHashes.has(n.hash))];
        setNoteShieldNodes(merged);
        setNoteShieldSourceMode(merged.length > 0 ? 'live-github' : result.sourceMode);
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
      const next: SonixSettings = {
        ...prev,
        ...patch,
        themeEffects: patch.themeEffects ? { ...prev.themeEffects, ...patch.themeEffects } : prev.themeEffects,
        typography: patch.typography ? { ...prev.typography, ...patch.typography } : prev.typography,
        subtitle: patch.subtitle ? { ...prev.subtitle, ...patch.subtitle } : prev.subtitle,
      };
      void sonixDb.setKV(KV_SETTINGS, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  // Theme Engine Custom Palette CRUD & Reset
  const saveCustomPalette = useCallback((palette: CustomPalette, activateNow = true) => {
    setSettings((prev) => {
      const exists = prev.customPalettes.some((p) => p.id === palette.id);
      const nextPalettes = exists
        ? prev.customPalettes.map((p) => (p.id === palette.id ? palette : p))
        : [palette, ...prev.customPalettes];
      const next: SonixSettings = {
        ...prev,
        customPalettes: nextPalettes,
        activeCustomPaletteId: activateNow ? palette.id : prev.activeCustomPaletteId,
        dynamicCoverTheme: activateNow ? false : prev.dynamicCoverTheme,
      };
      void sonixDb.setKV(KV_SETTINGS, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const deleteCustomPalette = useCallback((paletteId: string) => {
    setSettings((prev) => {
      const next: SonixSettings = {
        ...prev,
        customPalettes: prev.customPalettes.filter((p) => p.id !== paletteId),
        activeCustomPaletteId: prev.activeCustomPaletteId === paletteId ? null : prev.activeCustomPaletteId,
      };
      void sonixDb.setKV(KV_SETTINGS, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const duplicateCustomPalette = useCallback(
    (paletteId: string): CustomPalette | null => {
      const found = settings.customPalettes.find((p) => p.id === paletteId);
      if (!found) return null;
      const copy: CustomPalette = {
        ...found,
        id: `custom-${Date.now()}`,
        name: `${found.name} Copy`,
        createdAt: new Date().toISOString(),
      };
      saveCustomPalette(copy, true);
      return copy;
    },
    [settings.customPalettes, saveCustomPalette]
  );

  const resetThemeToDefaults = useCallback(() => {
    updateSettings({
      uiStyle: DEFAULT_SETTINGS.uiStyle,
      colorTheme: DEFAULT_SETTINGS.colorTheme,
      activeCustomPaletteId: null,
      dynamicCoverTheme: false,
      autoThemeSchedule: false,
      highContrastMode: false,
      themeEffects: { ...DEFAULT_SETTINGS.themeEffects },
      typography: { ...DEFAULT_SETTINGS.typography },
    });
  }, [updateSettings]);

  /**
   * Bulletproof Note Shield Manual Importer:
   * Parses single/multi-line raw URIs (vless/vmess/trojan/ss/hy2/socks5/http/tg://proxy)
   * AND remote `https://` Subscription URLs (auto-decoding Base64), deduplicates via SHA-256,
   * persists to SQLite, immediately prepends to the live list, and returns exact added count!
   */
  const importCustomProxyInput = useCallback(
    async (input: string): Promise<number> => {
      const clean = input.trim();
      if (!clean) return 0;

      let rawLines: string[] = [];
      let sourceLabel = 'User Imported Config';

      if (/^https?:\/\//i.test(clean) && !clean.includes('t.me/proxy') && !/\s/.test(clean)) {
        updateSettings({ customProxySubUrl: clean });
        sourceLabel = 'Custom Subscription';
        rawLines = await fetchSubscriptionUrlLines(clean);
      } else {
        rawLines = extractLinesFromSubscriptionText(clean);
      }

      const parsed = parseAndDeduplicateUris(rawLines, sourceLabel);
      if (parsed.nodes.length === 0) return 0;

      // Immediately prepend parsed nodes so the UI updates instantly, then probe real latency in place
      const existingHashes = new Set(noteShieldNodes.map((n) => n.hash));
      const freshlyAdded = parsed.nodes.filter((n) => !existingHashes.has(n.hash));
      const toInsert = freshlyAdded.length > 0 ? freshlyAdded : parsed.nodes;

      const probed = await probeLiveLatency(toInsert);
      const updatedUserNodes = [
        ...probed,
        ...customProxyNodesRef.current.filter((old) => !probed.some((p) => p.hash === old.hash)),
      ];
      customProxyNodesRef.current = updatedUserNodes;
      setCustomProxyNodes(updatedUserNodes);
      void sonixDb.setKV(KV_CUSTOM_PROXY_NODES, JSON.stringify(updatedUserNodes)).catch(() => {});

      setNoteShieldNodes((prev) => {
        const addedHashes = new Set(probed.map((n) => n.hash));
        return [...probed, ...prev.filter((n) => !addedHashes.has(n.hash))];
      });
      setNoteShieldSourceMode('live-github');
      setActiveNodeIndex(0);
      return freshlyAdded.length > 0 ? freshlyAdded.length : probed.length;
    },
    [noteShieldNodes, updateSettings]
  );

  // 7. Full-Length Audio Engine Playback + TrackPlayer + 8-Second Auto-Failover (ZERO fake timers!)
  const startResolvedPlayback = useCallback(
    async (
      track: Track,
      options?: {
        forceRefresh?: boolean;
        skipSource?: ResolvedFullStream['source'];
        excludeSources?: ResolvedFullStream['source'][];
        preferredSource?: 'youtube' | 'soundcloud' | 'local';
        startPositionSec?: number;
        resetFailoverChain?: boolean;
      }
    ) => {
      const reqId = ++playRequestIdRef.current;
      if (options?.resetFailoverChain !== false) {
        failedSourcesRef.current = [];
      }
      audioEngine.stop();

      const startPos = options?.startPositionSec ?? 0;

      setTracks((prev) =>
        prev.some((t) => t.id === track.id)
          ? prev.map((t) => (t.id === track.id ? { ...t, playCount: t.playCount + 1 } : t))
          : [{ ...track, playCount: 1 }, ...prev]
      );
      setCurrentTrackId(track.id);
      setPositionSec(startPos);
      setIsPlaying(false);
      setIsBuffering(true);
      setPlaybackError(null);

      // Resolve true full-length audio stream (blocking 30s previews completely!)
      const resolved = await resolveFullTrackStream(track, {
        forceRefresh: options?.forceRefresh,
        skipSource: options?.skipSource,
        excludeSources: options?.excludeSources,
        preferredSource: options?.preferredSource,
      });
      if (playRequestIdRef.current !== reqId) return;

      if (!resolved?.audioUrl) {
        setIsBuffering(false);
        setIsPlaying(false);
        setResolvedStreamSource(null);
        setPlaybackError(
          'Could not load a full-length audio stream across mirrors. Try Note Shield or tap Auto-Heal.'
        );
        return;
      }

      const enriched: Track = {
        ...track,
        audioUrl: resolved.audioUrl,
        videoStreamUrl: resolved.videoStreamUrl || track.videoStreamUrl,
        youtubeId: resolved.youtubeId || track.youtubeId,
        embedUrl: resolved.embedUrl || track.embedUrl,
        soundcloudUrl: resolved.soundcloudUrl || track.soundcloudUrl,
        durationSec: resolved.durationSec && resolved.durationSec > 35 ? resolved.durationSec : track.durationSec,
      };

      setResolvedStreamSource(resolved.source);
      setTracks((prev) => prev.map((t) => (t.id === enriched.id ? enriched : t)));
      audioEngine.startTrack(enriched, resolved.audioUrl, startPos);
    },
    []
  );

  const playTrack = useCallback(
    (track: Track) => {
      void startResolvedPlayback(track, { resetFailoverChain: true });
    },
    [startResolvedPlayback]
  );

  // Instant "Play Next" Queue insertion with confirmation toast
  const playNextInQueue = useCallback(
    (track: Track) => {
      setTracks((prev) => {
        const filtered = prev.filter((t) => t.id !== track.id);
        const curIdx = currentTrackId ? filtered.findIndex((t) => t.id === currentTrackId) : -1;
        const insertAt = curIdx >= 0 ? curIdx + 1 : 0;
        const next = [...filtered];
        next.splice(insertAt, 0, track);
        return next;
      });
      void sonixDb.upsertCachedTracks([track]).catch(() => {});
      setQueueToast({ title: track.title, coverImage: track.coverImage });
      setTimeout(() => setQueueToast(null), 2100);
    },
    [currentTrackId]
  );

  // 1-Tap Cross-Platform Source Switcher preserving current timestamp!
  const switchCurrentTrackSource = useCallback(
    async (preferred: 'youtube' | 'soundcloud' | 'local') => {
      if (!currentTrack) return;
      clearResolvedStreamCache(currentTrack.id);
      await startResolvedPlayback(currentTrack, {
        forceRefresh: true,
        preferredSource: preferred,
        startPositionSec: positionSec,
        resetFailoverChain: true,
      });
    },
    [currentTrack, positionSec, startResolvedPlayback]
  );

  const autoHealCurrentTrack = useCallback(async () => {
    if (!currentTrack) return;
    clearResolvedStreamCache(currentTrack.id);
    const nextExcluded = resolvedStreamSource
      ? Array.from(new Set([...failedSourcesRef.current, resolvedStreamSource]))
      : [...failedSourcesRef.current];
    failedSourcesRef.current = nextExcluded;
    await startResolvedPlayback(currentTrack, {
      forceRefresh: true,
      excludeSources: nextExcluded,
      startPositionSec: positionSec,
      resetFailoverChain: false,
    });
  }, [currentTrack, resolvedStreamSource, positionSec, startResolvedPlayback]);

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

  // Connect Android Notification Shade / Lock Screen / Samsung Now Bar / Bluetooth remote skip buttons
  useEffect(() => {
    audioEngine.setRemoteControlHandlers({
      onNext: nextTrack,
      onPrevious: prevTrack,
    });
  }, [nextTrack, prevTrack]);

  // 100% Real Audio Engine Status Listener + Automatic 8-Second Stream Failover (NO fake timer anywhere!)
  useEffect(() => {
    return audioEngine.subscribeStatus((evt) => {
      if (!evt.isPreview) {
        setPositionSec(evt.currentTime);
        if (currentTrack && evt.duration > 35 && Math.abs(evt.duration - currentTrack.durationSec) > 3) {
          setTracks((prev) =>
            prev.map((t) => (t.id === currentTrack.id ? { ...t, durationSec: Math.round(evt.duration) } : t))
          );
        }
      }
      setIsPlaying(evt.isPlaying);
      setIsBuffering(evt.isBuffering);

      // Automatic seamless 8-second timeout / error failover across stream sources (up to 3 mirrors!)
      if (evt.timedOut && !evt.isPreview && currentTrack && !currentTrack.localFileUri) {
        const failed = resolvedStreamSource;
        if (failed && !failedSourcesRef.current.includes(failed)) {
          failedSourcesRef.current = [...failedSourcesRef.current, failed];
        }
        if (failedSourcesRef.current.length < 3) {
          setPlaybackError('Source slow/unreachable — auto-switching to next stream mirror...');
          clearResolvedStreamCache(currentTrack.id);
          void startResolvedPlayback(currentTrack, {
            forceRefresh: true,
            excludeSources: [...failedSourcesRef.current],
            startPositionSec: evt.currentTime,
            resetFailoverChain: false,
          });
          return;
        }
      }

      if (evt.error !== undefined) {
        setPlaybackError(evt.error);
      }

      if (evt.didJustFinish && !evt.isPreview) {
        if (repeatMode === 'one' && currentTrack) {
          playTrack(currentTrack);
        } else if (repeatMode === 'all') {
          nextTrack();
        } else {
          setIsPlaying(false);
        }
      }
    });
  }, [currentTrack, resolvedStreamSource, repeatMode, playTrack, nextTrack, startResolvedPlayback]);

  useEffect(() => {
    return crossDeviceSync.subscribe((payload) => {
      setCurrentTrackId(payload.trackId);
      setPositionSec(Math.floor(payload.positionMs / 1000));
      setSettings((prev) => ({
        ...prev,
        uiStyle: migrateLegacyUIStyle(payload.uiStyle),
        colorTheme: migrateLegacyColorTheme(payload.colorTheme),
        dynamicCoverTheme: payload.dynamicCoverTheme,
      }));
      setLastSyncMessage(`Synced live from ${payload.senderDevice}`);
    });
  }, []);

  const togglePlayPause = useCallback(() => {
    if (!currentTrack) return;
    if (isPlaying) {
      audioEngine.pause();
      return;
    }
    if (audioEngine.getCurrentNativeTime() && !playbackError) {
      audioEngine.resume();
    } else {
      playTrack(currentTrack);
    }
  }, [currentTrack, isPlaying, playbackError, playTrack]);

  const seekTo = useCallback(
    (sec: number) => {
      if (!currentTrack) return;
      const clamped = Math.max(0, Math.min(currentTrack.durationSec, sec));
      setPositionSec(clamped);
      audioEngine.seekTo(clamped);
    },
    [currentTrack]
  );

  // Strictly isolated 15-second Hold-to-Preview using `previewUrl` ONLY
  const previewTrack15s = useCallback(
    (track: Track) => {
      const url = track.previewUrl || track.audioUrl;
      if (url) {
        setCurrentTrackId(track.id);
        setPlaybackError(null);
        audioEngine.playPreviewUrl(url, 15);
      } else {
        playTrack(track);
      }
    },
    [playTrack]
  );

  const toggleShuffle = useCallback(() => setShuffleEnabled((s) => !s), []);
  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'));
  }, []);

  // 8. REAL SQLite Custom Playlist CRUD
  const createPlaylist = useCallback(
    async (name: string, description = '', coverColor = '#0EA5E9', coverImage?: string): Promise<Playlist> => {
      const cleanName = name.trim() || 'Untitled Playlist';
      const created: Playlist = {
        id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        description: description.trim(),
        coverColor,
        coverImage,
        trackIds: [],
        createdAt: new Date().toISOString(),
      };
      setPlaylists((prev) => [created, ...prev]);
      await sonixDb.upsertPlaylist(created);
      return created;
    },
    []
  );

  const updatePlaylistDetails = useCallback(
    async (
      playlistId: string,
      patch: { name?: string; description?: string; coverColor?: string; coverImage?: string; trackIds?: string[] }
    ): Promise<Playlist> => {
      let updated: Playlist | null = null;
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          updated = {
            ...pl,
            ...(patch.name !== undefined ? { name: patch.name.trim() || pl.name } : {}),
            ...(patch.description !== undefined ? { description: patch.description } : {}),
            ...(patch.coverColor !== undefined ? { coverColor: patch.coverColor } : {}),
            ...(patch.coverImage !== undefined ? { coverImage: patch.coverImage } : {}),
            ...(patch.trackIds !== undefined ? { trackIds: patch.trackIds } : {}),
          };
          return updated;
        })
      );
      if (updated) {
        await sonixDb.upsertPlaylist(updated);
        return updated;
      }
      return createPlaylist(patch.name || 'My Playlist', patch.description, patch.coverColor, patch.coverImage);
    },
    [createPlaylist]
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

  // One-Tap Portable `.sonixbackup` Export & Restore (Playlists + Followed Artists + Podcasts + Favorites + Custom Palettes)
  const exportFullSonixBackup = useCallback(async (): Promise<string> => {
    const playlistTrackIds = new Set(playlists.flatMap((p) => p.trackIds));
    const favSet = new Set(favoriteIds);
    const savedTracks = tracks.filter((t) => playlistTrackIds.has(t.id) || favSet.has(t.id));

    const payload = {
      format: 'sonix-backup-v1',
      appVersion: '2.3.1',
      exportedAt: new Date().toISOString(),
      playlists,
      followedArtists,
      subscribedPodcasts,
      favoriteIds,
      pinnedIds,
      bookmarks,
      customPalettes: settings.customPalettes,
      tracks: savedTracks,
    };
    const jsonText = JSON.stringify(payload, null, 2);

    if (Platform.OS === 'web') {
      try {
        await Clipboard.setStringAsync(jsonText);
      } catch {
        // ignore clipboard error
      }
      if (typeof document !== 'undefined' && typeof Blob !== 'undefined') {
        try {
          const blob = new Blob([jsonText], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `sonix-library-${new Date().toISOString().slice(0, 10)}.sonixbackup`;
          a.click();
          URL.revokeObjectURL(url);
        } catch {
          // ignore download fallback
        }
      }
      return `Exported .sonixbackup (${playlists.length} playlists, ${followedArtists.length} artists, ${favoriteIds.length} favorites) & copied to clipboard.`;
    }

    try {
      const fileName = `sonix-library-${new Date().toISOString().slice(0, 10)}.sonixbackup`;
      const backupFile = new File(Paths.cache, fileName);
      backupFile.write(jsonText);
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(backupFile.uri, {
          mimeType: 'application/json',
          dialogTitle: 'Save or Share .sonixbackup File',
        });
      }
      return `Saved & shared ${fileName} (${playlists.length} playlists, ${followedArtists.length} artists).`;
    } catch (err) {
      await Clipboard.setStringAsync(jsonText).catch(() => {});
      return `Copied .sonixbackup JSON to clipboard (${err instanceof Error ? err.message : 'share cancelled'}).`;
    }
  }, [playlists, followedArtists, subscribedPodcasts, favoriteIds, pinnedIds, bookmarks, settings.customPalettes, tracks]);

  const restoreFullSonixBackup = useCallback(
    async (rawJson: string): Promise<string> => {
      try {
        const parsed = JSON.parse(rawJson.trim()) as {
          playlists?: Playlist[];
          followedArtists?: Artist[];
          subscribedPodcasts?: PodcastShow[];
          favoriteIds?: string[];
          pinnedIds?: string[];
          bookmarks?: AudioBookmark[];
          customPalettes?: CustomPalette[];
          tracks?: Track[];
        };

        let restoredPlaylists = 0;
        let restoredArtists = 0;

        if (Array.isArray(parsed.tracks) && parsed.tracks.length > 0) {
          mergeTracksAndCache(parsed.tracks, false);
        }

        if (Array.isArray(parsed.playlists)) {
          for (const pl of parsed.playlists) {
            if (!pl?.id || !pl?.name) continue;
            await sonixDb.upsertPlaylist(pl);
            restoredPlaylists += 1;
          }
          const latestPls = await sonixDb.getPlaylists();
          setPlaylists(latestPls);
        }

        if (Array.isArray(parsed.followedArtists)) {
          for (const art of parsed.followedArtists) {
            if (!art?.id || !art?.name) continue;
            await sonixDb.upsertFollowedArtist({ ...art, followed: true });
            restoredArtists += 1;
          }
          const latestArts = await sonixDb.getFollowedArtists();
          setFollowedArtists(latestArts.map((a) => ({ ...a, followed: true })));
        }

        if (Array.isArray(parsed.subscribedPodcasts)) {
          for (const pod of parsed.subscribedPodcasts) {
            if (!pod?.id || !pod?.feedUrl) continue;
            await sonixDb.upsertFollowedPodcast({ ...pod, subscribed: true });
          }
          const latestPods = await sonixDb.getFollowedPodcasts();
          setSubscribedPodcasts(latestPods.map((p) => ({ ...p, subscribed: true })));
        }

        if (Array.isArray(parsed.favoriteIds)) {
          setFavoriteIds((prev) => {
            const merged = Array.from(new Set([...parsed.favoriteIds!, ...prev]));
            void sonixDb.setKV(KV_FAVORITES, JSON.stringify(merged)).catch(() => {});
            return merged;
          });
        }

        if (Array.isArray(parsed.bookmarks)) {
          setBookmarks(parsed.bookmarks);
          void sonixDb.setKV(KV_BOOKMARKS, JSON.stringify(parsed.bookmarks)).catch(() => {});
        }

        if (Array.isArray(parsed.customPalettes) && parsed.customPalettes.length > 0) {
          updateSettings({
            customPalettes: [
              ...parsed.customPalettes,
              ...settings.customPalettes.filter((c) => !parsed.customPalettes!.some((n) => n.id === c.id)),
            ],
          });
        }

        return `Restored ${restoredPlaylists} playlists & ${restoredArtists} followed artists from .sonixbackup!`;
      } catch (err) {
        return `Invalid .sonixbackup JSON: ${err instanceof Error ? err.message : 'parse error'}`;
      }
    },
    [mergeTracksAndCache, settings.customPalettes, updateSettings]
  );

  // REAL Android Note Shield sing-box Per-App VpnService Controls
  const connectToNodeNative = useCallback(async (node: NoteShieldNode) => {
    setNoteShieldConnecting(true);
    setNoteShieldStatusMsg(`Starting sing-box per-app tunnel (${node.protocol} -> ${node.host}:${node.port})...`);
    try {
      const status = await nativeNoteShield.connectNode(node);
      setNoteShieldConnected(Boolean(status.connected));
      setNoteShieldStatusMsg(
        status.connected
          ? `Connected via sing-box ${status.libboxVersion || ''} • Per-app tunnel (${node.protocol})`
          : status.lastError || 'Tunnel stopped.'
      );
    } catch (err) {
      setNoteShieldConnected(false);
      setNoteShieldStatusMsg(
        err instanceof Error ? err.message : 'Could not establish Note Shield VPN tunnel.'
      );
    } finally {
      setNoteShieldConnecting(false);
    }
  }, []);

  const toggleNoteShield = useCallback(async () => {
    if (noteShieldConnecting) return;
    if (noteShieldConnected) {
      setNoteShieldConnecting(true);
      try {
        await nativeNoteShield.disconnect();
        setNoteShieldConnected(false);
        setNoteShieldStatusMsg('Note Shield disconnected (Standby).');
      } finally {
        setNoteShieldConnecting(false);
      }
      return;
    }

    const chosen = noteShieldNodes[activeNodeIndex] ?? noteShieldNodes[0];
    if (!chosen) {
      setNoteShieldStatusMsg('No proxy nodes loaded yet. Sync GitHub or paste a config first.');
      return;
    }
    await connectToNodeNative(chosen);
  }, [noteShieldConnecting, noteShieldConnected, noteShieldNodes, activeNodeIndex, connectToNodeNative]);

  const emergencySwitchNode = useCallback(async () => {
    if (noteShieldNodes.length === 0) return;
    const nextIdx = (activeNodeIndex + 1) % noteShieldNodes.length;
    setActiveNodeIndex(nextIdx);
    const nextNode = noteShieldNodes[nextIdx];
    if (nextNode) {
      await connectToNodeNative(nextNode);
    }
  }, [noteShieldNodes, activeNodeIndex, connectToNodeNative]);

  const selectNoteShieldNode = useCallback(
    (index: number) => {
      setActiveNodeIndex(index);
      const chosen = noteShieldNodes[index];
      if (chosen && noteShieldConnected) {
        void connectToNodeNative(chosen);
      }
    },
    [noteShieldNodes, noteShieldConnected, connectToNodeNative]
  );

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
        userRegion,
        setManualRegionCode,
        regionalAiMixes,
        refreshLiveCatalog,
        refreshTrendingPodcasts,
        refreshInstagramTrending,
        runLiveSearch,
        loadArtistDiscography,
        scanLocalDeviceAudio,
        scanTelegramMusic,
        grantTelegramSafFolder,
        prefetchLocalLyrics,
        connectSpotifyPKCE,
        syncSpotifyAccount,
        currentTrack,
        isPlaying,
        isBuffering,
        playbackError,
        resolvedStreamSource,
        positionSec,
        shuffleEnabled,
        repeatMode,
        queueToast,
        toggleShuffle,
        cycleRepeatMode,
        floatingLyricsOpen,
        setFloatingLyricsOpen,
        playTrack,
        playNextInQueue,
        switchCurrentTrackSource,
        autoHealCurrentTrack,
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
        updatePlaylistDetails,
        createTimeCapsulePlaylist,
        mergePlaylists,
        removeDuplicateTracks,
        deletePlaylist,
        addTrackToPlaylist,
        removeTrackFromPlaylist,
        reorderPlaylistTrack,
        moveOrCopyTrack,
        exportFullSonixBackup,
        restoreFullSonixBackup,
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
        saveCustomPalette,
        deleteCustomPalette,
        duplicateCustomPalette,
        resetThemeToDefaults,
        eqState,
        updateEq,
        applyEqPreset,
        noteShieldConnected,
        noteShieldConnecting,
        noteShieldStatusMsg,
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
