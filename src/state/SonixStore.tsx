import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  INITIAL_ARTISTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PLAYLISTS,
  INITIAL_SYNCED_DEVICES,
  INITIAL_TRACKS,
} from '../data/catalog';
import { audioEngine, EQ_PRESETS } from '../services/audioEngine';
import { crossDeviceSync } from '../services/crossDeviceSync';
import {
  extractLinesFromSubscriptionText,
  fetchLiveNoteShieldNodes,
  parseAndDeduplicateUris,
  probeLiveLatency,
} from '../services/noteShieldService';
import {
  fetchFeaturedCastboxEpisodes,
  fetchLiveSyncedLyrics,
  searchAllPlatformsLive,
  searchSoundCloudIndieLive,
  searchSpotifyAndCatalogLive,
  searchYouTubeMusicLive,
  translateTextLive,
} from '../services/platformAdapters';
import type {
  Artist,
  AudioEqState,
  ContentLanguage,
  LyricLine,
  NoteShieldNode,
  NotificationItem,
  Playlist,
  QuoteItem,
  SonixSettings,
  SyncedDevice,
  Track,
  VocabItem,
} from '../types';

const STORAGE_KEY_SETTINGS = 'sonix.settings.v3';
const STORAGE_KEY_FAVORITES = 'sonix.favorites.v3';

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
    spotify: true,
    youtube: true,
    soundcloud: true,
    castbox: true,
  },
  spotifyAccessToken: '',
  customProxySubUrl: '',
  customPodcastRssUrl: 'https://lexfridman.com/feed/podcast/',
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
};

export type DeleteMode = 'playlist-only' | 'offline-cache' | 'trash-30d' | 'permanent';

interface SonixStoreValue {
  tracks: Track[];
  artists: Artist[];
  playlists: Playlist[];
  notifications: NotificationItem[];
  unreadNotificationCount: number;
  favoriteIds: string[];
  pinnedIds: string[];
  vocabDeck: VocabItem[];
  quoteVault: QuoteItem[];
  liveCatalogStatus: 'loading' | 'live' | 'offline';
  refreshLiveCatalog: () => Promise<void>;
  runLiveSearch: (
    query: string,
    platform?: 'all' | 'spotify' | 'youtube' | 'soundcloud' | 'castbox'
  ) => Promise<Track[]>;
  isLoadingLyrics: boolean;

  currentTrack: Track;
  isPlaying: boolean;
  positionSec: number;
  floatingLyricsOpen: boolean;
  setFloatingLyricsOpen: (open: boolean) => void;
  playTrack: (track: Track) => void;
  togglePlayPause: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seekTo: (sec: number) => void;
  previewTrack15s: (track: Track) => void;

