import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BoltIcon,
  CloseIcon,
  DjTurntableIcon,
  DownloadIcon,
  LockIcon,
  MoreDotsIcon,
  MusicalNoteIcon,
  PlatformIcon,
  PlayPauseIcon,
  PlusCircleIcon,
  QueueListIcon,
  RefreshIcon,
  RepeatIcon,
  ShareExternalIcon,
  ShuffleIcon,
  SkipIcon,
  SlidersDspIcon,
  SparklesIcon,
  StarIcon,
  TabLyricsNoteIcon,
  VideoFilmIcon,
} from '../src/components/icons/MusicalNoteIcons';
import { ModalShell } from '../src/components/layout/ModalShell';
import { EmbeddedPlatformPlayer } from '../src/components/player/EmbeddedPlatformPlayer';
import { AnimatedPressable } from '../src/components/ui/AnimatedPressable';
import {
  HeartBeatButton,
  SonixButton,
  SonixCard,
  TrackCoverArt,
} from '../src/components/ui/SonixPrimitives';
import { audioEngine } from '../src/services/audioEngine';
import { useSonixStore } from '../src/state/SonixStore';
import { useSonixTheme } from '../src/theme/ThemeContext';

/**
 * Clean, Uncluttered Flagship Now Playing Screen (v2.3.0):
 * - Always defaults to Full-Length Audio Mode (zero forced YouTube Embed Error 153!).
 * - Real Buffering Spinner (`isBuffering`) + Inline Error + 1-Tap `Auto-Heal Source` banner.
 * - Single Symmetrical Transport Row: `Shuffle | -5s | Prev | Play/Pause | Next | +5s | Repeat`.
 * - Clean 5-Icon Action Dock: `Lyrics | Audio Lab | Queue | Save | More (⋯)`.
 * - Sleek Slide-Up `More (⋯)` Bottom Sheet holding secondary studio/utility tools.
 * - Full Dynamic Bottom Safe-Area Insets (`Math.max(insets.bottom, 24) + 36`) for Samsung Android nav bars!
 */
