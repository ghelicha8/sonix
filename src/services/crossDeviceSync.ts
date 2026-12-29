import { ColorThemeId, UIStyleId } from '../types';

export interface CrossDeviceHandoffPayload {
  senderDevice: string;
  trackId: string;
  positionMs: number;
  isPlaying: boolean;
  uiStyle: UIStyleId;
  colorTheme: ColorThemeId;
  dynamicCoverTheme: boolean;
  timestamp: number;
}

const CHANNEL_NAME = 'sonix-zero-server-sync-v2';

class CrossDeviceSyncService {
  private channel: BroadcastChannel | null = null;
  private listeners = new Set<(payload: CrossDeviceHandoffPayload) => void>();

  constructor() {
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.channel = new BroadcastChannel(CHANNEL_NAME);
        this.channel.onmessage = (ev) => {
          const payload = ev.data as CrossDeviceHandoffPayload;
          if (payload && payload.trackId) {
            this.listeners.forEach((fn) => fn(payload));
          }
        };
      } catch {
        this.channel = null;
      }
    }
  }

  public broadcastHandoff(payload: CrossDeviceHandoffPayload): string {
    try {
      this.channel?.postMessage(payload);
    } catch {
      // ignore if unsupported
    }
    return JSON.stringify(payload);
  }

  public subscribe(fn: (payload: CrossDeviceHandoffPayload) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}

export const crossDeviceSync = new CrossDeviceSyncService();
