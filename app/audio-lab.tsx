import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { ModalShell } from '../src/components/layout/ModalShell';
import {
  SonixCard,
  SonixPill,
  SonixSlider,
  SonixToggle,
} from '../src/components/ui/SonixPrimitives';
import { EQ_FREQUENCIES, EQ_PRESETS } from '../src/services/audioEngine';
import { useSonixStore } from '../src/state/SonixStore';
import { useSonixTheme } from '../src/theme/ThemeContext';
import { AudioEqState } from '../src/types';

export default function AudioLabScreen() {
  const { eqState, updateEq, applyEqPreset, settings, updateSettings } = useSonixStore();
  const { palette } = useSonixTheme();

  const presets = Object.keys(EQ_PRESETS) as Array<AudioEqState['preset']>;

  return (
    <ModalShell title="Audio Lab DSP" subtitle="Live 10-Band Biquad Web Audio + Android AudioEffect">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <SonixCard elevated>
          <View style={styles.rowBetween}>
            <View>
              <Text style={{ color: palette.text, fontWeight: '900', fontSize: 15 }}>
                Master 10-Band DSP Engine
              </Text>
              <Text style={{ color: palette.primary, fontSize: 11.5, fontWeight: '700' }}>
                Preset: {eqState.preset} • Live BiquadFilter Chain
              </Text>
            </View>
            <SonixToggle
              value={eqState.enabled}
              onValueChange={(v) => updateEq({ enabled: v })}
            />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presetRow}>
            {presets.map((p) => (
              <SonixPill
                key={p}
                label={p}
                active={eqState.preset === p}
                onPress={() => applyEqPreset(p)}
              />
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

        {/* Bass Boost, Spatial 3D, Playback Speed, Hearing Guard */}
        <SonixCard>
          <View style={{ gap: 14 }}>
            <SonixSlider
              label="Sub-Bass Boost (85Hz LowShelf)"
              value={eqState.bassBoost}
              min={0}
              max={100}
              valueLabel={`${Math.round(eqState.bassBoost)}%`}
              onChange={(val) => updateEq({ bassBoost: Math.round(val) })}
            />
            <SonixSlider
              label="Spatial 3D Soundstage"
              value={eqState.spatial3D}
              min={0}
              max={100}
              valueLabel={`${Math.round(eqState.spatial3D)}%`}
              onChange={(val) => updateEq({ spatial3D: Math.round(val) })}
            />
            <SonixSlider
              label="Playback Speed / Pitch Rate"
              value={eqState.playbackRate}
              min={0.5}
              max={1.75}
              valueLabel={`${eqState.playbackRate.toFixed(2)}×`}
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
  },
  presetRow: {
    gap: 8,
    marginTop: 12,
  },
});
