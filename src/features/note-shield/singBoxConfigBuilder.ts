import type { NoteShieldNode } from '../../types';

export interface NativeNoteShieldStatus {
  connected: boolean;
  nodeName: string;
  protocol: string;
  engine: string;
  libboxVersion?: string;
  lastError?: string | null;
  uptimeSec?: number;
}

interface NativeNoteShieldBridge {
  connect: (configJson: string, nodeName: string, protocol: string) => Promise<NativeNoteShieldStatus>;
  disconnect: () => Promise<NativeNoteShieldStatus>;
  getStatus: () => Promise<NativeNoteShieldStatus>;
  measureTcpPing: (host: string, port: number, timeoutMs: number) => Promise<number>;
}

function getRuntimeOS(): string {
  if (typeof process !== 'undefined' && Boolean((process as { versions?: { node?: string } }).versions?.node)) {
    return 'node';
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const rn = require('react-native') as { Platform?: { OS?: string } };
    return rn?.Platform?.OS ?? 'web';
  } catch {
    return 'web';
  }
}

function getNativeBridge(): NativeNoteShieldBridge | null {
  if (getRuntimeOS() !== 'android') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const rn = require('react-native') as {
      NativeModules?: { SonixNoteShield?: NativeNoteShieldBridge };
    };
    const mod = rn?.NativeModules?.SonixNoteShield;
    return mod && typeof mod.connect === 'function' ? mod : null;
  } catch {
    return null;
  }
}

function decodeBase64Flexible(raw: string): string | null {
  try {
    const clean = raw.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    const pad = clean.length % 4 === 0 ? clean : clean + '='.repeat(4 - (clean.length % 4));
    if (typeof atob === 'function') return atob(pad);
    if (typeof Buffer !== 'undefined') return Buffer.from(pad, 'base64').toString('utf8');
  } catch {
    return null;
  }
  return null;
}

function parseQueryParams(queryStr: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const pair of queryStr.split('&')) {
    if (!pair) continue;
    const eq = pair.indexOf('=');
    const k = eq >= 0 ? pair.slice(0, eq) : pair;
    const v = eq >= 0 ? pair.slice(eq + 1) : '';
    try {
      out[decodeURIComponent(k).toLowerCase()] = decodeURIComponent(v);
    } catch {
      out[k.toLowerCase()] = v;
    }
  }
  return out;
}

function buildTlsAndTransport(
  params: Record<string, string>,
  fallbackHost: string
): { tls?: Record<string, unknown>; transport?: Record<string, unknown> } {
  const security = (params.security || '').toLowerCase();
  const sni = params.sni || params.servername || params.host || fallbackHost;
  const alpnRaw = params.alpn ? params.alpn.split(',').map((s) => s.trim()).filter(Boolean) : undefined;

  let tls: Record<string, unknown> | undefined;
  if (security === 'tls' || security === 'reality') {
    tls = {
      enabled: true,
      server_name: sni,
      insecure: params.allowinsecure === '1' || params.insecure === '1',
      ...(alpnRaw && alpnRaw.length > 0 ? { alpn: alpnRaw } : {}),
      ...(params.fp ? { utls: { enabled: true, fingerprint: params.fp } } : {}),
    };
    if (security === 'reality' && params.pbk) {
      tls.reality = {
        enabled: true,
        public_key: params.pbk,
        short_id: params.sid || '',
      };
    }
  }

  const netType = (params.type || params.net || 'tcp').toLowerCase();
  let transport: Record<string, unknown> | undefined;
  if (netType === 'ws') {
    transport = {
      type: 'ws',
      path: params.path || '/',
      ...(params.host ? { headers: { Host: params.host } } : {}),
    };
  } else if (netType === 'grpc') {
    transport = {
      type: 'grpc',
      service_name: params.servicename || params.path || '',
    };
  } else if (netType === 'httpupgrade') {
    transport = {
      type: 'httpupgrade',
      path: params.path || '/',
      ...(params.host ? { host: params.host } : {}),
    };
  }

  return { tls, transport };
}

/**
 * Converts a real NoteShieldNode URI (`vless://`, `vmess://`, `trojan://`, `ss://`, `hy2://`, `socks5://`, `http://`)
 * into a complete `sing-box` 1.14 Android TUN JSON configuration with per-app split tunneling.
 */
