import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  CheckIcon,
  CpuAiIcon,
  DevicesSyncIcon,
  LiveRadioIcon,
  ShareWifiIcon,
} from '../src/components/icons/MusicalNoteIcons';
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
    runLiveSearch,
    syncedDevices,
    handoffToDevice,
    lastSyncMessage,
    simulatedPosture,
    setSimulatedPosture,
  } = useSonixStore();
  const { palette, formFactor } = useSonixTheme();

  const [prompt, setPrompt] = useState('Midnight cyber drive electronic synth');
  const [aiStatus, setAiStatus] = useState<string | null>(null);
  const [partyCode] = useState('SNX-9421');

  const generateAiMix = async () => {
    setAiStatus(`Searching live streams matching "${prompt}"...`);
    const { tracks: found } = await runLiveSearch(prompt, 'all');
    const match = found.find((t) => Boolean(t.audioUrl)) ?? found[0] ?? tracks[0];
    if (match) {
      playTrack(match);
      setAiStatus(`AI Mix live match -> Playing "${match.title}" by ${match.artistName}`);
    } else {
      setAiStatus('No live tracks matched yet. Try another mood prompt.');
    }
  };

  return (
    <ModalShell
      title="AI & Social + Android Sync"
      subtitle="Zero-Server Android Handoff • Live AI DJ • Listening Party"
    >
      <ScrollView
        keyboardShouldPersistTaps="always"
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <SonixCard elevated>
          <View style={styles.secRow}>
            <ShareWifiIcon size={16} color={palette.primary} />
            <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 14, flex: 1 }}>
              Zero-Server Android Ecosystem Sync (mDNS / LAN / BT)
            </Text>
          </View>
          <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 4 }}>
            Hand off active track + timestamp + active 8-Style UI + Dynamic Cover Theme + Per-Device EQ Profile.
          </Text>

          {lastSyncMessage && (
            <View style={[styles.syncBanner, { backgroundColor: palette.surfaceElevated, borderColor: palette.success }]}>
              <CheckIcon size={14} color={palette.success} />
              <Text style={{ color: palette.success, fontWeight: '800', fontSize: 12, flex: 1 }}>
                {lastSyncMessage}
              </Text>
            </View>
          )}

          <View style={{ gap: 10, marginTop: 12 }}>
            {syncedDevices.map((dev) => (
              <View key={dev.id} style={[styles.deviceRow, { borderColor: palette.border }]}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: dev.connected ? palette.success : palette.textMuted },
                  ]}
                />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13.5 }}>
                    {dev.name}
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

        <SonixCard>
          <View style={styles.secRow}>
            <DevicesSyncIcon size={16} color={palette.primary} />
            <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14 }}>
              Android Form-Factor & Foldable Posture Engine
            </Text>
          </View>
          <Text style={{ color: palette.textMuted, fontSize: 11.5, marginTop: 4 }}>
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

        <SonixCard>
          <View style={styles.secRow}>
            <CpuAiIcon size={16} color={palette.primary} />
            <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14 }}>
              AI Mood & BPM Live Prompt Mixer
            </Text>
          </View>
          <TextInput
            value={prompt}
            onChangeText={setPrompt}
            onSubmitEditing={() => void generateAiMix()}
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
          <SonixButton label="Generate Instant AI Mix" active onPress={() => void generateAiMix()} />
          {aiStatus && (
            <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 12, marginTop: 8 }}>
              {aiStatus}
            </Text>
          )}
        </SonixCard>

        <SonixCard>
          <View style={styles.secRow}>
            <LiveRadioIcon size={16} color={palette.accent} />
            <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14 }}>
              Zero-Latency Listening Party
            </Text>
          </View>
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
  secRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  syncBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  statusDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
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
