export type UIStyleId =
  | 'minimalism'
  | 'cyberpunk'
  | 'neumorphism'
  | 'retro-vintage'
  | 'gradient-ui'
  | 'liquid-ui'
  | 'dreamy-fantasy'
  | 'modern-ios';

export type ColorThemeId =
  | 'midnight-black'
  | 'ocean-blue'
  | 'electric-purple'
  | 'cyber-neon'
  | 'sunset-orange'
  | 'rose-pink'
  | 'emerald-green'
  | 'champagne-gold'
  | 'lavender-dream'
  | 'arctic-ice'
  | 'cherry-red'
  | 'forest-green'
  | 'monochrome'
  | 'solar-yellow'
  | 'deep-burgundy'
  | 'aurora';

export type AppearanceMode = 'dark' | 'light' | 'system';

export type GradientDirection = 'diagonal' | 'vertical' | 'horizontal';

export interface CustomPalette {
  id: string;
  name: string;
  isDark: boolean;
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  gradientStart: string;
  gradientEnd: string;
  gradientDirection: GradientDirection;
  createdAt: string;
}

export interface ThemeEffectsSettings {
  appearanceMode: AppearanceMode;
  dynamicAccentEffects: boolean;
  backgroundAnimations: boolean;
  blurIntensity: number; // 0-100
  shadowIntensity: number; // 0-100
  cornerRadiusScale: number; // 0.5-1.5
  transparencyLevel: number; // 0-100
  animationIntensity: 'off' | 'subtle' | 'rich';
}

export interface TypographySettings {
  fontFamily: 'System' | 'Serif' | 'Monospace';
  fontScale: number; // 0.9 - 1.15
  fontWeightBias: 'regular' | 'medium' | 'bold';
  textDensity: 'compact' | 'comfortable' | 'spacious';
}

export type UILanguage = 'en' | 'fa' | 'ar' | 'zh';
export type ContentLanguage = 'original' | 'en' | 'fa' | 'ar' | 'zh';

export type PlatformSource =
  | 'spotify'
  | 'youtube'
  | 'soundcloud'
  | 'castbox'
  | 'telegram'
  | 'instagram'
  | 'local'
  | 'dj-set'
  | 'time-capsule';

export type LibraryFilter =
  | 'offline'
  | 'telegram'
  | 'favorites'
  | 'all'
  | 'spotify'
  | 'youtube'
  | 'soundcloud'
  | 'castbox'
  | 'dj-sets'
  | 'time-capsules';

export type PreviewViewportMode = 'mobile' | 'desktop';

export interface ThemePalette {
  id: ColorThemeId | 'dynamic-cover' | string;
  name: string;
  subtitle: string;
  isDark: boolean;
  background: string;
  backgroundSecondary: string;
  surface: string;
  surfaceElevated: string;
  surfaceGlass: string;
  primary: string;
  primaryHover: string;
  secondary: string;
  accent: string;
  text: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textOnPrimary: string;
  border: string;
  divider: string;
  glow: string;
  shadow: string;
  overlay: string;
  playerBackground: string;
  navigationBackground: string;
  gradientStart: string;
  gradientEnd: string;
  gradientDirection?: GradientDirection;
  auroraA: string;
  auroraB: string;
  auroraC: string;
  danger: string;
  error: string;
  success: string;
  warning: string;
}

export interface LyricLine {
  timeSec: number;
  original: string;
  en: string;
  fa: string;
  ar: string;
  zh: string;
  pinyin?: string;
}

export interface Track {
  id: string;
  title: string;
  artistId: string;
  artistName: string;
  album: string;
  durationSec: number;
  bpm: number;
  genre: string;
  platform: PlatformSource;
  coverColors: [string, string, string];
  coverImage?: string;
  youtubeId?: string;
  channelId?: string;
  spotifyId?: string;
  deezerTrackId?: string;
  deezerArtistId?: string;
  soundcloudUrl?: string;
  soundcloudTrackId?: string;
  soundcloudTranscodingUrl?: string;
  embedUrl?: string;
  externalUrl?: string;
  /** ONLY full-length stream URLs (never 30s preview clips!). */
  audioUrl?: string;
  /** Strictly for 15s/30s Hold-to-Preview ONLY. */
  previewUrl?: string;
  videoStreamUrl?: string;
  localFileUri?: string;
  feedUrl?: string;
  description?: string;
  chapters?: Array<{ title: string; timeSec: number }>;
  offlineDownloaded: boolean;
  downloadProgress?: number;
  keepForever: boolean;
  inPrivateVault: boolean;
  deletedAt?: number | null;
  playCount: number;
  hasVideo: boolean;
  isStudioOnly?: boolean;
  isPodcast?: boolean;
  releaseDate: string;
  lyrics: LyricLine[];
  lyricsLoadedFromApi?: boolean;
}

export interface PodcastShow {
  id: string;
  title: string;
  author: string;
  artworkUrl?: string;
  feedUrl: string;
  genre: string;
  trackCount: number;
  description?: string;
  subscribed: boolean;
  subscribedAt?: string;
  coverColors: [string, string, string];
}

