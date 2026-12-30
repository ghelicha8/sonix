import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  DjTurntableIcon,
  MusicalNoteIcon,
  PlatformIcon,
  PlayPauseIcon,
  SkipIcon,
  SlidersDspIcon,
  SparklesIcon,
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
    currentTrack,
    isPlaying,
    positionSec,
    togglePlayPause,
    nextTrack,
    prevTrack,
    seekTo,
    favoriteIds,
    toggleFavorite,
    settings,
  } = useSonixStore();
  const { palette, formFactor } = useSonixTheme();

  const hasEmbed = Boolean(
    currentTrack.embedUrl || currentTrack.youtubeId || currentTrack.soundcloudUrl || currentTrack.spotifyId
  );
  const [mode, setMode] = useState<'audio' | 'video'>(hasEmbed && !currentTrack.audioUrl ? 'video' : 'audio');
  const [pipActive, setPipActive] = useState(false);
  const [bars, setBars] = useState<number[]>(Array(28).fill(0.35));

  const pillSlide = useRef(new Animated.Value(mode === 'audio' ? 0 : 1)).current;
  const haloAnim = useRef(new Animated.Value(0)).current;
  const phaseRef = useRef(0);

  useEffect(() => {
    if (hasEmbed && !currentTrack.audioUrl) {
      setMode('video');
    }
  }, [currentTrack.id, hasEmbed, currentTrack.audioUrl]);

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

  const progressRatio = positionSec / Math.max(1, currentTrack.durationSec);
  const isLiked = favoriteIds.includes(currentTrack.id);

  const fmt = (sec: number) =>
    `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

  return (
    <ModalShell
      title="Now Playing"
      subtitle={`${currentTrack.platform.toUpperCase()} • ${currentTrack.audioUrl ? 'DIRECT AUDIO' : 'EMBED PLAYER'} • ${formFactor.targetFps}fps`}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Sliding Audio | Video / Embed Pill */}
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

        {/* Centerpiece: Real YouTube / SoundCloud / Spotify Embedded Player OR High-Res Cover Art */}
        {mode === 'video' && hasEmbed ? (
          <SonixCard elevated style={{ padding: 8 }}>
            <EmbeddedPlatformPlayer track={currentTrack} autoplay={isPlaying} height={230} />
            <View style={[styles.rowBetween, { marginTop: 10, gap: 8 }]}>
              <Text style={{ color: palette.textMuted, fontSize: 11.5, flex: 1 }} numberOfLines={1}>
                Mode: {settings.videoPlaybackMode} ({settings.pipDataSaverQuality})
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
                  shadowColor: palette.primary,
                  transform: [
                    {
                      scale: haloAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [1, 1.05],
                      }),
                    },
                  ],
                },
              ]}
            >
              <TrackCoverArt track={currentTrack} size={220} radius={28} />
            </Animated.View>
          </View>
        )}

        {/* Track Title, Platform Badge & Musical Note Heart */}
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: palette.text, fontSize: 20, fontWeight: '900' }} numberOfLines={2}>
              {currentTrack.title}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <PlatformIcon platform={currentTrack.platform} size={15} />
              <Text style={{ color: palette.primary, fontSize: 13.5, fontWeight: '700' }} numberOfLines={1}>
                {currentTrack.artistName} • {currentTrack.album}
              </Text>
            </View>
          </View>
          <HeartBeatButton
            liked={isLiked}
            onPress={() => toggleFavorite(currentTrack.id)}
            size={28}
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

        {/* Transport Controls */}
        <View style={styles.transportRow}>
          <SonixButton label="-5s" compact onPress={() => seekTo(positionSec - 5)} />
          <AnimatedPressable onPress={prevTrack} haptic style={styles.skipBtn}>
            <SkipIcon direction="prev" size={24} color={palette.text} />
          </AnimatedPressable>
          <AnimatedPressable
            onPress={togglePlayPause}
            haptic
            style={[
              styles.playHeroBtn,
              { backgroundColor: palette.primary, shadowColor: palette.primary },
            ]}
          >
            <PlayPauseIcon playing={isPlaying} size={28} color={palette.textOnPrimary} />
          </AnimatedPressable>
          <AnimatedPressable onPress={nextTrack} haptic style={styles.skipBtn}>
            <SkipIcon direction="next" size={24} color={palette.text} />
          </AnimatedPressable>
          <SonixButton label="+5s" compact onPress={() => seekTo(positionSec + 5)} />
        </View>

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
    gap: 16,
    paddingBottom: 40,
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
    paddingVertical: 10,
  },
  haloRing: {
    padding: 10,
    borderRadius: 36,
    borderWidth: 2,
    shadowOpacity: 0.55,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 0 },
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
    gap: 14,
  },
  skipBtn: {
    padding: 12,
  },
  playHeroBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.6,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  studioBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
});