export function buildSingBoxConfigForNode(node: NoteShieldNode): string {
  const uri = node.rawUri.trim();
  const withoutHash = uri.includes('#') ? uri.slice(0, uri.indexOf('#')) : uri;
  const qIdx = withoutHash.indexOf('?');
  const basePart = qIdx >= 0 ? withoutHash.slice(0, qIdx) : withoutHash;
  const params = qIdx >= 0 ? parseQueryParams(withoutHash.slice(qIdx + 1)) : {};

  let outbound: Record<string, unknown> | null = null;

  if (node.protocol === 'VLESS') {
    const m = basePart.match(/^vless:\/\/([^@]+)@(\[[^\]]+\]|[^:/]+):(\d+)/i);
    if (m) {
      const server = m[2].replace(/^\[|\]$/g, '');
      const port = parseInt(m[3], 10) || node.port;
      const { tls, transport } = buildTlsAndTransport(params, server);
      outbound = {
        type: 'vless',
        tag: 'proxy',
        server,
        server_port: port,
        uuid: decodeURIComponent(m[1]),
        ...(params.flow ? { flow: params.flow } : {}),
        ...(tls ? { tls } : {}),
        ...(transport ? { transport } : {}),
      };
    }
  } else if (node.protocol === 'VMess') {
    const decoded = decodeBase64Flexible(basePart.replace(/^vmess:\/\//i, ''));
    if (decoded) {
      try {
        const obj = JSON.parse(decoded) as Record<string, string | number>;
        const server = String(obj.add || node.host);
        const port = Number(obj.port) || node.port;
        const vParams: Record<string, string> = {
          security: obj.tls === 'tls' ? 'tls' : '',
          sni: String(obj.sni || obj.host || server),
          type: String(obj.net || 'tcp'),
          path: String(obj.path || '/'),
          host: String(obj.host || ''),
          fp: String(obj.fp || ''),
        };
        const { tls, transport } = buildTlsAndTransport(vParams, server);
        outbound = {
          type: 'vmess',
          tag: 'proxy',
          server,
          server_port: port,
          uuid: String(obj.id || ''),
          security: String(obj.scy || 'auto'),
          alter_id: Number(obj.aid) || 0,
          ...(tls ? { tls } : {}),
          ...(transport ? { transport } : {}),
        };
      } catch {
        // handled below
      }
    }
  } else if (node.protocol === 'Trojan') {
    const m = basePart.match(/^trojan:\/\/([^@]+)@(\[[^\]]+\]|[^:/]+):(\d+)/i);
    if (m) {
      const server = m[2].replace(/^\[|\]$/g, '');
      const port = parseInt(m[3], 10) || node.port;
      const tParams = { security: 'tls', ...params };
      const { tls, transport } = buildTlsAndTransport(tParams, server);
      outbound = {
        type: 'trojan',
        tag: 'proxy',
        server,
        server_port: port,
        password: decodeURIComponent(m[1]),
        ...(tls ? { tls } : {}),
        ...(transport ? { transport } : {}),
      };
    }
  } else if (node.protocol === 'Shadowsocks') {
    const rawBody = basePart.replace(/^ss:\/\//i, '');
    let method = 'aes-256-gcm';
    let password = '';
    let server = node.host;
    let port = node.port;

    if (rawBody.includes('@')) {
      const [userInfo, hostPort] = rawBody.split('@');
      const decodedUser = userInfo.includes(':') ? decodeURIComponent(userInfo) : decodeBase64Flexible(userInfo) || userInfo;
      const colonIdx = decodedUser.indexOf(':');
      if (colonIdx > 0) {
        method = decodedUser.slice(0, colonIdx);
        password = decodedUser.slice(colonIdx + 1);
      }
      const hp = hostPort.match(/^(\[[^\]]+\]|[^:/]+):(\d+)/);
      if (hp) {
        server = hp[1].replace(/^\[|\]$/g, '');
        port = parseInt(hp[2], 10) || port;
      }
    } else {
      const decodedAll = decodeBase64Flexible(rawBody);
      if (decodedAll) {
        const m = decodedAll.match(/^([^:]+):([^@]+)@(\[[^\]]+\]|[^:/]+):(\d+)/);
        if (m) {
          method = m[1];
          password = m[2];
          server = m[3].replace(/^\[|\]$/g, '');
          port = parseInt(m[4], 10) || port;
        }
      }
    }

    outbound = {
      type: 'shadowsocks',
      tag: 'proxy',
      server,
      server_port: port,
      method,
      password,
    };
  } else if (node.protocol === 'Hysteria2') {
    const m = basePart.match(/^(?:hy2|hysteria2):\/\/([^@]+)@(\[[^\]]+\]|[^:/]+):(\d+)/i);
    if (m) {
      const server = m[2].replace(/^\[|\]$/g, '');
      const port = parseInt(m[3], 10) || node.port;
      outbound = {
        type: 'hysteria2',
        tag: 'proxy',
        server,
        server_port: port,
        password: decodeURIComponent(m[1]),
        tls: {
          enabled: true,
          server_name: params.sni || server,
          insecure: params.insecure === '1' || params.allowinsecure === '1',
        },
      };
    }
  } else if (node.protocol === 'SOCKS5') {
    const m = basePart.match(/^socks5:\/\/(?:([^:@]+):([^@]+)@)?(\[[^\]]+\]|[^:/]+):(\d+)/i);
    outbound = {
      type: 'socks',
      tag: 'proxy',
      server: m ? m[3].replace(/^\[|\]$/g, '') : node.host,
      server_port: m ? parseInt(m[4], 10) || node.port : node.port,
      version: '5',
      ...(m && m[1] ? { username: decodeURIComponent(m[1]), password: decodeURIComponent(m[2] || '') } : {}),
    };
  } else if (node.protocol === 'HTTP') {
    const m = basePart.match(/^http:\/\/(?:([^:@]+):([^@]+)@)?(\[[^\]]+\]|[^:/]+):(\d+)/i);
    outbound = {
      type: 'http',
      tag: 'proxy',
      server: m ? m[3].replace(/^\[|\]$/g, '') : node.host,
      server_port: m ? parseInt(m[4], 10) || node.port : node.port,
      ...(m && m[1] ? { username: decodeURIComponent(m[1]), password: decodeURIComponent(m[2] || '') } : {}),
    };
  }

  if (!outbound) {
    throw new Error(`Unsupported or incomplete ${node.protocol} proxy URI. Choose a VLESS, VMess, Trojan, SS, Hysteria2, SOCKS5, or HTTP config.`);
  }

  const config = {
    log: {
      level: 'warn',
      timestamp: true,
    },
    dns: {
      servers: [
        { tag: 'dns-remote', address: 'https://1.1.1.1/dns-query', detour: 'proxy' },
        { tag: 'dns-local', address: 'local', detour: 'direct' },
      ],
      rules: [
        { outbound: 'any', server: 'dns-local' },
      ],
      final: 'dns-remote',
    },
    inbounds: [
      {
        type: 'tun',
        tag: 'tun-in',
        address: ['172.19.0.1/30'],
        mtu: 1500,
        auto_route: true,
        strict_route: false,
        stack: 'gvisor',
        sniff: true,
      },
    ],
    outbounds: [
      outbound,
      { type: 'direct', tag: 'direct' },
    ],
    route: {
      rules: [
        { protocol: 'dns', action: 'hijack-dns' },
        { ip_is_private: true, outbound: 'direct' },
      ],
      final: 'proxy',
      auto_detect_interface: true,
    },
  };

  return JSON.stringify(config);
}