  toggleFavorite: (trackId: string) => void;
  toggleFollowArtist: (artistId: string) => void;
  markAllNotificationsRead: () => void;
  togglePinItem: (id: string) => void;
  importTrack: (track: Track) => void;
  toggleOfflineDownload: (trackId: string) => void;
  toggleKeepForever: (trackId: string) => void;
  togglePrivateVault: (trackId: string) => void;
  deleteTrack4Way: (trackId: string, mode: DeleteMode, playlistId?: string) => void;
  restoreFromTrash: (trackId: string) => void;
  moveOrCopyTrack: (trackId: string, targetPlaylistId: string, sourcePlaylistId: string | null, mode: 'move' | 'copy') => void;
  saveVocabWord: (word: string, translation: string, lang: ContentLanguage) => void;
  saveLyricQuote: (text: string) => void;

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
  noteShieldSourceMode: 'live-github' | 'offline-cache';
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
  const [tracks, setTracks] = useState<Track[]>(INITIAL_TRACKS);
  const [artists, setArtists] = useState<Artist[]>(INITIAL_ARTISTS);
  const [playlists, setPlaylists] = useState<Playlist[]>(INITIAL_PLAYLISTS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(['trk-prismatic', 'trk-golden-dunes']);
  const [pinnedIds, setPinnedIds] = useState<string[]>(['pl-crystal-nights', 'trk-prismatic', 'art-aria-nova']);
  const [vocabDeck, setVocabDeck] = useState<VocabItem[]>([
    {
      id: 'voc-1',
      word: 'Prismatic',
      translation: 'منشوری',
      language: 'fa',
      trackTitle: 'Prismatic Horizon',
      savedAt: 'Today',
    },
  ]);
  const [quoteVault, setQuoteVault] = useState<QuoteItem[]>([
    {
      id: 'qt-1',
      text: 'We are chasing prismatic horizons until the stars awake',
      trackTitle: 'Prismatic Horizon',
      artistName: 'Aria Nova',
      savedAt: 'Today',
    },
  ]);

  const [liveCatalogStatus, setLiveCatalogStatus] = useState<'loading' | 'live' | 'offline'>('loading');
  const [isLoadingLyrics, setIsLoadingLyrics] = useState<boolean>(false);

  const [currentTrackId, setCurrentTrackId] = useState<string>(INITIAL_TRACKS[0].id);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [positionSec, setPositionSec] = useState<number>(0);
  const [floatingLyricsOpen, setFloatingLyricsOpen] = useState<boolean>(false);
  const [settings, setSettings] = useState<SonixSettings>(DEFAULT_SETTINGS);
  const [eqState, setEqState] = useState<AudioEqState>({
    enabled: true,
    preset: 'Crystal Flat',
    bands: [...EQ_PRESETS['Crystal Flat']],
    bassBoost: 28,
    spatial3D: 40,
    playbackRate: 1.0,
  });

  // Note Shield state
  const [noteShieldConnected, setNoteShieldConnected] = useState<boolean>(true);
  const [noteShieldNodes, setNoteShieldNodes] = useState<NoteShieldNode[]>([]);
  const [activeNodeIndex, setActiveNodeIndex] = useState<number>(0);
  const [noteShieldScanning, setNoteShieldScanning] = useState<boolean>(false);
  const [noteShieldSourceMode, setNoteShieldSourceMode] = useState<'live-github' | 'offline-cache'>('offline-cache');
  const [noteShieldFetchedSources, setNoteShieldFetchedSources] = useState<string[]>([]);
  const [noteShieldDuplicatesRemoved, setNoteShieldDuplicatesRemoved] = useState<number>(0);
  const [noteShieldLastSynced, setNoteShieldLastSynced] = useState<string>('Syncing...');

  // Synced Devices
  const [syncedDevices, setSyncedDevices] = useState<SyncedDevice[]>(INITIAL_SYNCED_DEVICES);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);
  const [simulatedPosture, setSimulatedPosture] = useState<'normal' | 'flex-tabletop' | 'tv-leanback'>('normal');

