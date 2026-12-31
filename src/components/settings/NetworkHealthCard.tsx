import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useSonixTheme } from '../../theme/ThemeContext';
import {
  MusicalNoteShieldIcon,
  RefreshIcon,
} from '../icons/MusicalNoteIcons';
import { SonixButton, SonixCard } from '../ui/SonixPrimitives';

interface ServiceProbeResult {
  id: string;
  label: string;
  status: 'testing' | 'direct' | 'blocked';
  latencyMs: number | null;
}

const SERVICE_PROBES: Array<{ id: string; label: string; url: string }> = [
  { id: 'youtube', label: 'YouTube', url: 'https://www.youtube.com/generate_204' },
  { id: 'soundcloud', label: 'SoundCloud', url: 'https://soundcloud.com' },
  { id: 'deezer', label: 'Deezer / iTunes', url: 'https://itunes.apple.com/search?term=test&limit=1' },
  { id: 'podcasts', label: 'Podcasts RSS', url: 'https://itunes.apple.com/us/rss/toppodcasts/limit=1/json' },
  { id: 'lrclib', label: 'LRCLIB Lyrics', url: 'https://lrclib.net/api/search?track_name=test' },
  {
    id: 'github',
    label: 'GitHub Proxy Repo',
    url: 'https://raw.githubusercontent.com/barry-far/V2ray-Config/main/Sub1.txt',
  },
];

async function probeService(url: string): Promise<{ ok: boolean; ms: number | null }> {
  const start = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
  try {
    const res = await fetch(url, { method: 'HEAD', mode: 'no-cors', signal: ctrl.signal });
    clearTimeout(timer);
    // In `no-cors` opaque responses res.type === 'opaque' proves network reachability!
    const ok = res.ok || res.type === 'opaque' || (res.status >= 200 && res.status < 400);
    return { ok, ms: Math.max(8, Date.now() - start) };
  } catch {
    clearTimeout(timer);
    return { ok: false, ms: null };
  }
}

/**
 * Real Network & Stream Health Diagnostic Card in Settings:
 * Shows live green/red reachability + latency for YouTube, SoundCloud, Deezer/iTunes,
 * Podcasts RSS, LRCLIB, and GitHub Proxy Repo so users immediately see which services
 * work directly vs. need Note Shield!
 */
export function NetworkHealthCard() {
  const router = useRouter();
  const { palette } = useSonixTheme();
  const [results, setResults] = useState<ServiceProbeResult[]>(
    SERVICE_PROBES.map((s) => ({ id: s.id, label: s.label, status: 'testing', latencyMs: null }))
  );
  const [probing, setProbing] = useState(false);

  const runHealthCheck = useCallback(async () => {
    setProbing(true);
    setResults(
      SERVICE_PROBES.map((s) => ({ id: s.id, label: s.label, status: 'testing', latencyMs: null }))
    );
    const settled = await Promise.all(
      SERVICE_PROBES.map(async (s) => {
        const res = await probeService(s.url);
        return {
          id: s.id,
          label: s.label,
          status: res.ok ? ('direct' as const) : ('blocked' as const),
          latencyMs: res.ms,
        };
      })
    );
    setResults(settled);
    setProbing(false);
  }, []);

  useEffect(() => {
    void runHealthCheck();
  }, [runHealthCheck]);

  const directCount = results.filter((r) => r.status === 'direct').length;
  const blockedCount = results.filter((r) => r.status === 'blocked').length;

  return (
    <SonixCard elevated style={{ gap: 10 }}>
      <View style={styles.rowBetween}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14.5 }}>
            Live Network & Stream Health
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 11.5, marginTop: 2 }}>
            {probing
              ? 'Probing live music & proxy endpoints...'
              : `${directCount}/${SERVICE_PROBES.length} Direct • ${
                  blockedCount > 0 ? `${blockedCount} need Note Shield` : 'All services reachable'
                }`}
          </Text>
        </View>
        <SonixButton
          label={probing ? '...' : 'Re-Test'}
          compact
          icon={<RefreshIcon size={13} color={palette.primary} />}
          onPress={() => void runHealthCheck()}
        />
      </View>

      <View style={styles.grid}>
        {results.map((item) => {
          const color =
            item.status === 'direct'
              ? palette.success
              : item.status === 'blocked'
                ? palette.danger
                : palette.warning;
          return (
            <View
              key={item.id}
              style={[
                styles.chip,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: color,
                },
              ]}
            >
              <View style={[styles.dot, { backgroundColor: color }]} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: palette.text, fontSize: 11.5, fontWeight: '800' }} numberOfLines={1}>
                  {item.label}
                </Text>
                {item.status === 'testing' ? (
                  <ActivityIndicator size="small" color={palette.primary} style={{ alignSelf: 'flex-start', marginTop: 2 }} />
                ) : (
                  <Text style={{ color, fontSize: 10, fontWeight: '900', marginTop: 1 }}>
                    {item.status === 'direct' ? `DIRECT • ${item.latencyMs ?? 0}ms` : 'NEEDS NOTE SHIELD'}
                  </Text>
                )}
              </View>
            </View>
          );
        })}
      </View>

      {blockedCount > 0 && (
        <SonixButton
          label="Open Note Shield VPN (Unblock Restricted Services)"
          active
          compact
          icon={<MusicalNoteShieldIcon size={15} color={palette.textOnPrimary} accent="#FFFFFF" />}
          onPress={() => router.push('/note-shield')}
        />
      )}
    </SonixCard>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
});