/**
 * TypeScript interface to the native Android `SonixNoteShield` `VpnService` (`sing-box` `libbox.aar`).
 */
export const nativeNoteShield = {
  isAvailable(): boolean {
    return getNativeBridge() !== null;
  },

  async connectNode(node: NoteShieldNode): Promise<NativeNoteShieldStatus> {
    const bridge = getNativeBridge();
    if (!bridge) {
      throw new Error(
        getRuntimeOS() === 'web'
          ? 'Note Shield Per-App VPN (sing-box) runs natively on Android. Use Copy / QR / v2rayNG on Web.'
          : 'Native Note Shield VPN module is not linked on this build.'
      );
    }
    const configJson = buildSingBoxConfigForNode(node);
    return bridge.connect(configJson, node.name, node.protocol);
  },

  async disconnect(): Promise<NativeNoteShieldStatus> {
    const bridge = getNativeBridge();
    if (!bridge) {
      return { connected: false, nodeName: '', protocol: '', engine: 'none' };
    }
    return bridge.disconnect();
  },

  async getStatus(): Promise<NativeNoteShieldStatus> {
    const bridge = getNativeBridge();
    if (!bridge) {
      return { connected: false, nodeName: '', protocol: '', engine: 'none' };
    }
    return bridge.getStatus();
  },

  async measureTcpPing(host: string, port: number, timeoutMs = 2200): Promise<number | null> {
    const bridge = getNativeBridge();
    if (!bridge) return null;
    try {
      const ms = await bridge.measureTcpPing(host, port, timeoutMs);
      return typeof ms === 'number' && ms > 0 ? ms : -1;
    } catch {
      return null;
    }
  },
};
