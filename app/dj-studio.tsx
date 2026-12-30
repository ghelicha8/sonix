import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  BoltIcon,
  PadGridIcon,
  RecordDotIcon,
  SparklesIcon,
  StarIcon,
} from '../src/components/icons/MusicalNoteIcons';
import { ModalShell } from '../src/components/layout/ModalShell';
import { AnimatedPressable } from '../src/components/ui/AnimatedPressable';
import {
  SonixButton,
  SonixCard,
  SonixSlider,
} from '../src/components/ui/SonixPrimitives';
import { audioEngine } from '../src/services/audioEngine';
import { useSonixStore } from '../src/state/SonixStore';
import { useSonixTheme } from '../src/theme/ThemeContext';

const PAD_LABELS = [
  '808 Kick', 'Sub Drop', 'Crisp Snare', 'Hi-Hat',
  'Synth Chord', 'Neon Pluck', 'Laser Rise', 'Crystal Arp',
  'Airhorn', 'Vocal Chop', 'Vinyl Stop', 'Riser Sweep',
  'Acid Bass', 'Stab Hit', 'Reverse', 'Club Drop',
];

export default function DjStudioScreen() {
  const { tracks, settings } = useSonixStore();
  const { palette, formFactor } = useSonixTheme();

  const [deckAPlaying, setDeckAPlaying] = useState(true);
  const [deckBPlaying, setDeckBPlaying] = useState(true);
  const [crossfader, setCrossfader] = useState(50);
  const [bpm, setBpm] = useState(124);
  const [academyMode, setAcademyMode] = useState(true);
  const [activePad, setActivePad] = useState<number | null>(null);
  const [xyPos, setXyPos] = useState({ x: 0.72, y: 0.35 });
  const [waveOffset, setWaveOffset] = useState(0);
  const [recordingMix, setRecordingMix] = useState(false);

  const spinA = useRef(new Animated.Value(0)).current;
  const spinB = useRef(new Animated.Value(0)).current;
  const guidePulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!deckAPlaying || settings.batterySaverMode) return;
    spinA.setValue(0);
    const loop = Animated.loop(
      Animated.timing(spinA, {
        toValue: 1,
        duration: 2800,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      })
    );
    loop.start();
    return () => loop.stop();
  }, [deckAPlaying, settings.batterySaverMode, spinA]);

  useEffect(() => {
    if (!deckBPlaying || settings.batterySaverMode) return;
    spinB.setValue(0);
    const loop = Animated.loop(
      Animated.timing(spinB, {
        toValue: 1,
        duration: 2600,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      })
    );
    loop.start();
    return () => loop.stop();
  }, [deckBPlaying, settings.batterySaverMode, spinB]);

  useEffect(() => {
    const id = setInterval(() => {
      if (deckAPlaying || deckBPlaying) setWaveOffset((prev) => (prev + 1) % 32);
    }, settings.batterySaverMode ? 300 : 90);
    return () => clearInterval(id);
  }, [deckAPlaying, deckBPlaying, settings.batterySaverMode]);

  useEffect(() => {
    if (!academyMode || settings.batterySaverMode) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(guidePulse, { toValue: 1, duration: 750, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(guidePulse, { toValue: 0, duration: 750, useNativeDriver: Platform.OS !== 'web' }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [academyMode, settings.batterySaverMode, guidePulse]);

  const deckATrack = tracks[0];
  const deckBTrack = tracks[1] ?? tracks[0];

  const handlePadHit = (idx: number) => {
    setActivePad(idx);
    audioEngine.triggerSamplerPad(idx);
    setTimeout(() => setActivePad((curr) => (curr === idx ? null : curr)), 260);
  };

  const handleXyTouch = (xPx: number, yPx: number, width = 260, height = 110) => {
    const x = Math.max(0, Math.min(1, xPx / Math.max(1, width)));
    const y = Math.max(0, Math.min(1, 1 - yPx / Math.max(1, height)));
    setXyPos({ x, y });
    audioEngine.setXyFx(x, y);
  };

  return (
    <ModalShell
      title="Sonix DJ Studio"
      subtitle={`${formFactor.djDeckCount}-Deck Mode • ${bpm} BPM Sync • AAudio Ready`}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topActions}>
          <SonixButton
            label={`DJ Academy: ${academyMode ? 'ON' : 'OFF'}`}
            active={academyMode}
            compact
            icon={<StarIcon size={14} color={academyMode ? palette.textOnPrimary : palette.primary} />}
            onPress={() => setAcademyMode((v) => !v)}
          />
          <SonixButton
            label={`SYNC ${bpm} BPM`}
            compact
            icon={<BoltIcon size={14} color={palette.primary} />}
            onPress={() => setBpm((prev) => (prev === 124 ? 128 : 124))}
          />
          <SonixButton
            label={recordingMix ? 'Recording...' : 'Record Mix'}
            active={recordingMix}
            compact
            icon={<RecordDotIcon size={14} color={recordingMix ? palette.textOnPrimary : palette.danger} />}
            onPress={() => setRecordingMix((r) => !r)}
          />
        </View>

        <SonixCard>
          <Text style={{ color: palette.primary, fontWeight: '800', fontSize: 11, marginBottom: 6 }}>
            LIVE DUAL SCROLLING WAVEFORMS (DECK A • DECK B)
          </Text>
          <View style={styles.waveRow}>
            {Array.from({ length: 30 }).map((_, i) => {
              const hA = 8 + Math.abs(Math.sin((i + waveOffset) * 0.45)) * 22;
              const hB = 8 + Math.abs(Math.cos((i + waveOffset) * 0.38)) * 22;
              return (
                <View key={i} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
                  <View style={{ width: 4, height: hA, borderRadius: 2, backgroundColor: palette.primary }} />
                  <View style={{ width: 4, height: hB, borderRadius: 2, backgroundColor: palette.accent }} />
                </View>
              );
            })}
          </View>
        </SonixCard>

        <View style={styles.decksRow}>
          <SonixCard elevated style={styles.deckCard}>
            <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 11 }}>DECK A</Text>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 12.5 }} numberOfLines={1}>
              {deckATrack.title}
            </Text>
            <AnimatedPressable
              onPress={() => {
                setDeckAPlaying((p) => !p);
                audioEngine.triggerSamplerPad(10);
              }}
              style={{ alignSelf: 'center', marginVertical: 10 }}
            >
              <Animated.View
                style={[
                  styles.vinylDisc,
                  {
                    borderColor: palette.primary,
                    transform: [
                      {
                        rotate: spinA.interpolate({
                          inputRange: [0, 1],
                          outputRange: ['0deg', '360deg'],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <View style={[styles.vinylGroove, { borderColor: 'rgba(255,255,255,0.22)' }]} />
                <View style={[styles.vinylLabel, { backgroundColor: deckATrack.coverColors[0] }]}>
                  <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 11 }}>A</Text>
                </View>
                <View style={[styles.vinylMarker, { backgroundColor: palette.primary }]} />
              </Animated.View>
            </AnimatedPressable>
            <SonixButton
              label={deckAPlaying ? 'Pause / Scratch' : 'Spin Deck A'}
              active={deckAPlaying}
              compact
              onPress={() => setDeckAPlaying((p) => !p)}
            />
          </SonixCard>

          <SonixCard elevated style={styles.deckCard}>
            <Text style={{ color: palette.accent, fontWeight: '900', fontSize: 11 }}>DECK B</Text>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 12.5 }} numberOfLines={1}>
              {deckBTrack.title}
            </Text>
            <AnimatedPressable
              onPress={() => {
                setDeckBPlaying((p) => !p);
                audioEngine.triggerSamplerPad(10);
              }}
              style={{ alignSelf: 'center', marginVertical: 10 }}
            >
              <Animated.View
                style={[
                  styles.vinylDisc,
                  {
                    borderColor: palette.accent,
                    transform: [
                      {
                        rotate: spinB.interpolate({
                          inputRange: [0, 1],
                          outputRange: ['0deg', '360deg'],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <View style={[styles.vinylGroove, { borderColor: 'rgba(255,255,255,0.22)' }]} />
                <View style={[styles.vinylLabel, { backgroundColor: deckBTrack.coverColors[0] }]}>
                  <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 11 }}>B</Text>
                </View>
                <View style={[styles.vinylMarker, { backgroundColor: palette.accent }]} />
              </Animated.View>
            </AnimatedPressable>
            <SonixButton
              label={deckBPlaying ? 'Pause / Scratch' : 'Spin Deck B'}
              active={deckBPlaying}
              compact
              onPress={() => setDeckBPlaying((p) => !p)}
            />
          </SonixCard>
        </View>

        <SonixCard>
          <SonixSlider
            label="Master Crossfader (Deck A <-> Deck B)"
            value={crossfader}
            min={0}
            max={100}
            valueLabel={crossfader < 40 ? 'DECK A' : crossfader > 60 ? 'DECK B' : 'CENTER MIX'}
            onChange={(v) => setCrossfader(Math.round(v))}
          />
        </SonixCard>

        <SonixCard>
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <SparklesIcon size={15} color={palette.primary} />
              <Text style={{ color: palette.text, fontWeight: '900', fontSize: 13.5 }}>
                XY Filter & Resonance FX Pad
              </Text>
            </View>
            <Text style={{ color: palette.primary, fontSize: 11, fontWeight: '800' }}>
              X:{Math.round(xyPos.x * 100)}% • Y:{Math.round(xyPos.y * 100)}%
            </Text>
          </View>
          <View
            onStartShouldSetResponder={() => true}
            onResponderGrant={(e) => handleXyTouch(e.nativeEvent.locationX, e.nativeEvent.locationY)}
            onResponderMove={(e) => handleXyTouch(e.nativeEvent.locationX, e.nativeEvent.locationY)}
            style={[
              styles.xyPad,
              { backgroundColor: palette.backgroundSecondary, borderColor: palette.primary },
            ]}
          >
            <View
              style={[
                styles.xyCursor,
                {
                  left: `${xyPos.x * 88 + 4}%`,
                  top: `${(1 - xyPos.y) * 76 + 8}%`,
                  backgroundColor: palette.primary,
                  shadowColor: palette.primary,
                },
              ]}
            />
            <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '700' }}>
              Drag here to sweep live Web Audio Low-Pass Filter & Q Resonance
            </Text>
          </View>
        </SonixCard>

        <SonixCard>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 }}>
            <PadGridIcon size={15} color={palette.primary} />
            <Text style={{ color: palette.text, fontWeight: '900', fontSize: 13.5 }}>
              16 Live Sampler Pads {academyMode ? '• Pulsing Academy Cues' : ''}
            </Text>
          </View>
          <View style={styles.padGrid}>
            {PAD_LABELS.map((label, idx) => {
              const isHit = activePad === idx;
              const isGuide = academyMode && (idx === 0 || idx === 4 || idx === 7);
              return (
                <AnimatedPressable
                  key={label}
                  onPress={() => handlePadHit(idx)}
                  haptic
                  style={[
                    styles.padBtn,
                    {
                      backgroundColor: isHit ? palette.primary : palette.surfaceElevated,
                      borderColor: isHit ? '#FFFFFF' : isGuide ? palette.accent : palette.border,
                      borderWidth: isGuide || isHit ? 2 : 1,
                    },
                  ]}
                >
                  {isGuide && (
                    <Animated.View
                      pointerEvents="none"
                      style={[
                        styles.academyRing,
                        {
                          borderColor: palette.accent,
                          opacity: guidePulse.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.25, 0.95],
                          }),
                        },
                      ]}
                    />
                  )}
                  <Text
                    style={{
                      color: isHit ? palette.textOnPrimary : palette.text,
                      fontWeight: '800',
                      fontSize: 10.5,
                      textAlign: 'center',
                    }}
                  >
                    {label}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>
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
  topActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 64,
    gap: 2,
  },
  decksRow: {
    flexDirection: 'row',
    gap: 10,
  },
  deckCard: {
    flex: 1,
    padding: 12,
  },
  vinylDisc: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: '#0A0B10',
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  vinylGroove: {
    position: 'absolute',
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 1.5,
  },
  vinylLabel: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vinylMarker: {
    position: 'absolute',
    top: 6,
    width: 6,
    height: 14,
    borderRadius: 3,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  xyPad: {
    height: 110,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  xyCursor: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    shadowOpacity: 0.9,
    shadowRadius: 12,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  padGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  padBtn: {
    width: '23%' as unknown as number,
    minWidth: 74,
    flexGrow: 1,
    height: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
    position: 'relative',
  },
  academyRing: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 12,
    borderWidth: 2,
  },
});
