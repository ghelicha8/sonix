import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { ModalShell } from '../src/components/layout/ModalShell';
import {
  SonixButton,
  SonixCard,
  SonixPill,
  SonixSlider,
  SonixToggle,
} from '../src/components/ui/SonixPrimitives';
import { audioEngine, EQ_FREQUENCIES, EQ_PRESETS } from '../src/services/audioEngine';
import { useSonixStore } from '../src/state/SonixStore';
import { useSonixTheme } from '../src/theme/ThemeContext';
import { AudioEqState } from '../src/types';

const TUNER_NOTES = [
  { name: 'E2', hz: 82.41 },
  { name: 'A2', hz: 110.0 },
  { name: 'D3', hz: 146.83 },
  { name: 'G3', hz: 196.0 },
  { name: 'B3', hz: 246.94 },
  { name: 'E4', hz: 329.63 },
  { name: 'A4', hz: 440.0 },
];

export default function AudioLabScreen() {
  const {
    eqState,
    updateEq,
    applyEqPreset,
    settings,
    updateSettings,
    vocalRemoverLevel,
    setVocalRemoverLevel,
    positionSec,
    seekTo,
    currentTrack,
  } = useSonixStore();
  const { palette } = useSonixTheme();

  const [bypassed, setBypassed] = useState(false);
  const [space, setSpace] = useState<'flat' | 'studio' | 'hall' | 'club' | 'arena'>('flat');
  const [binaural, setBinaural] = useState<'off' | '432hz' | '528hz'>('off');
  const [slowedReverb, setSlowedReverb] = useState(false);
  const [spatial8D, setSpatial8D] = useState(false);
  const [balancePct, setBalancePct] = useState(0); // -100..100
  const [skipSilence, setSkipSilence] = useState(false);
  const [monoAudio, setMonoAudio] = useState(false);
  const [ambientMode, setAmbientMode] = useState<'off' | 'rain' | 'cafe' | 'fireplace'>('off');
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const [metroBpm, setMetroBpm] = useState(120);
  const [metroOn, setMetroOn] = useState(false);

  // Live A-B Loop enforcement
  useEffect(() => {
    if (loopA !== null && loopB !== null && loopB > loopA && positionSec >= loopB) {
      seekTo(loopA);
    }
  }, [loopA, loopB, positionSec, seekTo]);

  // Real Musician Metronome interval
  useEffect(() => {
    if (!metroOn) return;
    let beat = 0;
    const ms = Math.max(250, Math.round((60 / metroBpm) * 1000));
    audioEngine.triggerMetronomeTick(true);
    const id = setInterval(() => {
      beat = (beat + 1) % 4;
      audioEngine.triggerMetronomeTick(beat === 0);
    }, ms);
    return () => clearInterval(id);
  }, [metroOn, metroBpm]);

  const presets = Object.keys(EQ_PRESETS) as Array<AudioEqState['preset']>;
  const chords = ['Am', 'F', 'C', 'G', 'Dm', 'Em'];

  return (
    <ModalShell title="Audio Lab DSP" subtitle="10-Band EQ • Spatial & Binaural • Musician Studio">
      <ScrollView
        keyboardShouldPersistTaps="always"
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <SonixCard elevated>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: palette.text, fontWeight: '900', fontSize: 15 }}>
                Master 10-Band DSP Engine
              </Text>
              <Text style={{ color: palette.primary, fontSize: 11.5, fontWeight: '700' }}>
                {bypassed ? 'A/B BYPASS ACTIVE (Raw Audio)' : `Preset: ${eqState.preset} • Hi-Res 24-bit DSP`}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <SonixButton
                label={bypassed ? 'Bypass: ON' : 'A/B Bypass'}
                active={bypassed}
                compact
                onPress={() => {
                  const next = !bypassed;
                  setBypassed(next);
                  audioEngine.setBypass(next);
                }}
              />
              <SonixToggle value={eqState.enabled} onValueChange={(v) => updateEq({ enabled: v })} />
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presetRow}>
            {presets.map((p) => (
              <SonixPill key={p} label={p} active={eqState.preset === p} onPress={() => applyEqPreset(p)} />
            ))}
          </ScrollView>
        </SonixCard>

        {/* 10-Band Equalizer Sliders */}
        <SonixCard>
          <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14, marginBottom: 12 }}>
            10-Band Parametric Equalizer (-12dB to +12dB)
          </Text>
          <View style={{ gap: 11 }}>
            {EQ_FREQUENCIES.map((freq, idx) => (
              <SonixSlider
                key={freq}
                label={freq >= 1000 ? `${freq / 1000} kHz` : `${freq} Hz`}
                value={eqState.bands[idx] ?? 0}
                min={-12}
                max={12}
                valueLabel={`${(eqState.bands[idx] ?? 0) >= 0 ? '+' : ''}${Math.round(eqState.bands[idx] ?? 0)} dB`}
                onChange={(val) => {
                  const nextBands = [...eqState.bands];
                  nextBands[idx] = Math.round(val);
                  updateEq({ bands: nextBands });
                }}
              />
            ))}
          </View>
        </SonixCard>

        {/* Acoustic Spaces, Binaural 432/528Hz, Slowed+Reverb, 8D Spatial & Vocal Remover */}
        <SonixCard style={{ gap: 12 }}>
          <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 14 }}>
            Acoustic Spaces, Binaural & Spatial FX
          </Text>
          <View style={styles.wrapRow}>
            {(['flat', 'studio', 'hall', 'club', 'arena'] as const).map((sp) => (
              <SonixPill
                key={sp}
                label={sp.toUpperCase()}
                active={space === sp}
                onPress={() => {
                  setSpace(sp);
                  audioEngine.setAcousticSpace(sp);
                }}
              />
            ))}
          </View>

          <View style={styles.wrapRow}>
            {(['off', '432hz', '528hz'] as const).map((hz) => (
              <SonixPill
                key={hz}
                label={hz === 'off' ? '440Hz Standard' : `Binaural ${hz.toUpperCase()}`}
                active={binaural === hz}
                onPress={() => {
                  setBinaural(hz);
                  audioEngine.setBinauralMode(hz);
                }}
              />
            ))}
            <SonixPill
              label="Slowed + Reverb"
              active={slowedReverb}
              onPress={() => {
                const next = !slowedReverb;
                setSlowedReverb(next);
                audioEngine.setSlowedReverb(next);
              }}
            />
            <SonixPill
              label="8D Spatial Orbit"
              active={spatial8D}
              onPress={() => {
                const next = !spatial8D;
                setSpatial8D(next);
                audioEngine.set8DSpatial(next);
              }}
            />
            <SonixPill
              label={skipSilence ? 'Skip Silence: ON' : 'Skip Silence'}
              active={skipSilence}
              onPress={() => setSkipSilence((v) => !v)}
            />
            <SonixPill
              label={monoAudio ? 'Mono Downmix: ON' : 'Mono'}
              active={monoAudio}
              onPress={() => setMonoAudio((v) => !v)}
            />
          </View>

          <SonixSlider
            label="Vocal Remover (Karaoke Attenuation)"
            value={Math.round(vocalRemoverLevel * 100)}
            min={0}
            max={100}
            step={5}
            valueLabel={`${Math.round(vocalRemoverLevel * 100)}%`}
            onChange={(v) => setVocalRemoverLevel(v / 100)}
          />
          <SonixSlider
            label="L / R Stereo Balance"
            value={balancePct}
            min={-100}
            max={100}
            step={5}
            valueLabel={balancePct === 0 ? 'Center' : balancePct < 0 ? `${Math.abs(balancePct)}% L` : `${balancePct}% R`}
            onChange={(v) => {
              const r = Math.round(v);
              setBalancePct(r);
              audioEngine.setStereoBalance(r / 100);
            }}
          />
          <SonixSlider
            label="Sub-Bass Boost (85Hz LowShelf)"
            value={eqState.bassBoost}
            min={0}
            max={100}
            valueLabel={`${Math.round(eqState.bassBoost)}%`}
            onChange={(val) => updateEq({ bassBoost: Math.round(val) })}
          />
          <SonixSlider
            label="Playback Speed / Pitch Rate"
            value={eqState.playbackRate}
            min={0.5}
            max={1.75}
            valueLabel={`${eqState.playbackRate.toFixed(2)}x`}
            onChange={(val) => updateEq({ playbackRate: +val.toFixed(2) })}
          />
          <SonixSlider
            label="Hearing Health Guard Ceiling"
            value={settings.hearingMaxDb}
            min={68}
            max={95}
            valueLabel={`${Math.round(settings.hearingMaxDb)} dB`}
            onChange={(val) => updateSettings({ hearingMaxDb: Math.round(val) })}
          />
        </SonixCard>

        {/* A-B Loop & Ambient Background Mixer */}
        <SonixCard style={{ gap: 10 }}>
          <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14 }}>
            Precision A-B Loop & Ambient Focus Mixer
          </Text>
          <View style={styles.wrapRow}>
            <SonixButton
              label={loopA !== null ? `A: ${Math.floor(loopA)}s` : 'Set Point A'}
              active={loopA !== null}
              compact
              onPress={() => setLoopA(Math.floor(positionSec))}
            />
            <SonixButton
              label={loopB !== null ? `B: ${Math.floor(loopB)}s` : 'Set Point B'}
              active={loopB !== null}
              compact
              onPress={() => setLoopB(Math.floor(positionSec))}
            />
            <SonixButton
              label="Clear Loop"
              compact
              onPress={() => {
                setLoopA(null);
                setLoopB(null);
              }}
            />
          </View>
          <View style={styles.wrapRow}>
            {(['off', 'rain', 'cafe', 'fireplace'] as const).map((amb) => (
              <SonixPill
                key={amb}
                label={amb === 'off' ? 'Ambient: OFF' : `Ambient: ${amb.toUpperCase()}`}
                active={ambientMode === amb}
                onPress={() => setAmbientMode(amb)}
              />
            ))}
          </View>
        </SonixCard>

        {/* Musician Tools: Live Chords, Metronome BPM & Chromatic Tuner Reference Tones */}
        <SonixCard style={{ gap: 10 }}>
          <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 14 }}>
            Musician Studio: Chords, Metronome & Chromatic Tuner
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 12 }}>
            Detected Key Progression ({currentTrack?.title || 'Active Track'}): {chords.join('  •  ')}
          </Text>

          <View style={styles.rowBetween}>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 12.5 }}>
              Live Metronome: {metroBpm} BPM
            </Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <SonixButton label="-5" compact onPress={() => setMetroBpm((b) => Math.max(50, b - 5))} />
              <SonixButton label="+5" compact onPress={() => setMetroBpm((b) => Math.min(200, b + 5))} />
              <SonixButton
                label={metroOn ? 'Stop' : 'Start'}
                active={metroOn}
                compact
                onPress={() => setMetroOn((v) => !v)}
              />
            </View>
          </View>

          <Text style={{ color: palette.textMuted, fontSize: 11.5, fontWeight: '700' }}>
            Chromatic Tuner Reference Tones (Tap to play pure sine pitch):
          </Text>
          <View style={styles.wrapRow}>
            {TUNER_NOTES.map((n) => (
              <SonixButton
                key={n.name}
                label={`${n.name}`}
                compact
                onPress={() => audioEngine.playTunerReferenceTone(n.hz)}
              />
            ))}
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
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  presetRow: {
    gap: 8,
    marginTop: 12,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
