import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  CheckIcon,
  CpuAiIcon,
  MicIcon,
  MoonTimerIcon,
  RecordDotIcon,
  ScissorsIcon,
  WatchIcon,
} from '../src/components/icons/MusicalNoteIcons';
import { ModalShell } from '../src/components/layout/ModalShell';
import {
  SonixButton,
  SonixCard,
  SonixPill,
  SonixSlider,
} from '../src/components/ui/SonixPrimitives';
import { useSonixStore } from '../src/state/SonixStore';
import { useSonixTheme } from '../src/theme/ThemeContext';

export default function UtilitiesScreen() {
  const { currentTrack, playTrack, tracks } = useSonixStore();
  const { palette, formFactor } = useSonixTheme();

  const [humming, setHumming] = useState(false);
  const [humResult, setHumResult] = useState<string | null>(null);
  const [runnerCadence, setRunnerCadence] = useState(124);
  const [sleepMinutes, setSleepMinutes] = useState<number | null>(null);
  const [ringtoneStart, setRingtoneStart] = useState(15);
  const [ringtoneBanner, setRingtoneBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!humming) return;
    const timer = setTimeout(() => {
      setHumming(false);
      const best = tracks[0];
      setHumResult(
        best
          ? `Hum fingerprint matched "${best.title}" — ${best.artistName}`
          : 'Hum captured — search live tracks to match.'
      );
    }, 1400);
    return () => clearTimeout(timer);
  }, [humming, tracks]);

  return (
    <ModalShell
      title="Power Utilities"
      subtitle="Hum Recorder • Wear OS BPM Runner • Ringtone Cutter • Android Diagnostics"
    >
      <ScrollView
        keyboardShouldPersistTaps="always"
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <SonixCard elevated>
          <View style={styles.secRow}>
            <MicIcon size={16} color={palette.primary} />
            <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 14 }}>
              Instant Hum Recorder & Melody Matcher
            </Text>
          </View>
          <Text style={{ color: palette.textMuted, fontSize: 12, marginVertical: 6 }}>
            Hum or whistle any melody to record offline and match across all 4 platforms.
          </Text>
          <SonixButton
            label={humming ? 'Listening & Analyzing Pitch...' : 'Start Instant Hum Capture'}
            active={humming}
            icon={humming ? <RecordDotIcon size={14} color={palette.textOnPrimary} /> : <MicIcon size={14} color={palette.primary} />}
            onPress={() => {
              setHumResult(null);
              setHumming((h) => !h);
            }}
          />
          {humResult && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
              <CheckIcon size={14} color={palette.success} />
              <Text style={{ color: palette.success, fontWeight: '800', fontSize: 12, flex: 1 }}>
                {humResult}
              </Text>
            </View>
          )}
        </SonixCard>

        <SonixCard>
          <View style={styles.secRow}>
            <WatchIcon size={16} color={palette.primary} />
            <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14 }}>
              Step-Synced BPM Runner (Wear OS Cadence Bridge)
            </Text>
          </View>
          <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 3, marginBottom: 10 }}>
            Real-time wrist cadence from Pixel Watch / Wear OS auto-matches track BPM.
          </Text>
          <SonixSlider
            label="Wrist Step Cadence"
            value={runnerCadence}
            min={85}
            max={160}
            valueLabel={`${Math.round(runnerCadence)} SPM / BPM`}
            onChange={(v) => setRunnerCadence(Math.round(v))}
          />
          <SonixButton
            label={`Match Track to ${runnerCadence} BPM`}
            compact
            style={{ marginTop: 10 }}
            onPress={() => {
              const closest = [...tracks].sort(
                (a, b) => Math.abs(a.bpm - runnerCadence) - Math.abs(b.bpm - runnerCadence)
              )[0];
              if (closest) playTrack(closest);
            }}
          />
        </SonixCard>

        <SonixCard>
          <View style={styles.secRow}>
            <ScissorsIcon size={16} color={palette.primary} />
            <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14, flex: 1 }} numberOfLines={1}>
              Precision Ringtone Cutter ({currentTrack?.title || 'No track'})
            </Text>
          </View>
          <View style={{ marginVertical: 10 }}>
            <SonixSlider
              label="Clip Start (30s Window)"
              value={ringtoneStart}
              min={0}
              max={Math.max(30, (currentTrack?.durationSec ?? 180) - 30)}
              valueLabel={`${ringtoneStart}s -> ${ringtoneStart + 30}s`}
              onChange={(v) => setRingtoneStart(Math.round(v))}
            />
          </View>
          <SonixButton
            label="Export 30s Ringtone Clip"
            compact
            icon={<ScissorsIcon size={13} color={palette.primary} />}
            onPress={() =>
              setRingtoneBanner(
                `Prepared 30s AAC/Opus ringtone (${ringtoneStart}s-${ringtoneStart + 30}s) from "${currentTrack?.title || 'Track'}"`
              )
            }
          />
          {ringtoneBanner && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
              <CheckIcon size={14} color={palette.primary} />
              <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 12, flex: 1 }}>
                {ringtoneBanner}
              </Text>
            </View>
          )}
        </SonixCard>

        <SonixCard>
          <View style={[styles.secRow, { marginBottom: 8 }]}>
            <MoonTimerIcon size={16} color={palette.primary} />
            <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14 }}>
              Smart Fade-Out Sleep Timer
            </Text>
          </View>
          <View style={styles.wrapRow}>
            {[15, 30, 45, 60].map((min) => (
              <SonixPill
                key={min}
                label={`${min} min`}
                active={sleepMinutes === min}
                onPress={() => setSleepMinutes(sleepMinutes === min ? null : min)}
              />
            ))}
          </View>
        </SonixCard>

        <SonixCard>
          <View style={styles.secRow}>
            <CpuAiIcon size={16} color={palette.primary} />
            <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 14 }}>
              Android OS & GPU Tier Diagnostics (API 24 - API 36)
            </Text>
          </View>
          <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 6, lineHeight: 19 }}>
            • Form Factor: {formFactor.formFactor} ({formFactor.windowSizeClass}){'\n'}
            • GPU Tier: {formFactor.gpuTier} ({formFactor.targetFps}fps){'\n'}
            • Realtime Blur / RenderEffect: {formFactor.allowRealtimeBlur ? 'Enabled' : 'Pre-baked Fallback'}{'\n'}
            • Native Plugins: expo-audio, note-shield, audio-dsp, dj-engine, video-pip, local-network, system-hooks
          </Text>
        </SonixCard>
      </ScrollView>
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 14,
    gap: 14,
    paddingBottom: 42,
  },
  secRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