export default function PlayerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    tracks,
    currentTrack,
    isPlaying,
    isBuffering,
    playbackError,
    resolvedStreamSource,
    positionSec,
    shuffleEnabled,
    repeatMode,
    toggleShuffle,
    cycleRepeatMode,
    playTrack,
    switchCurrentTrackSource,
    autoHealCurrentTrack,
    togglePlayPause,
    nextTrack,
    prevTrack,
    seekTo,
    favoriteIds,
    toggleFavorite,
    openPlaylistPicker,
    downloadTrackOffline,
    bookmarks,
    addBookmark,
    removeBookmark,
    reorderQueueTrack,
    settings,
  } = useSonixStore();
  const { palette } = useSonixTheme();

  const hasVideoOption = Boolean(currentTrack && !currentTrack.isPodcast);
  // ALWAYS default to Audio Mode — Video / Live is strictly opt-in!
  const [mode, setMode] = useState<'audio' | 'video'>('audio');
  const [pipActive, setPipActive] = useState(false);
  const [cinemaAspect, setCinemaAspect] = useState<'16:9' | '21:9' | 'fill'>('16:9');
  const [specialMode, setSpecialMode] = useState<'normal' | 'car' | 'standby' | 'pocket'>('normal');
  const [queueOpen, setQueueOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [bars, setBars] = useState<number[]>(Array(28).fill(0.35));

  const pillSlide = useRef(new Animated.Value(0)).current;
  const haloAnim = useRef(new Animated.Value(0)).current;
  const phaseRef = useRef(0);

  useEffect(() => {
    Animated.spring(pillSlide, {
      toValue: mode === 'audio' ? 0 : 1,
      friction: 7,
      tension: 180,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [mode, pillSlide]);

  useEffect(() => {
    const id = setInterval(() => {
      phaseRef.current += 1;
      setBars(audioEngine.getSpectrumBars(28, phaseRef.current));
    }, settings.batterySaverMode ? 450 : 110);
    return () => clearInterval(id);
  }, [settings.batterySaverMode]);

  useEffect(() => {
    if (!isPlaying || settings.batterySaverMode) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(haloAnim, { toValue: 1, duration: 1000, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(haloAnim, { toValue: 0, duration: 1000, useNativeDriver: Platform.OS !== 'web' }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isPlaying, settings.batterySaverMode, haloAnim]);

  const fmt = (sec: number) => {
    const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
    return `${Math.floor(safe / 60)}:${String(Math.floor(safe % 60)).padStart(2, '0')}`;
  };

  const showToast = (msg: string, ms = 2200) => {
    setToast(msg);
    setTimeout(() => setToast(null), ms);
  };

  if (!currentTrack) {
    return (
      <ModalShell title="Now Playing" subtitle="Ready for full-length streams">
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
          <MusicalNoteIcon size={36} color={palette.primary} />
          <Text style={{ color: palette.text, fontWeight: '900', fontSize: 16 }}>
            No active track selected
          </Text>
          <SonixButton label="Browse Live Search" active onPress={() => router.replace('/search')} />
        </View>
      </ModalShell>
    );
  }

  const progressRatio = Math.max(0, Math.min(1, positionSec / Math.max(1, currentTrack.durationSec)));
  const isLiked = favoriteIds.includes(currentTrack.id);
  const queueTracks = tracks.filter((t) => !t.deletedAt && !t.inPrivateVault).slice(0, 15);
  const trackBookmarks = bookmarks.filter((b) => b.trackId === currentTrack.id);

  const sourceBadgeLabel = resolvedStreamSource
    ? resolvedStreamSource.toUpperCase().replace(/-/g, ' ')
    : currentTrack.localFileUri
      ? 'LOCAL OFFLINE'
      : 'FULL STREAM';

  const activeSourceKey: 'youtube' | 'soundcloud' | 'local' =
    resolvedStreamSource === 'local' || Boolean(currentTrack.localFileUri)
      ? 'local'
      : resolvedStreamSource === 'soundcloud-v2'
        ? 'soundcloud'
        : 'youtube';

  const handleShare = async () => {
    const shareText = `Listening to "${currentTrack.title}" by ${currentTrack.artistName} on Sonix ${
      currentTrack.externalUrl || currentTrack.audioUrl || ''
    }`.trim();
    try {
      if (Platform.OS !== 'web') {
        await Share.share({ message: shareText });
      } else {
        await Clipboard.setStringAsync(shareText);
        showToast('Track share link copied to clipboard.');
      }
    } catch {
      await Clipboard.setStringAsync(shareText);
      showToast('Track share link copied to clipboard.');
    }
  };

  if (specialMode === 'pocket') {
    return (
      <ModalShell title="Pocket Touch Lock" subtitle="Accidental touch guard active">
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 16 }}>
          <TrackCoverArt track={currentTrack} size={130} radius={24} />
          <Text style={{ color: palette.text, fontSize: 18, fontWeight: '900', textAlign: 'center' }}>
            {currentTrack.title}
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 12.5, textAlign: 'center' }}>
            Screen touch controls are locked for pocket / workout carry.
          </Text>
          <SonixButton label="Unlock Player" active onPress={() => setSpecialMode('normal')} />
        </View>
      </ModalShell>
    );
  }

  if (specialMode === 'car' || specialMode === 'standby') {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return (
      <ModalShell
        title={specialMode === 'car' ? 'Car Mode (Android Auto)' : 'StandBy Desk Clock'}
        subtitle={currentTrack.artistName}
      >
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 18 }}>
          {specialMode === 'standby' && (
            <Text style={{ color: palette.primary, fontSize: 54, fontWeight: '900', letterSpacing: 2 }}>
              {nowTime}
            </Text>
          )}
          <TrackCoverArt track={currentTrack} size={specialMode === 'car' ? 160 : 120} radius={24} />
          <Text style={{ color: palette.text, fontSize: 22, fontWeight: '900', textAlign: 'center' }} numberOfLines={2}>
            {currentTrack.title}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
            <SonixButton label="Prev" onPress={prevTrack} />
            <SonixButton label={isPlaying ? 'Pause' : 'Play'} active onPress={togglePlayPause} />
            <SonixButton label="Next" onPress={nextTrack} />
          </View>
          <SonixButton label="Exit Mode" compact onPress={() => setSpecialMode('normal')} />
        </View>
      </ModalShell>
    );
  }

  const bottomSafePad = Math.max(insets.bottom, 24) + 36;

  return (
    <ModalShell
      title="Now Playing"
      subtitle={`${currentTrack.platform.toUpperCase()} • ${isBuffering ? 'BUFFERING...' : sourceBadgeLabel}`}
    >
      <ScrollView
        keyboardShouldPersistTaps="always"
        contentContainerStyle={[styles.container, { paddingBottom: bottomSafePad }]}
        showsVerticalScrollIndicator={false}
      >
        {toast && (
          <SonixCard style={{ borderColor: palette.primary }}>
            <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '800' }}>{toast}</Text>
          </SonixCard>
        )}

        {/* Smart 1-Tap Cross-Platform Source Switcher (preserves current timestamp!) */}
        {!currentTrack.isPodcast && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
            <Text style={{ color: palette.textMuted, fontSize: 10.5, fontWeight: '800' }}>Source:</Text>
            {(
              [
                { key: 'youtube', label: 'YouTube' },
                { key: 'soundcloud', label: 'SoundCloud' },
                ...(currentTrack.localFileUri ? [{ key: 'local', label: 'Local' }] : []),
              ] as Array<{ key: 'youtube' | 'soundcloud' | 'local'; label: string }>
            ).map((src) => {
              const selected = activeSourceKey === src.key;
              return (
                <AnimatedPressable
                  key={src.key}
                  onPress={() => {
                    showToast(`Switching stream to ${src.label} at ${fmt(positionSec)}...`);
                    void switchCurrentTrackSource(src.key);
                  }}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: selected ? palette.primary : palette.border,
                    backgroundColor: selected ? palette.primary : palette.surfaceElevated,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '800',
                      color: selected ? palette.textOnPrimary : palette.text,
                    }}
                  >
                    {src.label}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>
        )}

        {/* Honest Playback Error + 1-Tap Auto-Heal Banner (ZERO silent fake ticking!) */}
        {playbackError && (
          <SonixCard elevated style={{ borderColor: palette.danger, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <BoltIcon size={16} color={palette.danger} />
              <Text style={{ color: palette.text, fontSize: 12.5, fontWeight: '800', flex: 1 }}>
                {playbackError}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <SonixButton
                label="Auto-Heal / Try Another Source"
                active
                compact
                icon={<RefreshIcon size={13} color={palette.textOnPrimary} />}
                onPress={() => void autoHealCurrentTrack()}
                style={{ flex: 1 }}
              />
              {hasVideoOption && (
                <SonixButton
                  label="Try Video"
                  compact
                  onPress={() => setMode('video')}
                />
              )}
            </View>
          </SonixCard>
        )}

        {/* Clean Sliding Audio | Video / Live Mode Selector */}
        <View style={[styles.modePillWrap, { backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}>
          <Animated.View
            style={[
              styles.modePillSlider,
              {
                backgroundColor: palette.primary,
                transform: [
                  {
                    translateX: pillSlide.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, 118],
                    }),
                  },
                ],
              },
            ]}
          />
          <AnimatedPressable onPress={() => setMode('audio')} style={styles.modeTab}>
            <MusicalNoteIcon size={14} color={mode === 'audio' ? palette.textOnPrimary : palette.text} />
            <Text style={{ color: mode === 'audio' ? palette.textOnPrimary : palette.text, fontWeight: '900', fontSize: 12.5 }}>
              Audio
            </Text>
          </AnimatedPressable>
          <AnimatedPressable onPress={() => setMode('video')} style={styles.modeTab}>
            <VideoFilmIcon size={14} color={mode === 'video' ? palette.textOnPrimary : palette.text} />
            <Text style={{ color: mode === 'video' ? palette.textOnPrimary : palette.text, fontWeight: '900', fontSize: 12.5 }}>
              Video / Live
            </Text>
          </AnimatedPressable>
        </View>

        {/* Centerpiece: High-Res Album Art OR Direct Native Video (Zero Error 152-4!) */}
        {mode === 'video' && hasVideoOption ? (
          <SonixCard elevated style={{ padding: 8 }}>
            <EmbeddedPlatformPlayer
              track={currentTrack}
              autoplay={isPlaying}
              aspectMode={cinemaAspect}
              pipEnabled={pipActive}
              height={cinemaAspect === '21:9' ? 175 : cinemaAspect === 'fill' ? 275 : 228}
              onFallbackAudioMode={() => setMode('audio')}
            />
            <View style={[styles.rowBetween, { marginTop: 10, gap: 6, flexWrap: 'wrap' }]}>
              <Text style={{ color: palette.textMuted, fontSize: 11, flex: 1 }} numberOfLines={1}>
                Direct Native HD Video • {settings.pipDataSaverQuality}
              </Text>
              {(['16:9', '21:9', 'fill'] as const).map((ratio) => (
                <SonixButton
                  key={ratio}
                  label={ratio === 'fill' ? 'Fill' : ratio}
                  active={cinemaAspect === ratio}
                  compact
                  onPress={() => setCinemaAspect(ratio)}
                />
              ))}
              <SonixButton
                label={pipActive ? 'PiP ON' : 'PiP'}
                active={pipActive}
                compact
                onPress={() => {
                  setPipActive((p) => !p);
                  showToast(!pipActive ? 'Android PiP armed — minimize app to float video.' : 'PiP disabled.');
                }}
              />
            </View>
          </SonixCard>
        ) : (
          <View style={styles.coverStage}>
            <Animated.View
              style={[
                styles.haloRing,
                {
                  borderColor: palette.primary,
                  transform: [
                    {
                      scale: haloAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [1, 1.035],
                      }),
                    },
                  ],
                },
              ]}
            >
              <TrackCoverArt track={currentTrack} size={228} radius={28} />
            </Animated.View>
          </View>
        )}

        {/* Track Title, Artist Link, Add to Playlist & Heart */}
        <View style={styles.titleRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: palette.text, fontSize: 20, fontWeight: '900' }} numberOfLines={2}>
              {currentTrack.title}
            </Text>
            <AnimatedPressable
              onPress={() => {
                if (currentTrack.artistId) router.push(`/artist/${currentTrack.artistId}`);
              }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}
            >
              <PlatformIcon platform={currentTrack.platform} size={15} />
              <Text style={{ color: palette.primary, fontSize: 13.5, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                {currentTrack.artistName} • {currentTrack.album}
              </Text>
            </AnimatedPressable>
          </View>
          <AnimatedPressable
            onPress={() => openPlaylistPicker(currentTrack)}
            haptic
            style={[styles.roundIconBtn, { backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}
            accessibilityLabel="Add to Playlist"
          >
            <PlusCircleIcon size={20} color={palette.primary} />
          </AnimatedPressable>
          <HeartBeatButton
            liked={isLiked}
            onPress={() => toggleFavorite(currentTrack.id)}
            size={26}
          />
        </View>

        {/* Clean Interactive Waveform Seek Bar */}
        <SonixCard>
          <View style={styles.waveformRow}>
            {bars.map((val, idx) => {
              const barRatio = idx / bars.length;
              const played = barRatio <= progressRatio;
              return (
                <AnimatedPressable
                  key={idx}
                  onPress={() => seekTo(barRatio * currentTrack.durationSec)}
                  style={{ flex: 1, alignItems: 'center', justifyContent: 'center', height: 42 }}
                >
                  <View
                    style={{
                      width: 5,
                      height: Math.max(8, Math.round(val * 38)),
                      borderRadius: 4,
                      backgroundColor: played ? palette.primary : palette.border,
                    }}
                  />
                </AnimatedPressable>
              );
            })}
          </View>
          <View style={styles.rowBetween}>
            <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '700' }}>
              {isBuffering ? 'Loading...' : fmt(positionSec)}
            </Text>
            <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '700' }}>
              {sourceBadgeLabel}
            </Text>
            <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '700' }}>
              {fmt(currentTrack.durationSec)}
            </Text>
          </View>
        </SonixCard>

        {/* 1) SINGLE SYMMETRICAL TRANSPORT ROW: Shuffle | -5s | Prev | Play/Pause (Spinner) | Next | +5s | Repeat */}
        <View style={styles.transportRow}>
          <AnimatedPressable
            onPress={toggleShuffle}
            haptic
            style={[
              styles.smallRoundBtn,
              {
                backgroundColor: shuffleEnabled ? palette.primary : palette.surfaceElevated,
                borderColor: shuffleEnabled ? palette.primary : palette.border,
              },
            ]}
            accessibilityLabel="Shuffle"
          >
            <ShuffleIcon size={16} color={shuffleEnabled ? palette.textOnPrimary : palette.textMuted} />
          </AnimatedPressable>

          <AnimatedPressable
            onPress={() => seekTo(positionSec - 5)}
            haptic
            style={[styles.seekChip, { backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}
            accessibilityLabel="Rewind 5 seconds"
          >
            <Text style={{ color: palette.text, fontSize: 11.5, fontWeight: '800' }}>-5s</Text>
          </AnimatedPressable>

          <AnimatedPressable onPress={prevTrack} haptic style={styles.skipBtn} accessibilityLabel="Previous">
            <SkipIcon direction="prev" size={23} color={palette.text} />
          </AnimatedPressable>

          <AnimatedPressable
            onPress={togglePlayPause}
            haptic
            style={[styles.playHeroBtn, { backgroundColor: palette.primary }]}
            accessibilityLabel="Play Pause"
          >
            {isBuffering ? (
              <View style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}>
                <ActivityIndicator size="small" color="#0F172A" />
              </View>
            ) : (
              <PlayPauseIcon playing={isPlaying} size={28} color={palette.textOnPrimary} />
            )}
          </AnimatedPressable>

          <AnimatedPressable onPress={nextTrack} haptic style={styles.skipBtn} accessibilityLabel="Next">
            <SkipIcon direction="next" size={23} color={palette.text} />
          </AnimatedPressable>

          <AnimatedPressable
            onPress={() => seekTo(positionSec + 5)}
            haptic
            style={[styles.seekChip, { backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}
            accessibilityLabel="Forward 5 seconds"
          >
            <Text style={{ color: palette.text, fontSize: 11.5, fontWeight: '800' }}>+5s</Text>
          </AnimatedPressable>

          <AnimatedPressable
            onPress={cycleRepeatMode}
            haptic
            style={[
              styles.smallRoundBtn,
              {
                backgroundColor: repeatMode !== 'off' ? palette.primary : palette.surfaceElevated,
                borderColor: repeatMode !== 'off' ? palette.primary : palette.border,
              },
            ]}
            accessibilityLabel="Repeat"
          >
            <RepeatIcon
              size={16}
              color={repeatMode !== 'off' ? palette.textOnPrimary : palette.textMuted}
              one={repeatMode === 'one'}
            />
          </AnimatedPressable>
        </View>

        {/* 2) CLEAN 5-ICON ACTION DOCK: Lyrics | Audio Lab | Queue | Save | More (⋯) */}
        <View style={[styles.dockRow, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <AnimatedPressable onPress={() => router.push('/lyrics')} haptic style={styles.dockItem}>
            <TabLyricsNoteIcon size={20} color={palette.primary} filled />
            <Text style={[styles.dockLabel, { color: palette.text }]}>Lyrics</Text>
          </AnimatedPressable>

          <AnimatedPressable onPress={() => router.push('/audio-lab')} haptic style={styles.dockItem}>
            <SlidersDspIcon size={20} color={palette.primary} />
            <Text style={[styles.dockLabel, { color: palette.text }]}>Audio Lab</Text>
          </AnimatedPressable>

          <AnimatedPressable onPress={() => setQueueOpen((q) => !q)} haptic style={styles.dockItem}>
            <QueueListIcon size={20} color={queueOpen ? palette.accent : palette.primary} />
            <Text style={[styles.dockLabel, { color: queueOpen ? palette.primary : palette.text }]}>
              Queue
            </Text>
          </AnimatedPressable>

          <AnimatedPressable
            onPress={async () => {
              showToast('Downloading full track offline...');
              const ok = await downloadTrackOffline(currentTrack);
              showToast(ok ? 'Saved permanently offline + 4-lang lyrics cached.' : 'Could not resolve download stream.');
            }}
            haptic
            style={styles.dockItem}
          >
            <DownloadIcon size={20} color={currentTrack.offlineDownloaded ? palette.success : palette.primary} />
            <Text style={[styles.dockLabel, { color: currentTrack.offlineDownloaded ? palette.success : palette.text }]}>
              {currentTrack.offlineDownloaded ? 'Saved' : 'Save'}
            </Text>
          </AnimatedPressable>

          <AnimatedPressable
            onPress={() => setMoreSheetOpen(true)}
            haptic
            style={styles.dockItem}
            accessibilityLabel="More Tools"
          >
            <MoreDotsIcon size={20} color={palette.primary} />
            <Text style={[styles.dockLabel, { color: palette.text }]}>More</Text>
          </AnimatedPressable>
        </View>

        {/* Saved Timestamp Bookmarks (shown only if bookmarks exist for this track) */}
        {trackBookmarks.length > 0 && (
          <SonixCard style={{ gap: 8 }}>
            <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 12 }}>
              Timestamp Bookmarks ({trackBookmarks.length})
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {trackBookmarks.map((bm) => (
                <SonixButton
                  key={bm.id}
                  label={bm.label}
                  compact
                  onPress={() => seekTo(bm.timeSec)}
                  onLongPress={() => removeBookmark(bm.id)}
                />
              ))}
            </View>
          </SonixCard>
        )}

        {/* Collapsible Up-Next Queue */}
        {queueOpen && (
          <SonixCard style={{ borderColor: palette.primary, gap: 8 }}>
            <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 13 }}>
              Up Next Queue ({queueTracks.length})
            </Text>
            {queueTracks.map((tr) => {
              const isCur = tr.id === currentTrack.id;
              return (
                <View
                  key={tr.id}
                  style={[
                    styles.queueRow,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: isCur ? palette.primary : palette.border,
                    },
                  ]}
                >
                  <AnimatedPressable
                    onPress={() => playTrack(tr)}
                    style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 }}
                  >
                    <TrackCoverArt track={tr} size={36} radius={8} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ color: isCur ? palette.primary : palette.text, fontWeight: '800', fontSize: 12.5 }} numberOfLines={1}>
                        {tr.title}
                      </Text>
                      <Text style={{ color: palette.textMuted, fontSize: 11 }} numberOfLines={1}>
                        {tr.artistName} • {tr.platform.toUpperCase()}
                      </Text>
                    </View>
                  </AnimatedPressable>
                  <SonixButton label="Up" compact onPress={() => reorderQueueTrack(tr.id, 'up')} />
                  <SonixButton label="Dn" compact onPress={() => reorderQueueTrack(tr.id, 'down')} />
                </View>
              );
            })}
          </SonixCard>
        )}
      </ScrollView>

      {/* 3) SLEEK SLIDE-UP MORE (⋯) BOTTOM SHEET */}
      <Modal
        visible={moreSheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setMoreSheetOpen(false)}
      >
        <View style={[styles.sheetOverlay, { backgroundColor: palette.overlay }]}>
          <Pressable style={{ flex: 1 }} onPress={() => setMoreSheetOpen(false)} />
          <View
            style={[
              styles.sheetBody,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                paddingBottom: Math.max(insets.bottom, 24) + 20,
              },
            ]}
          >
            <View style={[styles.sheetHandle, { backgroundColor: palette.border }]} />
            <View style={[styles.rowBetween, { marginBottom: 14 }]}>
              <Text style={{ color: palette.text, fontSize: 16, fontWeight: '900' }}>
                Player Tools & Studios
              </Text>
              <Pressable onPress={() => setMoreSheetOpen(false)} style={{ padding: 6 }}>
                <CloseIcon size={18} color={palette.textMuted} />
              </Pressable>
            </View>

            <View style={styles.sheetGrid}>
              <SheetActionTile
                label="DJ Studio"
                icon={<DjTurntableIcon size={18} color={palette.primary} />}
                palette={palette}
                onPress={() => {
                  setMoreSheetOpen(false);
                  router.push('/dj-studio');
                }}
              />
              <SheetActionTile
                label="Story / Reel"
                icon={<VideoFilmIcon size={18} color={palette.primary} />}
                palette={palette}
                onPress={() => {
                  setMoreSheetOpen(false);
                  router.push('/story-maker');
                }}
              />
              <SheetActionTile
                label="AR Visuals"
                icon={<SparklesIcon size={18} color={palette.primary} />}
                palette={palette}
                onPress={() => {
                  setMoreSheetOpen(false);
                  router.push('/ar-visualizer');
                }}
              />
              <SheetActionTile
                label="Car Mode"
                icon={<BoltIcon size={18} color={palette.primary} />}
                palette={palette}
                onPress={() => {
                  setMoreSheetOpen(false);
                  setSpecialMode('car');
                }}
              />
              <SheetActionTile
                label="StandBy"
                icon={<StarIcon size={18} color={palette.primary} />}
                palette={palette}
                onPress={() => {
                  setMoreSheetOpen(false);
                  setSpecialMode('standby');
                }}
              />
              <SheetActionTile
                label="Pocket Lock"
                icon={<LockIcon size={18} color={palette.primary} />}
                palette={palette}
                onPress={() => {
                  setMoreSheetOpen(false);
                  setSpecialMode('pocket');
                }}
              />
              <SheetActionTile
                label="+ Bookmark"
                icon={<PlusCircleIcon size={18} color={palette.primary} />}
                palette={palette}
                onPress={() => {
                  addBookmark();
                  setMoreSheetOpen(false);
                  showToast(`Saved timestamp bookmark at ${fmt(positionSec)}.`);
                }}
              />
              <SheetActionTile
                label="Share"
                icon={<ShareExternalIcon size={18} color={palette.primary} />}
                palette={palette}
                onPress={() => {
                  setMoreSheetOpen(false);
                  void handleShare();
                }}
              />
              <SheetActionTile
                label="Auto-Heal"
                icon={<RefreshIcon size={18} color={palette.success} />}
                palette={palette}
                onPress={() => {
                  setMoreSheetOpen(false);
                  void autoHealCurrentTrack();
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ModalShell>
  );
}

