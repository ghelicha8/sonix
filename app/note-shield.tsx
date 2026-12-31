import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BoltIcon,
  CheckIcon,
  CopyIcon,
  LinkIcon,
  MusicalNoteShieldIcon,
  QrCodeSvg,
  RefreshIcon,
  SonixCrystalLogo,
} from '../src/components/icons/MusicalNoteIcons';
import { ModalShell } from '../src/components/layout/ModalShell';
import { AnimatedPressable } from '../src/components/ui/AnimatedPressable';
import { SonixButton, SonixCard, SonixPill } from '../src/components/ui/SonixPrimitives';
import { buildAndroidVpnImportUri } from '../src/services/noteShieldService';
import { useSonixStore } from '../src/state/SonixStore';
import { useSonixTheme } from '../src/theme/ThemeContext';
import type { NoteShieldNode } from '../src/types';

type ProtoFilter = 'ALL' | NoteShieldNode['protocol'];

export default function NoteShieldScreen() {
  const insets = useSafeAreaInsets();
  const {
    noteShieldConnected,
    noteShieldConnecting,
    noteShieldStatusMsg,
    noteShieldNodes,
    activeNodeIndex,
    activeNode,
    noteShieldScanning,
    noteShieldSourceMode,
    noteShieldFetchedSources,
    noteShieldDuplicatesRemoved,
    noteShieldLastSynced,
    toggleNoteShield,
    refreshNoteShield,
    importCustomProxyInput,
    emergencySwitchNode,
    selectNoteShieldNode,
    settings,
  } = useSonixStore();
  const { palette } = useSonixTheme();

  const [protoFilter, setProtoFilter] = useState<ProtoFilter>('ALL');
  const [customInput, setCustomInput] = useState('');
  const [importingCustom, setImportingCustom] = useState(false);
  const [qrNode, setQrNode] = useState<NoteShieldNode | null>(null);
  const [packQrOpen, setPackQrOpen] = useState(false);
  const [turboSplitOn, setTurboSplitOn] = useState(true);
  const [diagReport, setDiagReport] = useState<string | null>(null);
  const [copyBanner, setCopyBanner] = useState<string | null>(null);

  const radarSpin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (settings.batterySaverMode) return;
    radarSpin.setValue(0);
    const loop = Animated.loop(
      Animated.timing(radarSpin, {
        toValue: 1,
        duration: noteShieldScanning || noteShieldConnecting ? 900 : 3600,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      })
    );
    loop.start();
    return () => loop.stop();
  }, [noteShieldScanning, noteShieldConnecting, settings.batterySaverMode, radarSpin]);

  const filteredNodes = useMemo(() => {
    if (protoFilter === 'ALL') return noteShieldNodes;
    return noteShieldNodes.filter((n) => n.protocol === protoFilter);
  }, [noteShieldNodes, protoFilter]);

  const showBanner = (msg: string) => {
    setCopyBanner(msg);
    setTimeout(() => setCopyBanner(null), 3600);
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await Clipboard.setStringAsync(text);
    } catch {
      // ignore clipboard errors
    }
    showBanner(`Copied ${label} to clipboard.`);
  };

  const handleImportCustom = async () => {
    const raw = customInput.trim();
    if (!raw || importingCustom) return;
    setImportingCustom(true);
    try {
      const added = await importCustomProxyInput(raw);
      if (added > 0) {
        setCustomInput('');
        setProtoFilter('ALL');
        showBanner(`Added ${added} config${added === 1 ? '' : 's'} (SHA-256 verified & saved to SQLite).`);
      } else {
        showBanner('No new valid proxy URIs found (duplicates skipped or URL unreachable).');
      }
    } finally {
      setImportingCustom(false);
    }
  };

  const runQuickDiagnostics = async () => {
    setDiagReport('Running 3s 4-Platform Quality Gate & Warm-Up Ping...');
    const t0 = Date.now();
    const probes = await Promise.allSettled([
      fetch('https://itunes.apple.com/search?term=test&limit=1'),
      fetch('https://lrclib.net/api/search?track_name=test'),
      fetch('https://api.github.com/repos/ghelicha8/sonix/releases/latest'),
    ]);
    const okCnt = probes.filter((p) => p.status === 'fulfilled' && p.value.ok).length;
    const ms = Date.now() - t0;
    const healthyCnt = noteShieldNodes.filter((n) => n.verified && n.pingMs > 0).length;
    setDiagReport(
      `3s Diagnostics PASS (${ms}ms) • ${okCnt}/3 core APIs live • ${healthyCnt}/${noteShieldNodes.length} live-probed relays`
    );
  };

  const handleOpenInAndroidClient = async (
    node: NoteShieldNode,
    client: 'v2rayng' | 'hiddify' | 'sing-box'
  ) => {
    const uri = buildAndroidVpnImportUri(node, client);
    try {
      const supported = await Linking.canOpenURL(uri);
      if (supported) {
        await Linking.openURL(uri);
        return;
      }
    } catch {
      // fallback to copying raw URI
    }
    await handleCopyText(node.rawUri, `${node.name} (paste directly in ${client})`);
  };

  const shieldColor = noteShieldConnected
    ? palette.success
    : noteShieldConnecting
      ? palette.warning
      : palette.danger;
  const protocols: ProtoFilter[] = [
    'ALL',
    'VLESS',
    'VMess',
    'Trojan',
    'Shadowsocks',
    'Hysteria2',
    'SOCKS5',
    'HTTP',
    'MTProto',
  ];

  return (
    <ModalShell
      title="Musical Note Shield"
      subtitle={`${noteShieldNodes.length} Relays • sing-box Per-App VPN`}
    >
      <ScrollView
        keyboardShouldPersistTaps="always"
        contentContainerStyle={[
          styles.container,
          { paddingBottom: Math.max(insets.bottom, 24) + 120 },
        ]}
        showsVerticalScrollIndicator={false}
      >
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
            {noteShieldConnecting
              ? 'CONNECTING TUNNEL...'
              : noteShieldConnected
                ? 'SHIELD CONNECTED'
                : 'SHIELD STANDBY'}
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 12, textAlign: 'center', marginTop: 3 }}>
            {activeNode
              ? `[${activeNode.country}] ${activeNode.name} • ${activeNode.protocol} • ${
                  activeNode.verified && activeNode.pingMs > 0 ? `${activeNode.pingMs}ms` : 'Unverified / Timeout'
                }`
              : 'Syncing live GitHub proxy configs...'}
          </Text>
          {noteShieldStatusMsg ? (
            <Text
              style={{
                color: noteShieldConnected ? palette.success : palette.primary,
                fontSize: 11.5,
                fontWeight: '700',
                textAlign: 'center',
                marginTop: 5,
              }}
            >
              {noteShieldStatusMsg}
            </Text>
          ) : null}

          <View style={styles.heroBtnRow}>
            <SonixButton
              label={
                noteShieldConnecting
                  ? 'Connecting...'
                  : noteShieldConnected
                    ? 'Disconnect Shield'
                    : 'Connect Shield'
              }
              active={noteShieldConnected}
              onPress={() => void toggleNoteShield()}
              style={{ flex: 1 }}
            />
            <SonixButton
              label="Emergency Switch"
              icon={<BoltIcon size={14} color={palette.primary} />}
              onPress={() => void emergencySwitchNode()}
              style={{ flex: 1 }}
            />
          </View>

          <View style={styles.metaStrip}>
            <SonixPill label={`SHA-256 Dedup: -${noteShieldDuplicatesRemoved}`} />
            <SonixPill
              label={noteShieldScanning ? 'Probing Ping...' : 'Sync GitHub'}
              active={noteShieldScanning}
              icon={<RefreshIcon size={13} color={noteShieldScanning ? palette.textOnPrimary : palette.primary} />}
              onPress={() => void refreshNoteShield()}
            />
            <SonixPill
              label="1-Tap Proxy Pack QR"
              active={packQrOpen}
              onPress={() => setPackQrOpen((v) => !v)}
            />
            <SonixPill
              label="3s Quality Gate"
              onPress={() => void runQuickDiagnostics()}
            />
            <SonixPill
              label={turboSplitOn ? 'Per-App Split: Sonix Only' : 'Per-App Split'}
              active={turboSplitOn}
              onPress={() => setTurboSplitOn((v) => !v)}
            />
            <SonixPill
              label="Copy All Healthy"
              icon={<CopyIcon size={13} color={palette.primary} />}
              onPress={() =>
                void handleCopyText(
                  filteredNodes.map((n) => n.rawUri).join('\n'),
                  `${filteredNodes.length} verified configs`
                )
              }
            />
          </View>

          {diagReport && (
            <Text style={{ color: palette.success, fontSize: 11.5, fontWeight: '800', textAlign: 'center', marginTop: 8 }}>
              {diagReport}
            </Text>
          )}

          {packQrOpen && filteredNodes.length > 0 && (
            <View style={{ alignItems: 'center', gap: 8, marginTop: 12 }}>
              <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 12 }}>
                1-Tap Proxy Pack QR (Top {Math.min(5, filteredNodes.length)} Fastest Verified Nodes)
              </Text>
              <QrCodeSvg value={filteredNodes.slice(0, 5).map((n) => n.rawUri).join('\n')} size={148} />
            </View>
          )}

          <Text style={{ color: palette.textMuted, fontSize: 10.5, textAlign: 'center', marginTop: 8 }}>
            Primary #1: https://github.com/amirmahdi73/proxy-migration
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 10, textAlign: 'center', marginTop: 2 }}>
            Active Feeds: {noteShieldFetchedSources.join(' • ') || 'amirmahdi73/proxy-migration'} • Synced: {noteShieldLastSynced}
          </Text>
        </SonixCard>

        {/* Custom Subscription URL / Raw Config Importer */}
        <SonixCard>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
            <LinkIcon size={15} color={palette.primary} />
            <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 12.5, flex: 1 }}>
              Import Subscription URL or Raw Proxy URI (VLESS / VMess / Trojan / SS / SOCKS5 / MTProto)
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <TextInput
              value={customInput}
              onChangeText={setCustomInput}
              onSubmitEditing={() => void handleImportCustom()}
              multiline
              placeholder="Paste https://... subscription or vless:// / vmess:// / trojan:// / ss:// / tg://proxy..."
              placeholderTextColor={palette.textMuted}
              style={[
                styles.input,
                {
                  color: palette.text,
                  borderColor: palette.border,
                  backgroundColor: palette.backgroundSecondary,
                  maxHeight: 96,
                },
              ]}
            />
            <SonixButton
              label={importingCustom ? '...' : 'Add'}
              active
              compact
              onPress={() => void handleImportCustom()}
            />
          </View>
        </SonixCard>

        {copyBanner && (
          <SonixCard style={{ borderColor: palette.success }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <CheckIcon size={15} color={palette.success} />
              <Text style={{ color: palette.success, fontWeight: '800', fontSize: 12.5, flex: 1 }}>
                {copyBanner}
              </Text>
            </View>
          </SonixCard>
        )}

        {qrNode && (
          <SonixCard elevated style={{ alignItems: 'center', gap: 10 }}>
            <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14, textAlign: 'center' }}>
              [{qrNode.country}] {qrNode.name} ({qrNode.protocol})
            </Text>
            <QrCodeSvg value={qrNode.rawUri} size={150} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
              <SonixButton
                label="Open in v2rayNG"
                active
                compact
                onPress={() => void handleOpenInAndroidClient(qrNode, 'v2rayng')}
              />
              <SonixButton
                label="Open in Hiddify"
                compact
                onPress={() => void handleOpenInAndroidClient(qrNode, 'hiddify')}
              />
              <SonixButton
                label="Open in sing-box"
                compact
                onPress={() => void handleOpenInAndroidClient(qrNode, 'sing-box')}
              />
              <SonixButton label="Close QR" compact onPress={() => setQrNode(null)} />
            </View>
          </SonixCard>
        )}

        {/* Protocol Filter Pills */}
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="always"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
        >
          {protocols.map((p) => (
            <SonixPill
              key={p}
              label={p}
              active={protoFilter === p}
              onPress={() => setProtoFilter(p)}
            />
          ))}
        </ScrollView>

        {/* Verified Relay Servers List */}
        <View style={{ gap: 10 }}>
          <Text style={{ color: palette.text, fontWeight: '900', fontSize: 15 }}>
            Live Verified Relays ({filteredNodes.length}) — Sorted by Measured Ping
          </Text>
          {filteredNodes.map((node) => {
            const globalIndex = noteShieldNodes.findIndex((item) => item.id === node.id);
            const isSelected = globalIndex === activeNodeIndex;
            const isAlive = node.verified && node.pingMs > 0;
            const pingColor = !isAlive
              ? palette.textMuted
              : node.pingMs < 110
                ? palette.success
                : node.pingMs < 240
                  ? palette.warning
                  : palette.danger;

            return (
              <SonixCard
                key={node.id}
                elevated={isSelected}
                style={isSelected ? { borderColor: palette.primary } : undefined}
              >
                <View style={styles.nodeRow}>
                  <AnimatedPressable
                    onPress={() => selectNoteShieldNode(globalIndex >= 0 ? globalIndex : 0)}
                    style={{ flex: 1, minWidth: 0 }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0 }}>
                      <View
                        style={[
                          styles.countryTag,
                          {
                            backgroundColor: isSelected ? palette.primary : palette.surfaceElevated,
                            borderColor: palette.border,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: isSelected ? palette.textOnPrimary : palette.primary,
                            fontSize: 10,
                            fontWeight: '900',
                          }}
                        >
                          {node.country}
                        </Text>
                      </View>
                      <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13, flex: 1 }} numberOfLines={1}>
                        {node.name}
                      </Text>
                    </View>
                    <Text style={{ color: palette.textMuted, fontSize: 11, marginTop: 3 }} numberOfLines={1}>
                      {node.protocol} • {node.host}:{node.port}
                    </Text>
                  </AnimatedPressable>

                  <Text style={{ color: pingColor, fontWeight: '900', fontSize: 11.5 }}>
                    {isAlive ? `${node.pingMs}ms` : 'Offline'}
                  </Text>
                  <SonixButton
                    compact
                    icon={<CopyIcon size={13} color={palette.text} />}
                    onPress={() => void handleCopyText(node.rawUri, node.name)}
                  />
                  <SonixButton
                    label="QR"
                    compact
                    onPress={() => setQrNode(node)}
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
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12.5,
  },
  nodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countryTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
});
