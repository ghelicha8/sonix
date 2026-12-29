import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ModalShell } from '../src/components/layout/ModalShell';
import {
  SonixButton,
  SonixCard,
  SonixPill,
} from '../src/components/ui/SonixPrimitives';
import { useSonixStore } from '../src/state/SonixStore';
import { useSonixTheme } from '../src/theme/ThemeContext';

export default function AiSocialScreen() {
  const {
    tracks,
    playTrack,
    syncedDevices,
    handoffToDevice,
    lastSyncMessage,
    simulatedPosture,
    setSimulatedPosture,
  } = useSonixStore();
  const { palette, formFactor } = useSonixTheme();

  const [prompt, setPrompt] = useState('Midnight cyber drive 126 BPM neon synth');
  const [aiStatus, setAiStatus] = useState<string | null>(null);
  const [partyCode] = useState('SNX-9421');

  const generateAiMix = () => {
    const lower = prompt.toLowerCase();
    const match =
      tracks.find((tr) => tr.genre.toLowerCase().includes('cyber') && lower.includes('cyber')) ??
      tracks.find((tr) => tr.bpm >= 120) ??
      tracks[0];
    playTrack(match);
    setAiStatus(`AI Mix generated for "${prompt}" → Playing "${match.title}" (${match.bpm} BPM)`);
  };

  return (
    <ModalShell
      title="AI & Social + Android Sync"
      subtitle="Zero-Server Android Handoff • AI DJ • Listening Party"
    >
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Pillar 5: Zero-Server Cross-Device Android Handoff & Auto-Profile */}
        <SonixCard elevated>
          <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 14 }}>
            📡 Zero-Server Android Ecosystem Sync (mDNS / LAN / BT)
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 3 }}>
            Instantly hand off active track + exact ms timestamp + active 8-Style UI + Dynamic Cover Theme + Per-Device EQ Profile.
          </Text>

          {lastSyncMessage && (
            <View style={[styles.syncBanner, { backgroundColor: palette.surfaceElevated, borderColor: palette.success }]}>
              <Text style={{ color: palette.success, fontWeight: '800', fontSize: 12 }}>
                ✓ {lastSyncMessage}
              </Text>
            </View>
          )}

          <View style={{ gap: 10, marginTop: 12 }}>
            {syncedDevices.map((dev) => (
              <View key={dev.id} style={[styles.deviceRow, { borderColor: palette.border }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13.5 }}>
                    {dev.connected ? '🟢 ' : '⚪ '}{dev.name}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                    {dev.androidVersion} • {dev.ipAddress} • EQ: {dev.eqProfile} • {dev.refreshCapHz}Hz
                  </Text>
                </View>
                <SonixButton
                  label="Handoff"
                  active={dev.connected}
                  compact
                  onPress={() => handoffToDevice(dev.id)}
                />
              </View>
            ))}
          </View>
        </SonixCard>

        {/* Pillar 5: Android Multi-Form-Factor Posture Tester */}
        <SonixCard>
          <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14 }}>
            📱 Android Form-Factor & Foldable Posture Engine
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 11.5, marginTop: 2 }}>
            Active: {formFactor.formFactor} • WindowSizeClass: {formFactor.windowSizeClass} • GPU: {formFactor.gpuTier}
          </Text>
          <View style={[styles.wrapRow, { marginTop: 10 }]}>
            {(
              [
                { id: 'normal', label: 'Phone / Adaptive' },
                { id: 'flex-tabletop', label: 'Foldable Flex / Tabletop' },
                { id: 'tv-leanback', label: 'Android TV 10ft Leanback' },
              ] as const
            ).map((p) => (
              <SonixPill
                key={p.id}
                label={p.label}
                active={simulatedPosture === p.id}
                onPress={() => setSimulatedPosture(p.id)}
              />
            ))}
          </View>
        </SonixCard>

        {/* AI Mood / BPM Mix Generator */}
        <SonixCard>
          <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14 }}>
            🤖 AI Mood & BPM Prompt Mixer
          </Text>
          <TextInput
            value={prompt}
            onChangeText={setPrompt}
            placeholderTextColor={palette.textMuted}
            style={[
              styles.input,
              {
                color: palette.text,
                borderColor: palette.border,
                backgroundColor: palette.backgroundSecondary,
              },
            ]}
          />
          <SonixButton label="Generate Instant AI Mix" active onPress={generateAiMix} />
          {aiStatus && (
            <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 12, marginTop: 8 }}>
              ✦ {aiStatus}
            </Text>
          )}
        </SonixCard>

        {/* Live Listening Party */}
        <SonixCard>
          <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14 }}>
            🎉 Zero-Latency Listening Party
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 4 }}>
            Room Code: <Text style={{ color: palette.primary, fontWeight: '900' }}>{partyCode}</Text> • 4 listeners synced via local mesh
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
  syncBanner: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginVertical: 10,
    fontSize: 13,
  },
});