function SheetActionTile({
  label,
  icon,
  palette,
  onPress,
}: {
  label: string;
  icon: React.ReactNode;
  palette: ReturnType<typeof useSonixTheme>['palette'];
  onPress: () => void;
}) {
  return (
    <AnimatedPressable
      onPress={onPress}
      haptic
      style={[
        styles.sheetTile,
        { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
      ]}
    >
      {icon}
      <Text style={{ color: palette.text, fontSize: 12, fontWeight: '800' }} numberOfLines={1}>
        {label}
      </Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    gap: 16,
  },
  modePillWrap: {
    flexDirection: 'row',
    alignSelf: 'center',
    borderRadius: 999,
    borderWidth: 1,
    padding: 4,
    width: 244,
    position: 'relative',
  },
  modePillSlider: {
    position: 'absolute',
    top: 4,
    left: 4,
    width: 118,
    height: 32,
    borderRadius: 999,
  },
  modeTab: {
    width: 118,
    height: 32,
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  coverStage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  haloRing: {
    padding: 10,
    borderRadius: 36,
    borderWidth: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  roundIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waveformRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    height: 44,
    marginBottom: 6,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    gap: 4,
  },
  smallRoundBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seekChip: {
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  skipBtn: {
    padding: 8,
  },
  playHeroBtn: {
    width: 66,
    height: 66,
    borderRadius: 33,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderWidth: 1,
    borderRadius: 20,
    paddingVertical: 11,
    paddingHorizontal: 6,
  },
  dockItem: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minWidth: 58,
  },
  dockLabel: {
    fontSize: 11,
    fontWeight: '800',
  },
  queueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetBody: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  sheetHandle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  sheetTile: {
    width: '30.8%',
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
});
