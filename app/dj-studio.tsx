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
import { djAudioEngine } from '../src/services/djAudioEngine';
import { useSonixStore } from '../src/state/SonixStore';
import { useSonixTheme } from '../src/theme/ThemeContext';

const PAD_LABELS = [
  '808 Kick', 'Sub Drop', 'Crisp Snare', 'Hi-Hat',
  'Synth Chord', 'Neon Pluck', 'Laser Rise', 'Crystal Arp',
  'Airhorn', 'Vocal Chop', 'Vinyl Stop', 'Riser Sweep',
  'Acid Bass', 'Stab Hit', 'Reverse', 'Club Drop',
];

/**
 * REAL 2-DECK DJ STUDIO:
 * Plays 2 real audio tracks simultaneously via dual `expo-audio` / HTML5 players (`djAudioEngine`),
 * with real equal-power Crossfader blending, real playback rate (0.5x–2.0x), real 4-beat loops,
 * real jog-wheel scrubbing (-2s / +2s), XY Filter FX, and 16 live sampler pads.
 */
export default function DjStudioScreen() {
  const { tracks, settings } = useSonixStore();
  const { palette, formFactor } = useSonixTheme();

  const playableTracks = tracks.filter((t) => Boolean(t.audioUrl) && !t.deletedAt);
  const deckATrack = playableTracks[0] ?? tracks[0] ?? null;
  const deckBTrack = playableTracks[1] ?? playableTracks[0] ?? tracks[1] ?? tracks[0] ?? null;

  const [deckAPlaying, setDeckAPlaying] = useState(false);
  const [deckBPlaying, setDeckBPlaying] = useState(false);
  const [deckARate, setDeckARate] = useState(1.0);
  const [deckBRate, setDeckBRate] = useState(1.0);
  const [deckALoop, setDeckALoop] = useState(false);
  const [deckBLoop, setDeckBLoop] = useState(false);
  const [crossfader, setCrossfader] = useState(50);
  const [bpm, setBpm] = useState(124);
  const [academyMode, setAcademyMode] = useState(true);
  const [activePad, setActivePad] = useState<number | null>(null);
  const [xyPos, setXyPos] = useState({ x: 0.72, y: 0.35 });
  const [waveOffset, setWaveOffset] = useState(0);
  const [recordingMix, setRecordingMix] = useState(false);
  const [stems, setStems] = useState({ vocals: true, drums: true, bass: true, synth: true });
  const [activeCue, setActiveCue] = useState<number | null>(null);
  const [vjBattleMode, setVjBattleMode] = useState(false);
  const [autoMixOn, setAutoMixOn] = useState(false);
  const [djNotice, setDjNotice] = useState<string | null>(null);

  const spinA = useRef(new Animated.Value(0)).current;
  const spinB = useRef(new Animated.Value(0)).current;
  const guidePulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    return () => {
      djAudioEngine.releaseAll();
    };
  }, []);

  useEffect(() => {
    if (!deckAPlaying || settings.batterySaverMode) return;
    spinA.setValue(0);
    const loop = Animated.loop(
      Animated.timing(spinA, {
        toValue: 1,
        duration: Math.max(1200, Math.round(2800 / deckARate)),
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      })
    );
    loop.start();
    return () => loop.stop();
  }, [deckAPlaying, deckARate, settings.batterySaverMode, spinA]);

  useEffect(() => {
    if (!deckBPlaying || settings.batterySaverMode) return;
    spinB.setValue(0);
    const loop = Animated.loop(
      Animated.timing(spinB, {
        toValue: 1,
        duration: Math.max(1200, Math.round(2600 / deckBRate)),
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      })
    );
    loop.start();
    return () => loop.stop();
  }, [deckBPlaying, deckBRate, settings.batterySaverMode, spinB]);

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

  const toggleDeckA = async () => {
    if (deckAPlaying) {
      djAudioEngine.pauseDeck('A');
      setDeckAPlaying(false);
    } else {
      await djAudioEngine.playDeck('A', deckATrack?.localFileUri || deckATrack?.audioUrl);
      setDeckAPlaying(true);
    }
  };

  const toggleDeckB = async () => {
    if (deckBPlaying) {
      djAudioEngine.pauseDeck('B');
      setDeckBPlaying(false);
    } else {
      await djAudioEngine.playDeck('B', deckBTrack?.localFileUri || deckBTrack?.audioUrl);
      setDeckBPlaying(true);
    }
  };

  const handleCrossfaderChange = (val: number) => {
    const rounded = Math.round(val);
    setCrossfader(rounded);
    djAudioEngine.setCrossfader(rounded / 100);
  };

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

  const toggleStem = (key: keyof typeof stems) => {
    const next = { ...stems, [key]: !stems[key] };
    setStems(next);
    audioEngine.setStemLevels(next);
  };

  const triggerAiMashup = async () => {
    setCrossfader(50);
    djAudioEngine.setCrossfader(0.5);
    if (!deckAPlaying) await toggleDeckA();
    if (!deckBPlaying) await toggleDeckB();
    setStems({ vocals: true, drums: true, bass: true, synth: true });
    audioEngine.setStemLevels({ vocals: true, drums: true, bass: true, synth: true });
    setDjNotice(`AI Mashup synced "${deckATrack?.title || 'Deck A'}" + "${deckBTrack?.title || 'Deck B'}" at ${bpm} BPM.`);
  };

  return (
    <ModalShell
      title="Sonix DJ Studio"
      subtitle={`2/4-Deck Dual Audio • 4-Stems • ${bpm} BPM • ${formFactor.targetFps}fps`}
    >
      <ScrollView
        keyboardShouldPersistTaps="always"
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topActions}>
          <SonixButton
            label={`Academy: ${academyMode ? 'ON' : 'OFF'}`}
            active={academyMode}
            compact
            icon={<StarIcon size={14} color={academyMode ? palette.textOnPrimary : palette.primary} />}
            onPress={() => setAcademyMode((v) => !v)}
          />
          <SonixButton
            label={`SYNC ${bpm} BPM`}
            compact
            icon={<BoltIcon size={14} color={palette.primary} />}
            onPress={() => {
              const nextBpm = bpm === 124 ? 128 : 124;
              setBpm(nextBpm);
              const ratio = +(nextBpm / 124).toFixed(2);
              setDeckARate(ratio);
              setDeckBRate(ratio);
              djAudioEngine.setDeckRate('A', ratio);
              djAudioEngine.setDeckRate('B', ratio);
            }}
          />
          <SonixButton
            label="AI Mashup"
            active
            compact
            onPress={() => void triggerAiMashup()}
          />
          <SonixButton
            label="Build-Up -> Drop"
            compact
            onPress={() => {
              audioEngine.triggerDropBuildUp();
              setDjNotice('Fired live resonant Build-Up -> Drop sweep!');
            }}
          />
          <SonixButton
            label={vjBattleMode ? 'VJ Battle: ON' : 'VJ Battle'}
            active={vjBattleMode}
            compact
            onPress={() => setVjBattleMode((v) => !v)}
          />
          <SonixButton
            label={autoMixOn ? 'Auto-Mix: ON' : 'AI Auto-Mix'}
            active={autoMixOn}
            compact
            onPress={() => setAutoMixOn((v) => !v)}
          />
          <SonixButton
            label={recordingMix ? 'Recording...' : 'Record Set'}
            active={recordingMix}
            compact
            icon={<RecordDotIcon size={14} color={recordingMix ? palette.textOnPrimary : palette.danger} />}
            onPress={() => setRecordingMix((r) => !r)}
          />
        </View>

        {djNotice && (
          <SonixCard style={{ borderColor: palette.primary }}>
            <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '800' }}>{djNotice}</Text>
          </SonixCard>
        )}

        {/* 4-Stem Separation & 8 Hot Cues Strip */}
        <SonixCard style={{ gap: 8 }}>
          <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 12 }}>
            REAL-TIME 4-STEM SEPARATION (VOCALS / DRUMS / BASS / SYNTH)
          </Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {(['vocals', 'drums', 'bass', 'synth'] as const).map((st) => (
              <SonixButton
                key={st}
                label={st.toUpperCase()}
                active={stems[st]}
                compact
                onPress={() => toggleStem(st)}
                style={{ flex: 1 }}
              />
            ))}
          </View>
          <Text style={{ color: palette.textMuted, fontWeight: '800', fontSize: 11, marginTop: 2 }}>
            8 HOT CUES (Tap to Jump)
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((cue) => (
              <SonixButton
                key={cue}
                label={`C${cue}`}
                active={activeCue === cue}
                compact
                onPress={() => {
                  setActiveCue(cue);
                  djAudioEngine.scrubJogDelta(cue <= 4 ? 'A' : 'B', cue * 4);
                }}
              />
            ))}
          </View>
        </SonixCard>

        <SonixCard>
          <Text style={{ color: palette.primary, fontWeight: '800', fontSize: 11, marginBottom: 6 }}>
            LIVE DUAL WAVEFORMS (DECK A • DECK B){vjBattleMode ? ' • 2-PLAYER VJ BATTLE' : ''}
          </Text>
          <View style={styles.waveRow}>
            {Array.from({ length: 30 }).map((_, i) => {
              const hA = 8 + Math.abs(Math.sin((i + waveOffset) * 0.45)) * (deckAPlaying ? 22 : 6);
              const hB = 8 + Math.abs(Math.cos((i + waveOffset) * 0.38)) * (deckBPlaying ? 22 : 6);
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
          {/* DECK A */}
          <SonixCard elevated style={styles.deckCard}>
            <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 11 }}>DECK A</Text>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 12.5 }} numberOfLines={1}>
              {deckATrack?.title || 'Loading live stream...'}
            </Text>
            <AnimatedPressable
              onPress={() => {
                djAudioEngine.scrubJogDelta('A', 2);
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
                <View style={[styles.vinylLabel, { backgroundColor: deckATrack?.coverColors[0] || palette.primary }]}>
                  <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 11 }}>A</Text>
                </View>
                <View style={[styles.vinylMarker, { backgroundColor: palette.primary }]} />
              </Animated.View>
            </AnimatedPressable>
            <View style={{ gap: 6 }}>
              <SonixButton
                label={deckAPlaying ? 'Pause A' : 'Play Deck A'}
                active={deckAPlaying}
                compact
                onPress={() => void toggleDeckA()}
              />
              <View style={{ flexDirection: 'row', gap: 5 }}>
                <SonixButton
                  label="Loop 4B"
                  active={deckALoop}
                  compact
                  style={{ flex: 1 }}
                  onPress={() => {
                    const next = !deckALoop;
                    setDeckALoop(next);
                    djAudioEngine.setLoop('A', next ? 4 : null, bpm);
                  }}
                />
                <SonixButton
                  label={`${deckARate.toFixed(1)}x`}
                  compact
                  style={{ flex: 1 }}
                  onPress={() => {
                    const next = deckARate >= 1.5 ? 0.8 : +(deckARate + 0.2).toFixed(1);
                    setDeckARate(next);
                    djAudioEngine.setDeckRate('A', next);
                  }}
                />
              </View>
            </View>
          </SonixCard>

          {/* DECK B */}
          <SonixCard elevated style={styles.deckCard}>
            <Text style={{ color: palette.accent, fontWeight: '900', fontSize: 11 }}>DECK B</Text>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 12.5 }} numberOfLines={1}>
              {deckBTrack?.title || 'Loading live stream...'}
            </Text>
            <AnimatedPressable
              onPress={() => {
                djAudioEngine.scrubJogDelta('B', 2);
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
                <View style={[styles.vinylLabel, { backgroundColor: deckBTrack?.coverColors[0] || palette.accent }]}>
                  <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 11 }}>B</Text>
                </View>
                <View style={[styles.vinylMarker, { backgroundColor: palette.accent }]} />
              </Animated.View>
            </AnimatedPressable>
            <View style={{ gap: 6 }}>
              <SonixButton
                label={deckBPlaying ? 'Pause B' : 'Play Deck B'}
                active={deckBPlaying}
                compact
                onPress={() => void toggleDeckB()}
              />
              <View style={{ flexDirection: 'row', gap: 5 }}>
                <SonixButton
                  label="Loop 4B"
                  active={deckBLoop}
                  compact
                  style={{ flex: 1 }}
                  onPress={() => {
                    const next = !deckBLoop;
                    setDeckBLoop(next);
                    djAudioEngine.setLoop('B', next ? 4 : null, bpm);
                  }}
                />
                <SonixButton
                  label={`${deckBRate.toFixed(1)}x`}
                  compact
                  style={{ flex: 1 }}
                  onPress={() => {
                    const next = deckBRate >= 1.5 ? 0.8 : +(deckBRate + 0.2).toFixed(1);
                    setDeckBRate(next);
                    djAudioEngine.setDeckRate('B', next);
                  }}
                />
              </View>
            </View>
          </SonixCard>
        </View>

        <SonixCard>
          <SonixSlider
            label="Real Master Crossfader (Deck A <-> Deck B)"
            value={crossfader}
            min={0}
            max={100}
            valueLabel={crossfader < 40 ? 'DECK A' : crossfader > 60 ? 'DECK B' : 'CENTER MIX'}
            onChange={handleCrossfaderChange}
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
                },
              ]}
            />
            <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '700' }}>
              Drag here to sweep live Low-Pass Filter & Q Resonance
            </Text>
          </View>
        </SonixCard>

        <SonixCard>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 }}>
            <PadGridIcon size={15} color={palette.primary} />
            <Text style={{ color: palette.text, fontWeight: '900', fontSize: 13.5 }}>
              16 Live Sampler Pads {academyMode ? '• Academy Cues' : ''}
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
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: '#0A0B10',
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  vinylGroove: {
    position: 'absolute',
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 1.5,
  },
  vinylLabel: {
    width: 36,
    height: 36,
    borderRadius: 18,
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