export interface Artist {
  id: string;
  name: string;
  handle: string;
  isPodcastCreator: boolean;
  platformPrimary: PlatformSource;
  avatarColors: [string, string];
  avatarImage?: string;
  initials: string;
  bio: string;
  monthlyListeners: string;
  region: string;
  followed: boolean;
  channelId?: string;
  spotifyArtistId?: string;
  deezerArtistId?: string;
  soundcloudUserId?: string;
  feedUrl?: string;
  dnaGenres: { label: string; weight: number }[];
  liveEvents: { id: string; city: string; date: string; venue: string; liveNow?: boolean }[];
  fanCovers: { id: string; creator: string; title: string; likes: number; duration: string }[];
  directSupportUrl: string;
  upcomingRelease?: {
    title: string;
    releaseTimestamp: number;
  };
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  coverColor?: string;
  coverImage?: string;
  trackIds: string[];
  isTimeCapsule?: boolean;
  unlockDate?: string;
  pinned?: boolean;
  createdAt?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  subtitle: string;
  artistId?: string;
  timestamp: string;
  read: boolean;
  type: 'release' | 'podcast' | 'live' | 'sync';
}

export interface VocabItem {
  id: string;
  word: string;
  translation: string;
  language: ContentLanguage;
  trackTitle: string;
  timeSec?: number;
  savedAt: string;
}

export interface AudioBookmark {
  id: string;
  trackId: string;
  timeSec: number;
  label: string;
}

export interface QuoteItem {
  id: string;
  text: string;
  trackTitle: string;
  artistName: string;
  savedAt: string;
}

export interface NoteShieldNode {
  id: string;
  hash: string;
  name: string;
  protocol: 'VLESS' | 'VMess' | 'Trojan' | 'Shadowsocks' | 'Hysteria2' | 'WireGuard' | 'SOCKS5' | 'HTTP' | 'MTProto';
  host: string;
  port: number;
  country: string;
  /** Measured real RTT in ms, or -1 if unreachable/timeout. */
  pingMs: number;
  rawUri: string;
  sourceFile: string;
  verified: boolean;
}

export type RepeatMode = 'off' | 'all' | 'one';

export interface SubtitleSettings {
  fontFamily: 'System' | 'Serif' | 'Monospace';
  fontSize: number;
  color: string;
  bgOpacity: number;
  syncOffsetSec: number;
}

export interface SonixSettings {
  // A. Languages & Offline Auto-Translation
  uiLanguage: UILanguage;
  contentLanguage: ContentLanguage;
  dualLineLyrics: boolean;
  showPinyinRomanization: boolean;
  autoTranslate4OnDownload: boolean;

  // B. Complete Multi-Style Theme Engine (8 Styles + 16 Palettes + Custom Palettes + Effects + Typography)
  uiStyle: UIStyleId;
  colorTheme: ColorThemeId;
  activeCustomPaletteId: string | null;
  customPalettes: CustomPalette[];
  themeEffects: ThemeEffectsSettings;
  typography: TypographySettings;
  dynamicCoverTheme: boolean;
  autoThemeSchedule: boolean;
  appIconVariant: 'crystal-3d' | 'monochrome' | 'obsidian-gold' | 'cyber-neon';
  highContrastMode: boolean;
  batterySaverMode: boolean;
  oneHandMode: boolean;
  materialYouSync: boolean;

  // C. Accounts & Artist Monetization
  zeroLoginMode: boolean;
  googleConnected: boolean;
  oauthConnections: {
    spotify: boolean;
    youtube: boolean;
    soundcloud: boolean;
    castbox: boolean;
  };
  spotifyClientId: string;
  spotifyAccessToken: string;
  customProxySubUrl: string;
  customPodcastRssUrl: string;
  revenuePriorityMode: 'artist-first' | 'balanced' | 'direct-tip';
  activeSupportIndicator: boolean;

  // D. Player, Video PiP & Subtitles
  videoPlaybackMode: 'resizable-pip' | 'background-lockscreen';
  pipDataSaverQuality: '360p' | '480p' | '1080p';
  subtitle: SubtitleSettings;
  airGestures: boolean;
  volumeKeyTrackSkip: boolean;

  // E. Storage, Downloads, Privacy & Health
  permanentStorageDefault: boolean;
  storageLocation: 'internal' | 'sd-card' | 'custom-folder';
  dataSaver: boolean;
  audioCodecOptimizer: 'opus-160' | 'aac-256' | 'flac-lossless';
  weeklyAutoBackup: boolean;
  zeroTrackerShield: boolean;
  zeroBloatEngine: boolean;
  hearingHealthGuard: boolean;
  hearingMaxDb: number;

  // Viewport Preview & In-App Updates
  previewViewport: PreviewViewportMode;
  autoCheckUpdates: boolean;
}

export interface AudioEqState {
  enabled: boolean;
  preset: 'Crystal Flat' | 'Deep Bass' | 'Vocal Clarity' | 'Club DJ' | 'Studio Master';
  bands: number[]; // 10 bands (-12 to +12 dB)
  bassBoost: number; // 0-100
  spatial3D: number; // 0-100
  playbackRate: number; // 0.5 - 2.0
}

export interface SyncedDevice {
  id: string;
  name: string;
  formFactor: 'phone' | 'foldable' | 'tablet' | 'tv' | 'auto' | 'wear';
  androidVersion: string;
  ipAddress: string;
  connected: boolean;
  eqProfile: AudioEqState['preset'];
  dpiDensity: 'compact' | 'comfortable' | 'expanded';
  refreshCapHz: 60 | 90 | 120;
  lastSeenMs: number;
}
