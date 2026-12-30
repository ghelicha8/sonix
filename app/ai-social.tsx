import * as Clipboard from 'expo-clipboard';
import React, { useMemo, useState } from 'react';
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
  SonixSlider,
} from '../src/components/ui/SonixPrimitives';
import { useSonixStore } from '../src/state/SonixStore';
import { useSonixTheme } from '../src/theme/ThemeContext';

export default function AiSocialScreen() {
  const {
    tracks,
    followedArtists,
    playlists,
    createPlaylist,
    addTrackToPlaylist,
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
  const [tripMinutes, setTripMinutes] = useState(35);
  const [privateSession, setPrivateSession] = useState(false);
  const [guestMode, setGuestMode] = useState(false);
  const [cleanOnly, setCleanOnly] = useState(false);
  const [journalNote, setJournalNote] = useState('');
  const [journalEntries, setJournalEntries] = useState<Array<{ id: string; text: string; date: string }>>([]);
  const [partyCode] = useState('SNX-9421');

  const wrappedStats = useMemo(() => {
    const totalPlays = tracks.reduce((sum, tr) => sum + tr.playCount, 0);
    const topGenreMap = new Map<string, number>();
    for (const tr of tracks) {
      topGenreMap.set(tr.genre, (topGenreMap.get(tr.genre) || 0) + 1);
    }
    const topGenre =
      Array.from(topGenreMap.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Electronic';
    return {
      totalPlays,
      topGenre,
      followedCount: followedArtists.length,
      playlistCount: playlists.length,
    };
  }, [tracks, followedArtists.length, playlists.length]);

  const generateAiMix = async (overridePrompt?: string) => {
    const q = (overridePrompt ?? prompt).trim();
    if (!q) return;
    setAiStatus(`Searching live streams matching "${q}"...`);
    const { tracks: found } = await runLiveSearch(q, 'all');
    const match = found.find((t) => Boolean(t.audioUrl)) ?? found[0] ?? tracks[0];
    if (match) {
      playTrack(match);
      setAiStatus(`AI Mix live match -> Playing "${match.title}" by ${match.artistName}`);
    } else {
      setAiStatus('No live tracks matched yet. Try another mood prompt.');
    }
  };

  const buildTripPlaylist = async () => {
    const targetSec = tripMinutes * 60;
    const picked = [];
    let acc = 0;
    for (const tr of tracks) {
      if (tr.deletedAt || tr.inPrivateVault) continue;
      picked.push(tr);
      acc += tr.durationSec || 210;
      if (acc >= targetSec) break;
    }
    const pl = await createPlaylist(`Trip Mix (${tripMinutes} min)`, `Auto-sized to ${Math.round(acc / 60)}m`, '#0EA5E9');
    for (const tr of picked) {
      await addTrackToPlaylist(tr, pl.id);
    }
    setAiStatus(`Created "${pl.name}" (${picked.length} tracks, ~${Math.round(acc / 60)} min) in SQLite.`);
  };

  const runSmartPlaylistSplitter = async () => {
    const byPlatform = new Map<string, typeof tracks>();
    for (const tr of tracks) {
      if (tr.deletedAt || tr.inPrivateVault) continue;
      const arr = byPlatform.get(tr.platform) || [];
      arr.push(tr);
      byPlatform.set(tr.platform, arr);
    }
    let createdCount = 0;
    for (const [plat, list] of byPlatform.entries()) {
      if (list.length < 2) continue;
      const pl = await createPlaylist(`Smart Split: ${plat.toUpperCase()}`, `Auto-split by AI Splitter`, '#8B5CF6');
      for (const tr of list.slice(0, 12)) {
        await addTrackToPlaylist(tr, pl.id);
      }
      createdCount += 1;
    }
    setAiStatus(
      createdCount > 0
        ? `AI Smart Splitter created ${createdCount} organized SQLite playlists.`
        : 'Add more tracks to split across platforms/genres.'
    );
  };

  return (
    <ModalShell
      title="AI & Social + Android Sync"
      subtitle="Zero-Server Android Handoff • AI DJ • Time Machine • Wrapped"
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

        {/* AI Context Mixes, Music Time Machine, Prompt DJ, Trip Playlist & Smart Splitter */}
        <SonixCard style={{ gap: 10 }}>
          <View style={styles.secRow}>
            <CpuAiIcon size={16} color={palette.primary} />
            <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14 }}>
              AI Prompt DJ, Context Mixes & Music Time Machine
            </Text>
          </View>

          <View style={styles.wrapRow}>
            {[
              { label: 'Rainy Focus', q: 'rainy lofi chill acoustic' },
              { label: 'Night Drive', q: 'synthwave midnight drive' },
              { label: 'Traffic Calm', q: 'ambient piano calm' },
              { label: '90s Time Machine', q: '1990s classic hits' },
              { label: '2000s Throwback', q: '2000s top hits' },
            ].map((m) => (
              <SonixPill key={m.label} label={m.label} onPress={() => void generateAiMix(m.q)} />
            ))}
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
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <SonixButton label="Generate AI Mix" active compact onPress={() => void generateAiMix()} style={{ flex: 1 }} />
            <SonixButton label="AI Smart Splitter" compact onPress={() => void runSmartPlaylistSplitter()} style={{ flex: 1 }} />
          </View>

          <SonixSlider
            label="Trip Duration Playlist Builder"
            value={tripMinutes}
            min={15}
            max={120}
            step={5}
            valueLabel={`${tripMinutes} min`}
            onChange={(v) => setTripMinutes(Math.round(v))}
          />
          <SonixButton label={`Build ${tripMinutes}-Min Trip Playlist`} compact onPress={() => void buildTripPlaylist()} />

          {aiStatus && (
            <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 12 }}>
              {aiStatus}
            </Text>
          )}
        </SonixCard>

        {/* Privacy Modes, Live Wrapped DNA, Music Journal & Offline Taste Blend */}
        <SonixCard style={{ gap: 10 }}>
          <View style={styles.secRow}>
            <LiveRadioIcon size={16} color={palette.accent} />
            <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14 }}>
              Zero-Server Social, Wrapped DNA & Music Journal
            </Text>
          </View>
          <View style={styles.wrapRow}>
            <SonixPill label={privateSession ? 'Private Session: ON' : 'Private Session'} active={privateSession} onPress={() => setPrivateSession((v) => !v)} />
            <SonixPill label={guestMode ? 'Guest Mode: ON' : 'Guest Mode'} active={guestMode} onPress={() => setGuestMode((v) => !v)} />
            <SonixPill label={cleanOnly ? 'Clean Only: ON' : 'Clean Filter'} active={cleanOnly} onPress={() => setCleanOnly((v) => !v)} />
          </View>

          <Text style={{ color: palette.textMuted, fontSize: 12, lineHeight: 18 }}>
            Wrapped DNA: {wrappedStats.totalPlays} plays • Top Genre: {wrappedStats.topGenre} •{' '}
            {wrappedStats.followedCount} followed artists • {wrappedStats.playlistCount} SQLite playlists{'\n'}
            Party Jukebox / Multi-Phone Amp Code: <Text style={{ color: palette.primary, fontWeight: '900' }}>{partyCode}</Text>
          </Text>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              value={journalNote}
              onChangeText={setJournalNote}
              placeholder="Write a geo-tagged music memory..."
              placeholderTextColor={palette.textMuted}
              style={[
                styles.input,
                {
                  flex: 1,
                  marginVertical: 0,
                  color: palette.text,
                  borderColor: palette.border,
                  backgroundColor: palette.backgroundSecondary,
                },
              ]}
            />
            <SonixButton
              label="Log"
              active
              compact
              onPress={() => {
                if (!journalNote.trim()) return;
                setJournalEntries((prev) => [
                  { id: `jn-${Date.now()}`, text: journalNote.trim(), date: new Date().toLocaleDateString() },
                  ...prev.slice(0, 5),
                ]);
                setJournalNote('');
              }}
            />
          </View>
          {journalEntries.map((j) => (
            <Text key={j.id} style={{ color: palette.textMuted, fontSize: 11.5 }}>
              • [{j.date}] {j.text}
            </Text>
          ))}
          <SonixButton
            label="Copy Offline Taste Blend Code"
            compact
            onPress={async () => {
              const code = `SONIX-BLEND:${wrappedStats.topGenre}:${partyCode}:${tracks.length}`;
              await Clipboard.setStringAsync(code);
              setAiStatus(`Copied Offline Taste Blend code (${code}) to share with a friend.`);
            }}
          />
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
    marginVertical: 4,
    fontSize: 13,
  },
});