  const previewTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydratedLiveRef = useRef<boolean>(false);

  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === currentTrackId) ?? tracks[0],
    [tracks, currentTrackId]
  );

  // Hydrate persisted settings & favorites
  useEffect(() => {
    (async () => {
      try {
        const savedSettings = await AsyncStorage.getItem(STORAGE_KEY_SETTINGS);
        if (savedSettings) {
          setSettings((prev) => ({ ...prev, ...JSON.parse(savedSettings) }));
        }
        const savedFavs = await AsyncStorage.getItem(STORAGE_KEY_FAVORITES);
        if (savedFavs) {
          setFavoriteIds(JSON.parse(savedFavs));
        }
      } catch {
        // ignore storage errors
      }
    })();
  }, []);

  // Hydrate REAL live tracks from all 4 platforms on startup (Spotify/iTunes, YouTube Music, SoundCloud/Audius, Castbox RSS)
  const refreshLiveCatalog = useCallback(async () => {
    setLiveCatalogStatus('loading');
    try {
      const [scRes, spRes, ytRes, cbRes] = await Promise.allSettled([
        searchSoundCloudIndieLive(undefined, 4),
        searchSpotifyAndCatalogLive('The Weeknd', settings.spotifyAccessToken, 4),
        searchYouTubeMusicLive('Daft Punk music', 4),
        fetchFeaturedCastboxEpisodes(settings.customPodcastRssUrl || 'https://lexfridman.com/feed/podcast/'),
      ]);

      const incoming: Track[] = [];
      if (scRes.status === 'fulfilled') incoming.push(...scRes.value);
      if (spRes.status === 'fulfilled') incoming.push(...spRes.value);
      if (ytRes.status === 'fulfilled') incoming.push(...ytRes.value);
      if (cbRes.status === 'fulfilled') incoming.push(...cbRes.value);

      if (incoming.length > 0) {
        setTracks((prev) => {
          const existingIds = new Set(prev.map((t) => t.id));
          const fresh = incoming.filter((t) => !existingIds.has(t.id));
          return [...fresh, ...prev];
        });
        // Auto-select the first real full-length streaming track if user hasn't started playing yet
        if (!hydratedLiveRef.current) {
          hydratedLiveRef.current = true;
          const firstPlayable = incoming.find((t) => Boolean(t.audioUrl)) ?? incoming[0];
          if (firstPlayable) {
            setCurrentTrackId(firstPlayable.id);
          }
        }
        setLiveCatalogStatus('live');
      } else {
        setLiveCatalogStatus('offline');
      }
    } catch {
      setLiveCatalogStatus('offline');
    }
  }, [settings.spotifyAccessToken, settings.customPodcastRssUrl]);

  useEffect(() => {
    void refreshLiveCatalog();
  }, [refreshLiveCatalog]);

  // Live 4-platform search helper
  const runLiveSearch = useCallback(
    async (
      query: string,
      platform: 'all' | 'spotify' | 'youtube' | 'soundcloud' | 'castbox' = 'all'
    ): Promise<Track[]> => {
      const found = await searchAllPlatformsLive(query, {
        platform,
        spotifyAccessToken: settings.spotifyAccessToken,
      });
      if (found.length > 0) {
        setTracks((prev) => {
          const ids = new Set(prev.map((t) => t.id));
          const additions = found.filter((t) => !ids.has(t.id));
          return [...additions, ...prev];
        });
      }
      return found;
    },
    [settings.spotifyAccessToken]
  );

  // Auto-fetch REAL timestamped synced lyrics from LRCLIB whenever currentTrack changes
  useEffect(() => {
    if (!currentTrack || currentTrack.isPodcast) return;
    if (currentTrack.lyrics.length > 0 && currentTrack.lyricsLoadedFromApi) return;
    if (currentTrack.lyrics.length > 2 && !currentTrack.id.startsWith('sp-') && !currentTrack.id.startsWith('yt-') && !currentTrack.id.startsWith('sc-')) {
      return;
    }

    let cancelled = false;
    setIsLoadingLyrics(true);
    fetchLiveSyncedLyrics(currentTrack.title, currentTrack.artistName)
      .then((lines) => {
        if (cancelled) return;
        if (lines.length > 0) {
          setTracks((prev) =>
            prev.map((t) =>
              t.id === currentTrack.id
                ? { ...t, lyrics: lines, lyricsLoadedFromApi: true }
                : t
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
  }, [currentTrack]);

  // Auto-translate active track's live LRCLIB lyrics when user sets a non-original contentLanguage in Settings
  useEffect(() => {
    const lang = settings.contentLanguage;
    if (lang === 'original' || !currentTrack || currentTrack.lyrics.length === 0) return;
    const needsTranslation = currentTrack.lyrics.some((l) => !l[lang] || l[lang].trim() === '');
    if (!needsTranslation) return;

    let cancelled = false;
    (async () => {
      const sample = currentTrack.lyrics.slice(0, 16);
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
  }, [currentTrack, settings.contentLanguage]);

  // Initialize Note Shield live GitHub fetch on mount
  const refreshNoteShield = useCallback(
    async (overrideUrl?: string) => {
      setNoteShieldScanning(true);
      try {
        const result = await fetchLiveNoteShieldNodes(overrideUrl ?? settings.customProxySubUrl);
        const probed = await probeLiveLatency(result.nodes);
        setNoteShieldNodes(probed);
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

  const importCustomProxyInput = useCallback(
    async (input: string): Promise<number> => {
      const clean = input.trim();
      if (!clean) return 0;
      if (/^https?:\/\//i.test(clean)) {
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
    [noteShieldNodes.length, refreshNoteShield]
  );

  // Listen to Cross-Device BroadcastChannel handoffs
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

  // Subscribe to real HTMLAudioElement progress events on Web
  useEffect(() => {
    return audioEngine.subscribeProgress((pos, dur, playing) => {
      setPositionSec(pos);
      if (dur > 0 && Math.abs(dur - currentTrack.durationSec) > 3) {
        setTracks((prev) =>
          prev.map((t) => (t.id === currentTrack.id ? { ...t, durationSec: Math.round(dur) } : t))
        );
      }
      if (!playing && pos === 0) {
        setIsPlaying(false);
      }
    });
  }, [currentTrack.id, currentTrack.durationSec]);

  // Fallback / Native progress ticker when playing via expo-audio or embedded player
  useEffect(() => {
    if (!isPlaying) return;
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
  }, [isPlaying, currentTrack.durationSec, eqState.playbackRate]);

  const updateSettings = useCallback((patch: Partial<SonixSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void AsyncStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const playTrack = useCallback((track: Track) => {
    if (previewTimeoutRef.current) {
      clearTimeout(previewTimeoutRef.current);
      previewTimeoutRef.current = null;
    }
    setTracks((prev) => (prev.some((t) => t.id === track.id) ? prev : [track, ...prev]));
    setCurrentTrackId(track.id);
    setPositionSec(0);
    setIsPlaying(true);
    audioEngine.startTrack(track);
  }, []);

  const togglePlayPause = useCallback(() => {
    setIsPlaying((prev) => {
      if (prev) {
        audioEngine.pause();
        return false;
      } else {
        audioEngine.resume();
        if (!audioEngine.getCurrentNativeTime()) {
          audioEngine.startTrack(currentTrack);
        }
        return true;
      }
    });
  }, [currentTrack]);

  const nextTrack = useCallback(() => {
    const activeList = tracks.filter((t) => !t.deletedAt && !t.inPrivateVault);
    const idx = activeList.findIndex((t) => t.id === currentTrack.id);
    const next = activeList[(idx + 1) % activeList.length] ?? tracks[0];
    playTrack(next);
  }, [tracks, currentTrack, playTrack]);

  const prevTrack = useCallback(() => {
    const activeList = tracks.filter((t) => !t.deletedAt && !t.inPrivateVault);
    const idx = activeList.findIndex((t) => t.id === currentTrack.id);
    const prev = activeList[(idx - 1 + activeList.length) % activeList.length] ?? tracks[0];
    playTrack(prev);
  }, [tracks, currentTrack, playTrack]);

  const seekTo = useCallback(
    (sec: number) => {
      const clamped = Math.max(0, Math.min(currentTrack.durationSec, sec));
      setPositionSec(clamped);
      audioEngine.seekTo(clamped);
    },
    [currentTrack.durationSec]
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

  const toggleFavorite = useCallback((trackId: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(trackId)
        ? prev.filter((id) => id !== trackId)
        : [trackId, ...prev];
      void AsyncStorage.setItem(STORAGE_KEY_FAVORITES, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const toggleFollowArtist = useCallback((artistId: string) => {
    setArtists((prev) =>
      prev.map((a) => (a.id === artistId ? { ...a, followed: !a.followed } : a))
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const togglePinItem = useCallback((id: string) => {
    setPinnedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 5) return [...prev.slice(1), id];
      return [...prev, id];
    });
  }, []);

  const importTrack = useCallback(
    (track: Track) => {
      setTracks((prev) => [track, ...prev]);
      playTrack(track);
    },
    [playTrack]
  );

  const toggleOfflineDownload = useCallback((trackId: string) => {
    setTracks((prev) =>
      prev.map((t) => (t.id === trackId ? { ...t, offlineDownloaded: !t.offlineDownloaded } : t))
    );
  }, []);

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
    (trackId: string, mode: DeleteMode, playlistId?: string) => {
      const target = tracks.find((t) => t.id === trackId);
      if (target?.keepForever && mode !== 'playlist-only') return;
      if (mode === 'playlist-only' && playlistId) {
        setPlaylists((prev) =>
          prev.map((pl) =>
            pl.id === playlistId
              ? { ...pl, trackIds: pl.trackIds.filter((id) => id !== trackId) }
              : pl
          )
        );
      } else if (mode === 'offline-cache') {
        setTracks((prev) =>
          prev.map((t) => (t.id === trackId ? { ...t, offlineDownloaded: false } : t))
        );
      } else if (mode === 'trash-30d') {
        setTracks((prev) =>
          prev.map((t) => (t.id === trackId ? { ...t, deletedAt: Date.now() } : t))
        );
      } else if (mode === 'permanent') {
        setTracks((prev) => prev.filter((t) => t.id !== trackId));
      }
    },
    [tracks]
  );

  const restoreFromTrash = useCallback((trackId: string) => {
    setTracks((prev) => prev.map((t) => (t.id === trackId ? { ...t, deletedAt: null } : t)));
  }, []);

  const moveOrCopyTrack = useCallback(
    (trackId: string, targetPlaylistId: string, sourcePlaylistId: string | null, mode: 'move' | 'copy') => {
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id === targetPlaylistId && !pl.trackIds.includes(trackId)) {
            return { ...pl, trackIds: [...pl.trackIds, trackId] };
          }
          if (mode === 'move' && sourcePlaylistId && pl.id === sourcePlaylistId && pl.id !== targetPlaylistId) {
            return { ...pl, trackIds: pl.trackIds.filter((id) => id !== trackId) };
          }
          return pl;
        })
      );
    },
    []
  );

  const saveVocabWord = useCallback(
    (word: string, translation: string, lang: ContentLanguage) => {
      setVocabDeck((prev) => [
        {
          id: `voc-${Date.now()}`,
          word,
          translation,
          language: lang,
          trackTitle: currentTrack.title,
          savedAt: new Date().toLocaleTimeString(),
        },
        ...prev,
      ]);
    },
    [currentTrack.title]
  );

  const saveLyricQuote = useCallback(
    (text: string) => {
      setQuoteVault((prev) => [
        {
          id: `qt-${Date.now()}`,
          text,
          trackTitle: currentTrack.title,
          artistName: currentTrack.artistName,
          savedAt: new Date().toLocaleTimeString(),
        },
        ...prev,
      ]);
    },
    [currentTrack.title, currentTrack.artistName]
  );

  const updateEq = useCallback((patch: Partial<AudioEqState>) => {
    setEqState((prev) => {
      const next = { ...prev, ...patch };
      audioEngine.applyEq(next);
      return next;
    });
  }, []);

  const applyEqPreset = useCallback((preset: AudioEqState['preset']) => {
    setEqState((prev) => {
      const next: AudioEqState = {
        ...prev,
        preset,
        bands: [...EQ_PRESETS[preset]],
      };
      audioEngine.applyEq(next);
      return next;
    });
  }, []);

  const toggleNoteShield = useCallback(() => {
    setNoteShieldConnected((prev) => !prev);
  }, []);

  const emergencySwitchNode = useCallback(() => {
    setNoteShieldConnected(true);
    setActiveNodeIndex((prev) =>
      noteShieldNodes.length > 0 ? (prev + 1) % noteShieldNodes.length : 0
    );
  }, [noteShieldNodes.length]);

  const selectNoteShieldNode = useCallback((index: number) => {
    setActiveNodeIndex(index);
    setNoteShieldConnected(true);
  }, []);

  const handoffToDevice = useCallback(
    (deviceId: string) => {
      const device = syncedDevices.find((d) => d.id === deviceId);
      if (!device) return;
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
    setSyncedDevices((prev) =>
      prev.map((d) => (d.id === deviceId ? { ...d, ...patch } : d))
    );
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
        artists,
        playlists,
        notifications,
        unreadNotificationCount,
        favoriteIds,
        pinnedIds,
        vocabDeck,
        quoteVault,
        liveCatalogStatus,
        refreshLiveCatalog,
        runLiveSearch,
        isLoadingLyrics,
        currentTrack,
        isPlaying,
        positionSec,
        floatingLyricsOpen,
        setFloatingLyricsOpen,
        playTrack,
        togglePlayPause,
        nextTrack,
        prevTrack,
        seekTo,
        previewTrack15s,
        toggleFavorite,
        toggleFollowArtist,
        markAllNotificationsRead,
        togglePinItem,
        importTrack,
        toggleOfflineDownload,
        toggleKeepForever,
        togglePrivateVault,
        deleteTrack4Way,
        restoreFromTrash,
        moveOrCopyTrack,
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
