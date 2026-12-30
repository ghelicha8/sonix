import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  DjTurntableIcon,
  DownloadIcon,
  MusicalNoteIcon,
  PlatformIcon,
  PlayPauseIcon,
  PlusCircleIcon,
  QueueListIcon,
  RepeatIcon,
  ShareExternalIcon,
  ShuffleIcon,
  SkipIcon,
  SlidersDspIcon,
  SparklesIcon,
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

export default function PlayerScreen() {
  const router = useRouter();
  const {
    tracks,
    currentTrack,
    isPlaying,
    positionSec,
    shuffleEnabled,
    repeatMode,
    toggleShuffle,
    cycleRepeatMode,
    playTrack,
    togglePlayPause,
    nextTrack,
    prevTrack,
    seekTo,
    favoriteIds,
    toggleFavorite,
    openPlaylistPicker,
    downloadTrackOffline,
    settings,
  } = useSonixStore();
  const { palette } = useSonixTheme();

  const hasEmbed = Boolean(
    currentTrack &&
      (currentTrack.embedUrl || currentTrack.youtubeId || currentTrack.soundcloudUrl || currentTrack.spotifyId)
  );
  const [mode, setMode] = useState<'audio' | 'video'>(
    hasEmbed && !currentTrack?.audioUrl ? 'video' : 'audio'
  );
  const [pipActive, setPipActive] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [bars, setBars] = useState<number[]>(Array(28).fill(0.35));

  const pillSlide = useRef(new Animated.Value(mode === 'audio' ? 0 : 1)).current;
  const haloAnim = useRef(new Animated.Value(0)).current;
  const phaseRef = useRef(0);

  useEffect(() => {
    if (hasEmbed && !currentTrack?.audioUrl) {
      setMode('video');
    } else if (currentTrack?.audioUrl) {
      setMode('audio');
    }
  }, [currentTrack?.id, hasEmbed, currentTrack?.audioUrl]);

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

  const fmt = (sec: number) =>
    `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

  if (!currentTrack) {
    return (
      <ModalShell title="Now Playing" subtitle="Ready for live streams">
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

  const progressRatio = positionSec / Math.max(1, currentTrack.durationSec);
  const isLiked = favoriteIds.includes(currentTrack.id);
  const queueTracks = tracks.filter((t) => !t.deletedAt && !t.inPrivateVault).slice(0, 15);

  const handleShare = async () => {
    const shareText = `Listening to "${currentTrack.title}" by ${currentTrack.artistName} on Sonix ${
      currentTrack.externalUrl || currentTrack.audioUrl || ''
    }`.trim();
    try {
      if (Platform.OS !== 'web') {
        await Share.share({ message: shareText });
      } else {
        await Clipboard.setStringAsync(shareText);
        setToast('Track share link copied to clipboard.');
        setTimeout(() => setToast(null), 2000);
      }
    } catch {
      await Clipboard.setStringAsync(shareText);
      setToast('Track share link copied to clipboard.');
      setTimeout(() => setToast(null), 2000);
    }
  };

  return (
    <ModalShell
      title="Now Playing"
      subtitle={`${currentTrack.platform.toUpperCase()} • ${currentTrack.audioUrl ? 'DIRECT AUDIO' : 'EMBED PLAYER'}`}
    >
      <ScrollView
        keyboardShouldPersistTaps="always"
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {toast && (
          <SonixCard style={{ borderColor: palette.primary }}>
            <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '800' }}>{toast}</Text>
          </SonixCard>
        )}

        {/* Sliding Audio | Video / Official Monetized Embed Pill */}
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

        {/* Centerpiece: Official YouTube / SoundCloud / Spotify Embed OR High-Res Cover Art */}
        {mode === 'video' && hasEmbed ? (
          <SonixCard elevated style={{ padding: 8 }}>
            <EmbeddedPlatformPlayer track={currentTrack} autoplay={isPlaying} height={230} />
            <View style={[styles.rowBetween, { marginTop: 10, gap: 8 }]}>
              <Text style={{ color: palette.textMuted, fontSize: 11.5, flex: 1 }} numberOfLines={1}>
                Official Artist Revenue Mode • {settings.pipDataSaverQuality}
              </Text>
              <SonixButton
                label={pipActive ? 'PiP Active' : 'Enter PiP'}
                active={pipActive}
                compact
                onPress={() => setPipActive((p) => !p)}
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
                        outputRange: [1, 1.04],
                      }),
                    },
                  ],
                },
              ]}
            >
              <TrackCoverArt track={currentTrack} size={216} radius={28} />
            </Animated.View>
          </View>
        )}

        {/* Track Title, Platform Badge, Add to Playlist & Heart */}
        <View style={styles.titleRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: palette.text, fontSize: 19, fontWeight: '900' }} numberOfLines={2}>
              {currentTrack.title}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <PlatformIcon platform={currentTrack.platform} size={15} />
              <Text style={{ color: palette.primary, fontSize: 13, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                {currentTrack.artistName} • {currentTrack.album}
              </Text>
            </View>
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

        {/* Live Waveform Seek Bar */}
        <SonixCard>
          <View style={styles.waveformRow}>
            {bars.map((val, idx) => {
              const barRatio = idx / bars.length;
              const played = barRatio <= progressRatio;
              return (
                <AnimatedPressable
                  key={idx}
                  onPress={() => seekTo(barRatio * currentTrack.durationSec)}
                  style={{ flex: 1, alignItems: 'center', justifyContent: 'center', height: 44 }}
                >
                  <View
                    style={{
                      width: 5,
                      height: Math.max(8, Math.round(val * 40)),
                      borderRadius: 4,
                      backgroundColor: played ? palette.primary : palette.border,
                    }}
                  />
                </AnimatedPressable>
              );
            })}
          </View>
          <View style={styles.rowBetween}>
            <Text style={{ color: palette.textMuted, fontSize: 11.5, fontWeight: '700' }}>{fmt(positionSec)}</Text>
            <Text style={{ color: palette.textMuted, fontSize: 11.5, fontWeight: '700' }}>{fmt(currentTrack.durationSec)}</Text>
          </View>
        </SonixCard>

        {/* Primary Transport Row: Shuffle | Prev | Play/Pause | Next | Repeat */}
        <View style={styles.transportRow}>
          <AnimatedPressable
            onPress={toggleShuffle}
            haptic
            style={[
              styles.roundIconBtn,
              {
                backgroundColor: shuffleEnabled ? palette.primary : palette.surfaceElevated,
                borderColor: shuffleEnabled ? palette.primary : palette.border,
              },
            ]}
            accessibilityLabel="Shuffle"
          >
            <ShuffleIcon size={18} color={shuffleEnabled ? palette.textOnPrimary : palette.textMuted} />
          </AnimatedPressable>

          <AnimatedPressable onPress={prevTrack} haptic style={styles.skipBtn} accessibilityLabel="Previous">
            <SkipIcon direction="prev" size={24} color={palette.text} />
          </AnimatedPressable>

          <AnimatedPressable
            onPress={togglePlayPause}
            haptic
            style={[styles.playHeroBtn, { backgroundColor: palette.primary }]}
            accessibilityLabel="Play Pause"
          >
            <PlayPauseIcon playing={isPlaying} size={28} color={palette.textOnPrimary} />
          </AnimatedPressable>

          <AnimatedPressable onPress={nextTrack} haptic style={styles.skipBtn} accessibilityLabel="Next">
            <SkipIcon direction="next" size={24} color={palette.text} />
          </AnimatedPressable>

          <AnimatedPressable
            onPress={cycleRepeatMode}
            haptic
            style={[
              styles.roundIconBtn,
              {
                backgroundColor: repeatMode !== 'off' ? palette.primary : palette.surfaceElevated,
                borderColor: repeatMode !== 'off' ? palette.primary : palette.border,
              },
            ]}
            accessibilityLabel="Repeat"
          >
            <RepeatIcon
              size={18}
              color={repeatMode !== 'off' ? palette.textOnPrimary : palette.textMuted}
              one={repeatMode === 'one'}
            />
          </AnimatedPressable>
        </View>

        {/* Quick Seek (-5s / +5s) + Primary Player Actions: Lyrics | Queue | Download | Share */}
        <View style={styles.actionGrid}>
          <SonixButton label="-5s" compact onPress={() => seekTo(positionSec - 5)} />
          <SonixButton
            label="Lyrics"
            active
            compact
            icon={<TabLyricsNoteIcon size={15} color={palette.textOnPrimary} filled />}
            onPress={() => router.push('/lyrics')}
          />
          <SonixButton
            label={`Queue (${queueTracks.length})`}
            active={queueOpen}
            compact
            icon={<QueueListIcon size={15} color={queueOpen ? palette.textOnPrimary : palette.primary} />}
            onPress={() => setQueueOpen((q) => !q)}
          />
          <SonixButton
            label={currentTrack.offlineDownloaded ? 'Saved' : 'Save'}
            active={currentTrack.offlineDownloaded}
            compact
            icon={
              <DownloadIcon
                size={14}
                color={currentTrack.offlineDownloaded ? palette.textOnPrimary : palette.primary}
              />
            }
            onPress={async () => {
              const ok = await downloadTrackOffline(currentTrack);
              setToast(ok ? 'Saved permanently offline + 4-language lyrics cached.' : 'No direct stream URL to save.');
              setTimeout(() => setToast(null), 2400);
            }}
          />
          <SonixButton
            label="Share"
            compact
            icon={<ShareExternalIcon size={14} color={palette.primary} />}
            onPress={() => void handleShare()}
          />
          <SonixButton label="+5s" compact onPress={() => seekTo(positionSec + 5)} />
        </View>

        {/* Collapsible Live Up-Next Queue */}
        {queueOpen && (
          <SonixCard style={{ borderColor: palette.primary, gap: 8 }}>
            <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 13 }}>
              Up Next Queue ({queueTracks.length})
            </Text>
            {queueTracks.map((tr) => {
              const isCur = tr.id === currentTrack.id;
              return (
                <AnimatedPressable
                  key={tr.id}
                  onPress={() => playTrack(tr)}
                  style={[
                    styles.queueRow,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: isCur ? palette.primary : palette.border,
                    },
                  ]}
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
              );
            })}
          </SonixCard>
        )}

        {/* Dedicated Studio Shortcuts */}
        <View style={styles.studioBar}>
          <SonixButton
            label="Audio Lab"
            compact
            icon={<SlidersDspIcon size={14} color={palette.primary} />}
            onPress={() => router.push('/audio-lab')}
          />
          <SonixButton
            label="DJ Studio"
            compact
            icon={<DjTurntableIcon size={14} color={palette.primary} />}
            onPress={() => router.push('/dj-studio')}
          />
          <SonixButton
            label="Story / Reel"
            compact
            icon={<VideoFilmIcon size={14} color={palette.primary} />}
            onPress={() => router.push('/story-maker')}
          />
          <SonixButton
            label="AR Visuals"
            compact
            icon={<SparklesIcon size={14} color={palette.primary} />}
            onPress={() => router.push('/ar-visualizer')}
          />
        </View>
      </ScrollView>
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    gap: 15,
    paddingBottom: 48,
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
    paddingVertical: 6,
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
    height: 46,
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
    justifyContent: 'center',
    gap: 12,
  },
  skipBtn: {
    padding: 10,
  },
  playHeroBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  queueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  studioBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
});
