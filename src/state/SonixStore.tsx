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
  fetchLiveNoteShieldNodes,
  probeLiveLatency,
} from '../services/noteShieldService';
import {
  Artist,
  AudioEqState,
  ContentLanguage,
  NoteShieldNode,
  NotificationItem,
  Playlist,
  QuoteItem,
  SonixSettings,
  SyncedDevice,
  Track,
  VocabItem,
} from '../types';

const STORAGE_KEY_SETTINGS = 'sonix.settings.v2';
const STORAGE_KEY_FAVORITES = 'sonix.favorites.v2';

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
    soundcloud: false,
    castbox: true,
  },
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
  noteShieldDuplicatesRemoved: number;
  noteShieldLastSynced: string;
  toggleNoteShield: () => void;
  refreshNoteShield: () => Promise<void>;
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
      translation: 'منشوری / 棱镜般的',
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

  const [currentTrackId, setCurrentTrackId] = useState<string>(INITIAL_TRACKS[0].id);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [positionSec, setPositionSec] = useState<number>(14);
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
  const [noteShieldDuplicatesRemoved, setNoteShieldDuplicatesRemoved] = useState<number>(0);
  const [noteShieldLastSynced, setNoteShieldLastSynced] = useState<string>('Initializing...');

  // Synced Devices
  const [syncedDevices, setSyncedDevices] = useState<SyncedDevice[]>(INITIAL_SYNCED_DEVICES);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);
  const [simulatedPosture, setSimulatedPosture] = useState<'normal' | 'flex-tabletop' | 'tv-leanback'>('normal');

  const previewTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  // Initialize Note Shield live GitHub fetch on mount
  const refreshNoteShield = useCallback(async () => {
    setNoteShieldScanning(true);
    try {
      const result = await fetchLiveNoteShieldNodes();
      const probed = await probeLiveLatency(result.nodes);
      setNoteShieldNodes(probed);
      setNoteShieldSourceMode(result.sourceMode);
      setNoteShieldDuplicatesRemoved(result.duplicatesRemoved);
      setNoteShieldLastSynced(result.lastSyncedAt);
      setActiveNodeIndex(0);
    } finally {
      setNoteShieldScanning(false);
    }
  }, []);

  useEffect(() => {
    void refreshNoteShield();
  }, [refreshNoteShield]);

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

  // Playback progress ticker
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setPositionSec((prev) => {
        const next = prev + 0.5 * eqState.playbackRate;
        if (next >= currentTrack.durationSec) {
          return 0;
        }
        return next;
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
        audioEngine.startTrack(currentTrack);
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

  const seekTo = useCallback((sec: number) => {
    setPositionSec(Math.max(0, Math.min(currentTrack.durationSec, sec)));
  }, [currentTrack.durationSec]);

  const previewTrack15s = useCallback((track: Track) => {
    playTrack(track);
    previewTimeoutRef.current = setTimeout(() => {
      audioEngine.pause();
      setIsPlaying(false);
    }, 15000);
  }, [playTrack]);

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

  const importTrack = useCallback((track: Track) => {
    setTracks((prev) => [track, ...prev]);
    playTrack(track);
  }, [playTrack]);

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

  const deleteTrack4Way = useCallback((trackId: string, mode: DeleteMode, playlistId?: string) => {
    const target = tracks.find((t) => t.id === trackId);
    if (target?.keepForever && mode !== 'playlist-only') {
      return; // Protected by Keep Forever lock
    }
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
  }, [tracks]);

  const restoreFromTrash = useCallback((trackId: string) => {
    setTracks((prev) =>
      prev.map((t) => (t.id === trackId ? { ...t, deletedAt: null } : t))
    );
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

  const value: SonixStoreValue = {
    tracks,
    artists,
    playlists,
    notifications,
    unreadNotificationCount,
    favoriteIds,
    pinnedIds,
    vocabDeck,
    quoteVault,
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
    noteShieldDuplicatesRemoved,
    noteShieldLastSynced,
    toggleNoteShield,
    refreshNoteShield,
    emergencySwitchNode,
    selectNoteShieldNode,
    syncedDevices,
    lastSyncMessage,
    handoffToDevice,
    updateDeviceProfile,
    simulatedPosture,
    setSimulatedPosture,
  };

  return <SonixStoreContext.Provider value={value}>{children}</SonixStoreContext.Provider>;
}

export function useSonixStore(): SonixStoreValue {
  const ctx = useContext(SonixStoreContext);
  if (!ctx) throw new Error('useSonixStore must be used inside SonixStoreProvider');
  return ctx;
}
