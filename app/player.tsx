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
import { PlayPauseIcon, SkipIcon } from '../src/components/icons/MusicalNoteIcons';
import { ModalShell } from '../src/components/layout/ModalShell';
import { AnimatedPressable } from '../src/components/ui/AnimatedPressable';
import {
  HeartBeatButton,
  SonixButton,
  SonixCard,
  TrackCoverArt,
} from '../src/components/ui/SonixPrimitives';
import { audioEngine } from '../src/services/audioEngine';
import { buildYouTubeEmbedUrl } from '../src/services/platformAdapters';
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

  const [mode, setMode] = useState<'audio' | 'video'>('audio');
  const [pipActive, setPipActive] = useState(false);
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

  const progressRatio = positionSec / Math.max(1, currentTrack.durationSec);
  const isLiked = favoriteIds.includes(currentTrack.id);

  const fmt = (sec: number) =>
    `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

  return (
    <ModalShell
      title="Now Playing"
      subtitle={`${currentTrack.platform.toUpperCase()} • ${currentTrack.bpm} BPM • ${formFactor.targetFps}fps`}
    >
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Smooth Sliding Audio | Video Pill */}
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
                      outputRange: [0, 112],
                    }),
                  },
                ],
              },
            ]}
          />
          <AnimatedPressable onPress={() => setMode('audio')} style={styles.modeTab}>
            <Text style={{ color: mode === 'audio' ? palette.textOnPrimary : palette.text, fontWeight: '900', fontSize: 12.5 }}>
              ♪ Audio
            </Text>
          </AnimatedPressable>
          <AnimatedPressable onPress={() => setMode('video')} style={styles.modeTab}>
            <Text style={{ color: mode === 'video' ? palette.textOnPrimary : palette.text, fontWeight: '900', fontSize: 12.5 }}>
              🎬 Video
            </Text>
          </AnimatedPressable>
        </View>

        {/* Centerpiece: Cover Art Halo OR Live YouTube Video Embed */}
        {mode === 'video' && currentTrack.youtubeId && Platform.OS === 'web' ? (
          <SonixCard elevated style={{ padding: 8 }}>
            <View style={{ width: '100%', height: 220, borderRadius: 16, overflow: 'hidden' }}>
              <iframe
                src={buildYouTubeEmbedUrl(currentTrack.youtubeId, isPlaying)}
                style={{ width: '100%', height: '100%', border: 'none' }}
                allow="autoplay; encrypted-media; picture-in-picture"
                title={currentTrack.title}
              />
            </View>
            <View style={[styles.rowBetween, { marginTop: 8 }]}>
              <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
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
                        outputRange: [1, 1.07],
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

        {/* Track Title, Artist & Signature Heart Particle Button */}
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: palette.text, fontSize: 21, fontWeight: '900' }} numberOfLines={1}>
              {currentTrack.title}
            </Text>
            <Text style={{ color: palette.primary, fontSize: 14, fontWeight: '700', marginTop: 2 }}>
              {currentTrack.artistName} • {currentTrack.album}
            </Text>
          </View>
          <HeartBeatButton
            liked={isLiked}
            onPress={() => toggleFavorite(currentTrack.id)}
            size={28}
          />
        </View>

        {/* Dancing Waveform Seek Bar */}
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

        {/* Primary Transport Controls */}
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
          <SonixButton label="🎚 Audio Lab" compact onPress={() => router.push('/audio-lab')} />
          <SonixButton label="🎛 DJ Studio" compact onPress={() => router.push('/dj-studio')} />
          <SonixButton label="🎬 Story/Reel" compact onPress={() => router.push('/story-maker')} />
          <SonixButton label="✨ AR Visuals" compact onPress={() => router.push('/ar-visualizer')} />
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
    width: 232,
    position: 'relative',
  },
  modePillSlider: {
    position: 'absolute',
    top: 4,
    left: 4,
    width: 112,
    height: 32,
    borderRadius: 999,
  },
  modeTab: {
    width: 112,
    height: 32,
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
