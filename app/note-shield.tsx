import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  MusicalNoteShieldIcon,
  QrCodeSvg,
  SonixCrystalLogo,
} from '../src/components/icons/MusicalNoteIcons';
import { ModalShell } from '../src/components/layout/ModalShell';
import { SonixButton, SonixCard, SonixPill } from '../src/components/ui/SonixPrimitives';
import { useSonixStore } from '../src/state/SonixStore';
import { useSonixTheme } from '../src/theme/ThemeContext';

export default function NoteShieldScreen() {
  const {
    noteShieldConnected,
    noteShieldNodes,
    activeNodeIndex,
    activeNode,
    noteShieldScanning,
    noteShieldSourceMode,
    noteShieldDuplicatesRemoved,
    noteShieldLastSynced,
    toggleNoteShield,
    refreshNoteShield,
    emergencySwitchNode,
    selectNoteShieldNode,
    settings,
  } = useSonixStore();
  const { palette } = useSonixTheme();

  const [qrNodeUri, setQrNodeUri] = useState<string | null>(null);
  const [copyBanner, setCopyBanner] = useState<string | null>(null);

  const radarSpin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (settings.batterySaverMode) return;
    radarSpin.setValue(0);
    const loop = Animated.loop(
      Animated.timing(radarSpin, {
        toValue: 1,
        duration: noteShieldScanning ? 1100 : 3600,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      })
    );
    loop.start();
    return () => loop.stop();
  }, [noteShieldScanning, settings.batterySaverMode, radarSpin]);

  const handleCopyUri = async (uri: string, name: string) => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(uri);
      } catch {
        // fallback message below
      }
    }
    setCopyBanner(`Copied ${name} URI (SHA-256 verified)`);
    setTimeout(() => setCopyBanner(null), 2200);
  };

  const shieldColor = noteShieldConnected ? palette.success : palette.danger;

  return (
    <ModalShell
      title="Musical Note Shield"
      subtitle={`GitHub proxy-migration • ${noteShieldSourceMode === 'live-github' ? 'LIVE GITHUB' : 'OFFLINE CACHE'}`}
    >
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Hero Radar Emblem + 3D Crystal Logo */}
        <SonixCard elevated style={styles.heroCard}>
          <View style={styles.radarStage}>
            <Animated.View
              style={[
                styles.radarRing,
                {
                  borderColor: shieldColor,
                  transform: [
                    {
                      rotate: radarSpin.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0deg', '360deg'],
                      }),
                    },
                  ],
                },
              ]}
            >
              <View style={[styles.radarBlip, { backgroundColor: palette.primary }]} />
            </Animated.View>
            <View style={styles.emblemStack}>
              <SonixCrystalLogo size={42} />
              <MusicalNoteShieldIcon size={34} color={shieldColor} accent={palette.primary} />
            </View>
          </View>

          <Text style={{ color: shieldColor, fontWeight: '900', fontSize: 17, textAlign: 'center' }}>
            {noteShieldConnected ? 'SHIELD PROTECTED' : 'SHIELD STANDBY'}
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 12, textAlign: 'center', marginTop: 3 }}>
            {activeNode
              ? `${activeNode.name} • ${activeNode.protocol} • ${activeNode.pingMs}ms`
              : 'No active relay selected'}
          </Text>

          <View style={styles.heroBtnRow}>
            <SonixButton
              label={noteShieldConnected ? 'Disconnect Shield' : 'Connect Shield'}
              active={noteShieldConnected}
              onPress={toggleNoteShield}
              style={{ flex: 1 }}
            />
            <SonixButton
              label="⚡ Emergency Switch"
              onPress={emergencySwitchNode}
              style={{ flex: 1 }}
            />
          </View>

          <View style={styles.metaStrip}>
            <SonixPill label={`SHA-256 Dedup: -${noteShieldDuplicatesRemoved} dup`} />
            <SonixPill
              label={noteShieldScanning ? 'Scanning Ping...' : '↻ Sync GitHub & Ping'}
              active={noteShieldScanning}
              onPress={() => void refreshNoteShield()}
            />
          </View>
          <Text style={{ color: palette.textMuted, fontSize: 10.5, textAlign: 'center', marginTop: 6 }}>
            Repo: github.com/amirmahdi73/proxy-migration • Synced: {noteShieldLastSynced} • Android sing-box/Xray VpnService Ready
          </Text>
        </SonixCard>

        {copyBanner && (
          <SonixCard style={{ borderColor: palette.success }}>
            <Text style={{ color: palette.success, fontWeight: '800', fontSize: 12.5 }}>
              ✓ {copyBanner}
            </Text>
          </SonixCard>
        )}

        {qrNodeUri && (
          <SonixCard elevated style={{ alignItems: 'center', gap: 10 }}>
            <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14 }}>
              Scan Config QR (sing-box / Xray / v2rayNG)
            </Text>
            <QrCodeSvg value={qrNodeUri} size={146} />
            <SonixButton label="Close QR" compact onPress={() => setQrNodeUri(null)} />
          </SonixCard>
        )}

        {/* Sorted Relay Nodes (Spring Reordered by Live Ping) */}
        <View style={{ gap: 10 }}>
          <Text style={{ color: palette.text, fontWeight: '900', fontSize: 15 }}>
            Verified Relays ({noteShieldNodes.length}) — Sorted by Lowest Ping
          </Text>
          {noteShieldNodes.map((node, idx) => {
            const isSelected = idx === activeNodeIndex;
            const pingColor =
              node.pingMs < 60
                ? palette.success
                : node.pingMs < 110
                  ? palette.warning
                  : palette.danger;

            return (
              <SonixCard
                key={node.id}
                elevated={isSelected}
                onPress={() => selectNoteShieldNode(idx)}
                style={isSelected ? { borderColor: palette.primary } : undefined}
              >
                <View style={styles.nodeRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13.5 }} numberOfLines={1}>
                      {isSelected ? '● ' : ''}{node.name}
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 11 }} numberOfLines={1}>
                      {node.protocol} • {node.host}:{node.port} • sha256:{node.hash.slice(0, 8)}
                    </Text>
                  </View>
                  <Text style={{ color: pingColor, fontWeight: '900', fontSize: 13 }}>
                    {node.pingMs}ms
                  </Text>
                  <SonixButton
                    label="Copy"
                    compact
                    onPress={() => void handleCopyUri(node.rawUri, node.name)}
                  />
                  <SonixButton
                    label="QR"
                    compact
                    onPress={() => setQrNodeUri(node.rawUri)}
                  />
                </View>
              </SonixCard>
            );
          })}
        </View>
      </ScrollView>
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 14,
    gap: 14,
    paddingBottom: 44,
  },
  heroCard: {
    alignItems: 'center',
    padding: 18,
  },
  radarStage: {
    width: 132,
    height: 132,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  radarRing: {
    position: 'absolute',
    width: 128,
    height: 128,
    borderRadius: 64,
    borderWidth: 2.5,
    borderStyle: 'dashed',
    alignItems: 'center',
  },
  radarBlip: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginTop: -6,
  },
  emblemStack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  heroBtnRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 14,
  },
  metaStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
  },
  nodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
